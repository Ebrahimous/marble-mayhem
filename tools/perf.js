// Measures how smoothly the board draws, with the processor slowed down 4 times.
// Needs a running play-test copy (tools/playtest-server.js) and Google Chrome or Edge.
//   node tools/perf.js [address] [slowdown] [mode: RELAX or "TIME BLAST"] [look: spill or big]
// It plays real matches with real swipes, in a throwaway browser profile.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const url = process.argv[2] || 'http://localhost:8770';
const slow = Number(process.argv[3] || 4);
const mode = process.argv[4] || 'RELAX';
const look = process.argv[5] || 'spill';
if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(url)) throw new Error('Only a local copy may be measured: the live leaderboard is real.');
const exe = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(fs.existsSync);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'marble-perf-'));
const chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wait = ms => new Promise(r => setTimeout(r, ms));

const wsUrl = () => new Promise((resolve, reject) => {
  let text = '';
  chrome.stderr.on('data', (d) => { text += d; const m = text.match(/ws:\/\/\S+/); if (m) resolve(m[0]); });
  setTimeout(() => reject(new Error('The browser did not start')), 15000).unref();
});

(async () => {
  const ws = new WebSocket(await wsUrl());
  await new Promise(r => { ws.onopen = r; });
  let id = 0; const open = new Map(); let session; const errors = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 300));
    if (!open.has(m.id)) return;
    const [ok, no] = open.get(m.id); open.delete(m.id);
    if (m.error) no(new Error(m.error.message)); else ok(m.result);
  };
  const send = (method, params = {}) => new Promise((ok, no) => {
    open.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params, sessionId: session }));
  });
  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
    return r.result.value;
  };
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  session = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  await send('Page.enable'); await send('Runtime.enable'); await send('Performance.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    let s = 12345; Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    localStorage.setItem('tutorialDismissed', 'true'); localStorage.setItem('soundMuted', 'true');
    localStorage.setItem('boardLook', '${look === 'big' ? 'big' : 'spill'}');` });
  await send('Page.navigate', { url }); await wait(2500);
  const tap = text => run(`(() => { const e = [...document.querySelectorAll('div,span')].filter(x => !x.children.length && x.textContent.includes(${JSON.stringify(text)})).pop(); e.click(); })()`);
  await tap('PLAY'); await wait(800); await tap(mode); await wait(1500);
  const box = await run(`(() => { const e = [...document.querySelectorAll('div')].map(d => d.getBoundingClientRect()).find(b => b.width > 200 && Math.abs(b.height / b.width - 1.8) < .02); return [e.x, e.y, e.width]; })()`);
  const gpu = await run(`(() => { const g = document.createElement('canvas').getContext('webgl'); const x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'none'; })()`);
  await send('Emulation.setCPUThrottlingRate', { rate: slow });
  await run(`(() => { window.F = []; let last = 0; const f = (t) => { if (last) F.push(t - last); last = t; window.R = requestAnimationFrame(f); }; requestAnimationFrame(f); })()`);
  const used = async () => Object.fromEntries((await send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const before = await used(); const t0 = Date.now();
  const cell = box[2] / 5;
  const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  // Find the shortest way to the next match, then make it with real swipes.
  await run(`window.route = () => {
    const slide = (b, m) => { const n = b.map(r => [...r]);
      if (m[0] === 'r') { const r = n[4]; if (m === 'rl') r.push(r.shift()); else r.unshift(r.pop()); }
      else { const c = +m[1], k = n.map(r => r[c]); if (m[0] === 'u') k.push(k.shift()); else k.unshift(k.pop()); k.forEach((x, i) => { n[i][c] = x; }); }
      return n; };
    const hit = b => [0, 1, 2].some(i => new Set(b[4].slice(i, i + 3).map(x => x.type).filter(t => t !== 'wild')).size < 2);
    const moves = ['rl', 'rr', ...[0, 1, 2, 3, 4].flatMap(c => ['u' + c, 'd' + c])];
    let from = [[__game().state.boards[0], []]];
    for (let d = 0; d < 4; d++) { const next = []; for (const [b, p] of from) for (const m of moves) { const n = slide(b, m); if (hit(n)) return [...p, m]; next.push([n, [...p, m]]); } from = next; }
    return ['rl'];
  }; 1`);
  let swipes = 0; let moved = 0;
  while (swipes < 36) {
    for (const m of await run('route()')) {
      const row = m[0] === 'r'; const dir = m === 'rl' || m[0] === 'u' ? -1 : 1;
      const x = box[0] + cell * (row ? 2.5 : +m[1] + 0.5); const y = box[1] + cell * (row ? 4.5 : 6.5);
      await run('window.was = __game().state.boards[0]; 1');
      await touch('touchStart', x, y);
      for (let k = 1; k <= 8; k++) { await touch('touchMove', x + (row ? dir * cell * 0.1 * k : 0), y + (row ? 0 : dir * cell * 0.1 * k)); await wait(12); }
      await touch('touchEnd'); await wait(240); swipes++;
      moved += await run('+(was !== __game().state.boards[0])');
    }
    await wait(300);
  }
  const after = await used(); const seconds = (Date.now() - t0) / 1000;
  const f = (await run('cancelAnimationFrame(R), F')).sort((a, b) => a - b);
  const at = q => +f[Math.floor(q * (f.length - 1))].toFixed(1);
  const score = await run('__game().state.scores[0] + __game().state.comboBank');
  console.log(JSON.stringify({
    look, mode, slow, gpu, swipes: `${moved}/${swipes}`, score, fps: +(f.length / seconds).toFixed(1), frameMs: { half: at(0.5), p95: at(0.95), p99: at(0.99), worst: at(1) },
    lateFrames: `${(100 * f.filter(x => x > 25).length / f.length).toFixed(1)}%`,
    busyMsPerFrame: +(1000 * (after.TaskDuration - before.TaskDuration) / f.length).toFixed(1), errors,
  }));
  if (process.argv[6]) { const { data } = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(process.argv[6], Buffer.from(data, 'base64')); }
  await send('Browser.close').catch(() => {});
})().catch((e) => { console.error(e); process.exitCode = 1; chrome.kill(); }).finally(async () => {
  await wait(800); try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* the browser may still hold a file */ }
  process.exit();
});
