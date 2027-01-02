/**
 * firebase.js: reads and writes the leaderboards (Firestore). Each board is a
 * collection of its own (names in boards.js), so a query needs no index.
 * It also signs players in and keeps their progress, in saves/<user id>; account.js
 * decides when.
 * The security rules are in firestore.rules and must be pasted into the Firebase console.
 */

import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  query,
  orderBy,
  limit,
  getDocsFromServer,
  connectFirestoreEmulator,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  deleteUser,
  getAdditionalUserInfo,
  indexedDBLocalPersistence,
  initializeAuth,
  linkWithPopup,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as leave,
} from 'firebase/auth';

import { collectionOf, fits, rank } from './boards';
import { clean, isSame, merge } from './progress';

const firebaseConfig = {
  apiKey: "AIzaSyAAZ9P9RA5oXPnkXq7mAqqwp40xWDHn0qs",
  authDomain: "marblesmayhem.firebaseapp.com",
  projectId: "marblesmayhem",
  storageBucket: "marblesmayhem.firebasestorage.app",
  messagingSenderId: "585510367570",
  appId: "1:585510367570:web:76381653e5407509fe0a8b",
};

// Avoid re-initialising on hot reload
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const db  = getFirestore(app);
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });

// Only tools/playtest-server.js sets this: then accounts live in the Firebase emulators on this computer.
if (typeof window !== 'undefined' && window.__emulators === true) {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}
const SERVER = typeof window !== 'undefined' && window.__emulators === true ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com';

// More than are shown: entries are never changed, so a keen player has many.
const FETCH_N = 200;

/** The best of a board, one line for each name. */
export async function fetchLeaderboard(board) {
  const q = query(collection(db, collectionOf(board)), orderBy('score', 'desc'), limit(FETCH_N));
  const snap = await getDocsFromServer(q);
  return rank(snap.docs.map((d) => {
    const { name, score, date, createdAt } = d.data();
    return { name: name || 'Player', score, date, at: createdAt?.toMillis?.() ?? 0 };
  }));
}

/** Would this score (or level) get a place on that board? */
export const scoreQualifies = async (board, score) => score > 0 && fits(score, await fetchLeaderboard(board));

const SAVE_MS = 10000;

/**
 * Adds a document, or fails when the server cannot be reached. This is a request of
 * its own because the library waits for a connection without end, sends the score
 * then, even after "Skip", and holds a second try back behind the first.
 */
