/* Playing offline, adding the game to the home screen, and fitting the screen around the phone keyboard. */
{
const root = document.documentElement, $ = id => document.getElementById(id);

/* ---------- offline ---------- */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  // One looks after /knowmy50/, where people play, and one after /fifty-fast/, the older address. Both keep the same saved files.
  addEventListener('load', () => { for (const at of ['/knowmy50/', '/fifty-fast/']) navigator.serviceWorker.register(at + 'sw.js', {updateViaCache: 'none'}).catch(() => {}); });
}

// A home screen app can stay open for days. Coming back to its first screen after a while, or on a new day, loads the latest version.
let left = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { left = Date.now(); return; }
  const away = left && (Date.now() - left > 36e5 || new Date(left).toDateString() !== new Date().toDateString());
  if (away && document.body.classList.contains('home') && !document.querySelector('dialog[open]') && !('account' in root.dataset)) location.reload();
});

// Left open past midnight, the start page would still show yesterday's game. It waits for a quiet moment: loading again just as the
// player picks a mode would lose the tap.
const opened = START.today();
let touched = 0; for (const e of ['pointerdown', 'keydown', 'scroll']) addEventListener(e, () => { touched = Date.now(); }, {capture: true, passive: true});
setInterval(() => { if (START.today() !== opened && Date.now() - touched > 2e4 && !document.hidden && document.body.classList.contains('home') && !document.querySelector('dialog[open]') && !('account' in root.dataset)) location.reload(); }, 6e4);

/* ---------- addresses ---------- */
// Every mode and page has its own address under /knowmy50/, and there is a real page at each, made by ../knowmy50/pages.mjs, so a link to it or
// a search result works. The game itself stays one page: only what the address bar says changes. A new mode needs a line here and a page there.
const ADDRESS = {
  daily: 'daily-us-geography-game', find: 'us-states-map-quiz', all: 'name-all-50-states', caps: 'state-capitals-quiz', mystery: 'guess-the-state', list: 'us-states-lists-quiz',
  flags: 'state-flags-quiz', shapes: 'state-shapes-quiz', skylines: 'city-skylines-quiz', sights: 'state-photos-quiz', parks: 'national-parks-quiz', capitols: 'state-capitol-buildings-quiz', domes: 'state-capitol-facts-quiz',
  cities: 'us-cities-quiz', pins: 'us-cities-map-quiz', near: 'closest-city-quiz', ranks: 'biggest-cities-quiz', airports: 'airport-codes-quiz', area: 'area-codes-quiz',
  drives: 'driving-distance-game', roads: 'interstate-quiz', vs: 'this-or-that-states', schools: 'college-mascot-game', teams: 'pro-sports-teams-quiz',
  quick: 'us-geography-quiz', trivia: 'us-trivia', learn: 'learn', places: 'states-visited-map', stats: 'stats'
};
const homeTitle = document.title, TITLES = {daily: 'Today’s game', learn: 'Learn', places: 'Places you’ve been', stats: 'Stats'};
// Only on the website, and not in a copy on the home screen, which has no address bar and would show one.
const SITE = !window.FiftyFastApp && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches && /^\/(fifty-fast\/|knowmy50\/)(index\.html|(learn|states-visited-map|stats|daily-us-geography-game)\/)?$/.test(location.pathname) && '/knowmy50/';
const going = () => root.hasAttribute('data-going');   // Learn, for one, is about to open (start.js)
// Opened at the address of Learn, the address stays as it is. Learn may be open by now or not yet.
if (SITE && !START.stays) history.replaceState(history.state?.deep ? {deep: 0} : history.state, '', SITE + location.search + location.hash);
function address() {
  if (!SITE) return;
  const name = START.card || ['learn', 'places', 'stats'].find(k => document.body.classList.contains(k)), slug = ADDRESS[name?.startsWith('vs-') ? 'vs' : name];
  const to = location.hash.startsWith('#vs=') ? location.href : SITE + (slug ? slug + '/' : '');   // a friend's link stays as it is while it is played
  document.title = slug ? `${TITLES[name] || CARDS[name][0]} | KnowMy50` : homeTitle;
  if (new URL(to, location).href !== location.href) history.replaceState(history.state, '', to);
}

