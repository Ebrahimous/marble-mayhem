// Shows how many moves players really need for a picture, and which limits for the frames would
// fit. It only reads, and changes nothing:  node tools/frames-report.js
require('../tests/load.js');
const { goalOf } = require('../src/themes.js');

const URL = 'https://firestore.googleapis.com/v1/projects/marblesmayhem/databases/(default)/documents/paint_results?pageSize=300';
const WANT = [0.25, 0.6]; // of the first tries: this many get gold, and this many silver or better
const ENOUGH = 100;       // first tries; with fewer, chance decides

const share = (list, yes) => list.filter(yes).length / list.length;
/** The value that this part of the list does not go over. */
const upTo = (list, part) => [...list].sort((a, b) => a - b)[Math.max(0, Math.ceil(list.length * part) - 1)];

/** results: [{ theme, place, size, moves, again }] */
function report(results) {
  const first = results.filter(r => !r.again);
  if (!first.length) return { first: 0, again: results.length };
  return {
    first: first.length,
    again: results.length - first.length,
    now: [0, 1].map(i => share(first, r => r.moves <= goalOf(r.size)[i])),
    times: [0, 1].map(i => upTo(first.map(r => r.moves / goalOf(r.size)[i]), WANT[i])), // the limits times this give WANT
  };
}

async function load() {
  const all = [];
  let next = '';
  do {
    const answer = await fetch(`${URL}${next && `&pageToken=${encodeURIComponent(next)}`}`);
    if (!answer.ok) throw new Error(`The database says ${answer.status}. Are the rules of firestore.rules in the Firebase console?`);
    const { documents = [], nextPageToken } = await answer.json();
    all.push(...documents.map(({ fields: f }) => ({ theme: f.theme.stringValue, place: +f.place.integerValue, size: +f.size.integerValue, moves: +f.moves.integerValue, again: f.again.booleanValue })));
    next = nextPageToken;
  } while (next);
  return all;
}

async function main() {
  const results = await load();
  const { first, again, now, times } = report(results);
  console.log(`${first} first tries, ${again} painted again.`);
  if (!first) return;
  const percent = v => `${Math.round(v * 100)}%`;
  ['Gold', 'Silver or better'].forEach((name, i) => console.log(`${name}: ${percent(now[i])} of the first tries now. For ${percent(WANT[i])}, multiply the limit by ${times[i].toFixed(2)}.`));
  if (first < ENOUGH) console.log(`Wait for ${ENOUGH} first tries before changing anything.`);
  const pictures = {};
  results.filter(r => !r.again).forEach(r => (pictures[`${r.theme} ${r.place + 1}`] ??= []).push(r));
  console.log('\nPicture, first tries, gold, silver or better');
  Object.entries(pictures).sort().forEach(([name, list]) => console.log(`${name.padEnd(10)} ${String(list.length).padStart(4)}  ${[0, 1].map(i => percent(share(list, r => r.moves <= goalOf(r.size)[i])).padStart(4)).join('  ')}`));
}

module.exports = { report };
if (require.main === module) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