async function add(into, fields, more) {
  const { projectId, apiKey } = firebaseConfig;
  const documents = `projects/${projectId}/databases/(default)/documents`;
  const write = {
    update: { name: `${documents}/${doc(collection(db, into)).path}`, fields },
    ...more,
    currentDocument: { exists: false },
  };
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), SAVE_MS);
  let answer;
  try {
    answer = await fetch(`${SERVER}/v1/${documents}:commit?key=${apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ writes: [write] }), signal: stop.signal,
    });
  } catch {
    throw Object.assign(new Error('No answer'), { code: 'unavailable' });
  } finally { clearTimeout(timer); }
  if (!answer.ok) throw new Error(`error ${answer.status}`);
}

/** Puts a score (or level) on a board. */
export const saveScore = (board, name, score) => add(collectionOf(board), {
  name: { stringValue: name.trim() || 'Player' },
  score: { integerValue: String(score) },
  date: { stringValue: new Date().toISOString().slice(0, 10) },
}, { updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }] });

/** A note about a finished picture (stats.js): nothing in it says whose it is. */
export const sendResult = ({ theme, place, size, moves, again }) => add('paint_results', {
  theme: { stringValue: theme },
  ...Object.fromEntries(Object.entries({ place, size, moves }).map(([key, v]) => [key, { integerValue: String(v) }])),
  again: { booleanValue: again },
});

// ── Accounts ─────────────────────────────────────────────────────────────────

/** Calls fn with the user, or null, now and at every change. */
export function watchUser(fn) {
  onAuthStateChanged(auth, fn);
  refreshUser().then(user => user && fn(user)).catch(() => {});
}
/** Asks the server again: the email may be confirmed by now, or the account deleted on another device. */
export async function refreshUser() {
  await auth.authStateReady();
  if (auth.currentUser) await reload(auth.currentUser);
  return auth.currentUser;
}

/** A new account. The email that confirms the address may fail: it can be sent again. */
export async function createAccount(email, password) {
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
  sendEmailVerification(user).catch(() => {});
  return user;
}
export const signIn = async (email, password) => (await signInWithEmailAndPassword(auth, email.trim(), password)).user;
export const signOut = () => leave(auth);

let opener = null;
/** What opens Google's window. The library makes its own one from this class: it gets ours, already prepared. */
class GoogleWindow extends browserPopupRedirectResolver {
  constructor() {
    if (opener) return opener;
    super();
    opener = this;
  }
}
/**
 * Loads what Google's window needs, when the account screen opens. Safari only lets a window open
 * right after a tap, and loading this first would take too long. If it fails, the tap tries again.
 */
export const prepareGoogle = () => new GoogleWindow()._initialize(auth).catch(() => {});

const google = () => new GoogleAuthProvider().setCustomParameters({ prompt: 'select_account' });
/** Not for the Home Screen app of an iPhone: the window cannot report back there, and this would never end. */
export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, google(), GoogleWindow);
  return { user: result.user, isNew: !!getAdditionalUserInfo(result)?.isNewUser };
}
/** From now on this Google account, which may have another email, opens the player's account too. */
export const connectGoogle = async () => (await linkWithPopup(auth.currentUser, google(), GoogleWindow)).user;
/** Before the account is deleted: is it really this player? */
export const askGoogleAgain = () => reauthenticateWithPopup(auth.currentUser, google(), GoogleWindow);

export const sendConfirmation = () => sendEmailVerification(auth.currentUser);
/** Does not say whether there is such an account: that is nobody's business. */
export const sendReset = email => sendPasswordResetEmail(auth, email.trim())
  .catch((e) => { if (e.code !== 'auth/user-not-found') throw e; });

const saveOf = uid => doc(db, 'saves', uid);
const SAVE_VERSION = 2;

/** The library can wait without end for a connection. */
function inTime(promise) {
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(Object.assign(new Error('No answer'), { code: 'unavailable' })), SAVE_MS); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

/**
 * Adds this device's progress to the account's, and returns both together. Where they are equally
 * far, the device only wins if it has something new (isNewer): two open devices that each kept
 * their own would answer each other for ever.
 */
export const exchangeProgress = (uid, mine, isNewer) => inTime(runTransaction(db, async (job) => {
  const found = await job.get(saveOf(uid));
  // Made by a newer game than this one, in a tab that was open for long: hands off.
  if (found.exists() && found.data().version > SAVE_VERSION) throw new Error('newer save');
  const theirs = clean(found.data());
  const both = isNewer ? merge(mine, theirs) : merge(theirs, mine);
  if (!found.exists() || !isSame(both, theirs)) job.set(saveOf(uid), { version: SAVE_VERSION, ...both, updatedAt: serverTimestamp() });
  return both;
}));

/**
 * Calls fn with what the account has, now and whenever any device changes it; null when it has
 * nothing. Returns how to stop. Says nothing without a connection.
 */
export const watchProgress = (uid, fn) => onSnapshot(saveOf(uid), { includeMetadataChanges: true }, (found) => {
  if (!found.metadata.fromCache && !found.metadata.hasPendingWrites) fn(found.exists() ? clean(found.data()) : null);
}, () => {});

/** Deletes the progress first: without the account nobody could reach it any more. No password after askGoogleAgain. */
export async function deleteAccount(password) {
  const user = auth.currentUser;
  if (password !== undefined) await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  await inTime(runTransaction(db, async (job) => { job.delete(saveOf(user.uid)); }));
  await deleteUser(user);
}
