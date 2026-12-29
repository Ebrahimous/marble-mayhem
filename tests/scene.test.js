// The moving marbles: nothing may jump, and everything must end in its cell,
// however swipes, drags and chains interrupt each other.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { current, seeded, withSeed } = require('./load');

const game = current();
const src = file => require(path.join(__dirname, '../src', file));
const { buildFrames, stepEvent, SLIDE_MS } = src('playback.js');
const { Scene } = src('board/scene.js');
const { drawLook, rowLabel } = src('board/looks.js');
const { grid, mix } = src('look.js');
const { roll } = src('board/roll.js');
const { COLS, ROWS } = src('constants.js');

/** Where each marble is seen, and how it is turned. */
function seen(scene, now) {
  const at = new Map();
  scene.balls.forEach((b, id) => {
    const [x, y] = scene.offset(b, now);
    at.set(id, { x: b.col + x, y: b.row + y, m: roll(b.m, x, y) });
  });
  return at;
}
const round = (v, n) => Math.abs(v - n * Math.round(v / n)); // the edges are joined
function assertNoJump(before, after) {
  after.forEach((b, id) => {
    const a = before.get(id);
    const out = y => y <= -1 || y >= ROWS; // not on the screen: it may change edges unseen
    if (!a || (out(a.y) && out(b.y))) return;
    assert.ok(round(a.x - b.x, COLS) < 1e-6 && round(a.y - b.y, ROWS) < 1e-6, `marble ${id} jumped from ${a.x},${a.y} to ${b.x},${b.y}`);
    a.m.forEach((v, i) => assert.ok(Math.abs(v - b.m[i]) < 1e-6, `marble ${id} turned suddenly`));
  });
}
function assertSettled(scene, board, now) {
  assert.equal(scene.busy(now) && !scene.ticking && scene.steps < 6, false, 'it should be still');
  const list = scene.marbles(now);
  assert.equal(list.length, 45);
  const ids = new Map(list.map(q => [q.id, q]));
  board.forEach((cells, row) => cells.forEach((ball, col) => {
    const q = ids.get(ball.id);
    assert.deepEqual([q.x, q.y, q.s], [col + 0.5, row + 0.5, 1]);
  }));
}
// Accepts every drawing call and checks its numbers.
const paper = () => {
  const check = (...v) => v.forEach(n => typeof n === 'number' && assert.ok(Number.isFinite(n), `bad number ${v}`));
  return { rect: check, circle: check, paint: check, line: check, shadow: check, arc: check, marbles: l => l.forEach(q => { check(q.x, q.y, q.r, ...q.m); assert.ok(q.c >= 0 && q.c < 6); }) };
};

const action = ({ row, col, forward }) => (row ? { type: 'ROW_SLIDE', player: 0, dir: forward ? 'right' : 'left' }
  : { type: 'COL_SLIDE', player: 0, col, dir: forward ? 'down' : 'up' });
/** Usually a move that matches, if there is one. */
function choose(state, rand) {
  const all = [true, false].flatMap(forward => [{ row: true, forward }, ...[0, 1, 2, 3, 4].map(col => ({ row: false, col, forward }))])
    .sort(() => rand() - 0.5);
  const row = m => (m.row ? game.engine[m.forward ? 'slideMainRowRight' : 'slideMainRowLeft'](state.boards[0])
    : game.engine[m.forward ? 'slideColumnDownWrap' : 'slideColumnUpWrap'](state.boards[0], m.col).board)[4];
  return all.find((m) => { const t = row(m).map(b => b.type); return [0, 1, 2].some(i => t[i] === t[i + 1] && t[i] === t[i + 2]); }) ?? all[0];
}

