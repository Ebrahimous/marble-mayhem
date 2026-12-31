/**
 * firebase.js: reads and writes the leaderboards (Firestore). Each board is a
 * collection of its own (names in boards.js), so a query needs no index.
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
} from 'firebase/firestore';

import { collectionOf, fits, rank } from './boards';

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
 * Adds an entry, or fails when the server cannot be reached. This is a request of
 * its own because the library waits for a connection without end, sends the score
 * then, even after "Skip", and holds a second try back behind the first.
 */
export async function saveScore(board, name, score) {
  const { projectId, apiKey } = firebaseConfig;
  const documents = `projects/${projectId}/databases/(default)/documents`;
  const entry = {
    name: { stringValue: name.trim() || 'Player' },
    score: { integerValue: String(score) },
    date: { stringValue: new Date().toISOString().slice(0, 10) },
  };
  const write = {
    update: { name: `${documents}/${doc(collection(db, collectionOf(board))).path}`, fields: entry },
    updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
    currentDocument: { exists: false },
  };
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), SAVE_MS);
  let answer;
  try {
    answer = await fetch(`https://firestore.googleapis.com/v1/${documents}:commit?key=${apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ writes: [write] }), signal: stop.signal,
    });
  } catch {
    throw Object.assign(new Error('No answer'), { code: 'unavailable' });
  } finally { clearTimeout(timer); }
  if (!answer.ok) throw new Error(`error ${answer.status}`);
}
