// The clock of the timed modes: a full second each time, however often it is paused.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('./load');
const { newClock, runClock } = require(path.join(__dirname, '../src/clock.js'));

function setUp(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const clock = newClock();
  const seen = { seconds: 0 };
  return { clock, seen, run: () => runClock(clock, () => { seen.seconds++; }, Date.now), wait: ms => t.mock.timers.tick(ms) };
}

test('it counts every second, and none once stopped', (t) => {
  const { seen, run, wait } = setUp(t);
  const stop = run();
  for (let i = 0; i < 50; i++) wait(100);
  assert.equal(seen.seconds, 5);
  stop();
  wait(5000);
  assert.equal(seen.seconds, 5);
});

test('pausing again and again gains no time', (t) => {
  const { seen, run, wait } = setUp(t);
  for (let i = 0; i < 20; i++) { // 18 seconds of play in pieces of 0.9
    const stop = run();
    wait(900);
    stop();
    wait(400);
  }
  assert.ok(seen.seconds >= 17 && seen.seconds <= 18, `${seen.seconds} seconds`);
});
