// Lets plain Node run the game's own files: adds the missing ".js" to imports
// and stands in for react-native, which constants.js only asks for a window size.
const { registerHooks } = require('node:module');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const FAKE_RN = 'data:text/javascript,export const Dimensions = { get: () => ({ width: 390, height: 844 }) };';

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react-native') return { url: FAKE_RN, format: 'module', shortCircuit: true };
    if (/^\.\.?\//.test(specifier) && !path.extname(specifier)) return next(`${specifier}.js`, context);
    return next(specifier, context);
  },
});

const root = path.join(__dirname, '..');

/** The game as it is now. */
const current = () => ({
  ...require(path.join(root, 'src/game.js')),
  engine: require(path.join(root, 'src/engine.js')),
});

/**
 * The game as it was before chains became visible, read from git. Its reducer
 * was still inside GameScreen.js, so that part is cut out of the file.
 */
const BEFORE = '13b8ecc';
function before() {
  const show = file => execFileSync('git', ['show', `${BEFORE}:${file}`], { cwd: root, encoding: 'utf8', maxBuffer: 1e7 });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marble-before-'));
  try {
    const screen = show('src/screens/GameScreen.js');
    const reducer = screen.slice(screen.indexOf('// ── Initial state ─'), screen.indexOf('// ── Ball fall/clear animation ─'));
    const names = file => [...show(file).matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]);
    const constants = names('src/constants.js').join(', ');
    const engineNames = names('src/engine.js').join(', ');
    fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
    fs.writeFileSync(path.join(dir, 'constants.js'), show('src/constants.js'));
    fs.writeFileSync(path.join(dir, 'engine.js'), show('src/engine.js'));
    fs.writeFileSync(path.join(dir, 'game.js'),
      `import { ${constants} } from './constants';\nimport { ${engineNames} } from './engine';\n${reducer}\nexport { createInitialState, gameReducer };\n`);
    return { ...require(path.join(dir, 'game.js')), engine: require(path.join(dir, 'engine.js')) };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Small seeded random generator (mulberry32). */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Run fn with Math.random replaced by a seeded generator. */
function withSeed(seed, fn) {
  const real = Math.random;
  Math.random = seeded(seed);
  try { return fn(); } finally { Math.random = real; }
}

module.exports = { current, before, seeded, withSeed };
