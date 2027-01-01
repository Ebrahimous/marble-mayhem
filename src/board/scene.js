/**
 * scene.js: where every marble is at any moment, and what has just happened.
 * It is told about boards, drags and matches; looks.js draws what it answers.
 * The rules live elsewhere: nothing here can change a game.
 *
 * Each marble has a cell and an offset from it that runs down to 0. A swipe, a
 * fall and a finger all change that one offset, so they can never disagree.
 */
import { COLS, ROWS, MAIN_ROW } from '../constants';
import { BURST_EVERY } from '../combo';
import { SLIDE_MS, POP_MS, DROP_STEP } from '../playback';
import { colourOf } from '../look';
import { roll, unroll, pose, random, RADIUS } from './roll';

export const clamp  = v => (v < 0 ? 0 : v > 1 ? 1 : v);
export const out3   = u => 1 - (1 - clamp(u)) ** 3;
export const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };

const EASE = {
  slide: out3,                          // the swipe
  catch: out3,                          // hurrying to the final board
  fall:  u => (u >= 1 ? 1 : u ** 1.7),  // starts slowly
};
export { POP_MS };
const TURN_MS = 280;                     // a marble turning into a power-up
export const MARK = { lightning: 1, freeze: 2, bomb: 3, tbomb: 4, multiplier: 5, colorbomb: 6, wild: 7 };
export const SPLASH_MS = 620;            // the longest effect of a single match
export const EFFECT_MS = 900;            // the longest effect of a power-up
export const ALARM_MS = 900;             // a timed bomb arrives: rings close in on it
export const TICK_MS = 380;              // and it jumps at each second
const MADE_MS = 200;                     // a marble that becomes a power-up comes back when the points have faded

/** How long a combo of 25, 50 or 100 is celebrated. */
export const HONOUR_MS = { 1: 1200, 2: 1600, 3: 2400 };

export class Scene {
  constructor(still = false) {
    this.still = still;                  // the player asked for less motion
    this.effects = [];                   // power-ups that are going off
    this.frozen = false;
    this.frozeAt = -1e9;
    this.stopped = false;                // paused or over: nothing pulses
    this.rand = random(7);
    this.reset();
  }

  reset() {
    this.balls = new Map();
    this.started = false;                // the first board stands still at once
    this.pops = [];
    this.drag = null;
    this.move = null;
    this.eventId = this.eventId ?? 0;
    this.splashes = [];                  // bombs
    this.shake = null;
    this.until = 0;                      // something moves until this moment
    this.turns = 0;                      // matches so far, to turn the big marble
    this.colour = 1;                     // of the last match
    this.before = 1;                     // and of the one before it
    this.clearCombo();
  }

  clearCombo() {
    this.run = [];                       // matches since the last burst
    this.burst = null;                   // the last burst: { t, c, k, run, pay }
    this.honour = null;                  // the combo being celebrated: { t, combo, size, next (the match after it) }
    this.over = 0;                       // when the combo ended
  }

  // ── Where a marble is ──────────────────────────────────────────────────────

  offset(b, now) {
    const left = b.ms > 0 ? 1 - EASE[b.ease](clamp((now - b.t) / b.ms)) : 0;
    let x = b.x * left;
    let y = b.y * left;
    if (this.held(b)) {
      if (this.drag.axis === 'row') x += this.drag.by; else y += this.drag.by;
    }
    return [x, y];
  }

  /** Is this marble in the line under the finger? */
  held(b) { return !!this.drag && (this.drag.axis === 'row' ? b.row : b.col) === this.drag.index; }

  /** Put a marble in a cell `dx, dy` away without a jump: it travels the rest. */
  send(b, row, col, dx, dy, now, ms, ease) {
    const [ox, oy] = this.offset(b, now);
    const m = roll(b.m, ox, oy);
    b.m = unroll(m, ox - dx, oy - dy);
    b.row = row;
    b.col = col;
    // The finger's own part is added while it is down, so it is not kept here.
    const by = this.held(b) ? this.drag.by : 0;
    b.x = ox - dx - (by && this.drag.axis === 'row' ? by : 0);
    b.y = oy - dy - (by && this.drag.axis === 'col' ? by : 0);
    b.t = now;
    b.ms = ms;
    b.ease = ease;
    b.loops = ease === 'slide';          // only a swipe goes round the edge
    if (b.enters > now) b.enters = now + ms;
    this.stir(now + ms);
  }

  stir(until) { this.until = Math.max(this.until, until); }

  // ── What the game tells it ─────────────────────────────────────────────────

