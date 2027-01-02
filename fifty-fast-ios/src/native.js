// What the iPhone app adds to the web game: the share sheet, vibration and a second copy of saved progress.
import {Directory, Filesystem} from '@capacitor/filesystem';
import {Haptics, ImpactStyle, NotificationType} from '@capacitor/haptics';
import {Keyboard, KeyboardStyle} from '@capacitor/keyboard';
import {LocalNotifications} from '@capacitor/local-notifications';
import {Preferences} from '@capacitor/preferences';
import {Share} from '@capacitor/share';
import {StatusBar, Style} from '@capacitor/status-bar';

const SITE = 'https://bianlee.github.io/knowmy50/', PRE = 'fifty-fast-';
const $ = id => document.getElementById(id), root = document.documentElement;
const quiet = p => p.catch(() => {});

/* ---------- sharing ---------- */
// The game uses these for its links, its two share buttons and the story picture. Closing the sheet counts as a failure, which is fine.
const base64 = blob => new Promise((done, fail) => {
  const r = new FileReader(); r.onload = () => done(r.result.split(',')[1]); r.onerror = () => fail(r.error); r.readAsDataURL(blob);
});
async function sharePicture(blob, name) {   // no text with it, because some apps take the text and drop the picture
  const {uri} = await Filesystem.writeFile({path: name, data: await base64(blob), directory: Directory.Cache});
  await Share.share({files: [uri]});
}
window.FiftyFastApp = {site: SITE, accounts: true, share: text => quiet(Share.share({text})), sharePicture: (blob, name) => quiet(sharePicture(blob, name))};

// A page of the app itself can't open in Safari, so the help and privacy pages open from the website.
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href="help.html"], a[href="privacy.html"], a[href^="../knowmy50/"]'); if (a) a.href = new URL(a.getAttribute('href'), 'https://bianlee.github.io/fifty-fast/').href;
}, true);

/* ---------- keyboard ---------- */
// The web view shrinks for the keyboard. In case it doesn't, FiftyFastApp.seen says how much height is left, and fit() in app.js uses the smaller of the two.
const app = window.FiftyFastApp, look = window.visualViewport;
let wide = 0, full = 0;
// How tall the page is without a keyboard. On a phone that is the screen, whichever way it is held. After turning it, innerHeight may still be missing the keyboard.
const tall = () => innerWidth === screen.width ? screen.height : innerWidth === screen.height ? screen.width : full;
const seen = px => { app.seen = px; look.dispatchEvent(new Event('resize')); };
quiet(Keyboard.addListener('keyboardWillShow', ({keyboardHeight: h}) => {
  if (!app.seen) full = innerHeight;
  wide = innerWidth; seen(h ? Math.max(0, tall() - h) : 0);
}));
quiet(Keyboard.addListener('keyboardWillHide', () => seen(0)));
addEventListener('resize', () => { if (app.seen && innerWidth !== wide) seen(0); });   // turned on its side: the numbers no longer fit

/* ---------- progress ---------- */
// iPhones may clear a web view's storage when space runs low, so progress is also kept in the app's own settings.
const mine = () => Object.keys(localStorage).filter(k => k.startsWith(PRE));
// The page saves these by itself as it opens. Alone they mean the storage was cleared, or the player is new.
const OWN = ['photo-type', 'trial', 'front'], played = () => mine().some(k => !OWN.includes(k.slice(PRE.length)));
let kept = '';
async function backUp() {
  if (!played()) return;   // never put an empty copy over a good one
  const all = JSON.stringify(Object.fromEntries(mine().map(k => [k, localStorage.getItem(k)])));
  if (all === kept) return;
  kept = all; await quiet(Preferences.set({key: 'progress', value: all}));
}
async function restore() {
  if (played()) return;
  const {value} = await Preferences.get({key: 'progress'});
  if (!value) return;
  for (const [k, v] of Object.entries(JSON.parse(value))) localStorage.setItem(k, v);
  location.reload(); return true;
}
const again = restore().catch(() => {});   // true when the page is about to open once more

/* ---------- the loading screen ---------- */
// CapacitorView.swift keeps it over the page until this says that the start page is there, with the photos and the font on its first screen.
addEventListener('DOMContentLoaded', async () => {
  if (await again) return;
  const frame = () => new Promise(requestAnimationFrame);
  const drawn = async () => {
    while (!START.shown()) await frame();   // the questions are still being read; then it is the promise of the first photos
    await START.shown(); await document.fonts.ready; await frame(); await frame();
  };
  await Promise.race([drawn(), new Promise(go => setTimeout(go, 4000))]).catch(() => {});   // should something be missing, the page is shown as it is
  window.webkit?.messageHandlers?.drawn?.postMessage(true);
});