for (const mode of ['relax', 'mayhem']) {
  test(`${mode}: marbles never jump, and always end in their cells`, (t) => {
    let cuts = 0; let drags = 0; let bursts = 0; let labels = 0; let held3 = 0; let effects = 0; let booms = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const rand = seeded(seed * 77);
      withSeed(seed, () => {
        const scene = new Scene(seed % 5 === 0);
        const L = grid(390, 844, 47, 34);
        const g = paper();
        let state = game.createInitialState(mode, seed % 2 ? 5 : 6);
        let now = 1000;
        let late = null;
        const draw = () => { scene.tidy(now); drawLook(seed % 2 ? 'spill' : 'big', g, L, scene, now, { style: 'shape', help: false, ring: 0.5 }); if (rowLabel(L, scene, now)) labels++;
          const drawn = scene.marbles(now); // a marble on its way in is never drawn twice
          assert.ok(drawn.every((q, i) => !(scene.balls.get(q.id).enters > now) || drawn.findIndex(o => o.id === q.id) === i), 'ghost marble'); };
        const show = (view) => {
          const before = seen(scene, now);
          scene.show(view, now);
          assertNoJump(before, seen(scene, now));
          scene.setPowerUps(state.powerUps, now);
          draw();
        };
        scene.show({ board: state.boards[0], move: null, kind: 'slide', ms: SLIDE_MS, event: null }, now);
        for (let i = 0; i < 50; i++) {
          const { row, col, forward } = choose(state, rand);
          if (rand() < 0.6) { // with a finger
            drags++;
            const line = row ? ['row', 4] : ['col', col];
            const start = seen(scene, now);
            scene.dragTo(...line, 0);
            assertNoJump(start, seen(scene, now));
            if (late) { // the finger has moved before the final board arrives
              now += 5;
              scene.dragTo(...line, 0.3);
              held3++;
              show({ ...late, kind: 'catch', ms: 90 });
              late = null;
            }
            for (let k = 1; k < 6; k++) { now += 16; scene.dragTo(...line, (forward ? 1 : -1) * k * 0.17); draw(); }
            const held = seen(scene, now);
            scene.release(now);
            assertNoJump(held, seen(scene, now));
          }
          if (rand() < 0.1) { now += 400; continue; } // let go without a move
          if (mode === 'mayhem') { // plenty of power-ups, and a timed bomb that goes off now and then
            state = game.gameReducer(state, { type: 'SPAWN_POWERUP' });
            const old = state;
            state = game.gameReducer({ ...state, timeLeft: 60 }, { type: 'TICK' });
            if (state.boom !== old.boom) { booms++; scene.boom(state.boom, now); }
            scene.setFrozen(state.freezeLeft > 0, now);
          }
          late = null; // it belonged to the move before
          state = game.gameReducer(state, action({ row, col, forward }));
          const { playback } = state;
          const frames = buildFrames(playback);
          if (!frames.length) show({ board: state.boards[0], move: playback, kind: 'slide', ms: SLIDE_MS, event: null });
          const start = now;
          let event = null;
          for (let f = 0; f < frames.length; f++) {
            const frame = frames[f];
            while (now + 23 < start + frame.at) { now += 23; draw(); }
            now = start + frame.at;
            if (frame.event) { event = stepEvent([frame.event], frame.event.n); bursts += event.burst ? 1 : 0; effects += event.effects.length; }
            show({ board: frame.board ?? state.boards[0], move: playback, kind: f ? 'fall' : 'slide', ms: frame.moveMs, event });
            if (rand() < 0.15) { // the next swipe comes at once; the last boards are never shown
              cuts++;
              now += rand() * 100;
              const end = { board: state.boards[0], move: playback, kind: 'catch', ms: 90, event };
              if (rand() < 0.4) show(end); else if (rand() < 0.7) late = end;
              break;
            }
          }
          if (rand() < 0.04) { // the combo runs out
            now += 600;
            scene.show({ board: state.boards[0], move: playback, kind: 'fall', ms: 90, event }, now);
            now += 700;
            assertSettled(scene, state.boards[0], now);
            state = game.gameReducer(state, { type: 'COMBO_END', match: state.lastMatch?.id });
            scene.endCombo(now); draw(); now += 300; draw(); now += 500; draw();
          }
        }
        now += 2000;
        scene.show({ board: state.boards[0], move: state.playback, kind: 'fall', ms: 90, event: null }, now);
        now += 2000;
        draw();
        assertSettled(scene, state.boards[0], now);
      });
    }
    t.diagnostic(JSON.stringify({ cuts, drags, bursts, labels, 'boards changed under a finger': held3, effects, booms }));
    assert.ok(cuts > 50 && drags > 1000 && bursts > 5 && labels > 50 && (mode === 'relax' || (effects > 100 && booms > 5)));
  });
}

test('one layout: everything fits at every screen size in the style guide', () => {
  const want = { '390x844': [71, 135, 47, 34], '360x640': [57, 76, 0, 0], '443x647': [57, 81, 0, 0], '657x816': [76, 79, 0, 0], '1280x800': [74, 81, 0, 0] };
  for (const [size, [p, y, top, bottom]] of Object.entries(want)) {
    const [w, h] = size.split('x').map(Number);
    const L = grid(w, h, top, bottom);
    assert.deepEqual([L.p, L.y], [p, y], size);
    assert.ok(L.buttons + 44 <= h && L.buttons >= L.y + 9 * L.p, size);
  }
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
});

test('a blast never makes a marble jump, with or without a finger, and shakes on time', () => {
  const state = withSeed(4, () => game.createInitialState('mayhem', 5));
  const board = state.boards[0];
  const scene = new Scene(false);
  scene.show({ board, move: null, kind: 'slide', ms: SLIDE_MS, event: null }, 0);
  const event = {
    id: 1, k: 1, matches: [], effects: [{ type: 'bomb', row: 4, col: 2, at: 150, cells: [] }], waits: {}, made: [],
  };
  scene.show({ board, move: null, kind: 'fall', ms: 90, event }, 1000);
  scene.boom({ ball: board[2][3].id, row: 8, col: 0 }, 1500);
  assert.deepEqual([scene.effects.at(-1).row, scene.effects.at(-1).col], [2, 3], 'from where its marble is shown');
  let last = null;
  let most = 0;
  for (let now = 1000; now < 2300; now += 4) {
    if (now === 1240 || now === 1580) scene.dragTo('col', 1, 0);
    if (now === 1300 || now === 1620) scene.release(now);
    const drawn = new Map(scene.marbles(now).map(m => [m.id, m]));
    last?.forEach((was, id) => {
      const m = drawn.get(id);
      const step = Math.hypot(m.x - was.x, m.y - was.y);
      most = Math.max(most, Math.hypot(m.x - Math.floor(m.x) - 0.5, m.y - Math.floor(m.y) - 0.5));
      assert.ok(step < 0.03, `jumped ${step} at ${now}`);
    });
    last = drawn;
  }
  assert.ok(most > 0.1, 'the marbles are pushed');
  const calm = new Scene(false);
  calm.shake = { t: 1150, by: 6 };
  for (let now = 1000; now < 1150; now += 5) assert.equal(calm.shaking(now), 0, 'not before the bomb goes off');
  for (let now = 1150; now < 1500; now += 5) assert.ok(Math.abs(calm.shaking(now)) <= 6);
});
