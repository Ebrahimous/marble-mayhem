// The themed rooms of Paintings: whole pictures, in layers, the same for ever once painted.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHash } = require('node:crypto');
require('./load');

const { GOLD } = require(path.join(__dirname, '../src/pictures.js'));
const { THEMES, marblesOf, nextTheme, themedAt } = require(path.join(__dirname, '../src/themes.js'));
const each = (versions, look) => THEMES.forEach(theme => { for (let v = 0; v < versions; v++) for (let place = 0; place < 6; place++) look(themedAt(theme.id, place, v, 40 + place), theme, place, v); });

test('every picture is whole, has all five colours and the promised length', () => {
  each(60, (picture, theme, place, v) => {
    const where = `${theme.id} ${place} ${v}`;
    assert.ok(picture.name && !/undefined/.test(picture.name), where);
    assert.equal(picture.grand, place === 5, where);
    for (let c = 0; c < 5; c++) assert.ok(picture.areas.some(a => a.c === c), `${where}: no colour ${c}`);
    assert.equal(picture.areas.filter(a => a.c === GOLD).reduce((t, a) => t + a.need, 0) > 0, picture.grand, `${where}: gold leaf`);
    picture.areas.forEach((a) => {
      assert.ok(Number.isInteger(a.need) && a.need >= 5 && picture.tones[a.c][a.t] && a.d, where);
      assert.ok(!/NaN|undefined|Infinity/.test(a.d + (a.more ?? '')), `${where}: a broken path`);
    });
    const total = picture.areas.reduce((t, a) => t + a.need, 0);
    const wanted = marblesOf(40 + place, picture.grand);
    assert.ok(total > wanted * 0.8 && total < wanted * 1.3, `${where}: ${total} marbles`);
    assert.ok(picture.goal[0] < picture.goal[1]);
  });
});

test('a theme that comes back has other pictures', () => {
  const seen = new Set();
  each(8, picture => seen.add(JSON.stringify([picture.flip, picture.areas.map(a => [a.c, a.t, a.d, a.more])])));
  assert.equal(seen.size, THEMES.length * 8 * 6);
});

test('all themes come by before one returns, and never the same one twice in a row', () => {
  const ids = [];
  for (let i = 0; i < 40; i++) ids.push(nextTheme(ids));
  assert.deepEqual(ids.slice(0, THEMES.length), THEMES.map(theme => theme.id));
  ids.forEach((id, i) => assert.equal(ids.slice(Math.max(0, i - THEMES.length + 1), i).includes(id), false));
});

const MARKS = {
  sea: 'd891a1a7e562da3c', space: '0e73d5f7f676cae8', market: 'e9a429a90bfe6fb5', birds: 'cd9c6dbaae65a164', mixed: '3a5b4955dc40c2b3',
};

// Players have these in their gallery. If this fails, a change has altered pictures that are
// already painted: undo it. A new theme gets its own line here.
test('painted pictures stay as they are', () => {
  const marks = Object.fromEntries(THEMES.map(({ id }) => {
    const hash = createHash('sha256');
    for (let v = 0; v < 20; v++) for (let place = 0; place < 6; place++) {
      const { name, areas, tones, flip, style } = themedAt(id, place, v, 40);
      hash.update(JSON.stringify([name, flip, style, tones, areas.map(a => [a.c, a.t, a.d, a.more ?? ''])]));
    }
    return [id, hash.digest('hex').slice(0, 16)];
  }));
  assert.deepEqual(marks, MARKS);
});
