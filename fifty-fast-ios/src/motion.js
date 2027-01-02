/* Screens slide in and back out instead of changing at once. app.js calls MOVED() in the same moment that the screen has changed, before the
   player sees it, and says which way: push, pop, rise or fade. The app itself does the sliding (Slides in CapacitorView.swift): it lays a picture
   of the old screen on top, and once the new one is drawn, both move. The page does nothing meanwhile, so nothing in it can flicker or be late.
   Only the app has this; the website doesn't load this file, and there screens change at once. */
{
const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer:coarse)'), root = document.documentElement;
const tell = what => window.webkit?.messageHandlers?.slides?.postMessage(what), frame = () => new Promise(requestAnimationFrame);
// The tab bar stays where it is while the rest slides, if both screens have it at the bottom.
const bar = () => { const e = document.getElementById('tabs'), r = e?.checkVisibility() && getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect(); return r ? r.height : 0; };
let had = 0, tab = false, last = Promise.resolve(), turn = 0, tapped = null, changed = null;
requestAnimationFrame(() => { had = bar(); });
addEventListener('click', e => {
  // The second tap of a double tap would press what has just come under the finger.
  if (changed && e.clientX + e.clientY && e.timeStamp - changed.at < 350 && Math.hypot(e.clientX - changed.x, e.clientY - changed.y) < 24) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  tapped = {x: e.clientX, y: e.clientY, at: e.timeStamp}; setTimeout(() => tapped = null);
  // What a tab leads to is there at once (Bian, 2 January 2027).
  if (e.target.closest?.('#tabs')) { tab = true; setTimeout(() => tab = false); }
}, true);

// swiped: the player has already seen the way back.
window.MOVED = (way, swiped) => {
  const mine = ++turn, was = had, moves = !(swiped || tab || calm.matches || way === 'fade');
  if (tapped) changed = tapped;
  // A phone's keyboard comes up in this same moment, and the page changes its height with it. So a typed round is there at once.
  const slide = moves && !(touch.matches && document.activeElement?.matches('input,textarea'));
  tell(slide ? {hold: way} : {stop: true});
  if (moves) root.dataset.still = '';   // a pop-up that led here is gone at once: it is in the picture of the old screen
  last = (async () => {
    await frame(); await frame();
    if (mine !== turn) return;
    delete root.dataset.still; had = bar(); if (slide) tell({go: true, bar: was && had});
  })();
};
window.MOVING = () => last;   // for the tests: done once the new screen is drawn
}
