// The notes about finished pictures: what is in them, and that the database takes them.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { current, seeded, withSeed } = require('./load');

const game = current();
const { isFinished, newPaintings, nextOf, pictureOf } = require('../src/paintings.js');
const { THEMES, goalOf } = require('../src/themes.js');
const { report } = require('../tools/frames-report.js');
const rules = fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8');

test('each finished picture gives one result with its own moves, also the last of a room', () => {
  const r = seeded(4);
  withSeed(1, () => {
    let s = game.createInitialState('paint', 5, null);
    const play = () => {
      let moves = 0;
      const { n } = s.painting;
      const size = pictureOf(s.painting, n).areas.reduce((t, a) => t + a.need, 0);
      while (!isFinished(s.painting)) {
        assert.ok(!s.result);
        s = game.gameReducer(s, r() < 0.3 ? { type: 'ROW_SLIDE', player: 0, dir: 'left' } : { type: 'COL_SLIDE', player: 0, col: Math.floor(r() * 5), dir: r() < 0.5 ? 'up' : 'down' });
        moves++;
      }
      return { n, size, moves };
    };
    for (let i = 0; i < 6; i++) {
      const { n, size, moves } = play();
      assert.deepEqual(s.result, { theme: 'sea', place: n - 1, size, moves, again: false });
      s = game.gameReducer(s, { type: 'PAINT', n: nextOf(s.painting) });
      assert.equal(s.result, null);
    }
    assert.equal(s.painting.room, 2);
    s = game.gameReducer(s, { type: 'PAINT', n: 2 });
    const { size, moves } = play();
    assert.deepEqual(s.result, { theme: 'sea', place: 1, size, moves, again: true });
  });
});

test('the database rules know every theme, and the size of every picture', () => {
  const known = new RegExp(`^${rules.match(/d\.theme\.matches\('(.*?)'\)/)[1]}$`);
  const [, least, most] = rules.match(/d\.size >= (\d+) && d\.size <= (\d+)/).map(Number);
  THEMES.forEach(({ id }) => {
    assert.match(id, known);
    for (const room of [1, 40]) for (let place = 0; place < 6; place++) {
      const themes = Array(room).fill('sea').with(-1, id);
      const size = pictureOf({ ...newPaintings(), room, themes }, (room - 1) * 6 + place + 1).areas.reduce((t, a) => t + a.need, 0);
      assert.ok(size >= least && size <= most, `${id} ${place}: ${size}`);
    }
  });
});

test('the report counts first tries only, and finds the limits that fit', () => {
  const [gold, silver] = goalOf(200);
  const of = (moves, again = false) => ({ theme: 'sea', place: 0, size: 200, moves, again });
  const list = [gold, gold, silver, silver, silver * 2, silver * 2, silver * 2, silver * 2].map(m => of(m));
  const { first, again, now, times } = report([...list, of(1, true)]);
  assert.deepEqual([first, again, now], [8, 1, [0.25, 0.5]]);
  assert.deepEqual(times, [1, 2]);
  assert.equal(report([]).first, 0);
});