  /**
   * Show a board.
   *   move  : the move it belongs to (state.playback)
   *   kind  : 'slide', 'fall' or 'catch'; ms: how long marbles take
   *   event : the newest step to have popped (see stepEvent in playback.js)
   * Returns the edges that new marbles came in from: 'top', 'bottom' or both.
   */
  show({ board, move, kind, ms, event }, now) {
    this.edges = new Set();
    // A new move came before the last one had finished: start from its end.
    if (move && move !== this.move && this.balls.size && move.base !== this.board) {
      this.place(move.base, 'catch', 90, null, now);
    }
    const fresh = event && event.id > this.eventId ? event : null;
    if (fresh) this.eventId = fresh.id;
    fresh?.made?.forEach((id) => { const b = this.balls.get(id); if (b) { b.made = now; b.wasC = b.c; } });
    const newMove = move !== this.move;
    this.move = move;
    this.place(board, newMove || kind !== 'slide' ? kind : 'fall', ms, fresh, now);
    this.board = board;
    if (fresh) this.celebrate(fresh, now);
    return [...this.edges];
  }

  place(board, kind, ms, event, now) {
    const seen = new Set();
    const entering = {};                 // new marbles in one column come in one behind the other
    const sideOf = (ball, row) => ((ball.spawnSide ? ball.spawnSide === 'bottom' : row > MAIN_ROW) ? 1 : -1);
    let same = 0;
    let drops = false;                   // the new board after a burst
    board.forEach((cells, row) => cells.forEach((ball, col) => {
      if (!ball) return;
      seen.add(ball.id);
      if (this.balls.has(ball.id)) { same++; return; }
      if (ball.drop) drops = true;
      const side = sideOf(ball, row);
      entering[side + col * 10] = (entering[side + col * 10] ?? 0) + 1;
    }));
    if (seen.size && same === 0 && !drops) { // a new game
      this.balls.clear();
      this.pops = [];
      this.splashes = [];
      this.effects = [];
      this.shake = null;
      this.clearCombo();
      this.started = false;
    }
    const first = !this.started;
    if (seen.size) this.started = true;

    this.balls.forEach((b, id) => {
      if (seen.has(id)) return;
      this.balls.delete(id);
      const [x, y] = this.offset(b, now);
      const k = event?.k ?? 1;
      const blown = event?.waits?.[id];
      const five = event?.matches.some(m => m.size === 5) && b.row === MAIN_ROW && !this.still;
      this.pops.push({
        ...b, m: roll(b.m, x, y), px: b.col + x + 0.5, py: b.row + y + 0.5, at: now,
        wait: blown != null ? blown * k : five ? 25 * k * Math.abs(b.col - 2) : 0,
        len: (five && blown == null ? 40 : POP_MS) * k,
        match: b.row === MAIN_ROW && !!event?.matches.length && blown == null, // not hit by a power-up
        bead: this.beadColour(b, event),
      });
      this.stir(now + 320 + (blown ?? 0));
    });

    board.forEach((cells, row) => cells.forEach((ball, col) => {
      if (!ball) return;
      let b = this.balls.get(ball.id);
      if (!b) {
        const side = sideOf(ball, row);
        // Column after column, unless the player is already making the next move.
        const t = now + (ball.drop && kind === 'fall' ? ms * DROP_STEP * col : 0);
        const from = side * Math.max(entering[side + col * 10], side > 0 ? ROWS - row : row + 1);
        b = { id: ball.id, type: ball.type, c: colourOf(ball.type), row, col, x: 0, y: first ? 0 : from, t, ms: first ? 0 : ms, ease: kind, m: pose(this.rand), u: 0, isNew: !first, enters: first ? 0 : t + ms };
        this.balls.set(ball.id, b);
        if (!first) { this.stir(t + ms); this.edges.add(side > 0 ? 'bottom' : 'top'); }
      } else {
        let dx = col - b.col;
        let dy = row - b.row;
        // Only a swipe goes round the edge, always by one cell.
        if (kind === 'slide') {
          if (Math.abs(dy) === ROWS - 1) {
            dy = -Math.sign(dy);
            // Still outside, waiting to come in: it comes in at the other edge instead.
            const y = b.row + this.offset(b, now)[1];
            if (b.enters > now && (y <= -1 || y >= ROWS)) Object.assign(b, { row: row - dy, x: 0, y: 0, ms: 0 });
            else b.enters = 0;
          }
          if (Math.abs(dx) === COLS - 1) dx = -Math.sign(dx);
        }
        if (dx || dy) this.send(b, row, col, dx, dy, now, ms, kind);
      }
      if (ball.type !== 'wild') { b.type = ball.type; b.c = colourOf(ball.type); }
      b.wild = ball.type === 'wild';
    }));
  }

