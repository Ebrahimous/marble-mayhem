// Draws the app icons with the game's own marbles, into public/.
//   node tools/icon/make.js
// Needs Google Chrome or Edge. Style guide, section 11.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'marble-icon-'));
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);

// The drawing code as one plain script: imports and exports taken out, in order.
const files = ['constants', 'look', 'board/roll', 'board/marbleShader', 'board/painter'];
const code = files.map(f => `// ${f}\n${fs.readFileSync(path.join(root, 'src', `${f}.js`), 'utf8')
  .replace(/^import[\s\S]*?;\r?$/gm, '').replace(/^export (default )?/gm, '')}`).join('\n');
const page = `<body style="margin:0"><canvas id="c"></canvas><script>
const Dimensions = { get: () => ({ width: 390, height: 844 }) };
${code}
const [size, safe] = location.hash.slice(1).split('/').map(Number);
const g = createPainter(document.getElementById('c'));
g.begin(size, size, 1, PAPER);
const at = (x, y, r, c) => g.circle(x * size, y * size, r * size, FLAT[c]);
at(0.18, 0.22, 0.42, 3); at(0.92, 0.30, 0.34, 1); at(0.74, 0.96, 0.44, 0);
const r = (safe ? 0.26 : 0.33) * size, x = (safe ? 0.5 : 0.52) * size, y = (safe ? 0.5 : 0.53) * size;
g.shadow(x, y, r); g.marbles([{ x, y, r, c: 0, m: REST }], PAPER); g.end();
<\/script>`;
fs.writeFileSync(path.join(work, 'icon.html'), page);
const address = `file:///${path.join(work, 'icon.html').replace(/\\/g, '/')}`;
for (const [name, size, safe] of [['apple-touch-icon', 180, 0], ['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-maskable-512', 512, 1]]) {
  execFileSync(exe, ['--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', `--user-data-dir=${path.join(work, 'p')}`,
    `--window-size=${size},${size}`, '--virtual-time-budget=2000', `--screenshot=${path.join(root, 'public', `${name}.png`)}`, `${address}#${size}/${safe}`], { stdio: 'ignore' });
}
fs.rmSync(work, { recursive: true, force: true });
