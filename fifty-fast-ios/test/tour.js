// A tour of the whole app on a simulated iPad or iPhone: first opening, a full daily game, typing, turning, Places, the leaderboard and the sign-in form.
// Only for the simulator check in knowmy50-tour.yml. After each step it asks test/helper.mjs for a picture and sends it the sizes.
// Nothing is saved on the server: sign-in answers are made up here, and no one is signed in.
(async () => {
const $$ = s => document.querySelector(s), sleep = ms => new Promise(d => setTimeout(d, ms));
// Waits for a sliding screen too: a slow simulator can take seconds to begin one (motion.js). One that never ends is a fault.
const wait = async ms => { await sleep(ms); if (await Promise.race([window.MOVING?.(), sleep(15e3).then(() => 'stuck')]) === 'stuck') log('ERROR a slide is stuck'); };
const ask = (path, body) => fetch('http://localhost:8199/' + path, {method: 'POST', body}).then(r => r.text(), e => log('helper: ' + e.message));
const log = text => fetch('http://localhost:8199/log', {method: 'POST', body: text}).catch(() => {});
addEventListener('error', e => log(`ERROR ${e.message || 'file ' + (e.target.src || e.target.href)} ${e.filename || ''}:${e.lineno || ''}`), true);
addEventListener('unhandledrejection', e => log('ERROR promise ' + (e.reason?.message || e.reason)));
const shown = e => e && e.getClientRects().length > 0, until = async (f, s = 20) => { for (const end = Date.now() + s * 1e3; Date.now() < end; await wait(100)) if (f()) return true; log('ERROR never came: ' + f); return false; };
let n = 0;
async function look(name) {
  await wait(1200);
  const e = document.activeElement, b = e && e !== document.body && e.getBoundingClientRect(), see = Math.min(innerHeight, app()?.seen || 1e4), bad = [];
  if (document.documentElement.scrollWidth > innerWidth) bad.push('PAGE TOO WIDE ' + document.documentElement.scrollWidth);
  if (b && b.height && (b.top < 0 || b.bottom > see)) bad.push(`FOCUS HIDDEN ${e.id} ${Math.round(b.top)} to ${Math.round(b.bottom)}`);
  for (const x of ($$('dialog[open]') || document).querySelectorAll('button,input,h1,h2,h3')) { const r = x.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > innerWidth + 1) && !x.closest('.sr')) bad.push(`OFF THE SIDE ${x.id || x.textContent.slice(0, 20)}`); }
  await log(`${String(++n).padStart(2, 0)} ${name}: ${innerWidth}x${innerHeight} screen ${screen.width}x${screen.height} viewport ${Math.round(visualViewport.height)} app ${app()?.seen} y ${Math.round(scrollY)} focus ${e?.id || e?.tagName} ${b ? Math.round(b.top) + '-' + Math.round(b.bottom) : ''} ${bad.slice(0, 6).join('; ')}`);
  if (!/PAGE|FOCUS|OFF/.test(bad) && $$('dialog[open]')) await log('  pop-up: in use ' + (e.id || e.tagName) + ', lines ' + [...$$('dialog[open]').querySelectorAll('button')].map(b => getComputedStyle(b).outlineStyle).join(' '));
  const t = Date.now(); if (await Promise.race([new Promise(d => requestAnimationFrame(() => requestAnimationFrame(() => d()))), sleep(10e3).then(() => 'frozen')])) await log('ERROR nothing drawn for ten seconds'); else if (Date.now() - t > 2000) await log(`  slow: ${Date.now() - t} ms to draw`);
  await ask('snap/' + String(n).padStart(2, 0) + '-' + name);
}
const app = () => window.FiftyFastApp;
async function turn(way) {
  window.webkit?.messageHandlers?.turn?.postMessage(way);
  await until(() => way === 'landscape' ? innerWidth === screen.height || innerWidth > screen.width : innerWidth <= screen.width); await wait(1500);
}
const tab = async k => { const t = [...document.querySelectorAll(`[data-tab=${k}]`)].find(shown); (t || $$({learn: '#learn', places: '#places-open', stats: '#stats-open', home: '#menu'}[k])).click(); await wait(500); };
const press1 = async s => { [...document.querySelectorAll(s)].find(shown)?.click(); await wait(800); };
const type = (box, text) => { box.focus(); box.value = text; box.dispatchEvent(new InputEvent('input', {bubbles: true})); };

