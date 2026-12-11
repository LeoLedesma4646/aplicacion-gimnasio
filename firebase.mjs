import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  createUserWithEmailAndPassword, getAuth, GoogleAuthProvider, onAuthStateChanged, reload, sendEmailVerification, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  addDoc, collection, deleteDoc, doc, documentId, getCountFromServer, getDoc, getDocFromServer, getDocs, getDocsFromServer, increment, initializeFirestore,
  limit, onSnapshot, orderBy, persistentLocalCache, persistentMultipleTabManager, query, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { addSample, dayKey, dayMs, parseSample, summarizeUsage, usageWindow } from './usage-data.mjs';

// Public web configuration. Data access is controlled by Firebase Authentication and Firestore rules.
const config = {
  apiKey: 'AIzaSyBA45sNhnHk2-MoCkf8xAUPrneYQks4Bkc',
  authDomain: 'aplicacion-gimnasio-d6248.firebaseapp.com',
  projectId: 'aplicacion-gimnasio-d6248',
  appId: '1:114894481714:web:ba4f8b05d0afa6cf96cf2b',
};

const app = initializeApp(config);
const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
const garminWorkerUrl = 'https://serie-garmin.leonardo-ledesma-castro.workers.dev';

export function observeUser(next, error) { return onAuthStateChanged(auth, next, error); }

export function login(locale) {
  auth.languageCode = locale;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
}

export function logout() { return signOut(auth); }

// ---- Email and password accounts. They can use the app only after verifying the address.
const backToApp = () => ({ url: `${location.origin}${location.pathname}#hoy` });

export async function signUpWithEmail(name, email, password, locale) {
  auth.languageCode = locale;
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  if (name) await updateProfile(user, { displayName: name });
  await sendEmailVerification(user, backToApp());
  return user;
}

export function signInWithEmail(email, password) { return signInWithEmailAndPassword(auth, email, password); }

export async function resendVerification(locale) {
  if (!auth.currentUser) throw new Error('Sign-in required');
  auth.languageCode = locale;
  await sendEmailVerification(auth.currentUser, backToApp());
}

// Reloads the account after the person clicks the link in the email, and refreshes the token
// so Firestore sees email_verified = true.
export async function refreshVerification() {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  if (auth.currentUser.emailVerified) await auth.currentUser.getIdToken(true);
  return auth.currentUser;
}

export function resetPassword(email, locale) {
  auth.languageCode = locale;
  return sendPasswordResetEmail(auth, email, backToApp());
}

async function callGarmin(path, method, key, timeout) {
  const account = auth.currentUser;
  if (!account) throw new Error('Sign-in required');
  const token = await account.getIdToken();
  if (auth.currentUser?.uid !== account.uid) throw new Error('Account changed');
  const response = await fetch(new URL(path, garminWorkerUrl), {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(key === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: key === undefined ? undefined : JSON.stringify({ key }),
    credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(timeout),
  });
  const data = await response.json();
  if (!response.ok) {
    const codes = ['permission-denied', 'failed-precondition', 'invalid-argument'];
    const error = new Error('Garmin connection failed');
    error.code = `functions/${codes.includes(data.code) ? data.code : 'unavailable'}`;
    throw error;
  }
  return data;
}

export async function garminActivities() {
  const data = await callGarmin('/activities', 'GET', undefined, 22000);
  if (!Array.isArray(data)) throw new Error('Invalid Garmin response');
  return data;
}

export function saveGarminKey(key) {
  return callGarmin('/key', 'POST', key, 22000);
}

export async function garminEligibility() {
  const data = await callGarmin('/eligibility', 'GET', undefined, 8000);
  return { enabled: data.enabled === true, hasKey: data.hasKey === true };
}

export async function registerUsageAccount(uid) {
  const ref = doc(db, 'usageAccounts', uid);
  await runTransaction(db, async transaction => {
    if (!(await transaction.get(ref)).exists()) transaction.set(ref, { firstSeenAt: serverTimestamp() });
  });
}

export async function usageSettings(consent) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign-in required');
  const preference = doc(db, 'usagePreferences', uid);
  if (consent !== undefined) await setDoc(preference, { consent });
  const [role, settings] = await Promise.all([getDocFromServer(doc(db, 'usageAdmins', uid)), getDocFromServer(preference)]);
  return { consent: settings.data()?.consent === true, admin: role.exists() };
}

