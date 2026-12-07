import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  collection, doc, getDocFromServer, initializeFirestore, onSnapshot, persistentLocalCache, persistentMultipleTabManager,
  runTransaction, serverTimestamp, setDoc, writeBatch,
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
