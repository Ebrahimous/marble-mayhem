// The pictures of Paintings: composed from their number, the same for everybody, for ever.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHash } = require('node:crypto');
require('./load');

const { GOLD, ROOM, TONES, pictureAt } = require(path.join(__dirname, '../src/pictures.js'));

test('every picture is whole, and needs as many marbles of each colour', () => {
  for (let n = 1; n <= 3000; n++) {
    const { areas, name, grand } = pictureAt(n);
    assert.equal(grand, n % ROOM === 0);
    assert.ok(name && !/undefined/.test(name), `${n}: ${name}`);
    const need = [0, 1, 2, 3, 4, GOLD].map(c => areas.filter(a => a.c === c).reduce((sum, a) => sum + a.need, 0));
    assert.ok(need[0] >= 20 && need.slice(1, 5).every(v => v === need[0]), `${n}: ${need}`);
    assert.equal(need[GOLD], grand ? 12 : 0, `${n}: gold leaf`);
    areas.forEach((a) => {
      assert.ok(Number.isInteger(a.need) && a.need > 0 && TONES[a.c][a.t] && a.d, `${n}`);
      assert.ok(!/NaN|undefined|Infinity/.test(a.d + (a.more ?? '')), `${n}: a broken path`);
    });
  }
});

test('no two of the first 3,000 pictures are the same', () => {
  const look = n => JSON.stringify(pictureAt(n).areas.map(a => [a.c, a.t, a.d]));
  assert.equal(new Set(Array.from({ length: 3000 }, (_, i) => look(i + 1))).size, 3000);
});

// Players have these in their gallery. If this fails, a change has altered pictures that are
// already painted: undo it, or let it begin in a room that nobody has reached.
test('painted pictures stay as they are', () => {
  const all = Array.from({ length: 600 }, (_, i) => { const { name, areas } = pictureAt(i + 1); return [name, areas.map(a => [a.c, a.t, a.need, a.d, a.more ?? ''])]; });
  assert.equal(createHash('sha256').update(JSON.stringify(all)).digest('hex').slice(0, 16), '3f28ad8bf23d30bc');
});
