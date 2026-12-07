import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  collection, doc, initializeFirestore, onSnapshot, persistentLocalCache,
  persistentMultipleTabManager, writeBatch,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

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

export function observeUser(next, error) { return onAuthStateChanged(auth, next, error); }

export function login(locale) {
  auth.languageCode = locale;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
}

export function logout() { return signOut(auth); }

export async function garminActivities() {
  const { getFunctions, httpsCallable } = await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-functions.js');
  const call = httpsCallable(getFunctions(app), 'garminActivities', { timeout: 30000 });
  const { data } = await call();
  if (!Array.isArray(data)) throw new Error('Invalid Garmin response');
  return data;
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
