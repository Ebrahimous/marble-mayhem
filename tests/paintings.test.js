// Paintings: what is cleared becomes paint, nothing is ever lost, and there is always another picture.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { current, seeded, withSeed } = require('./load');

const game = current();
const {
  JAR, filledOf, inRoom, isFinished, isLessPainted, isPainted, leftOf, newPaintings, nextOf, paintedOf, paintingsSave, percentOf, pictureOf, openOf, frameOf, frameFor, countFrames, themeAt, pour, readPaintings, totalPainted,
} = require(path.join(__dirname, '../src/paintings.js'));
const { GOLD, pictureAt } = require(path.join(__dirname, '../src/pictures.js'));
const { colourOf } = require(path.join(__dirname, '../src/look.js'));

const OLD = { from: 99, themes: [], moves: {}, frames: {} }; // a player from before the themes, in the old rooms
const sum = list => list.reduce((a, b) => a + b, 0);
const start = save => game.createInitialState('paint', 5, save);
const moveOf = r => (r() < 0.3 ? { type: 'ROW_SLIDE', player: 0, dir: r() < 0.5 ? 'left' : 'right' }
  : { type: 'COL_SLIDE', player: 0, col: Math.floor(r() * 5), dir: r() < 0.5 ? 'up' : 'down' });
const again = s => start(readPaintings(JSON.stringify(paintingsSave(s))));

test('the finished pictures, the newest first', () => {
  assert.deepEqual(paintedOf(newPaintings()), []);
  const full = n => pictureAt(n).areas.map(a => a.need);
  const painting = { ...OLD, room: 2, n: 7, areas: { 7: full(7).map(() => 1), 9: full(9) }, jar: 0 };
  assert.deepEqual(paintedOf(painting), [9, 6, 5, 4, 3, 2, 1]);
  assert.equal(paintedOf(painting).length, totalPainted(painting));
});

test('a long game: every marble becomes paint, and pictures and rooms follow each other', () => {
  const r = seeded(4);
  let s = withSeed(1, () => start());
  let jars = 0;
  let wonderful = 0;
  withSeed(2, () => {
    for (let i = 0; i < 60000 && s.painting.room < 3; i++) {
      const was = s;
      s = game.gameReducer(s, moveOf(r));
      const { steps } = s.playback;
      const before = filledOf(was.painting, was.painting.n);
      const after = filledOf(s.painting, was.painting.n);
      after.forEach((v, a) => assert.ok(v >= before[a] && v <= pictureOf(was.painting, was.painting.n).areas[a].need));
      const drops = steps.flatMap(step => step.paint.drops);
      assert.equal(sum(after) - sum(before), drops.filter(d => d.area >= 0).length);
      const filled = was.painting.jar + drops.filter(d => d.area < 0).length;
      assert.ok(s.painting.jar === filled || s.painting.jar === filled - JAR);
      assert.equal(s.painting.mix.length, s.painting.jar);
      if (s.painting.jar !== filled) jars++;
      wonderful += drops.filter(d => d.c === GOLD).length;
      assert.ok(totalPainted(s.painting) >= totalPainted(was.painting));
      if (isFinished(s.painting)) {
        assert.equal(game.gameReducer(s, { type: 'ROW_SLIDE', player: 0, dir: 'left' }), s, 'a finished picture takes no moves');
        const n = nextOf(s.painting);
        s = game.gameReducer(s, { type: 'PAINT', n });
        assert.equal(s.painting.n, n);
        assert.equal(isFinished(s.painting), false);
        assert.equal(s.combos[0], 0);
      }
    }
  });
  assert.equal(s.painting.room, 3);
  assert.equal(totalPainted(s.painting), 12 + inRoom(3).filter(n => isPainted(s.painting, n)).length);
  assert.ok(jars > 10);
  assert.equal(wonderful, 24, 'the gold leaf of two masterpieces');
});

test('the colour bomb of the jar is of the colour that is needed most, outside the match row, and works', () => {
  let seen = 0;
  for (let n = 1; n <= 60; n++) withSeed(n, () => {
    const r = seeded(n);
    let s = start({ ...newPaintings(), ...OLD, jar: JAR - 1, mix: Array(JAR - 1).fill(0), areas: { 1: pictureAt(1).areas.map(a => (a.c === 2 ? 0 : a.need)) } });
    while (s.painting.jar >= JAR - 1 && !isFinished(s.painting)) s = game.gameReducer(s, moveOf(r));
    const made = Object.entries(s.powerUps).filter(([id, p]) => p.type === 'colorbomb' && !s.playback.steps.some(step => String(step.made) === id));
    made.forEach(([id, p]) => {
      const row = s.boards[0].findIndex(cells => cells.some(b => String(b.id) === id));
      assert.notEqual(row, 4);
      assert.equal(p.targetColor, s.boards[0][row].find(b => String(b.id) === id).type);
      if (s.boards[0].some((cells, at) => at !== 4 && cells.some(b => b.type === 'green' && !s.powerUps[b.id]))) assert.equal(p.targetColor, 'green');
      seen++;
    });
  });
  assert.ok(seen > 30);
});

