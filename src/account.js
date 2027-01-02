/**
 * account.js: the optional account that keeps a player's progress. The device always has
 * its own save, and the game never waits for the network. This file copies that save to the
 * account and back: progress.js decides what wins, firebase.js talks to the server.
 *
 * Progress from the account is only put on the device while no game is open: a game that is
 * open would go on with what it had read before.
 *
 * On the device, apart from the save itself:
 *   accountOwner   : whose progress the device holds; nothing for a player without an account
 *   progressOf_<id>: progress that was set aside because somebody else signed in, or because it
 *                    could not be sent before signing out. progressOf_guest had no account
 */
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import * as server from './firebase';
import { KEYS, NONE, clean, hasProgress, isSame, merge } from './progress';

const OWNER = 'accountOwner';
const aside = id => `progressOf_${id}`;
const GUEST = 'guest';
const EVERY = 2 * 60 * 1000; // while playing

// ── What the screens see ─────────────────────────────────────────────────────

/** user: undefined until it is known, null without an account. backup: 'busy', 'done' or 'waiting'. */
let now = { user: undefined, backup: 'busy' };
const watchers = new Set();
const restored = new Set();
const tell = (change) => { now = { ...now, ...change }; watchers.forEach(fn => fn(now)); };

export function useAccount() {
  const [seen, setSeen] = useState(now);
  useEffect(() => {
    watchers.add(setSeen);
    setSeen(now);
    return () => { watchers.delete(setSeen); };
  }, []);
  return seen;
}

/** Calls fn whenever progress from the account was put on the device. Returns how to stop. */
export function onRestored(fn) {
  restored.add(fn);
  return () => { restored.delete(fn); };
}

// ── The save on this device ──────────────────────────────────────────────────

async function readDevice() {
  const texts = Object.fromEntries(await AsyncStorage.multiGet(Object.values(KEYS)));
  return clean(Object.fromEntries(Object.entries(KEYS).map(([part, key]) => [part, texts[key]])));
}

async function writeDevice(progress) {
  const all = Object.entries(KEYS).map(([part, key]) => [key, progress[part]]);
  await AsyncStorage.multiSet(all.filter(([, v]) => v).map(([key, v]) => [key, String(v)]));
  await AsyncStorage.multiRemove(all.filter(([, v]) => !v).map(([key]) => key));
  if (hasProgress(progress)) await AsyncStorage.setItem('tutorialDismissed', 'true'); // no first game for a player who knows it
  restored.forEach(fn => fn());
}

const readAside = async id => clean(JSON.parse(await AsyncStorage.getItem(aside(id)) ?? 'null'));
const putAside = (id, progress) => (hasProgress(progress) ? AsyncStorage.setItem(aside(id), JSON.stringify(progress)) : null);

/** The device now belongs to this player. A new account takes what is there; an old one adds it to its own. */
async function takeOver(uid, isNew) {
  const owner = await AsyncStorage.getItem(OWNER);
  if (owner === uid) return;
  if (!isNew) {
    await putAside(owner ?? GUEST, await readDevice());
    if (owner) await writeDevice(NONE); // somebody else's progress
  }
  const own = await readAside(uid);
  if (hasProgress(own)) await writeDevice(merge(await readDevice(), own));
  await AsyncStorage.setItem(OWNER, uid);
  await AsyncStorage.removeItem(aside(uid));
}

/** After signing out: the device is as it was before. */
async function giveBack() {
  await writeDevice(await readAside(GUEST));
  await AsyncStorage.multiRemove([OWNER, aside(GUEST)]);
}

// ── Copying ──────────────────────────────────────────────────────────────────

let atRest = true;  // no game is open
let sent = null;    // what the account is known to have
let line = Promise.resolve(); // one thing at a time

const inLine = (job) => {
  const done = line.then(job);
  line = done.catch(() => {});
  return done;
};

/** Brings account and device together. `look`: also when nothing is new here. Fails without a connection. */
async function copy(look) {
  const { user } = now;
  if (!user) return;
  const mine = await readDevice();
  if (!look && sent && isSame(mine, sent)) return;
  tell({ backup: 'busy' });
  try {
    sent = await server.exchangeProgress(user.uid, mine, !!sent && !isSame(mine, sent));
    if (atRest) {
      const here = await readDevice(); // a game may have been played meanwhile
      const both = isSame(here, mine) ? sent : merge(here, sent);
      if (atRest && !isSame(both, here)) await writeDevice(both);
    }
    tell({ backup: 'done' });
  } catch (e) {
    tell({ backup: 'waiting' });
    throw e;
  }
}
const backUp = look => inLine(() => copy(look)).catch(() => {});
export const tryAgain = () => backUp(true);

let stopListening = null;
/**
 * While the player can see the menu, what another device sends arrives at once. During a game it
 * could not be put on the device anyway, so then nobody listens.
 */
function listen() {
  stopListening?.();
  stopListening = null;
  const uid = now.user?.uid;
  if (!uid || !atRest || document.hidden) return;
  stopListening = server.watchProgress(uid, (theirs) => {
    // Deleted on another device? There the save goes first and the account right after it.
    if (!theirs) { if (sent) setTimeout(refresh, 4000); return; }
    inLine(() => (now.user?.uid === uid && !(sent && isSame(theirs, sent)) ? copy(true) : null)).catch(() => {});
  });
}