/* ---------- vibration ---------- */
const say = $('say'), clock = $('clock');
new MutationObserver(() => {
  if (say.className === 'bad') quiet(Haptics.notification({type: NotificationType.Error}));
  else if (say.className === 'ok') quiet(/ found$/.test(say.textContent) ? Haptics.impact({style: ImpactStyle.Light}) : Haptics.notification({type: NotificationType.Success}));
}).observe(say, {attributes: true, attributeFilter: ['class'], childList: true});
let low = false;
new MutationObserver(() => {   // one tap when the clock enters its last quarter
  const now = clock.className === 'low';
  if (now && !low && !$('ask').hidden) quiet(Haptics.impact({style: ImpactStyle.Medium}));
  low = now;
}).observe(clock, {attributes: true, attributeFilter: ['class']});

/* ---------- status bar and the keyboard's color ---------- */
const bar = () => {
  const dark = root.dataset.theme === 'dark';
  quiet(StatusBar.setStyle({style: dark ? Style.Dark : Style.Light})); quiet(Keyboard.setStyle({style: dark ? KeyboardStyle.Dark : KeyboardStyle.Light}));
};
new MutationObserver(bar).observe(root, {attributes: true, attributeFilter: ['data-theme']}); bar();

/* ---------- swiping back ---------- */
// The app's own part (SwipeBack in CapacitorView.swift) has the gesture and the pictures of earlier screens. Here it is told which step the page
// is on (app.js), when a screen is left, and when it may go back: not during a question, where a finger on the map would end the round, and not over a pop-up.
const tell = what => window.webkit?.messageHandlers?.swipeBack?.postMessage(what), step = () => +history.state?.deep || 0;
let told = '';
const where = () => {
  const now = {step: step(), may: !document.body.classList.contains('play') && !document.querySelector('dialog[open]')}, key = JSON.stringify(now);
  if (key !== told) { told = key; tell(now); }
};
// The picture shows what is on the screen at that moment. For a second step in the same moment it would be a wrong one.
const push = history.pushState, spots = []; let pushed = false, spot = 0;
addEventListener('scroll', () => { spot = scrollY; }, {passive: true});   // comes a frame later, so a screen that is being left still has its own
history.pushState = function (...a) {
  tell({left: step(), whole: !pushed}); if (!pushed) spots[step()] = spot; pushed = true; requestAnimationFrame(() => pushed = false);
  push.apply(this, a); where();
};
window.SWIPED = false;   // app.js: has the player seen the way back already?
window.SWIPE = async seen => {
  const frame = () => new Promise(requestAnimationFrame);
  window.SWIPED = seen;
  const gone = new Promise(go => addEventListener('popstate', go, {once: true})); history.back();
  await Promise.race([gone, new Promise(go => setTimeout(go, 800))]);
  window.SWIPED = false; where();
  if (seen) scrollTo(0, spots[step()] || 0);   // as in the picture that the player saw
  await frame(); await frame(); tell({drawn: true});
};
addEventListener('popstate', () => setTimeout(where));
new MutationObserver(where).observe(document.body, {attributes: true, attributeFilter: ['class', 'open'], subtree: true});
new MutationObserver(() => tell({forget: true})).observe(root, {attributes: true, attributeFilter: ['data-theme']});
tell({forget: true}); where();

/* ---------- the old daily reminder ---------- */
// Version 1.0 could set one. It is gone since 1.1 (Bian's choice), so reminders still waiting on a phone are taken back.
localStorage.removeItem(PRE + 'reminder');
quiet(LocalNotifications.getPending().then(({notifications: old}) => old.length && LocalNotifications.cancel({notifications: old.map(({id}) => ({id}))})));

/* ---------- when to save ---------- */
// Leaving the app, coming back to it, and reaching a result or the start screen.
document.addEventListener('visibilitychange', backUp);
let view = '';
new MutationObserver(() => {
  const now = document.body.classList.contains('end') ? 'end' : document.body.classList.contains('home') ? 'home' : '';
  if (now && now !== view) setTimeout(backUp, 500);   // once game.js has saved the streak
  view = now;
}).observe(document.body, {attributes: true, attributeFilter: ['class']});
