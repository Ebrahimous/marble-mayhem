/**
 * install.js: may this player be shown how to add the game to the Home Screen by hand?
 * Only on an iPhone or iPad: no website can install itself there. Elsewhere the
 * browser makes the offer (see SettingsScreen.js).
 */
export function installsByHand(win) {
  const { userAgent = '', platform, maxTouchPoints = 0, standalone } = win?.navigator ?? {};
  const apple = /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1); // an iPad says it is a Mac
  return apple && !standalone && !win.matchMedia?.('(display-mode: standalone)').matches;
}