/* ---------- the browser's own way back ---------- */
// The whole game is one page, so a phone's back swipe or button used to leave the site from any screen. Instead every screen past the start page
// is a step of its own in the browser's history, and so is an open pop-up. Going back uses a step up and then does what the Back on screen does.
// A step is {deep: 0} for the page as it was opened, {deep: 1} for the screen after it, and so on. One step for each screen also means that
// a phone's back swipe shows the right screen underneath.
const TAB_OF = {topics: 1, places: 1, stats: 1};
let trail = ['home'];   // the screens that lead to the one that is up, which is the last
const shownNow = () => {   // not a function called screen: that would replace the browser's own
  const is = c => document.body.classList.contains(c);
  if ('account' in root.dataset) return root.dataset.account || 'account';   // signing in and the account (account.js), over any screen
  return is('home') ? root.dataset.group ? 'group' : 'home' : is('topics') ? is('shelf') ? 'shelf' : 'topics' : is('learn') ? 'card' : is('inside') ? 'inside' : ['dare', 'places', 'stats', 'end'].find(is) || 'play';
};
// Brings the trail up to date and says how the screen changed, for the iPhone app's motion.js: push (further in), pop (back), rise (the result) or fade (beside it).
function follow() {
  const now = shownNow(), was = trail.at(-1), at = now === 'card' ? -1 : trail.lastIndexOf(now);   // a card opened from an answer is always a step further
  if (now === was) return '';
  const beside = now === 'inside' || was === 'inside' || ['topics', 'shelf', 'places', 'stats', 'dare'].includes(was);
  if (now === 'home' || now === 'dare') { trail = [now]; return beside ? 'fade' : 'pop'; }
  if (now === 'end' && was === 'play' || now === 'play' && was === 'end') { trail[trail.length - 1] = now; return now === 'end' ? 'rise' : 'push'; }
  if (at >= 0) { trail.length = at + 1; return was === 'inside' ? 'fade' : 'pop'; }
  if (TAB_OF[now]) { trail = ['home', now]; return 'fade'; }
  trail.push(now); return now === 'inside' ? 'fade' : 'push';
}
const level = () => trail.length - 1 + !!document.querySelector('dialog[open]');
let quiet = false, swiped = false;   // quiet: the game itself is taking steps away. swiped: the browser has already shown the way back
function moved() { const how = follow(); if (how) window.MOVED?.(how, swiped); }
function steps() {
  if (going()) return;
  moved(); if (quiet) return;
  if (!history.state) history.replaceState({deep: 0}, '', SITE ? SITE + location.search + location.hash : undefined);   // the start page comes before whatever was opened
  const now = level(), deep = +history.state.deep || 0;
  if (!now) document.title = homeTitle;
  if (now < deep) { quiet = true; history.go(now - deep); return; }
  for (let n = deep + 1; n <= now; n++) history.pushState({deep: n}, '');
  if (now) address();
}
// The app's motion.js (../fifty-fast-ios/src) changes the screen a moment after the tap. The step is made during the tap, or going back in that moment would leave the game.
// If the screen turns out to lead elsewhere, steps() sets it right.
window.AHEAD = () => { if (!quiet && history.state) history.pushState({deep: (+history.state.deep || 0) + 1}, ''); };
window.SETTLE = () => steps();
const noLink = () => { if (location.hash && !document.body.classList.contains('dare')) history.replaceState(history.state, '', location.pathname + location.search); };
// An iPhone slides the old screen away itself as the player swipes back. Newer versions say so; older ones always do it. The app has its own swipe (native.js) and sets SWIPED.
const slides = e => window.SWIPED ?? e.hasUAVisualTransition ?? (/iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
addEventListener('popstate', e => {
  if (!history.state) return;   // a friend's link opened in this tab, which game.js deals with
  if (quiet) { quiet = false; noLink(); return steps(); }
  const deep = +history.state.deep || 0; swiped = slides(e);
  if (level() > deep) noLink();   // or the friend's link that this round came from would open again
  for (let was = Infinity; level() > deep && level() < was;) {   // a round with answers goes to its result first, which is no step back
    was = level();
    const box = document.querySelector('dialog[open]');
    if (box) box.close(); else ([$('account-back'), $('group-back'), $('back'), $('places-back')].find(b => b?.checkVisibility()) || $('menu')).click();
    moved();
  }
  steps(); swiped = false;
});
history.scrollRestoration = 'manual';   // game.js puts the start page back where it was
const screens = new MutationObserver(steps);
screens.observe(document.body, {attributeFilter: ['class']}); screens.observe(root, {attributeFilter: ['data-group', 'data-going', 'data-account']});
new MutationObserver(steps).observe(document.body, {attributeFilter: ['open'], subtree: true}); steps();   // pop-ups. An observer watches one element in one way only

/* ---------- keyboard ---------- */
// Phones lay the keyboard over the page. --seen is the height that is still visible, and phone.css fits the question into it.
// --under is what the keyboard covers in the iPhone app; pop-ups and long pages stay clear of it. Safari does that itself.
const view = window.visualViewport;
let wide = innerWidth, room = Infinity, turned = 0;   // turned: when the phone was last turned on its side or back, or the app's keyboard opened
function fit() {
  if (!view || view.scale > 1.01) return;   // leave the page alone while someone has zoomed in
  // The iPhone app says itself how much is left above the keyboard, because its page isn't always told.
  const own = window.FiftyFastApp?.seen || Infinity, seen = Math.min(view.height, own), under = own < innerHeight ? innerHeight - own : 0;
  root.style.setProperty('--seen', seen + 'px'); root.style.setProperty('--under', under + 'px'); root.toggleAttribute('data-under', !!under);
  const typing = innerWidth < 600 && (own < Infinity || innerHeight - seen > 150);
  seen < (typing ? 640 : 520) ? root.setAttribute('data-tight', seen < 280 ? 'least' : '') : root.removeAttribute('data-tight');
  const box = document.activeElement;
  // iPhones may scroll to the box themselves at the same moment, and both together push it off the top.
  if (innerWidth !== wide || own < Infinity && own !== room) { wide = innerWidth; turned = Date.now(); setTimeout(fit, 700); }   // and once more when everything is in place
  room = own;
  const turning = Date.now() - turned < 1500;
  if ((under || turning) && box?.matches('input') && !document.body.classList.contains('play')) {   // room under it for what it finds
    const {top, bottom} = box.getBoundingClientRect();
    if (box.closest('dialog')) box.scrollIntoView({block: 'nearest'});
    else if (under && bottom > seen * .6 || turning && (top < 0 || bottom > seen)) scrollBy(0, top - seen * .3);
  }
  if (document.body.classList.contains('play') && (scrollY || view.offsetTop)) scrollTo(0, 0);   // iPhones scroll the page to reach the answer box
}
if (view) { view.addEventListener('resize', fit); view.addEventListener('scroll', fit); fit(); }

/* ---------- the bar around the game ---------- */
// Phones colour their own bars to match the page, including after the light and dark switch.
const bars = [...document.querySelectorAll('meta[name=theme-color]')], usual = bars.map(m => m.content);
const colour = () => bars.forEach((m, i) => { m.content = {light: '#f1f1f2', dark: '#000000'}[root.dataset.theme] || usual[i]; });
new MutationObserver(colour).observe(root, {attributeFilter: ['data-theme']}); colour();

/* ---------- home screen ---------- */
const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
const android = /Android/.test(navigator.userAgent), INSTALLED = 'fifty-fast-installed';
let ask = null;   // Chrome's own install prompt, once it offers one. On a first visit that takes half a minute
const button = document.createElement('button');
button.id = 'install'; button.className = 'bare'; button.textContent = matchMedia('(pointer: coarse)').matches ? 'Add to home screen' : 'Install as an app'; button.hidden = installed || !apple;
$('modes').append(button);
const help = document.createElement('dialog');
help.id = 'install-help'; help.setAttribute('aria-labelledby', 'install-name');
help.innerHTML = '<div><h3 id="install-name">Add to home screen</h3>' + (android
  ? '<ol><li>Open your browser’s menu, often three dots.</li><li>Choose “Install app” or “Add to home screen”.</li></ol><p>It opens like an app and works offline. Your streak and best scores stay with you.</p></div>'
  : '<ol><li>Tap your browser’s Share button.</li><li>Choose “Add to Home Screen”.</li></ol><p>It opens like an app and works offline. Your streak and best scores start fresh there.</p></div>');
document.body.append(help); START.closer(help);
help.addEventListener('click', e => { if (e.target === help) help.close(); });
// Android has its own button on the start page's flag (#get, shown by start.js). Everywhere else it is the one under the modes.
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; if (android) localStorage.removeItem(INSTALLED); else button.hidden = false; });
addEventListener('appinstalled', () => { button.hidden = $('get').hidden = true; if (android) localStorage.setItem(INSTALLED, '1'); });
const install = async () => {
  if (!ask) return help.showModal();
  const prompt = ask; ask = null; button.hidden = true;   // each prompt can be shown once; Chrome sends another if it's turned down
  await prompt.prompt();
};
button.onclick = $('get').onclick = install;
}