test('a burst gives a third of its board, and a wild marble counts as the colour of its match', () => {
  const ball = (type, i, by) => ({ id: i, type, row: 0, col: 0, by });
  const step = { burst: 1, combo: 8, match: { size: 3, type: 'red' }, cleared: [
    ball('red', 0, -1), ball('wild', 1, -1), ball('red', 2, -1), ...Array.from({ length: 30 }, (_, i) => ball('blue', i + 3, -2))] };
  const { steps: [{ paint }] } = pour({ ...newPaintings(), ...OLD }, [step]);
  const of = c => paint.drops.filter(d => d.c === c).length;
  assert.deepEqual([of(colourOf('red')), of(colourOf('blue'))], [3, 10]);
});

test('a break loses nothing', () => {
  let s = withSeed(3, () => start());
  const r = seeded(8);
  const marbles = one => one.boards[0].map(cells => cells.map(b => [b.type, one.powerUps[b.id]?.type]));
  withSeed(5, () => { for (let i = 0; i < 400; i++) {
    s = game.gameReducer(s, moveOf(r));
    if (isFinished(s.painting)) s = game.gameReducer(s, { type: 'PAINT', n: nextOf(s.painting) });
    const back = again(s);
    assert.deepEqual(back.painting, s.painting);
    assert.deepEqual(marbles(back), marbles(s));
  } });
});

test('pictures can be started in any order, but only in the open room', () => {
  let s = withSeed(3, () => start());
  s = game.gameReducer(s, { type: 'PAINT', n: 5 });
  assert.equal(s.painting.n, 5);
  assert.equal(game.gameReducer(s, { type: 'PAINT', n: 7 }).painting.n, 5);
  assert.equal(again({ ...s, painting: { ...s.painting, areas: { 5: pictureOf(s.painting, 5).areas.map(a => a.need) } } }).painting.n, 1, 'closed on a finished picture: the next one');
  assert.equal(percentOf(s.painting, 5), '1%');
});

test('a damaged save keeps what it can, and another tab cannot undo progress', () => {
  [null, '', '{', '{}', '{"room":0}', '[]'].forEach(text => assert.equal(readPaintings(text), null));
  const odd = readPaintings(JSON.stringify({ room: 4, n: 2, jar: -3, from: 5, areas: { 19: [1], 20: 'x', 21: pictureAt(21).areas.map(() => 999) }, board: [[]], powerUps: [] }));
  assert.deepEqual([odd.room, odd.n, odd.jar, Object.keys(odd.areas), odd.board], [4, 19, 0, ['21'], undefined]);
  assert.equal(totalPainted(start(odd).painting), 19);
  assert.equal(leftOf(odd, 0), pictureAt(19).areas.filter(a => a.c === 0).reduce((t, a) => t + a.need, 0));
  const less = { ...OLD, from: 3, room: 2, n: 7, jar: 0, areas: {} };
  const more = { ...less, areas: { 7: [1, ...pictureAt(7).areas.slice(1).map(() => 0)] } };
  assert.equal(isLessPainted(less, JSON.stringify(more)), true);
  assert.equal(isLessPainted(more, JSON.stringify(less)), false);
  assert.equal(isLessPainted({ ...less, room: 3 }, JSON.stringify(more)), false);
  assert.equal(isLessPainted(less, null), false);
});

test('the jar keeps its colours, and a save from before it had colours still opens', () => {
  const save = { room: 1, n: 1, areas: {}, jar: 3 };
  const mixOf = more => readPaintings(JSON.stringify({ ...save, ...more })).mix;
  assert.deepEqual(mixOf({ mix: [4, 4, 2] }), [4, 4, 2]);
  assert.equal(mixOf({}).length, 3);
  assert.equal(mixOf({ mix: [9, 'x'] }).length, 3);
});

