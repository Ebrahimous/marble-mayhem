/**
 * backButton.js: the Back button of the phone or browser. While something that
 * Back should close is open, the browser's history has one extra entry. Back uses
 * that entry up instead of leaving the site, and the newest open thing is told.
 * With nothing open the entry is gone, so on the menu Back leaves the site.
 */
import { useEffect, useRef } from 'react';

export function createBack(win) {
  const open = [];        // what to tell, the newest last
  let removing = false;   // our own history.back() is on its way
  const hasEntry = () => win.history.state?.marblotBack === true;

  function sync() {
    if (removing || (open.length > 0) === hasEntry()) return;
    if (open.length) win.history.pushState({ marblotBack: true }, '');
    else { removing = true; win.history.back(); }
  }
  win.addEventListener('popstate', () => {
    if (removing) removing = false;
    else if (!hasEntry()) open.at(-1)?.(); // not for the Forward button
    setTimeout(sync, 0); // what was told may have closed by then
  });
  return (onBack) => {
    open.push(onBack);
    sync();
    return () => {
      open.splice(open.indexOf(onBack), 1);
      setTimeout(sync, 0); // another may open at the same moment
    };
  };
}

let add = null;

/** Calls onBack when the player goes back, for as long as the component is there. */
export function useBackButton(onBack) {
  const latest = useRef(onBack);
  latest.current = onBack;
  useEffect(() => {
    if (typeof window === 'undefined' || !window.history?.pushState) return undefined;
    add ??= createBack(window);
    return add(() => latest.current());
  }, []);
}