  /** A wild marble goes into the big one in the colour it was matched as. */
  beadColour(b, event) {
    const m = b.wild && event?.matches.find(e => Math.abs(b.col + 0.5 - e.middle) < e.size / 2);
    return m ? colourOf(m.type) : b.c;
  }

  /** Which marbles are power-ups: { id: { type, timer } }. */
  setPowerUps(powerUps, now) {
    this.balls.forEach((b) => {
      const pu = powerUps?.[b.id];
      const u = b.wild ? MARK.wild : MARK[pu?.type] ?? 0;
      const second = b.n;
      b.n = pu?.timer ?? 0;
      if (u === MARK.tbomb && b.u === u && b.n < second) { b.tick = now; this.stir(now + TICK_MS); }
      const isNew = b.isNew;
      b.isNew = false;
      if (isNew && u) { b.u = u; return; } // it falls in as one
      if (u === b.u) return;
      b.was = b.u;
      b.u = u;
      b.turn = now;
      this.stir(b.turn + 350);
      if (u === MARK.tbomb) { b.alarm = now; this.stir(now + ALARM_MS); }
    });
  }

  celebrate(event, now) {
    if (this.over) this.clearCombo();
    event.matches.forEach((m) => {
      const match = { ...m, c: colourOf(m.type), t: now, k: event.k, only: event.matches.length === 1 };
      this.run.push(match);
      this.turns++;
      this.before = this.colour;
      this.colour = match.c;
      if (m.burst) {
        this.burst = { ...match, run: this.run };
        this.run = [];
        this.shake = { t: now, by: 5 };
      }
      this.stir(now + 950);
      if (this.honour && !this.honour.next) this.honour.next = now;
      if (m.honour) {
        this.honour = { t: now, combo: m.combo, size: m.honour, next: 0 };
        this.shake = { t: now, by: 4 + 2 * m.honour };
        this.stir(now + HONOUR_MS[m.honour]);
      }
    });
    event.effects.forEach((effect) => {
      const t = now + effect.at * event.k;
      const x = effect.col + 0.5;
      const y = effect.row + 0.5;
      this.effects.push({ ...effect, x, y, t, k: event.k, c: effect.target ? colourOf(effect.target) : this.colour });
      if (effect.type === 'bomb') {
        this.splashes.push({ t, size: 5, x, y, c: this.colour });
        this.shake = { t, by: 6 };
      }
      this.stir(t + EFFECT_MS);
    });
    this.splashes = this.splashes.filter(s => now - s.t < SPLASH_MS);
  }

  /** The clock stands still, or runs again. */
  setFrozen(frozen, now) {
    if (frozen === this.frozen) return;
    this.frozen = frozen;
    this.frozeAt = now;
    this.stir(now + 500);
  }

  /** A timed bomb went off. */
  boom({ ball, row, col }, now) {
    // While a chain plays, its marble may still be somewhere else on the screen.
    const shown = [...this.balls.values()].find(b => String(b.id) === String(ball));
    if (shown) ({ row, col } = shown);
    this.effects.push({ type: 'boom', row, col, x: col + 0.5, y: row + 0.5, t: now, k: 1, c: 0, cells: [] });
    this.jolt(now);
    this.stir(now + EFFECT_MS);
  }

  /** The combo ran out: what it built goes home. */
  endCombo(now) {
    if (!this.run.length && !this.burst) return;
    this.over = now;
    this.stir(now + 700);
  }

  jolt(now) { this.shake = { t: now, by: 8 }; this.stir(now + 240); }

  // ── The finger ─────────────────────────────────────────────────────────────

  dragTo(axis, index, by) { this.drag = { axis, index, by }; }

  /** Let go. If the game moved the line, show() has the marbles land in their new cells. */
  release(now) {
    if (!this.drag) return;
    const { axis, index } = this.drag;
    const line = [...this.balls.values()].filter(b => (axis === 'row' ? b.row : b.col) === index);
    const from = line.map(b => this.offset(b, now));
    this.drag = null;
    line.forEach((b, i) => {
      [b.x, b.y] = from[i];
      b.t = now;
      b.ms = SLIDE_MS;
      b.ease = 'slide';
      b.loops = true;
      if (b.enters > now) b.enters = now + SLIDE_MS;
    });
    this.stir(now + SLIDE_MS);
  }

  /** Forget what is over. Call before drawing. */
  tidy(now) {
    if (this.over && now - this.over >= 700) this.clearCombo();
    if (this.honour && now - this.honour.t >= HONOUR_MS[this.honour.size]) this.honour = null;
    if (this.splashes.length) this.splashes = this.splashes.filter(s => now - s.t < SPLASH_MS);
    if (this.effects.length) this.effects = this.effects.filter(e => now - e.t < EFFECT_MS);
  }

