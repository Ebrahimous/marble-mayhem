/** install.js: the game on the Home Screen of an iPhone or iPad. */

const isApple = ({ userAgent = '', platform, maxTouchPoints = 0 }) =>
  /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1); // an iPad says it is a Mac

/** Is this the game on the Home Screen of an iPhone or iPad? Google's sign-in window cannot report back to it. */
export const isAppleApp = win => !!win?.navigator?.standalone && isApple(win.navigator);

/**
 * May this player be shown how to add the game to the Home Screen by hand?
 * Only on an iPhone or iPad: no website can install itself there. Elsewhere the
 * browser makes the offer (see SettingsScreen.js).
 */
export function installsByHand(win) {
  const device = win?.navigator ?? {};
  return isApple(device) && !device.standalone && !win.matchMedia?.('(display-mode: standalone)').matches;
}
