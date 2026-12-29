// Buttons, labels and power-up badges drawn over the rendered scenes.
const W = document.body.dataset.world, only = new URLSearchParams(location.search).get('only');
const svg = d => `<svg viewBox="0 0 24 24">${d}</svg>`, y = W === 'sadu' ? 45 : 38;
const icons = {
  '1,3': svg('<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/>'), '2,2': '×2',
  '3,0': svg('<circle cx="10.5" cy="14" r="6.5" class="f"/><path d="M15 9l2.5-2.5M17.5 6.5c1-2 3-1 3.5-3"/>'),
  '7,1': svg('<path class="f" d="M14 2 5 13.5h6L9.5 22 19 10h-6z"/>'), '5,4': '5',
};
const at = (k, dx, dy) => { const [r, c] = k.split(',').map(Number); return `left:${17.5 + 71 * (c + .5) + dx}px;top:${150 + 71 * (r + .5) + dy}px`; };
const game = `<section class="phone" id="game" style="background-image:url(${W}-game.webp)">
  <button class="icon" style="left:6px;top:${y}px" aria-label="Back">${svg('<path d="M15 4 7 12l8 8"/>')}</button>
  <button class="icon" style="right:${W === 'works' ? 10 : 6}px;top:${y}px" aria-label="Pause">${svg('<path d="M8 5v14M16 5v14"/>')}</button>
  <svg class="ring" viewBox="0 0 74 74" style="${at('5,4', -37, -37)}"><circle cx="37" cy="37" r="34" stroke="#1c0f0a"/><circle cx="37" cy="37" r="34" stroke="#e23a1c" pathLength="8" stroke-dasharray="5 3" stroke-linecap="butt"/></svg>
  ${Object.entries(icons).map(([k, i]) => `<b class="badge ${i === '5' ? 'alarm' : ''}" style="${at(k, 8, 8)}">${i}</b>`).join('')}</section>`;
const menu = `<section class="phone" id="menu" style="background-image:url(${W}-menu.webp)">
  <button class="mode" style="top:${W === 'dive' ? 496 : 484}px"><b>Time Blast</b><span>One minute, with power-ups</span></button>
  <button class="mode" style="top:${W === 'dive' ? 616 : 604}px"><b>Relax</b><span>No clock. Carry on at level 4</span></button>
  <div class="level"><button class="on">Easy, 5 colours</button><button>Hard, 6 colours</button></div>
  <div class="links"><button>Leaderboard</button><button>How to play</button><button>Settings</button></div></section>`;
if (only) document.body.className = 'only';
document.body.insertAdjacentHTML('beforeend', only === 'game' ? game : only === 'menu' ? menu : game + menu);
