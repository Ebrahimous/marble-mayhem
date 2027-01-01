// The steps for the Home Screen are only for an iPhone or iPad that is still in the browser.
const test = require('node:test');
const assert = require('node:assert/strict');
require('./load');
const { installsByHand } = require('../src/install.js');

const win = (navigator, installed = false) => ({ navigator, matchMedia: () => ({ matches: installed }) });
const iphone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) Safari/604.1', platform: 'iPhone', maxTouchPoints: 5 };
const mac = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 0 };

test('shown on an iPhone and an iPad, until the game is installed', () => {
  assert.equal(installsByHand(win(iphone)), true);
  assert.equal(installsByHand(win({ ...mac, maxTouchPoints: 5 })), true);
  assert.equal(installsByHand(win({ ...iphone, standalone: true })), false);
  assert.equal(installsByHand(win(iphone, true)), false);
});

test('not shown on a Mac, on Android or without a browser', () => {
  assert.equal(installsByHand(win(mac)), false);
  assert.equal(installsByHand(win({ userAgent: 'Mozilla/5.0 (Linux; Android 15) Chrome/140', platform: 'Linux armv8l', maxTouchPoints: 5 })), false);
  assert.equal(installsByHand(undefined), false);
});
