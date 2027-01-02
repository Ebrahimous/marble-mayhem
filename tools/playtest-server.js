// Serves dist/ for play-testing. Build first: npx expo export --platform web
//   node tools/playtest-server.js [folder] [port] [address]
// With EMULATORS=true the page can also talk to the Firebase emulators on this computer,
// for testing accounts: see "Testing accounts" in CLAUDE.md.
// Only this computer can open it, unless you give this computer's Wi-Fi address.
// Safe by design: the page can only talk to this server, so test games never
// reach the online leaderboard. It also adds window.__game() for testers.
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..', 'dist'));
const port = Number(process.argv[3] || 8770);
const address = process.argv[4] || '127.0.0.1';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const emulators = process.env.EMULATORS === 'true';
const csp = "default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; connect-src 'self'" + (emulators
  ? " http://127.0.0.1:8080 http://127.0.0.1:9099; frame-src 'self' http://127.0.0.1:9099; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com" : '');

// Finds the running game's reducer inside React: { state, dispatch } or null.
const helper = `<script>window.__game = function () {
  const el = document.getElementById('root');
  const key = Object.keys(el).find(k => k.startsWith('__reactContainer'));
  const stack = [el[key].stateNode ? el[key].stateNode.current : el[key]];
  while (stack.length) {
    const f = stack.pop();
    if (!f) continue;
    for (let h = f.memoizedState; h && typeof h === 'object' && 'next' in h; h = h.next) {
      if (h.queue && h.queue.dispatch && h.memoizedState && h.memoizedState.boards)
        return { state: h.memoizedState, dispatch: h.queue.dispatch };
    }
    stack.push(f.sibling, f.child);
  }
  return null;
};</script>`;

http.createServer((req, res) => {
  let name;
  try { name = decodeURIComponent(req.url.split('?')[0]); } catch { name = '/bad'; }
  if (name === '/') name = '/index.html';
  const file = path.join(root, name);
  // No service worker here: it would keep serving old test builds.
  if (name === '/sw.js' || !file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404); res.end('Not found'); return;
  }
  let body = fs.readFileSync(file);
  if (name === '/index.html') body = body.toString().replace('<head>', '<head>' + helper + (emulators ? '<script>window.__emulators = true;</script>' : ''));
  res.writeHead(200, {
    'Content-Type': types[path.extname(file)] || 'application/octet-stream',
    'Content-Security-Policy': csp, 'Cache-Control': 'no-store',
  });
  res.end(body);
}).listen(port, address, () => console.log(`Play-test copy: http://${address === '127.0.0.1' ? 'localhost' : address}:${port}`));
