// Draws the app icons and the picture of a shared link with the game's own marbles, into public/.
//   node tools/icon/make.js          all of them
//   node tools/icon/make.js share    only this one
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
const plain = f => `// ${f}\n${fs.readFileSync(path.join(root, 'src', `${f}.js`), 'utf8')
  .replace(/^import[\s\S]*?;\r?$/gm, '').replace(/^export (default )?/gm, '')}`;
const code = files.map(plain).join('\n');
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

// The shared link: the title on paper. The marble comes from the WebGL canvas, cut out and laid on top.
const font = fs.readFileSync(path.join(root, 'public/fonts/familjen.woff2')).toString('base64');
fs.writeFileSync(path.join(work, 'share.html'), `<style>
@font-face { font-family: Familjen; src: url(data:font/woff2;base64,${font}); font-weight: 400 700; }
body { margin: 0; overflow: hidden } canvas { position: absolute; left: 0; top: 0 }
p { position: absolute; left: 0; width: 1200px; top: 502px; margin: 0; text-align: center; font: 600 42px Familjen }
</style><canvas id="under" width="1200" height="630"></canvas><canvas id="c"></canvas><p>Match marbles, chain combos and beat the clock.</p><script>
const Dimensions = { get: () => ({ width: 390, height: 844 }) };
${code}
const { drawTitle, titleMarble, WIDTH } = (() => { ${plain('board/spill')}
  return (() => { ${plain('board/title')}
    return { drawTitle, titleMarble, WIDTH }; })(); })();
const c = document.getElementById('under').getContext('2d');
c.fillStyle = PAPER; c.fillRect(0, 0, 1200, 630);
const size = 205, title = { x: (1200 - WIDTH * size / 1000) / 2, y: 340, size };
drawTitle(c, title, 1);
const q = { ...titleMarble(title), c: 0, m: REST };
const g = createPainter(document.getElementById('c'));
g.begin(1200, 630, 1, PAPER); g.marbles([q], FLAT[0]); g.end();
document.getElementById('c').style.clipPath = 'circle(' + (q.r - 0.5) + 'px at ' + q.x + 'px ' + q.y + 'px)';
document.querySelector('p').style.color = INK;
<\/script>`);

const only = process.argv[2];
for (const [name, size, safe] of [['apple-touch-icon', 180, 0], ['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-maskable-512', 512, 1], ['share']]) {
  if (only && only !== name) continue;
  const address = `file:///${path.join(work, size ? 'icon.html' : 'share.html').replace(/\\/g, '/')}`;
  execFileSync(exe, ['--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', `--user-data-dir=${path.join(work, 'p')}`,
    `--window-size=${size ?? 1200},${size ?? 630}`, '--virtual-time-budget=2000', `--screenshot=${path.join(root, 'public', `${name}.png`)}`, `${address}#${size}/${safe}`], { stdio: 'ignore' });
}
fs.rmSync(work, { recursive: true, force: true });