export async function recordUsage(screens) {
  const uid = auth.currentUser?.uid;
  const sample = parseSample(screens);
  if (!uid || !sample) throw new Error('Invalid usage sample');
  const now = Date.now();
  const slot = Math.floor(now / 60_000);
  const day = Math.floor(now / dayMs);
  const pref = doc(db, 'usagePreferences', uid);
  const ref = doc(db, 'usageDays', `${uid}_${day}`);
  return runTransaction(db, async transaction => {
    if ((await transaction.get(pref)).data()?.consent !== true) return { consent: false };
    const next = addSample((await transaction.get(ref)).data(), day, uid, slot, sample);
    if (next) transaction.set(ref, next);
    return { consent: true };
  });
}

async function usageId(uid) {
  const bytes = new TextEncoder().encode(`serie-uso\0${uid}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, value => value.toString(16).padStart(2, '0')).join('');
}

const fieldFilter = (fieldPath, op, value) => ({ fieldFilter: { field: { fieldPath }, op, value } });
const from = collectionId => [{ collectionId }];

function usageQuery(token, method, body) {
  return fetch(`https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents:${method}`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(15000),
  }).then(response => {
    if (!response.ok) throw new Error('Usage query failed');
    return response.json();
  });
}

async function countUsageAccounts(token, where) {
  const result = await usageQuery(token, 'runAggregationQuery', {
    structuredAggregationQuery: { structuredQuery: { from: from('usageAccounts'), where }, aggregations: [{ count: {}, alias: 'accounts' }] },
  });
  return Number(result.find(item => item.result)?.result.aggregateFields.accounts.integerValue ?? 0);
}

export async function readUsage(days) {
  const window = usageWindow(Date.now(), days);
  const account = auth.currentUser;
  if (!account || !window) throw new Error('Invalid usage request');
  const token = await account.getIdToken();
  const start = Date.parse(window.start);
  const end = Date.parse(window.end);
  const [total, registered, usage] = await Promise.all([
    countUsageAccounts(token),
    countUsageAccounts(token, fieldFilter('firstSeenAt', 'GREATER_THAN_OR_EQUAL', { timestampValue: new Date(start).toISOString() })),
    usageQuery(token, 'runQuery', { structuredQuery: { from: from('usageDays'), where: { compositeFilter: {
      op: 'AND', filters: [
        fieldFilter('day', 'GREATER_THAN_OR_EQUAL', { integerValue: String(start / dayMs) }),
        fieldFilter('day', 'LESS_THAN_OR_EQUAL', { integerValue: String(end / dayMs) }),
      ],
    } } } }),
  ]);
  const ids = new Map();
  const rows = await Promise.all(usage.filter(item => item.document).map(async ({ document: { fields } }) => {
    const uid = fields.account.stringValue;
    if (!ids.has(uid)) ids.set(uid, usageId(uid));
    const screens = Object.fromEntries(Object.entries(fields.screens.mapValue.fields).map(([name, value]) => [name, Number(value.integerValue)]));
    return { screens, seconds: Number(fields.seconds.integerValue), day: dayKey(Number(fields.day.integerValue) * dayMs), account: await ids.get(uid) };
  }));
  return { total, registered, ...summarizeUsage(rows, window) };
}

// ---- Community: public profiles, follows, shared routines, activity posts and "Fuerza" reactions.
// Everything here is opt-in; private training records stay under users/{uid}/training.

function me() {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign-in required');
  return uid;
}

const plain = snapshot => snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
const millis = value => value?.toMillis?.() ?? 0;

export function currentUid() { return auth.currentUser?.uid ?? null; }
export function currentName() { return auth.currentUser?.displayName ?? ''; }

export async function getProfile(uid = me()) { return plain(await getDocFromServer(doc(db, 'profiles', uid))); }

export async function saveProfile({ name, bio, sports, private: locked = false }) {
  const uid = me();
  const ref = doc(db, 'profiles', uid);
  const existing = await getDocFromServer(ref);
  const data = { uid, name, nameLower: name.toLocaleLowerCase(), bio, sports, private: locked === true, updatedAt: serverTimestamp() };
  await setDoc(ref, existing.exists() ? { ...data, createdAt: existing.data().createdAt } : { ...data, createdAt: serverTimestamp() });
}

// Finds people whose name starts with the text, or has a word that starts with it, ignoring accents
// ("lang" finds "Sun Lang"). Firestore only searches prefixes, so recent profiles are also filtered here.
const fold = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();
export async function searchProfiles(text) {
  const needle = text.trim().toLocaleLowerCase();
  const base = collection(db, 'profiles');
  if (!needle) return (await getDocsFromServer(query(base, orderBy('updatedAt', 'desc'), limit(20)))).docs.map(plain);
  const [prefix, recent] = await Promise.all([
    getDocsFromServer(query(base, where('nameLower', '>=', needle), where('nameLower', '<=', `${needle}\uf8ff`), limit(20))),
    getDocsFromServer(query(base, orderBy('updatedAt', 'desc'), limit(300))),
  ]);
  const wanted = fold(needle);
  const words = name => fold(name ?? '').split(/[\s.\-_]+/);
  const matches = profile => fold(profile.name ?? '').startsWith(wanted) || words(profile.name).some(word => word.startsWith(wanted));
  const found = new Map([...prefix.docs.map(plain), ...recent.docs.map(plain).filter(matches)].map(profile => [profile.uid, profile]));
  return [...found.values()].slice(0, 30);
}

export async function following() {
  const found = await getDocsFromServer(query(collection(db, 'follows'), where('follower', '==', me())));
  return found.docs.map(item => item.data().followed);
}

export async function setFollow(uid, on) {
  const ref = doc(db, 'follows', `${me()}_${uid}`);
  if (on) await setDoc(ref, { follower: me(), followed: uid, at: serverTimestamp() });
  else await deleteDoc(ref);
}

// ---- Private profiles: following needs a request that the owner accepts.
export async function requestFollow(uid, name) {
  await setDoc(doc(db, 'followRequests', `${me()}_${uid}`), { requester: me(), target: uid, requesterName: name, at: serverTimestamp() });
}

export function cancelRequest(uid) { return deleteDoc(doc(db, 'followRequests', `${me()}_${uid}`)); }

export async function myRequests() {
  const [sent, received] = await Promise.all([
    getDocsFromServer(query(collection(db, 'followRequests'), where('requester', '==', me()))),
    getDocsFromServer(query(collection(db, 'followRequests'), where('target', '==', me()))),
  ]);
  return { sent: sent.docs.map(item => item.data().target), received: received.docs.map(item => ({ uid: item.data().requester, name: item.data().requesterName })) };
}

// Accepting writes the follow on the requester's behalf (allowed by the rules while the request
// exists) and then removes the request.
export async function answerRequest(requester, accept) {
  const uid = me();
  const request = doc(db, 'followRequests', `${requester}_${uid}`);
  if (accept) await setDoc(doc(db, 'follows', `${requester}_${uid}`), { follower: requester, followed: uid, at: serverTimestamp() });
  await deleteDoc(request);
}

export async function followers() {
  const found = await getDocsFromServer(query(collection(db, 'follows'), where('followed', '==', me())));
  return found.docs.map(item => item.data().follower);
}

// ---- Comments on posts.
export async function comments(postId) {
  const found = await getDocsFromServer(query(collection(db, 'comments'), where('post', '==', postId), orderBy('at', 'asc'), limit(100)));
  return found.docs.map(plain).map(item => ({ ...item, when: millis(item.at) }));
}

export function addComment(postId, authorName, text) {
  return addDoc(collection(db, 'comments'), { post: postId, author: me(), authorName, text, at: serverTimestamp() });
}

export function deleteComment(id) { return deleteDoc(doc(db, 'comments', id)); }

export async function getPost(id) {
  const item = plain(await getDocFromServer(doc(db, 'posts', id)));
  return item ? { ...item, at: millis(item.createdAt) } : null;
}

export async function followerCount(uid) {
  const result = await getCountFromServer(query(collection(db, 'follows'), where('followed', '==', uid)));
  return result.data().count;
}

export async function blocked() {
  const found = await getDocsFromServer(query(collection(db, 'blocks'), where('blocker', '==', me())));
  return found.docs.map(item => item.data().blocked);
}

export async function setBlock(uid, on) {
  const ref = doc(db, 'blocks', `${me()}_${uid}`);
  if (on) await setDoc(ref, { blocker: me(), blocked: uid, at: serverTimestamp() });
  else await deleteDoc(ref);
}

export function report(kind, target, reason) {
  return addDoc(collection(db, 'reports'), { reporter: me(), kind, target, reason, at: serverTimestamp() });
}

export async function isAdmin() {
  const uid = auth.currentUser?.uid;
  return uid ? (await getDoc(doc(db, 'usageAdmins', uid))).exists() : false;
}

export async function publishRoutine(id, routine) {
  const uid = me();
  const ref = id ? doc(db, 'sharedRoutines', id) : doc(collection(db, 'sharedRoutines'));
  const existing = id ? await getDocFromServer(ref) : null;
  const data = { ...routine, owner: uid, updatedAt: serverTimestamp() };
  if (existing?.exists()) await updateDoc(ref, data);
  else await setDoc(ref, { ...data, saves: 0, createdAt: serverTimestamp() });
  return ref.id;
}

export function unpublishRoutine(id) { return deleteDoc(doc(db, 'sharedRoutines', id)); }

export async function sharedRoutine(id) { return plain(await getDocFromServer(doc(db, 'sharedRoutines', id))); }

export async function publicRoutines() {
  const found = await getDocsFromServer(query(collection(db, 'sharedRoutines'), where('visibility', '==', 'public'), orderBy('createdAt', 'desc'), limit(60)));
  return found.docs.map(plain);
}

export async function mySharedRoutines() {
  const found = await getDocsFromServer(query(collection(db, 'sharedRoutines'), where('owner', '==', me())));
  return found.docs.map(plain);
}

// One save per person: the marker document and the counter change together.
export async function countRoutineSave(id) {
  const uid = me();
  const marker = doc(db, 'routineSaves', `${id}_${uid}`);
  const ref = doc(db, 'sharedRoutines', id);
  await runTransaction(db, async transaction => {
    if ((await transaction.get(marker)).exists()) return;
    transaction.set(marker, { routine: id, user: uid, at: serverTimestamp() });
    transaction.update(ref, { saves: increment(1) });
  });
}

// Posts from before audiences existed are marked public once by their owner, so the feed query finds them.
export async function migratePosts() {
  const found = await getDocsFromServer(query(collection(db, 'posts'), where('owner', '==', me()), limit(200)));
  const old = found.docs.filter(item => !('audience' in item.data()));
  for (let index = 0; index < old.length; index += 400) {
    const batch = writeBatch(db);
    for (const item of old.slice(index, index + 400)) batch.update(item.ref, { audience: 'public' });
    await batch.commit();
  }
}

export async function publishPost(sessionId, post) {
  const uid = me();
  const ref = doc(db, 'posts', `${uid}_${sessionId}`);
  const existing = await getDocFromServer(ref);
  if (existing.exists()) return ref.id;
  // A private profile shares the post only with its current followers (and itself).
  const profile = await getDocFromServer(doc(db, 'profiles', uid));
  const locked = profile.data()?.private === true;
  const readers = locked ? [uid, ...(await followers())].slice(0, 500) : null;
  await setDoc(ref, { ...post, owner: uid, fuerza: 0, audience: locked ? 'followers' : 'public', readers, createdAt: serverTimestamp() });
  return ref.id;
}

export function deletePost(id) { return deleteDoc(doc(db, 'posts', id)); }

// Public posts from the people I follow, plus posts from private profiles that list me as a reader.
export async function feed(uids) {
  const chunks = [];
  for (let index = 0; index < uids.length; index += 30) chunks.push(uids.slice(index, index + 30));
  const posts = collection(db, 'posts');
  const pages = await Promise.all([
    ...chunks.map(chunk => getDocsFromServer(query(posts, where('owner', 'in', chunk), where('audience', '==', 'public'), orderBy('createdAt', 'desc'), limit(30)))),
    getDocsFromServer(query(posts, where('readers', 'array-contains', me()), orderBy('createdAt', 'desc'), limit(30))),
  ]);
  const unique = new Map(pages.flatMap(page => page.docs.map(plain)).map(post => [post.id, post]));
  return [...unique.values()].sort((a, b) => millis(b.createdAt) - millis(a.createdAt)).slice(0, 40)
    .map(post => ({ ...post, at: millis(post.createdAt) }));
}

export async function givenFuerza(postIds) {
  const uid = me();
  const checks = await Promise.all(postIds.map(id => getDoc(doc(db, 'fuerza', `${id}_${uid}`)).then(item => item.exists() ? id : null, () => null)));
  return checks.filter(Boolean);
}

export async function giveFuerza(postId) {
  const uid = me();
  const marker = doc(db, 'fuerza', `${postId}_${uid}`);
  const ref = doc(db, 'posts', postId);
  await runTransaction(db, async transaction => {
    if ((await transaction.get(marker)).exists()) return;
    transaction.set(marker, { post: postId, user: uid, at: serverTimestamp() });
    transaction.update(ref, { fuerza: increment(1) });
  });
}

export async function removeFuerza(postId) {
  const uid = me();
  const marker = doc(db, 'fuerza', `${postId}_${uid}`);
  const ref = doc(db, 'posts', postId);
  await runTransaction(db, async transaction => {
    if (!(await transaction.get(marker)).exists()) return;
    transaction.delete(marker);
    transaction.update(ref, { fuerza: increment(-1) });
  });
}

// ---- Invitations: a personal link (?ref=<uid>). Whoever joins with it follows the inviter,
// and new accounts are counted once per person for the inviter.
export async function inviterProfile(uid) {
  const item = await getDocFromServer(doc(db, 'profiles', uid)).catch(() => null);
  return item?.exists() ? { uid, name: item.data().name } : { uid, name: '' };
}

// Joining with a link makes both people friends: the invitee follows now, and the inviter's app
// follows back the next time it opens (see followBackInvitees). Only new accounts count as joins.
export async function acceptInvite(inviter, isNew) {
  const uid = me();
  if (inviter === uid) return;
  await setFollow(inviter, true);
  const ref = doc(db, 'referrals', `${inviter}_${uid}`);
  await runTransaction(db, async transaction => {
    if ((await transaction.get(ref)).exists()) return;
    transaction.set(ref, { inviter, invitee: uid, isNew, at: serverTimestamp() });
  });
}

export async function referralCount() {
  const result = await getCountFromServer(query(collection(db, 'referrals'), where('inviter', '==', me()), where('isNew', '==', true)));
  return result.data().count;
}

export async function followBackInvitees(alreadyFollowing) {
  const found = await getDocsFromServer(query(collection(db, 'referrals'), where('inviter', '==', me())));
  const added = [];
  for (const item of found.docs) {
    const invitee = item.data().invitee;
    if (alreadyFollowing.has(invitee)) continue;
    await setFollow(invitee, true);
    added.push(await inviterProfile(invitee));
  }
  return added;
}

export function recordsFor(uid) {
  const records = collection(db, 'users', uid, 'training');
  return {
    watch(next, error) {
      return onSnapshot(records, { includeMetadataChanges: true }, snapshot => {
        next(snapshot.docs.map(item => item.data()), snapshot.metadata.fromCache);
      }, error);
    },
    async commit(changes) {
      const batch = writeBatch(db);
      for (const record of changes) batch.set(doc(records, record.id), record);
      await batch.commit();
    },
  };
}