  // ── What the drawing asks ──────────────────────────────────────────────────

  /** Steps since the last burst, 0 to BURST_EVERY - 1. */
  get steps() { return this.run.length; }

  get last() { return this.run.at(-1) ?? this.burst; }

  busy(now) {
    return now < this.until || !!this.drag || (!this.still && !this.stopped
      && this.steps >= BURST_EVERY - 2 && !this.over);
  }

  /** Every marble to draw now, in cells: { x, y, s (size 0 to 1), c, m, u, n, turn }. */
  marbles(now) {
    const list = [];
    this.balls.forEach((b) => {
      const [ox, oy] = this.offset(b, now);
      const m = ox || oy ? roll(b.m, ox, oy) : b.m;
      const x = b.col + ox + 0.5;
      const y = b.row + oy + 0.5;
      let { u, c } = b;
      let turn = 1;
      let halo = null;
      if (b.turn != null) {
        const a = now - b.turn;
        if (a >= 350) b.turn = null;
        if (a < (this.still ? 0 : 80)) u = b.was;
        if (!this.still && a < TURN_MS) turn = a < 0 ? 1 : a < 80 ? 1 - a / 80 : a < 200 ? 1.12 * out3((a - 80) / 120) : 1.12 - 0.12 * (a - 200) / 80;
        if (!this.still && a >= 0 && a < 350 && b.u) halo = a / 350;
      }
      if (b.made != null) { // it pops with its match, then comes back as a power-up
        const a = now - b.made;
        if (a >= MADE_MS + 350) b.made = null;
        if (this.still) turn = 1;
        else if (a < 90) { turn = 1 - smooth(a / 90); u = 0; c = b.wasC; } else if (a < MADE_MS) turn = 0;
        else turn = a < MADE_MS + 140 ? 1.15 * out3((a - MADE_MS) / 140) : 1 + 0.15 * (1 - clamp((a - MADE_MS - 140) / 90));
        halo = !this.still && a >= MADE_MS && a < MADE_MS + 350 ? (a - MADE_MS) / 350 : null;
      }
      const [kx, ky] = this.kick(x, y, now);
      const add = (X, Y) => {
        // Never bigger than the distance to the edge, so nothing sticks out of the board.
        const s = clamp(Math.min(X, COLS - X, Y, ROWS - Y) / RADIUS) * Math.max(b.made != null ? 0 : 0.02, turn);
        if (s > 0.03) list.push({ id: b.id, x: X + kx, y: Y + ky, s, c, m, u, n: b.n, halo, tick: b.tick, alarm: b.alarm });
      };
      add(x, y);
      // Going round the edge, it leaves on one side and comes in on the other.
      if ((b.loops || this.held(b)) && !(b.enters > now)) {
        if (ox && (x < 0.5 || x > COLS - 0.5)) add(x + (x < 0.5 ? COLS : -COLS), y);
        if (oy && (y < 0.5 || y > ROWS - 0.5)) add(x, y + (y < 0.5 ? ROWS : -ROWS));
      }
    });
    return list;
  }

  /**
   * How far a blast pushes a marble at x, y aside, in cells. It always comes back.
   * It goes on under a finger: stopping it there would make the marbles jump.
   */
  kick(x, y, now) {
    let kx = 0;
    let ky = 0;
    if (this.still) return [0, 0];
    this.effects.forEach((e) => {
      const reach = e.type === 'boom' ? 7 : e.type === 'bomb' ? 3.4 : 0;
      const dx = x - e.x;
      const dy = y - e.y;
      const far = Math.hypot(dx, dy);
      const u = (now - e.t - far * 22) / 260;
      if (!reach || far < 0.1 || far > reach || u <= 0 || u >= 1) return;
      const by = (e.type === 'boom' ? 0.34 : 0.24) * (1 - far / reach) * Math.sin(u * Math.PI) * (1 - u * 0.4) / far;
      kx += dx * by;
      ky += dy * by;
    });
    return [kx, ky];
  }

  popping(now) {
    this.pops = this.pops.filter(p => now - p.at < p.wait + 320);
    return this.pops;
  }

  /** Sideways, three swings in 240 ms; never while a finger is on the board. */
  shaking(now) {
    if (!this.shake || this.still || this.drag) return 0;
    const u = (now - this.shake.t) / 240;
    return u < 0 || u >= 1 ? 0 : this.shake.by * (1 - u) * Math.sin(u * 6 * Math.PI);
  }
}