test('in layers, three colours are open at a time, and an open area stays open until it is full', () => {
  let s = withSeed(6, () => start());
  const r = seeded(3);
  withSeed(7, () => {
    for (let i = 0; i < 60000 && s.painting.room < 3; i++) {
      const { painting } = s;
      const picture = pictureOf(painting, painting.n);
      const filled = filledOf(painting, painting.n);
      const open = openOf(picture, filled);
      const colours = open.map(a => picture.areas[a].c).filter(c => c !== GOLD);
      assert.equal(new Set(colours).size, colours.length);
      const left = new Set(picture.areas.filter((a, k) => a.c !== GOLD && filled[k] < a.need).map(a => a.c)).size;
      assert.equal(colours.length, Math.min(3, left));
      s = game.gameReducer(s, moveOf(r));
      const after = filledOf(s.painting, painting.n);
      if (s.painting.room === painting.room) open.forEach(a => assert.ok(after[a] >= picture.areas[a].need || openOf(picture, after).includes(a)));
      if (isFinished(s.painting)) s = game.gameReducer(s, { type: 'PAINT', n: nextOf(s.painting) });
    }
  });
  assert.equal(s.painting.room, 3);
  assert.equal(s.painting.themes.length, 3);
  assert.equal(new Set(s.painting.themes).size, 3, 'every room has its own theme');
});

test('few moves earn a gold frame, some more a silver one, and it is kept for ever', () => {
  const play = (moves) => {
    const base = newPaintings();
    const { areas, goal } = pictureOf(base, 1);
    const painting = { ...base, moves: { 1: moves(goal) }, areas: { 1: areas.map((a, i) => a.need - (i === 0 ? 1 : 0)) } };
    const ball = type => ({ id: 1, type, row: 0, col: 0, by: -1 });
    const type = ['red', 'blue', 'green', 'amber', 'purple'].find(one => colourOf(one) === areas[0].c);
    return pour(painting, [{ burst: 0, combo: 1, match: { size: 3, type }, cleared: [ball(type)] }]).painting;
  };
  assert.equal(frameOf(play(goal => goal[0]), 1), 2);
  assert.equal(frameOf(play(goal => goal[0] + 1), 1), 1);
  assert.equal(frameOf(play(goal => goal[1]), 1), 1);
  const late = play(goal => goal[1] + 1);
  assert.equal(isPainted(late, 1), true, 'nobody loses');
  assert.equal(frameOf(late, 1), 0);
  assert.deepEqual(readPaintings(JSON.stringify(play(goal => goal[0]))).frames, { 1: 2 });
});

test('every move counts for the frame, also one without a match', () => {
  let s = withSeed(3, () => start());
  const { left } = frameFor(s.painting, 1);
  withSeed(4, () => { for (let i = 0; i < 9; i++) s = game.gameReducer(s, { type: 'ROW_SLIDE', player: 0, dir: 'left' }); });
  assert.equal(frameFor(s.painting, 1).left, left - 9);
});

test('a player from before the themes keeps the old rooms, and the next one has a theme', () => {
  const full = n => pictureAt(n).areas.map(a => a.need);
  const old = { room: 2, n: 8, jar: 1, mix: [3], areas: { 7: full(7), 8: full(8).map(() => 1) } };
  const here = readPaintings(JSON.stringify(old));
  assert.deepEqual([here.from, here.themes, here.n], [3, [], 8]);
  for (let n = 1; n <= 12; n++) assert.equal(pictureOf(here, n), pictureAt(n), 'the same picture as it was');
  assert.deepEqual(here.areas, old.areas);
  assert.deepEqual([frameOf(here, 1), frameOf(here, 7)], [2, 0], 'old rooms keep their gold');
  const next = readPaintings(JSON.stringify({ ...old, areas: Object.fromEntries(inRoom(2).map(n => [n, full(n)])) }));
  assert.deepEqual([next.room, next.n, next.themes], [3, 13, ['sea']]);
  assert.equal(themeAt(next, 3).id, 'sea');
  assert.equal(themeAt(next, 2), undefined);
  const fresh = readPaintings(JSON.stringify({ ...old, n: 7, areas: {} }));
  assert.deepEqual([fresh.from, fresh.themes], [2, ['sea']], 'a room without any paint gets its theme at once');
  const odd = readPaintings(JSON.stringify({ ...next, themes: ['nonsense'], moves: { 13: -4, x: 1 }, frames: { 13: 9 } }));
  assert.deepEqual([odd.themes, odd.moves, odd.frames], [['sea'], {}, {}]);
});

test('the counted frames are the ones on the walls', () => {
  const count = (painting, frame) => paintedOf(painting).filter(n => frameOf(painting, n) === frame).length;
  const themed = { ...newPaintings(), room: 3, n: 13, themes: ['sea', 'space', 'market'], frames: { 1: 2, 2: 1, 5: 2, 9: 1, 12: 1 } };
  const mixed = { ...themed, from: 2, frames: { 7: 2, 9: 1 } };
  for (const painting of [newPaintings(), themed, mixed]) {
    assert.deepEqual(countFrames(painting), { gold: count(painting, 2), silver: count(painting, 1) });
  }
  assert.deepEqual(countFrames(mixed), { gold: 7, silver: 1 });
});