const real = window.fetch;   // sign-in never reaches the server
window.fetch = (u, o) => /supabase\.co\/auth/.test(u?.url || u) ? Promise.resolve(new Response('{"code":400,"error_code":"invalid_credentials","msg":"Invalid login credentials"}', {status: 400, headers: {'content-type': 'application/json'}})) : real(u, o);

await until(() => document.readyState === 'complete'); await wait(3000);
const only = window.TOUR_MODES;   // set when this run is for some modes only, because a slow simulator can't get through everything at once
if (only === 'opening') {   // the start page, loaded eight times: is it there one second and five seconds later?
  const k = +(sessionStorage.opened || 0); sessionStorage.opened = k + 1;
  await log(`opening ${k}: paint ${performance.getEntriesByType('paint').map(e => Math.round(e.startTime)).join(' ') || 'none'}, loaded ${Math.round(performance.timing.loadEventEnd - performance.timing.navigationStart)}`);
  await ask(`snap/${k}-early`); await wait(5000); await ask(`snap/${k}-late`);
  if (k < 7) return location.reload(); await log('tour done'); return ask('done');
}
const extras = /extras/.test(only);   // also every photo, more photo questions, state cards, and a filled log with its share picture
if ((extras || only === 'slides') && !localStorage.getItem('fifty-fast-places')) {
  const t = Math.floor(Date.now() / 1000), all = a => Object.fromEntries(a.map(k => [k, [1, t]]));
  localStorage.setItem('fifty-fast-places', JSON.stringify({v: 1, states: all(['CA', 'TX', 'WA', 'NY', 'FL', 'CO', 'IL', 'MA', 'HI', 'AK', 'UT', 'GA']), cities: all(['Seattle, WA', 'Chicago, IL', 'Boston, MA']), airports: all(['DEN', 'JFK'])})); localStorage.setItem('fifty-fast-parks', JSON.stringify(all(['Yosemite', 'Zion'])));
  location.reload(); return;
}
await look('first');
if (extras) {
  await until(() => window.CARDS_IN); const bad = [], keys = Object.keys(PHOTOS);
  for (const k of keys) { const i = new Image; i.src = `photos/${k}.avif`; await i.decode().catch(() => bad.push(k)); }
  await log(`photos: ${keys.length}, not shown: ${bad.join(' ') || 'none'}`);
  await tab('places'); await wait(800); await look('places-filled'); scrollTo(0, 700); await look('places-filled-down'); scrollTo(0, 0);
  $$('#places-share').click(); await wait(3000); await look('story'); $$('dialog[open] button[aria-label=Night]')?.click(); await wait(1500); await look('story-night'); $$('#story-close').click(); await wait(500);
  await tab('learn'); await wait(500); $$('#fifty button').click(); await wait(1500);
  for (const i of [1, 4, 42]) { $$('#jump').click(); await wait(300); $$(`#jump-box .chip[value="${i}"]`).click(); await wait(2500); await look('state-' + i); scrollTo(0, 1e5); await look('state-' + i + '-down'); scrollTo(0, 0); }
  await tab('home'); await wait(500); if (!document.body.classList.contains('home')) { $$('#back').click(); await wait(700); } if (!document.body.classList.contains('home')) await tab('home');
}
if (only === 'slides') {   // every kind of way in and back, by the buttons themselves, then quick ones, then on its side
  const go = async (s, name) => { const e = [...document.querySelectorAll(s)].find(shown); if (!e) return log('ERROR nothing to tap for ' + name + ': ' + s); e.click(); await wait(900); await look(name); };
  for (const side of ['', '-side']) {
    if (side) await turn('landscape');
    for (const i of [1, 3]) { await go(`#groups button:nth-of-type(${i})`, `group-${i}${side}`); if (shown($$('#group-back'))) await go('#group-back', `group-${i}-back${side}`); }
    await tab('learn'); await look('learn' + side); await go('#fifty button', 'states' + side); await go('#back', 'states-back' + side);
    await go('#decks button', 'learn-group' + side); scrollTo(0, 300); await look('learn-group-down' + side); scrollTo(0, 0); await go('#decks button', 'learn-in' + side); await go('#back', 'learn-out' + side);
    await tab('places'); await look('places' + side); await go('#places-rows button', 'places-row' + side); if (shown($$('#places-back'))) await go('#places-back', 'places-row-back' + side);
    await tab('stats'); await look('stats' + side); await tab('home'); await look('home' + side);
    for (let k = 0; k < 3; k++) for (const t of ['learn', 'places', 'stats', 'home']) { const b = [...document.querySelectorAll(`[data-tab=${t}]`)].find(shown); b?.click(); await sleep(120); }   // taps faster than a slide
    await wait(1500); await look('after-quick-taps' + side); await tab('learn'); await look('learn-again' + side); await tab('home'); await look('home-again' + side);
  }
  await turn('portrait'); await look('upright');
}
if (only === 'ends') {   // pulled past the end and the top of every long page, light and dark: the gap has the page's color, and nothing is empty on the way down
  const pull = async (name, o = {}) => {
    const got = new Promise(d => window.PULLED = d), bar = $$('#tabs'), far = o.far || 110; window.webkit.messageHandlers.pull.postMessage({far, steps: 20, hold: 500, bar: shown(bar) && innerWidth <= 600 ? bar.offsetHeight : 0, ...o});
    const r = await Promise.race([got, sleep(25e3)]); if (!o.quiet) await ask(`snap/${String(++n).padStart(2, 0)}-${name}`);
    const want = getComputedStyle(document.body).backgroundColor.match(/\d+/g).join(), near = r && want.split(',').every((v, i) => Math.abs(v - r.color.split(',')[i]) < 8);
    if (r) r.now = [document.getAnimations().length, document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.id, Math.round(scrollY), document.documentElement.scrollHeight].join();
    await log(`${near ? 'ok' : o.old ? 'as before' : 'WRONG'} ${name}: page ${want} ${JSON.stringify(r)} bar ${bar && Math.round(bar.getBoundingClientRect().bottom)} of ${innerHeight}`); await sleep(3200); };
  for (const mode of ['light', 'dark']) {
    if (document.documentElement.dataset.theme !== mode && !(mode === 'light' && !document.documentElement.dataset.theme)) $$('#theme').click(); await wait(600);
    await pull(mode + '-home-old', {old: 1}); await pull(mode + '-home-top-old', {old: 1, far: -110, steps: 1});
    for (const t of ['home', 'learn', 'places', 'stats']) { await tab(t); await wait(700); await pull(`${mode}-${t}-end`); await pull(`${mode}-${t}-top`, {far: -110, steps: 1, quiet: t !== 'home'}); }
    await tab('learn'); await press1('#decks button'); await pull(mode + '-shelf-end'); await press1('#decks button'); await sleep(2500); await ask(`snap/${String(++n).padStart(2, 0)}-${mode}-card`); await pull(mode + '-card-end'); await ask(`snap/${String(++n).padStart(2, 0)}-${mode}-card-after`); await tab('home'); await wait(600);
  }
}
if (only === 'zoom') {   // no page can be zoomed, on any screen or in any text box; with the website's viewport, for comparison, it can. The map still zooms by itself
  const zoom = async name => { const r = await new Promise(d => { window.ZOOMED = d; window.webkit.messageHandlers.zoomer.postMessage({}); }); await log(`${r.then === 1 && r.was === 1 && r.most === 1 && visualViewport.scale === 1 ? 'ok' : 'ZOOMS'} ${name}: ${JSON.stringify(r)} ${visualViewport.scale}`); await wait(600); };
  const boxes = async name => { for (const box of [...document.querySelectorAll('input')].filter(shown)) { box.focus(); await wait(1500); await zoom(`${name}, typing in ${box.id || box.type}`); box.blur(); await wait(900); } };
  for (const t of ['home', 'learn', 'places', 'stats']) { await tab(t); await wait(900); await zoom(t); await boxes(t); }
  await tab('places'); await wait(900);
  const map = $$('#map'), box = () => map.getAttribute('viewBox'), was = box(), r = map.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
  const fingers = (type, gap) => { const list = gap ? [-1, 1].map((d, i) => new Touch({identifier: i, target: map, clientX: x + d * gap, clientY: y, pageX: x + d * gap, pageY: y + scrollY})) : []; map.dispatchEvent(new TouchEvent(type, {touches: list, targetTouches: list, changedTouches: list, bubbles: true, cancelable: true})); };
  try { fingers('touchstart', 30); await wait(50); fingers('touchmove', 60); await wait(50); fingers('touchend', 0); await wait(600); await log(`${box() !== was ? 'ok' : 'WRONG'} two fingers on the map: ${was} > ${box()}`); } catch (e) { await log('no touches here: ' + e.message); }
  await zoom('map zoomed in'); await look('map-zoomed');
  await tab('home'); await wait(700); $$('#login').click(); await wait(900); await zoom('sign-in page'); await boxes('sign-in page'); history.back(); await wait(900);
  if (innerWidth <= 600) { $$('[data-open=states]').click(); await wait(800); }
  $$('#mode-all').click(); await wait(1000); if ($$('dialog[open]')) { await zoom('pop-up'); $$('#levels button').click(); await wait(1500); }
  await zoom('a question'); await boxes('a question'); $$('#back').click(); await wait(900);
  const view = $$('meta[name=viewport]'), now = view.content;
  view.content = 'width=device-width,initial-scale=1,viewport-fit=cover'; await wait(800); await zoom('FOR COMPARISON, as before'); view.content = now; await wait(800); await zoom('and back');
}
if (only === 'film') {   // the ways between screens, one after the other with a rest between, filmed by helper.mjs: read the film frame by frame
  const step = async (name, s, ms = 1100) => { const e = typeof s === 'string' ? [...document.querySelectorAll(s)].find(shown) : s; await log(`film ${name}${e ? '' : ' NOTHING TO TAP'}`); e?.click(); await sleep(ms); };
  await ask('film/start'); await sleep(1500); await log('film begins');
  for (const y of [0, 420]) for (const i of [0, 1, 3]) { scrollTo(0, y); await sleep(600); await step(`group ${i} y${y}`, document.querySelectorAll('#groups button')[i]); await step('group back', '#group-back'); }
  scrollTo(0, 0); await sleep(500);
  for (const t of ['learn', 'places', 'stats', 'home', 'places', 'home']) await step('tab ' + t, `[data-tab=${t}]`);
  await step('tab learn', '[data-tab=learn]'); await step('deck', '#decks button'); await step('card', '#decks button'); await step('back', '#back'); await step('back', '#back'); await step('tab home', '[data-tab=home]');
  await step('group', '[data-open=photos],#groups button:nth-of-type(2)'); await step('mode', '#mode-flags'); await step('round', '#levels button, dialog[open] .chip', 2500); await step('back', '#back'); await step('to the start', '#back'); await step('group back', '#group-back');
  await step('place', '[data-tab=places]'); await step('state', '#places-rows button'); await step('places back', '#places-back'); await step('tab home', '[data-tab=home]'); await step('account', '#login', 1500); await step('account back', '#account-back');
  await log('film ends'); await ask('film/stop');
}
if (only === 'swipes') {   // the swipe back, by the app's own code but without a finger (Finger in the workflow): from every screen, half ones, quick ones, then any order
  const finger = o => window.webkit.messageHandlers.finger.postMessage(o), at = () => `${[...document.body.classList].filter(c => c !== 'new').join('.')}${document.documentElement.dataset.group ? '/' + document.documentElement.dataset.group : ''} ${history.state?.deep || 0} y${Math.round(scrollY)}`;
  let count = 0, wrong = 0; const sums = [];
  const to = window.scrollTo, moves = []; window.scrollTo = function (...a) { moves.push(`to ${a[1]} at ${Math.round(scrollY)}`); return to.apply(this, a); }; addEventListener('scroll', () => moves.push(Math.round(scrollY)));
  const swipe = async (name, {to = .7, speed = 600, want, shot} = {}) => {   // want: the screen it should lead to
    const was = at(), got = new Promise(d => window.FINGER = d); moves.length = 0; finger({to, speed, hold: shot ? 2500 : 0});
    if (shot) { await sleep(900); await ask(`snap/${String(++n).padStart(2, 0)}-${name}-half`); }
    const r = await Promise.race([got, sleep(15e3).then(() => null)]); await wait(200);
    const ok = r && (r.refused || (r.blank < .99 && r.left === 0 && r.jump < .06)) && (!want || (want === 'same' ? at() === was : at().startsWith(want))); count++; if (!ok) wrong++;
    await log(`${ok ? 'ok' : 'WRONG'} ${name}: ${was} > ${at()} ${r ? JSON.stringify(r) : 'no answer'}${ok ? '' : ' scrolled ' + moves.join(', ')}`);
    if (r && !r.refused) sums.push(r); if (shot || !ok) await ask(`snap/${String(++n).padStart(2, 0)}-${name}`);
  };
  const press = async (s, ms = 800) => { const e = [...document.querySelectorAll(s)].find(shown); if (!e) return log('ERROR nothing to tap: ' + s); e.click(); await wait(ms); };
  const phone = innerWidth <= 600;
  for (const y of [0, 400]) {
    for (const t of ['learn', 'places', 'stats']) { scrollTo(0, y); await wait(300); await tab(t); await wait(700); await swipe(`${t}-${y}`, {want: 'home 0 y' + y, shot: t === 'places'}); }
    for (const t of ['learn', 'places', 'stats']) { scrollTo(0, y); await wait(300); await tab(t); await wait(500); scrollTo(0, 300); await wait(300); await swipe(`${t}-${y}-down`, {want: 'home 0 y' + y}); }
    if (phone) for (const g of document.querySelectorAll('#groups button')) { scrollTo(0, y); await wait(300); const id = g.dataset.open; g.click(); await wait(700); await swipe(`card-${id}-${y}`, {want: 'home 0 y' + y, shot: id === 'states'}); }
  }
  scrollTo(0, 0); await wait(300);
  await tab('places'); await wait(600); await swipe('half', {to: .3, speed: 0, want: 'same', shot: true}); await swipe('half-back', {to: .8, speed: -600, want: 'same'}); await swipe('flick', {to: .12, speed: 1500, want: 'home 0'});
  await tab('learn'); await wait(500); scrollTo(0, 250); await wait(300); await press('#decks button'); await swipe('shelf-250', {want: 'learn.topics 1 y250'}); await press('#decks button'); await press('#decks button'); await swipe('card-to-shelf', {want: 'learn', shot: true}); await swipe('shelf-to-learn', {want: 'learn.topics 1 y250'}); await swipe('learn-to-home', {want: 'home 0'});
  await tab('learn'); await wait(500); await press('#decks button'); await press('#decks button'); for (let k = 0; k < 3; k++) await swipe('quick-' + k, {to: .5, speed: 1800}); await log('after three quick ones: ' + at());
  if (!document.body.classList.contains('home')) { await tab('home'); await wait(700); }
  for (const y of [0, 400]) { scrollTo(0, y); await wait(300); await press('#login'); await swipe('account-' + y, {want: 'home 0 y' + y, shot: true}); }
  scrollTo(0, 0); await press('#login'); await swipe('account-half', {to: .3, speed: 0, want: 'same'}); const email = [...document.querySelectorAll('input')].find(shown); if (email) { type(email, 'someone'); await wait(1500); } await swipe('account-typing', {want: 'home 0', shot: true}); await wait(800);
  await tab('places'); await wait(700); type($$('#places-find'), 'Denv'); await wait(1500); await swipe('search-with-keyboard', {shot: true}); await wait(1000); if (!document.body.classList.contains('home')) { await tab('home'); await wait(700); }
  if (phone) await press('[data-open=states]'); await press('#mode-find'); await swipe('in-a-round', {want: 'same'}); await press('#back'); await wait(600); if (phone) await swipe('group-after-round', {want: 'home 0'});
  if (phone) await press('[data-open=states]');
  await press('#mode-all', 1000); if ($$('dialog[open]')) { await swipe('over-a-pop-up', {want: 'same'}); await press('#levels button', 1500); document.activeElement.blur(); await wait(800); await press('#skip', 1500); await until(() => document.body.classList.contains('end')); await wait(1000); await swipe('result', {shot: true}); }
  if (!document.body.classList.contains('home')) { await tab('home'); await wait(700); }
  $$('#theme').click(); await wait(500); await tab('stats'); await wait(600); await swipe('dark', {want: 'home 0', shot: true}); $$('#theme').click(); await wait(500);
  await tab('stats'); await wait(300); $$('#theme').click(); await wait(600); await swipe('no-picture', {want: 'home 0'}); $$('#theme').click(); await wait(500);
  let seed = 7; const any = k => (seed = seed * 48271 % 2147483647) % k;
  for (let k = 0; k < 120; k++) {   // anything a hand might do
    const open = $$('dialog[open]'), all = [...(open || document).querySelectorAll('button,#tabs b')].filter(e => shown(e) && !e.disabled && !/login|theme|share|get|drop|photo/.test(e.id) && !/share|sign in/i.test(e.textContent) && e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0);
    if (!open && !document.body.classList.contains('play') && history.state?.deep && any(3)) await swipe('any-' + k, {to: .2 + any(7) / 10, speed: any(2) ? 900 : 100});
    else if (any(5) === 0) scrollTo(0, any(1200)); else all[any(all.length)]?.click();
    await sleep([60, 250, 700][any(3)]); if (k % 20 === 19) await log(`  any ${k}: ${at()}`);
  }
  const most = f => Math.max(...sums.map(f)); await log(`swipes: ${count}, wrong ${wrong}, emptiest ${most(r => r.blank)}, largest jump ${most(r => r.jump)}, longest to settle ${most(r => r.ms)} ms`);
}
if (!only || only === 'main') {
await turn('landscape'); await look('first-side'); await turn('portrait');

// the daily game, answered with real taps on the choices
$$('#daily').click();
for (let i, was = 0; ; was = i) {   // the clock runs on while a slow simulator takes its picture, so a question can be over before its turn
  await until(() => document.body.classList.contains('end') || parseInt($$('#step').textContent) > was); if (document.body.classList.contains('end')) break;
  await wait(700); i = parseInt($$('#step').textContent);
  await look('daily-' + i);
  if (i === 2 || i === 7 || i === 8) { await turn('landscape'); await look('daily-' + i + '-side'); await turn('portrait'); }
  if (i === 8) { $$('#guess').focus(); await wait(1500); await look('daily-list-keyboard'); }
  for (let k = 0; k < 6 && $$('#step').textContent.startsWith(i + ' of') && document.body.classList.contains('play'); k++) {
    const pick = [...document.querySelectorAll('#picks button:enabled')].find(shown), now = () => $$('#step').textContent + $$('#skip').textContent, was = now();
    if (pick && !k) pick.click(); else if (shown($$('#skip'))) $$('#skip').click();
    for (let t = 0; t < 60 && now() === was && document.body.classList.contains('play'); t++) await wait(100);   // a slow simulator must not get the next question's tap
    await wait(1500);
  }
}
await until(() => document.body.classList.contains('end')); await wait(1500); await look('result');
await turn('landscape'); await look('result-side'); scrollTo(0, 1e5); await look('result-end'); await turn('portrait');
$$('#back').click(); await wait(500); await look('start-after');

// typed answers, with the keyboard, upright and on its side
$$('#mode-caps').click(); await wait(800); $$('dialog[open] #level-down')?.click(); await wait(1500);
const typed = setInterval(() => { if (document.activeElement?.id !== 'guess') $$('#guess').focus(); }, 800);
await look('typed'); await turn('landscape'); await look('typed-side'); await turn('portrait'); await look('typed-back');
clearInterval(typed); document.activeElement.blur(); await look('typed-closed'); $$('#back').click(); await wait(600);

// Places, with the search
await tab('places'); await look('places');
type($$('#places-find'), 'Denv'); await look('places-search'); await turn('landscape'); await look('places-search-side'); await turn('portrait');
type($$('#places-find'), ''); document.activeElement.blur();

// Stats, the leaderboard and the sign-in form
await tab('stats'); await look('stats'); $$('[data-show=board]').click(); await wait(4000); await look('leaderboard');
await turn('landscape'); await look('leaderboard-side'); await turn('portrait');
$$('#login').click(); await wait(1000); await look('signin');
const boxes = () => [...document.querySelectorAll('dialog[open] input')].filter(shown);
if (boxes()[0]) { type(boxes()[0], 'player@example.com'); await look('signin-keyboard'); await turn('landscape'); await look('signin-side'); await turn('portrait'); }
const pass = boxes().find(b => b.type === 'password'); if (pass) { type(pass, 'not-a-password'); await look('signin-password'); pass.form ? pass.form.requestSubmit() : $$('dialog[open] .go').click(); await wait(3000); await look('signin-refused'); }
$$('dialog[open] .x')?.click(); await wait(500);

await tab('learn'); await look('learn');
await tab('home'); scrollTo(0, 1e5); await look('home-end'); scrollTo(0, 0);
}
// one question of every mode, and its answer
for (const id of [...document.querySelectorAll('[id^=mode-]')].map(b => b.id).filter(id => !only || new RegExp(`^mode-(${only})$`).test(id))) {
  if ($$('#' + id).disabled) { await log('not open: ' + id); continue; }
  $$('#' + id).click(); await wait(500);
  if (/-(all|cities)$/.test(id)) await look(id + '-choose');   // no line around a choice nobody made
  for (let k = 0; k < 3 && $$('dialog[open]'); k++) { [...$$('dialog[open]').querySelectorAll('button')].find(b => !/close/.test(b.id) && b.textContent.trim()).click(); await wait(500); }
  if (!await until(() => document.body.classList.contains('play'), 5)) continue;
  await look(id); const pick = [...document.querySelectorAll('#picks button:enabled')].find(shown);
  if (pick) pick.click(); else if (shown($$('#skip'))) $$('#skip').click();
  await look(id + '-answer');
  if (extras && /skylines|sights|parks/.test(id)) for (let k = 2; k < 7; k++) { $$('#skip').click(); await wait(400); if (/Next/.test($$('#skip').textContent)) { await look(`${id}-${k}-after`); $$('#skip').click(); } await wait(600); await look(`${id}-${k}`); }
  document.activeElement.blur(); $$('#back').click(); await wait(700);
  if ($$('dialog[open]')) { await log('pop-up after ' + id + ': ' + $$('dialog[open]').textContent.trim().slice(0, 80)); [...$$('dialog[open]').querySelectorAll('button')].filter(b => b.textContent.trim()).at(-1).click(); await wait(500); }
  if (!document.body.classList.contains('home')) { $$('#back').click(); await wait(700); }
}
await log('tour done'); await ask('done');
})();
