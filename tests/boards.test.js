// What goes on which leaderboard, and how a list is ranked.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./load');

const { MIN_LEVEL, boardOf, collectionOf, doneKey, doneText, entryOf, fits, rank, readDone } = require('../src/boards.js');

test('each mode has its own entry, at the right moment', () => {
  const day = '2027-01-31';
  assert.deepEqual(entryOf({ mode: 'mayhem', gameOver: true, scores: [900] }), { board: 'mayhem-5', value: 900 });
  assert.equal(entryOf({ mode: 'mayhem', gameOver: false, scores: [900] }), null);
  // Daily counts the best of the day, also after a weaker try.
  assert.deepEqual(entryOf({ mode: 'daily', day, gameOver: true, scores: [500], best: { score: 800 } }), { board: `daily-${day}`, value: 800 });
  assert.equal(entryOf({ mode: 'daily', day, gameOver: false, scores: [500], best: { score: 800 } }), null);
  assert.deepEqual(entryOf({ mode: 'relax', scores: [9999], zenLevel: MIN_LEVEL }), { board: 'relax-level', value: MIN_LEVEL });
  assert.equal(entryOf({ mode: 'relax', gameOver: true, scores: [9999], zenLevel: MIN_LEVEL - 1 }), null);
  // Paintings counts the rooms that are all painted: the one being painted is not yet.
  assert.equal(entryOf({ mode: 'paint', gameOver: false, painting: { room: 1 } }), null);
  assert.deepEqual(entryOf({ mode: 'paint', gameOver: false, painting: { room: 4 } }), { board: 'paint-rooms', value: 3 });
  assert.equal(entryOf({ mode: 'solo-time', gameOver: true, scores: [900] }), null);
});

test('one line for each name, and of equal ones the earliest first', () => {
  const list = rank([
    { name: 'Omar', score: 7, at: 30 }, { name: 'Sara', score: 7, at: 10 }, { name: ' sara', score: 9, at: 40 },
    { name: 'Lina', score: 7, at: 20 }, { name: 'Sara', score: 5, at: 1 },
  ]);
  assert.deepEqual(list.map(e => [e.name.trim().toLowerCase(), e.score]), [['sara', 9], ['lina', 7], ['omar', 7]]);
});

test('a keen player does not push others off, and a full list needs a better value', () => {
  const many = Array.from({ length: 60 }, (_, i) => ({ name: 'Sara', score: 1000 + i, at: i }));
  const others = Array.from({ length: 11 }, (_, i) => ({ name: `P${i}`, score: 100 + i, at: i }));
  const list = rank([...many, ...others]);
  assert.equal(list.length, 10);
  assert.equal(list.at(-1).score, 102);
  assert.ok(!fits(102, list) && fits(103, list) && fits(1, list.slice(1)));
});

test('what the device remembers for Daily is for one day', () => {
  assert.equal(readDone(doneText('daily', '2027-01-31', 800), 'daily', '2027-01-31'), 800);
  assert.equal(readDone(doneText('daily', '2027-01-31', 800), 'daily', '2027-02-01'), 0);
  assert.equal(readDone(doneText('relax', null, 7), 'relax'), 7);
  assert.equal(readDone(null, 'daily', '2027-01-31'), 0);
  assert.equal(readDone('1086', 'mayhem'), 1086); // as saved before there were three boards
});

test('the database rules know every board and the lowest level', () => {
  const rules = fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8');
  const known = new RegExp(`^${rules.match(/return board\.matches\('(.*)'\)/)[1]}$`);
  ['mayhem', 'relax', 'daily', 'paint'].forEach(mode => assert.match(collectionOf(boardOf(mode, '2027-01-31')), known));
  assert.doesNotMatch('leaderboard_other_s2', known);
  assert.ok(rules.includes(`score >= ${MIN_LEVEL} &&`));
});

test('Paintings began again with an empty list, and the other lists stay', () => {
  assert.deepEqual(['paint', 'mayhem', 'relax'].map(mode => collectionOf(boardOf(mode))), ['leaderboard_paint-rooms_s3', 'leaderboard_mayhem-5_s2', 'leaderboard_relax-level_s2']);
  assert.deepEqual(['paint', 'mayhem', 'relax'].map(mode => doneKey(mode)), ['seasonBest_paint-rooms_s3', 'seasonBest_mayhem-5_s2', 'seasonBest_relax-level_s2']);
});