/** Called when another screen opens, with the names of all that are open. */
export function onScreens(names) {
  const before = atRest;
  atRest = !names.some(name => name === 'Game' || name === 'Paintings');
  if (atRest === before) return;
  if (atRest) backUp(false);
  listen();
}

// ── Signing in and out ───────────────────────────────────────────────────────

const shown = user => user && {
  uid: user.uid, email: user.email, confirmed: user.emailVerified,
  hasPassword: user.providerData.some(way => way.providerId === 'password'), // or only Google
  hasGoogle: user.providerData.some(way => way.providerId === 'google.com'),
};

/** Something went on with the account, here or in another tab. */
async function begin(user, isNew = false) {
  if (!user) { sent = null; tell({ user: null }); listen(); return; }
  if (now.user?.uid === user.uid) { tell({ user: shown(user) }); return; }
  await takeOver(user.uid, isNew);
  sent = null;
  tell({ user: shown(user), backup: 'busy' });
  await copy(true).catch(() => {}); // it is tried again later
  listen();
}

export const signUp = (email, password) => inLine(async () => begin(await server.createAccount(email, password), true));
export const signIn = (email, password) => inLine(async () => begin(await server.signIn(email, password)));

let asking = 0; // Google's window is open
/** Waits for the player outside the line, and only then takes its turn: nobody knows how long that is. Is it a new account? */
export async function signInWithGoogle() {
  asking += 1;
  try {
    const { user, isNew } = await server.signInWithGoogle();
    await inLine(() => begin(user, isNew));
    return isNew;
  } finally { asking -= 1; }
}
export async function connectGoogle() {
  let user;
  try { user = await server.connectGoogle(); } catch (e) {
    const taken = e.code === 'auth/credential-already-in-use' || e.code === 'auth/email-already-in-use';
    throw taken ? Object.assign(new Error('taken'), { code: 'google-taken' }) : e;
  }
  await inLine(() => (now.user?.uid === user.uid ? begin(user) : null));
}
export const prepareGoogle = server.prepareGoogle;
export const askGoogleAgain = server.askGoogleAgain;
export const sendReset = server.sendReset;
export const sendConfirmation = server.sendConfirmation;
/** Is the email confirmed by now? */
export const refresh = () => server.refreshUser().then(user => user && inLine(() => begin(user))).catch(() => {});

/** Returns false if the newest progress could not be sent: it then waits on this device for the next time. */
export const signOut = () => inLine(async () => {
  const { uid } = now.user;
  const safe = await copy(false).then(() => true, () => false);
  await server.signOut();
  if (!safe) await putAside(uid, await readDevice());
  await giveBack();
  await begin(null);
  return safe;
});

/** Deletes the account and all it kept. The progress on this device stays. Without a password: askGoogleAgain first. */
export const deleteAccount = password => inLine(async () => {
  sent = null; // if it stops halfway, the progress is sent again
  await server.deleteAccount(password);
  await AsyncStorage.multiRemove([OWNER, aside(GUEST)]);
  await begin(null);
});

/** Once, when the game starts. */
export function startAccount() {
  // While Google's window is open, signInWithGoogle begins: only it knows if the account is new.
  server.watchUser(user => (user && asking ? null : inLine(() => begin(user)).catch(() => {})));
  setInterval(() => { if (!document.hidden) backUp(false); }, EVERY);
  window.addEventListener('online', () => backUp(false));
  document.addEventListener('visibilitychange', () => {
    backUp(false);
    listen();
  });
}

const WRONG = 'The email or the password is not right. If you used Google before, use it again or choose a password.';
/** What to tell the player about an error; nothing if they only closed Google's window. */
export const errorWords = ({ code } = {}) => ({
  'auth/email-already-in-use': 'There is already an account for this email. Sign in, with Google if you used it before.',
  'auth/invalid-email': 'This email address does not look right.',
  'auth/missing-email': 'Please type your email.',
  'auth/missing-password': 'Please type your password.',
  'auth/weak-password': 'Please choose a longer password.',
  'auth/password-does-not-meet-requirements': 'Please choose a longer password.',
  'auth/invalid-credential': WRONG,
  'auth/wrong-password': WRONG,
  'auth/user-not-found': WRONG,
  'auth/user-disabled': 'This account has been closed.',
  'auth/too-many-requests': 'Too many tries. Please wait a few minutes.',
  'auth/network-request-failed': 'No connection. Please try again.',
  unavailable: 'No connection. Please try again.',
  'auth/popup-closed-by-user': '',
  'auth/cancelled-popup-request': '',
  'auth/user-cancelled': '',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow it and try again, or use your email.',
  'auth/web-storage-unsupported': 'Google does not work in this browser. Please use your email.',
  'google-taken': 'This Google account already has an account of its own here. To connect it, first sign in with it and delete that account. Then come back to this one.',
  'auth/user-mismatch': 'This is another Google account. Please choose the one you are signed in with.',
  'auth/unauthorized-domain': 'Signing in with Google is not open yet.',
  'auth/operation-not-allowed': 'This way to sign in is not open yet.',
  'auth/configuration-not-found': 'Accounts are not open yet.',
}[code] ?? 'That did not work. Please try again.');
