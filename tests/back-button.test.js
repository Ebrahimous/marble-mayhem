// The Back button: it closes what is open, and leaves the site only from the menu.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('./load');
const { createBack } = require(path.join(__dirname, '../src/backButton.js'));

/** A browser with one page before the game. `at` 0 is that page. */
function browser() {
  const entries = [{ site: 'other' }, null];
  let at = 1;
  let tell;
  const go = by => setTimeout(() => { at += by; if (at > 0) tell(); }, 5); // as late as in a browser
  const win = {
    addEventListener: (_, fn) => { tell = fn; },
    history: {
      get state() { return entries[at]; },
      pushState(state) { entries.splice(++at, entries.length, state); },
      back: () => go(-1),
    },
  };
  return { win, press: () => go(-1), forward: () => go(1), at: () => at };
}
const settle = () => new Promise(done => setTimeout(done, 40));

test('Back closes a screen, and then leaves from the menu', async () => {
  const b = browser();
  const add = createBack(b.win);
  let told = 0;
  const close = add(() => { told++; close(); });
  b.press(); await settle();
  assert.deepEqual([told, b.at()], [1, 1]);
  b.press(); await settle();
  assert.equal(b.at(), 0);
});

test('closing with the button on the screen leaves no entry behind, game after game', async () => {
  const b = browser();
  const add = createBack(b.win);
  for (let i = 0; i < 3; i++) {
    const close = add(() => assert.fail('Back was not pressed'));
    await settle();
    close(); await settle();
  }
  assert.equal(b.at(), 1);
});

test('a screen that stays open hears every press', async () => {
  const b = browser();
  let told = 0;
  createBack(b.win)(() => { told++; });
  for (let i = 0; i < 3; i++) { b.press(); await settle(); }
  assert.deepEqual([told, b.at()], [3, 2]);
});

test('only the newest hears it', async () => {
  const b = browser();
  const add = createBack(b.win);
  const heard = [];
  add(() => heard.push('game'));
  const close = add(() => { heard.push('help'); close(); });
  b.press(); await settle();
  b.press(); await settle();
  assert.deepEqual(heard, ['help', 'game']);
});

test('opening another screen while the last entry is being removed', async () => {
  const b = browser();
  const add = createBack(b.win);
  const close = add(() => {});
  close();
  await new Promise(done => setTimeout(done, 2)); // the removal is on its way
  let told = 0;
  add(() => { told++; });
  await settle();
  b.press(); await settle();
  assert.deepEqual([told, b.at()], [1, 2]);
});

test('Forward does nothing', async () => {
  const b = browser();
  const add = createBack(b.win);
  const close = add(() => close());
  b.press(); await settle();
  b.forward(); await settle();
  assert.equal(b.at(), 1);
});
