// Shared by the three still mockups. Draws the same board in each world.
const COLOURS = { red: '#ff3b2a', blue: '#2f9bff', green: '#3fd04a', amber: '#ffb41f', purple: '#b04cff', teal: '#b5fff2' };
const L = { r: 'red', b: 'blue', g: 'green', a: 'amber', p: 'purple', t: 'teal' };
// One swipe up on the middle column completes three reds in the match row.
const BOARD = ['bagrp', 'grbga', 'pabpg', 'agpbr', 'rrbap', 'bprgb', 'gapra', 'pbgag', 'argpb'];
const POWER = { '1,3': 'snow', '3,0': 'bomb', '5,4': 'fuse', '7,1': 'bolt', '2,2': 'x2' };
const ICONS = {
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
  bomb: '<circle cx="10.5" cy="14" r="6.5" class="f"/><path d="M15 9l2.5-2.5M17.5 6.5c1-2 3-1 3.5-3"/>',
  bolt: '<path class="f" d="M14 2 5 13.5h6L9.5 22 19 10h-6z"/>',
};
const world = document.body.dataset.world;
const art = c => `img/${world}-${c}.webp`;
function marble(c, x, y, d = 65, power) {
  const badge = !power ? '' : power === 'fuse'
    ? '<svg class="fuse" viewBox="0 0 72 72"><circle cx="36" cy="36" r="33"/><circle cx="36" cy="36" r="33" class="left" pathLength="8" stroke-dasharray="5 3"/></svg><b class="badge">5</b>'
    : `<b class="badge">${power === 'x2' ? '×2' : `<svg viewBox="0 0 24 24">${ICONS[power]}</svg>`}</b>`;
  return [`<i class="shade" style="left:${x - d / 2}px;top:${y - d / 2}px;width:${d}px;height:${d}px;--c:${COLOURS[c]}"></i>`,
    `<div class="m" style="left:${x - d / 2}px;top:${y - d / 2}px;width:${d}px;height:${d}px"><img src="${art(c)}" alt="${c} marble">${badge}</div>`];
}
function put(where, list) {
  const el = document.querySelector(where);
  el.insertAdjacentHTML('beforeend', list.map(m => m[0]).join('') + list.map(m => m[1]).join(''));
}
const all = [];
BOARD.forEach((row, r) => [...row].forEach((k, c) =>
  all.push(marble(L[k], 17.5 + 71 * (c + .5), 150 + 71 * (r + .5), 65, POWER[r + ',' + c]))));
put('#game .play', all);
put('#menu .play', (window.LOOSE || []).map(a => marble(...a)));
const only = new URLSearchParams(location.search).get('only');
if (only) { document.body.className = 'only'; document.querySelector(only === 'game' ? '#menu' : '#game').remove(); }
