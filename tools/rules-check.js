// Checks firestore.rules against the Firebase emulators on this computer, never the real database:
//   firebase emulators:exec --project marblesmayhem "node tools/rules-check.js"
const assert = require('node:assert/strict');

const AUTH = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`;
const DOCS = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/marblesmayhem/databases/(default)/documents`;
if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) throw new Error('Start it through the emulators.');

const post = (url, body, token) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: JSON.stringify(body) });
const player = async (n) => {
  const made = await (await post(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`, { email: `rules${n}-${Date.now()}@example.com`, password: 'test-only-1', returnSecureToken: true })).json();
  return { uid: made.localId, token: made.idToken };
};
const good = { version: 1, paintings: '', relaxGame: '', relaxBest: 5, relaxCombo: 2, relaxReset: 0, timedBest: 9, name: 'Sara', nameAt: 5 };
const fieldsOf = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }]));
const save = async (path, token, data = good, time = true) => (await post(`${DOCS}:commit`, { writes: [{
  update: { name: `projects/marblesmayhem/databases/(default)/documents/${path}`, fields: fieldsOf(data) },
  ...(time && { updateTransforms: [{ fieldPath: path.startsWith('saves') ? 'updatedAt' : 'createdAt', setToServerValue: 'REQUEST_TIME' }] }),
}] }, token)).status;
const ask = async (method, path, token) => (await fetch(`${DOCS}/${path}`, { method, headers: token ? { Authorization: `Bearer ${token}` } : {} })).status;

(async () => {
  const [a, b] = [await player(1), await player(2)];
  const own = `saves/${a.uid}`;
  const check = async (what, got, want) => { assert.equal(await got, want, what); console.log(`ok  ${what}`); };
  await check('a player saves', save(own, a.token), 200);
  await check('and saves again', save(own, a.token, { ...good, timedBest: 10 }), 200);
  await check('and reads it', ask('GET', own, a.token), 200);
  await check('another player cannot read it', ask('GET', own, b.token), 403);
  await check('nor write it', save(own, b.token), 403);
  await check('nor delete it', ask('DELETE', own, b.token), 403);
  await check('nobody without an account reads it', ask('GET', own), 403);
  await check('or writes it', save(own), 403);
  await check('nobody lists the saves', ask('GET', 'saves', a.token), 403);
  await check('no other fields', save(own, a.token, { ...good, more: 'x' }), 403);
  await check('no missing fields', save(own, a.token, { version: 1 }), 403);
  await check('no huge texts', save(own, a.token, { ...good, paintings: 'x'.repeat(100001) }), 403);
  await check('no long names', save(own, a.token, { ...good, name: 'x'.repeat(21) }), 403);
  await check('no other kinds of value', save(own, a.token, { ...good, timedBest: 'many' }), 403);
  await check('no numbers below zero', save(own, a.token, { ...good, relaxBest: -1 }), 403);
  await check('no time of its own', save(own, a.token, good, false), 403);
  await check('the player deletes it', ask('DELETE', own, a.token), 200);
  const entry = { name: 'Sara', score: 900, date: '2027-01-02' };
  await check('the leaderboard still takes a score without an account', save('leaderboard_mayhem-5_s2/one', null, entry), 200);
  await check('but never changes one', save('leaderboard_mayhem-5_s2/one', a.token, { ...entry, score: 901 }), 403);
  await check('and no impossible one', save('leaderboard_mayhem-5_s2/two', null, { ...entry, score: 60000 }), 403);
  await check('and everybody reads it', ask('GET', 'leaderboard_mayhem-5_s2/one'), 200);
  const note = { theme: 'sea', place: 0, size: 86, moves: 60, again: false };
  await check('a finished picture is noted without an account', save('paint_results/one', null, note, false), 200);
  await check('but never changed', save('paint_results/one', null, { ...note, moves: 61 }, false), 403);
  await check('nor deleted', ask('DELETE', 'paint_results/one'), 403);
  await check('with nothing else in it', save('paint_results/two', null, { ...note, name: 'Sara' }, false), 403);
  await check('not even a time', save('paint_results/two', null, note), 403);
  await check('and nothing missing', save('paint_results/two', null, { theme: 'sea' }, false), 403);
  await check('and no impossible moves', save('paint_results/two', null, { ...note, moves: 1 }, false), 403);
  await check('the report reads them', ask('GET', 'paint_results'), 200);
})().catch((e) => { console.error(e.message); process.exit(1); });
