(async () => {
const $ = id => document.getElementById(id);
const APP = window.FiftyFastApp, SITE = APP ? APP.site : new URL('../knowmy50/', document.baseURI).href;
const {S, FIFTY, once, QUICK_SECS, short, file, flagQ, BANK, FIGURES, AIRPORTS, airportQs, AIRPORT_OF, AREA_OF, AREA_QS, COLLEGES, ALL_CITIES, SPORTS,
SIGHTS, PARKS, PARK_QS, HALLS, HALL_CLUES, SKIES, skyOf, FIND, SHAPES, MYSTERIES, LEFT_OUT, leftOut, DUELS, rounds, FACT_DECKS, cardQs, clueList, idOf, ids, picked, choices,
isRight, cardOf, today, dailySet, apart, upcoming, redraw, everyQuestion, vary, varied, mixOf, mixedKind, finds, MODES, RUNS, TIMED, HARD} = await Bank({
look: b => look(b), say: (cls, text) => say(cls, text), settle: (right, share) => settle(right, share), waiting: () => wait, busy: () => wait || waiting || tooSoon(),
closeAt: b => { CLOSE.splice(0, 4, ...b || NORTHEAST); closeUp(null); }, overview: () => zoomTo(null)
});
function answerLink(c, back) {
const at = cardOf().get(`${c.q}|${c.a}`); if (!at) return c.a;
const b = document.createElement('button'); b.type = 'button'; b.className = 'bare'; b.textContent = c.a; b.title = 'See its Learn card';
b.addEventListener('click', () => { const y = scrollY; learnPage.card(...at, () => { back(); scrollTo(0, y); }); });
return b;
}
const stateCard = (id, back) => learnPage.card('states', JOINED.findIndex(j => j[0] === id), back);
/* ---------- checking answers ---------- */
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, m => m === '-' ? ' ' : '').replace(/\s+/g, ' ').trim()
.replace(/^the /, '').replace(/^(lake|mount|mt) /, '').replace(/ (river|lake)$/, '').replace(/^st /, 'saint ');
const answers = list => list.flatMap(c => [c.a, ...(c.also || [])]).map(norm);
const KNOWN = once(() => new Set([...answers(Object.values(BANK).flat().filter(c => !c.pick)), ...STATES.map(s => norm(s.n)), ...Object.values(CAPITALS).map(norm)]));
const EVERY = once(() => new Set([...KNOWN(), ...answers(COLLEGES)]));
function dist(a, b) {
let old = [], p = [...Array(b.length + 1).keys()];
for (let i = 1; i <= a.length; i++) {
const r = [i];
for (let j = 1; j <= b.length; j++) {
r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) r[j] = Math.min(r[j], old[j - 2] + 1);
}
old = p; p = r;
}
return p[b.length];
}
function near(guess, target, own = [target]) {
const d = dist(guess, target), allow = target.length > 8 ? 2 : target.length > 4 ? 1 : 0;
if (d > allow || EVERY().has(guess)) return false;
for (const k of KNOWN()) if (!own.includes(k) && dist(guess, k) <= d) return false;
return true;
}
const accepts = c => [c.a, ...(c.also || [])].map(norm);
const joined = s => norm(s.replace(/[\s-]+/g, '')), forms = c => [c.a, ...(c.also || [])];
const spaceless = (c, text) => forms(c).some(a => joined(a) === joined(text) || joined(a) === joined(text + 'city') && !KNOWN().has(norm(text)))
|| accepts(c).includes(norm(text.trim().toLowerCase().replace(/^\S+(?= )/, w => ['lake', 'mount'].find(k => dist(w, k) === 1) || w)));
/* ---------- storage ---------- */
const load = (k, or) => { try { return JSON.parse(localStorage.getItem('fifty-fast-' + k)) ?? or; } catch { return or; } };
const save = (k, v) => { try { localStorage.setItem('fifty-fast-' + k, JSON.stringify(v)); } catch {} };
/* ---------- pictures ---------- */
const flagUrl = id => `flags/${id}.webp`;
const photoUrl = key => `photos/${key}.${PHOTO_TYPE}`;
const named = c => !!(c?.flag && c.q && NAMED_FLAGS.includes(c.flag));
const pictureOf = c => c?.flag ? flagUrl(named(c) ? `plain/${c.flag}` : c.flag) : c?.photo ? photoUrl(c.photo) : '';
const held = {}; let queue = [], busy = 0;
function ahead(cards) {
const urls = cards.flatMap(c => [pictureOf(c), named(c) && flagUrl(c.flag)]).filter(u => u && !held[u]);
queue = [...new Set([...urls, ...queue])]; pump();
}
function pump() {
while (busy < 2 && queue.length) {
const u = queue.shift(), i = held[u] = new Image(); busy++;
i.onload = () => { busy--; pump(); }; i.onerror = () => { delete held[u]; busy--; pump(); }; i.src = u;
}
}
const AHEAD = ['quick', 'skylines', 'sights', 'parks', 'capitols', 'flags'];
function preload() {
if (navigator.connection?.saveData) return;
const [quick, ...rounds] = AHEAD.map(k => upcoming(k).filter(pictureOf)), firsts = n => rounds.flatMap(r => r.slice(0, n));
ahead([...firsts(1), ...quick, ...(navigator.serviceWorker?.controller ? [...FIFTY.map(s => flagQ(s.id)), ...firsts(3), ...learnPage.firsts()] : [])]);
learnPage.coversAhead();
}
const whenIdle = job => window.requestIdleCallback ? requestIdleCallback(job) : setTimeout(job, 100);
const inTurn = jobs => jobs.length && whenIdle(() => { const until = performance.now() + 10; do jobs.shift()(); while (jobs.length && performance.now() < until); inTurn(jobs); });
const draws = () => AHEAD.map(k => () => upcoming(k)), idle = () => inTurn([...draws(), preload]);
const prepare = () => inTurn([() => { prepared = true; }, loadSpots, ...varied(), ...rounds.parts, ...draws(), preload, loadOutlines, ...DUELS.parts, () => { if (!short && !navigator.connection?.saveData && load('daily', null)?.day !== today()) ahead(dailySet(today()).filter(pictureOf)); }, KNOWN, EVERY, Stats.prepare, () => { warm = true; if (!$('home').hidden) countMissed(); }]);
const loadVariety = once(() => new Promise(done => { const e = document.createElement('script'); e.src = $('variety').href; e.onload = () => { vary(); Stats.renew(); done(); }; e.onerror = done; document.head.append(e); }));
const pictures = c => [...(PHOTOS[c.photo] ? [{photo: c.photo}] : []), ...ids(c.flags || c.state).map(flag => ({flag}))];
const whenIn = job => document.addEventListener('cards-in', job, {once: true});
function credit(to, key, how) {
if (!window.CARDS_IN) return whenIn(() => credit(to, key, how));
const [shows, by, licence, file] = PHOTOS[key], link = (text, href) => { const a = document.createElement('a'); a.textContent = text; a.href = href; if (to.id === 'maker') a.target = '_blank'; return a; };
const [, kind, version, place] = licence.match(/^CC (BY(?:-SA)?) ([\d.]+) ?(\w*)/) || [], page = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file.replaceAll(' ', '_'));
const terms = kind ? link(licence, `https://creativecommons.org/licenses/${kind.toLowerCase()}/${version}/${place ? place + '/' : ''}`) : by && licence !== 'CC0' ? licence.toLowerCase() : licence;
if (how === 'short') return to.replaceChildren(link(shows, page), ', ', by ? by + ', ' : '', terms);
to.replaceChildren(how ? 'Photo: ' : `${shows}. `, by ? by + ', ' : '', terms, ', ', how ? 'Wikimedia Commons' : link('Wikimedia Commons', page));
}
/* ---------- map ---------- */
const NS = 'http://www.w3.org/2000/svg', path = {};
$('map').insertAdjacentHTML('afterbegin', '<pattern id="p-soft" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" class="paper"/><rect width="1.4" height="7" class="inked"/></pattern>');
for (const el of $('land').children) path[el.dataset.st] = el;
const paint = (id, cls) => { path[id].setAttribute('class', cls); if (/pop/.test(cls)) $('land').append(path[id]); };
const wipe = () => { look(); for (const s of STATES) paint(s.id, ''); $('fx').replaceChildren(); };
const fill = () => { look(); for (const s of STATES) paint(s.id, 'k' + s.k); $('fx').replaceChildren(); };
const dot = (c, r, cls) => { const e = document.createElementNS(NS, 'circle'); e.setAttribute('cx', c[0]); e.setAttribute('cy', c[1]); e.setAttribute('r', r); e.setAttribute('class', cls); $('fx').append(e); return e; };
const WHOLE = [-61, 11, 1021, 598];
let box = WHOLE, glide = 0, part = null;
const frame = b => {
const map = $('map'); box = b;
if (b === WHOLE) map.classList.remove('zoomed');
map.setAttribute('viewBox', b.join(' '));
const u = b[2] / (map.clientWidth || 1);
map.style.setProperty('--u', u); $('p-soft').setAttribute('patternTransform', `rotate(45) scale(${u})`);
zoomButtons();
};
function look(to = part || WHOLE, done) {
cancelAnimationFrame(glide);
if (!done) return frame(to);
const from = box, began = performance.now(), ms = calm.matches || from.every((v, i) => Math.abs(v - to[i]) < 1) ? 0 : 450;
const step = now => {
const t = ms ? Math.min(1, Math.max(0, now - began) / ms) : 1, e = t * t * (3 - 2 * t);
frame(from.map((v, i) => v + (to[i] - v) * e));
if (t < 1) glide = requestAnimationFrame(step); else done();
};
step(began);
}
const zoomed = () => { learnPage.zoomed(box); if (hasPlaces()) Places.marks(); };
function zoomTo(b, slow) {
const whole = slow ? unpadded() : WHOLE; if (box === WHOLE) box = whole;
part = b; $('map').classList.add('zoomed');
look(b || whole, slow && (() => { if (!part) look(); zoomed(); }));
}
function unpadded() {
const m = $('map'), on = m.classList.contains('zoomed'); m.classList.remove('zoomed');
const pad = parseFloat(getComputedStyle(m).paddingLeft), w = m.clientWidth, h = m.clientHeight, k = Math.max(WHOLE[2] / (w - 2 * pad), WHOLE[3] / (h - 2 * pad));
m.classList.toggle('zoomed', on);
return pad ? [WHOLE[0] - (w * k - WHOLE[2]) / 2, WHOLE[1] - pad * k, w * k, h * k] : WHOLE;
}
const ZOOMS = ['tap', 'places', 'stats', 'states'], zoomButtons = mapZoom({svg: $('map'), whole: WHOLE, most: () => document.body.classList.contains('states') ? 24 : 12, get: () => box, set: zoomTo, zoomed: () => !!part,
on: () => ZOOMS.some(c => document.body.classList.contains(c)), fixed: () => document.body.classList.contains('tap'), wheel: () => ['tap', 'places'].some(c => document.body.classList.contains(c)), done: () => zoomed()}).buttons();
const unzoom = () => { part = null; $('map').classList.remove('zoomed'); };
const inView = ([x, y]) => x > box[0] && x < box[0] + box[2] && y > box[1] && y < box[1] + box[3];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function burst(id, n = 9, far = 75) {
if (calm.matches || !$('map').getClientRects().length) return;
const z = box[2] / WHOLE[2];
for (let i = 0; i < n; i++) {
const e = dot(S[id].c, 6 * z, 'bit'), t = i * 2 * Math.PI / n; $('joy').append(e);
e.style.setProperty('--x', Math.cos(t) * far * z + 'px'); e.style.setProperty('--y', Math.sin(t) * far * z + 'px');
e.addEventListener('animationend', () => e.remove());
}
}
function landed() {
const c = G.set[G.i - 1], r = G.done.at(-1);
if (c && r && r.tier !== 'miss' && !c.list && !c.lit && !G.timer) c.st.forEach(id => paint(id, r.tier + ' pop on'));
}
function cheer(all) {
const got = [...new Set(G.done.flatMap((r, i) => r.got || (r.tier === 'miss' ? [] : G.set[i].st)))], gap = Math.min(70, 900 / got.length);
if (calm.matches) return;
got.forEach((id, i) => { path[id].style.setProperty('--wait', i * gap + 'ms'); path[id].classList.add('cheer'); });
if (all) got.filter((id, i) => i % Math.ceil(got.length / 12) === 0).forEach((id, i, few) => setTimeout(() => { if (!$('end').hidden) burst(id); }, 900 * i / few.length));
}
function repaint() {
wipe();
G.done.forEach((r, i) => G.set[i].st.forEach(id => { if (!r.got || r.got.includes(id)) paint(id, r.tier); else paint(id, 'miss'); }));
}
const loadOutlines = once(() => new Promise(done => { const e = document.createElement('script'); e.src = $('outlines').href; e.onload = e.onerror = done; document.head.append(e); }));
let SPOTS = '';
const loadSpots = () => { file('spots').catch(() => '').then(text => { SPOTS = text; }); };
const CALLED = {'New York City': 'New York', 'Jackson Hole': 'Jackson', 'Dallas-Fort Worth': 'Grapevine'};
function spotOf(name, st) {
const known = CALLED[name] || name;
for (const n of [known, known.replace(/\bSt\. /, 'Saint '), known.replace(/^Saint /, 'St. '), known.replace(/^St\. /, 'St ')]) {
const line = `\n${n}|${st}|`, i = SPOTS.indexOf(line);
if (i >= 0) return [{at: SPOTS.slice(i + line.length).split('\n', 1)[0].split('|').map(Number), name, st}];
}
return [];
}
function citiesIn(c) {
if (!SPOTS || c.list || rounds.mine(c)) return [];
const mix = mixOf(c); if (mix) return mix.spot ? spotOf(...mix.spot) : [];
const duel = DUELS.of.get(c.q), port = AIRPORT_OF.get(c.q), area = AREA_OF.get(c.q), sky = skyOf(c);
if (duel) {
const two = duel.names.flatMap(n => { const [, name, st] = n.match(/^(.+), (\w\w)$/) || []; return st ? spotOf(name, st) : []; });
return two.length === 2 ? two : [];
}
if (port) return spotOf(port.city, port.home);
if (area) return spotOf(area.city, area.st);
if (sky) return spotOf(sky[1], sky[2]);
if (c.photo && c.q === HALLS[0].q) return spotOf(CAPITALS[c.st[0]], c.st[0]);
if (c.photo) return [];
if (c.st.length !== 1) return [];
const [, asked] = c.q.match(/^Which state is (.+) in\?$/) || c.q.match(/^(.+) is the capital of which state\?$/) || [];
return asked ? spotOf(asked, c.st[0]) : /\b(city|capital)\b/i.test(c.q) ? spotOf(c.a, c.st[0]) : [];
}
function dots(c) {
const all = G.done.map((r, i) => citiesIn(G.set[i])), last = all.at(-1) || [];
rounds.showCities(all.flat(), !c ? all.flat() : last.some(x => c.st.includes(x.st) || c.q.includes(x.name)) ? [] : last);
}
/* ---------- game ---------- */
let G = null, t0 = 0, raf = 0, wait = 0, saved = 0;
const cur = () => G.set[G.i], secs = c => G?.timer ? Infinity : c.clues ? CLUE_SECS * stage.count() : c.secs || QUICK_SECS;
const SPEEDY = 3, speedy = () => G.mode === 'daily' ? G.day >= SPEEDY : !G.old;
const fade = (late, half, least) => Math.max(least, .5 ** (Math.max(0, late) / half));
function worth(c, t) {
if (G.timer) return 0;
if (!speedy()) return 1000 - 800 * Math.max(0, t - 1.5) / (QUICK_SECS - 1.5);
const [free, half] = c.rank ? [5, 4] : c.pin ? [4, 2.5] : c.miles ? [4, 2.5] : c.pick || c.tap ? [2, 2.5] : [2 + .25 * Math.min(12, c.a.length), 2.5];
return 1000 * fade(t - free, half, .05);
}
function nameWorth(c, k, t) {
if (G.timer) return 0;
if (!speedy()) return 3000 / c.st.length;
const each = Math.min(2.5, .8 * secs(c) / c.st.length);
return 3000 / c.st.length * fade(t - 2 - each * (k + 1), secs(c) / 7.5, .1);
}
const listWorth = c => Math.round(G.got.reduce((n, id, k) => n + nameWorth(c, k, G.when?.[k] ?? 0), 0));
const total = () => G.done.reduce((n, r) => n + r.pts, 0);
const streakAt = (i = G.done.length) => { let n = 0; if (!G.timer) while (i-- && !G.set[i].list && G.done[i].tier !== 'miss') n++; return n; };
const best = () => G.set.reduce((n, c) => n + (c.list ? 3000 : 1000), 0);
const fmt = n => n.toLocaleString('en-US');
const elapsed = () => (performance.now() - t0) / 1000;
const clockTime = (t, tenths) => { const n = Math.floor(t * 10 + 1e-6), s = Math.floor(n / 10); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, 0)}${tenths ? '.' + n % 10 : ''}`; };
const further = () => { const d = G?.mode === 'daily' && load('daily', null); return d && d.day === G.day && (d.i > G.i || d.i >= d.set.length && JSON.stringify(d.done) !== JSON.stringify(G.done)) ? d : null; };
const keep = () => { if (G?.mode === 'daily' && !further()) save('daily', G); };
function backLink(ends = false) { $('back').textContent = ends ? 'End round' : 'Back'; $('back').classList.toggle('arrow', !ends); }
function show(view) {
backLink(); unzoom(); closeUp(null);
document.body.className = view === 'ask' ? 'play' : view; START.view(view, G && !G.vs && ['ask', 'end'].includes(view) ? G.mode === 'daily' ? 'daily' : cardFor(G.mode) : '');
$('home').hidden = $('modes').hidden = $('lobby').hidden = view !== 'home';
$('ask').hidden = view !== 'ask'; $('back').hidden = !['ask', 'end', 'learn', 'stats', 'places'].includes(view);
$('top').hidden = $('end').hidden = view !== 'end';
$('dare').hidden = view !== 'dare'; $('map').setAttribute('preserveAspectRatio', 'xMidYMin meet');
for (const id of ['top', 'board', 'rest', 'states', 'key', 'note']) $('stats-' + id).hidden = view !== 'stats';
$('places-top').hidden = $('places-side').hidden = $('places-rest').hidden = view !== 'places';
$('lesson').hidden = view !== 'learn'; if (view !== 'learn') learnPage.close();
if (view !== 'ask') scrollTo(0, 0);
}
let warm = false, prepared = false;
function home() {
stop(); G = null; show('home'); fill();
redraw();
if (prepared) idle();
if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
warm ? countMissed() : START.player(load('missed-left', 0));
}
function countMissed() {
const left = Stats.missed().length;
if (left !== load('missed-left', 0)) save('missed-left', left);
front(); START.player(left);
}
function front() {
const days = Object.fromEntries(Object.entries(Stats.history().days || {}).filter(([d]) => d > today() - 7)), at = load('learn', {});
const k = Object.keys(at).reverse().find(k => DECKS[k] && at[k] > 0 && at[k] < DECKS[k].cards.length), best = load('best', {}), times = load('times', {}), tops = {};
for (const c in CARDS) { const n = Math.max(...(LEVELS[c] || [c]).map(m => best[m + '+'] || 0)); if (n || times[c]) tops[c] = n ? fmt(n) : clockTime(times[c], true); }
save('front', {days, reading: k && [k, DECKS[k].name, at[k] + 1, DECKS[k].cards.length], recent: load('recent', []), tops});
}
const cardFor = mode => Object.keys(CARDS).find(c => c !== 'missed' && (LEVELS[c] || [c]).includes(mode));
function start(mode, timer = false) {
const old = mode === 'daily' && load('daily', null);
const same = old && old.day === today(); let set;
if (!same) try { set = mode === 'daily' ? !short && dailySet(today()) : apart(MODES[mode][2]()); } catch (e) { if (!short) throw e; }
if (short && !same && !set?.length) return LOST();
G = same ? old : {mode, day: today(), set, i: 0, el: 0, got: [], done: []};
const card = cardFor(mode); if (card) save('recent', [card, ...load('recent', []).filter(c => c !== card)].slice(0, 3));
if (timer) Object.assign(G, {timer: true, spent: 0, back: [], of: G.set.length});
run();
}
function run() {
if (!window.CARDS_IN && G.set.some(c => / from .+ to /.test(c.q))) { const now = G; return whenIn(() => { if (G === now) run(); }); }
if (typeof OUTLINES === 'undefined' && G.set.some(c => c.shape)) { const now = G; return loadOutlines().then(() => {
if (G !== now) return;
if (typeof OUTLINES === 'undefined') G.set = G.set.map(c => c.shape ? {...BANK.map.find(m => m.st[0] === c.st[0]), pick: 1} : c);
run();
}); }
if (G.i >= G.set.length) return finish();
show('ask'); next();
}
function next() {
clearTimeout(wait); wait = 0;
if (G.i >= G.set.length) return finish();
window.ASKED = G; window.COUNT?.(G);
const c = cur(); backLink(!!RUNS[G.mode] && G.done.length > 0);
if (!c.tap || c.pin) unzoom();
$('map').setAttribute('preserveAspectRatio', `xMidYM${c.tap ? 'in' : 'id'} meet`);
repaint(); mapGame.ask(c); stage.ask(c); offer(c); $('guess').inputMode = c.miles ? 'numeric' : 'text'; cursor();
if (c.list) { wipe(); G.got.forEach(id => paint(id, 'got')); }
if (c.lit || c.pin) wipe();
if (c.lit) c.st.forEach(id => { paint(id, 'ask'); if (S[id].a < 1500) dot(S[id].c, 30, 'ring'); });
if (c.q === 'Which state is lit up in red?') c.q = BANK.map[0].q;
document.body.classList.toggle('clued', !!c.clues);
$('q').textContent = DUELS.of.get(c.q)?.ask || (c.pick ? Stats.words(c).replace(/^Name a (.+ team)$/, 'Which of these is a $1?') : Stats.words(c)); $('guess').value = ''; $('guess').placeholder = c.list ? 'Keep typing states' : 'Type your answer';
$('skip').textContent = c.list ? 'Give up' : 'Skip';
say('', c.list ? count(c)
: G.timer ? !G.i && !G.back.length ? 'Skipped ones come back at the end' : ''
: !G.i && speedy() ? 'Faster answers earn more points'
: streakAt() > 2 ? `${streakAt()} in a row` : '');
$('step').textContent = G.set.length > 1 ? `${G.i + 1} of ${G.set.length}` : '';
score(); soFar(c);
$('flag').hidden = !c.flag; $('shot').hidden = !c.photo; document.body.classList.toggle('shown', !!c.photo);
if (c.clues) { skipped = 0; showClue(clueAt()); }
rounds.ask(c);
if (c.clues || c.shape || rounds.mine(c)) $('joy').replaceChildren();
else if (!c.list && !c.lit) landed();
if (!c.list && !c.lit && !c.tap && !rounds.mine(c)) dots(c);
if (c.miles) $('guess').placeholder = 'Guess the miles';
if (c.photo) credit($('maker'), c.photo, true);
if (c.flag || c.photo) return showPicture(c);
go();
}
const cursor = () => { const c = G?.set[G.i]; c && !c.tap && !c.pick ? $('guess').focus() : $('guess').blur(); };
function offer(c) {
const duel = DUELS.of.get(c.q);
document.body.classList.toggle('pick', !!c.pick); document.body.classList.toggle('duel', !!duel); $('picks').hidden = !c.pick;
$('source').hidden = !duel; $('source').className = ''; $('source').textContent = duel?.source || '';
if (!c.pick) return;
$('picks').className = '';
if (c.rank) return $('picks').replaceChildren(...rounds.cityButtons(c, G.day, onward));
$('picks').replaceChildren(...choices(c, G.day, G.mode !== 'daily').map(text => {
const b = document.createElement('button'); b.type = 'button'; b.textContent = b.value = text;
if (duel) {
const name = document.createElement('span'), shown = document.createElement('small');
name.textContent = text; shown.textContent = duel.two.find(([name]) => name === text)[1]; b.replaceChildren(name, shown);
}
b.addEventListener('click', () => { if (wait) return onward(); if (waiting || tooSoon()) return; const right = isRight(c, text); if (!right) b.className = 'wrong'; settle(right); cursor(); });
return b;
}));
}
addEventListener('keydown', e => {
if (!document.body.classList.contains('pick') || e.altKey || e.ctrlKey || e.metaKey) return;
if ('1234'.includes(e.key) && !wait) $('picks').children[e.key - 1]?.click();
else if (e.key === 'Enter' && wait && e.target === document.body) onward();
});
const stage = roundStage({map: $('map'), clues: c => clueList(c.st[0], c.clues), outline: c => OUTLINES[c.st[0]]});
let skipped = 0;
const clueAt = (el = G.el) => Math.min(stage.count(), Math.floor(el / CLUE_SECS) + 1);
function showClue(n, after = '') {
if (!stage.show(n)) return;
const last = n === stage.count();
say(after ? 'bad' : '', `${after}${last ? 'Last clue' : `Clue ${n} of ${stage.count()}`}, worth up to ${fmt(cluePoints(n))}`);
$('skip').textContent = last ? 'Give up' : 'Next clue';
}
function nextClue(after) {
const n = clueAt(elapsed()), jump = n * CLUE_SECS - elapsed();
if (n >= stage.count()) return settle(false);
skipped += jump; t0 -= jump * 1000; G.el = n * CLUE_SECS; $('guess').value = ''; showClue(n + 1, after);
}
const mapGame = mapTap({svg: $('map'), land: $('land'), path, states: FIFTY, paint, waiting: () => wait || tooSoon(), answer: settle,
lose: s => { t0 -= s * 1000; }, say: text => say('bad', text)});
const NORTHEAST = $('close').getAttribute('viewBox').split(' ').map(Number), CLOSE = [...NORTHEAST];
let closeBox = CLOSE;
function closeUp(b) { closeBox = b || CLOSE; $('close').setAttribute('viewBox', closeBox.join(' ')); $('close').style.setProperty('--line', .8 * Math.max(.5, closeBox[2] / CLOSE[2]) + 'px'); }
mapZoom({svg: $('close'), whole: CLOSE, most: () => 5, get: () => closeBox, set: closeUp, zoomed: () => closeBox !== CLOSE, on: () => document.body.classList.contains('tap'), fixed: () => true});
let wall = 0;
const go = () => { if (G.at) G.el += Math.max(0, Date.now() - G.at) / 1000; t0 = performance.now() - G.el * 1000; wall = Date.now() - performance.now(); tick(); keep(); };
let waiting = false;
function showPicture(c) {
cancelAnimationFrame(raf);
const old = $(c.flag ? 'flag' : 'view'), u = pictureOf(c), ready = !!held[u]?.naturalWidth && held[u].complete, img = ready ? held[u] : new Image();
const here = () => waiting && G && cur() === c;
const begin = () => {
waiting = false; img.style.visibility = ''; go();
held[pictureOf(G.set[G.i + 1])]?.decode?.().catch(() => {});
ahead(G.set.slice(G.i, navigator.connection?.saveData ? G.i + 3 : undefined));
};
swap(old, img);
if (ready) return begin();
waiting = true; queue = [];
if (!G.timer) $('clock').firstChild.style.transform = 'scaleX(1)'; $('clock').className = '';
img.style.visibility = 'hidden';
img.onload = () => { held[u] = img; if (here()) begin(); };
img.onerror = e => {
if (e && !c.flag) { img.onload = null; img.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="3" height="2"/>'; }
if (here()) { say('bad', `This ${c.flag ? 'flag' : 'photo'} didn’t load. Check your connection`); $('skip').textContent = 'Next'; }
};
img.src = u;
setTimeout(() => { if (here() && !img.naturalWidth) img.onerror(); }, 8000);
}
function swap(old, img) {
img.alt = old.alt; img.decoding = 'sync'; img.hidden = false;
if (img !== old) { img.id = old.id; old.removeAttribute('id'); old.replaceWith(img); }
}
function reveal(c) { const img = named(c) && held[flagUrl(c.flag)]; if (img?.complete && img.naturalWidth && !waiting) { img.style.visibility = ''; swap($('flag'), img); } }
function dropPicture() {
waiting = false;
if (G.mode === 'daily') { G.set[G.i] = {...BANK.map.find(c => c.st[0] === cur().st[0]), pick: 1}; return next(); }
G.of--; G.set.splice(G.i, 1); G.vs?.splice(G.i, 1); G.set.length ? next() : home();
}
const count = c => `${G.got.length} of ${c.st.length} found`;
function tick() {
cancelAnimationFrame(raf);
const slept = Date.now() - performance.now() - wall; if (slept > 1000) { t0 -= slept; wall += slept; }
const c = cur(), left = Math.max(0, secs(c) - elapsed());
G.el = elapsed(); G.at = Date.now();
const bar = G.timer ? c.list ? G.got.length / c.st.length : G.i / G.set.length : !c.clues ? left / secs(c) : left ? 1 - G.el % CLUE_SECS / CLUE_SECS : 0;
$('clock').firstChild.style.transform = `scaleX(${bar})`;
$('clock').className = !G.timer && bar < 1 / 4 ? 'low' : '';
if (G.timer) $('score').textContent = standing();
if (c.clues) showClue(clueAt());
if (performance.now() - saved > 1000) { saved = performance.now(); keep(); }
if (left <= 0) return settle(false);
raf = requestAnimationFrame(tick);
}
function stop() { waiting = false; cancelAnimationFrame(raf); clearTimeout(wait); wait = 0; if (G && G.i < G.set.length) keep(); }
function say(cls, text) { $('say').className = cls; $('say').textContent = text; }
function settleList(c, t) {
const f = G.got.length / c.st.length, pts = listWorth(c), all = `All ${c.st.length} in `;
if (f < 1) say('', `${count(c)}. The rest are crossed.`);
else say('ok', all + (G.timer ? clockTime(t, true) : `${t.toFixed(1)} s, +${fmt(pts)}`));
c.st.forEach(id => { if (!G.got.includes(id)) paint(id, 'miss'); });
return {pts, t, got: G.got, tier: f === 1 ? 'fast' : f >= .6 ? 'mid' : f > 0 ? 'slow' : 'miss'};
}
function settleOne(c, t, right, share) {
const state = c.st[0], small = state && S[state].a < 1500, clue = c.clues && clueAt(Math.min(elapsed(), secs(c)));
const r = {pts: Math.round(worth(c, t) * share), t, tier: !right ? 'miss' : t < 4 ? 'fast' : t < 8 ? 'mid' : 'slow'};
if (clue && right) {
r.pts = speedy() ? Math.max(50, Math.round(cluePoints(1) - 20 * Math.min(elapsed(), secs(c)))) : cluePoints(clue);
r.tier = clue < 3 ? 'fast' : clue < 4 ? 'mid' : 'slow';
}
$('fx').replaceChildren(); stage.off();
c.st.forEach(id => paint(id, r.tier + ' pop'));
if (c.lit) rounds.showCities(citiesIn(c));
else if (!c.tap) rounds.showCities([...G.done.flatMap((r, i) => citiesIn(G.set[i])), ...citiesIn(c)], citiesIn(c));
if (right && state) streakAt() % 5 === 4 && !G.timer ? burst(state, 18, 120) : burst(state);
if (!right) say('bad', c.tap ? `${c.a} is the crossed one` : `It was ${c.a}`);
else say('ok', clue ? `${c.a} on clue ${clue}, +${fmt(r.pts)}` : `${c.a} in ${t.toFixed(1)} s${G.timer ? '' : `, +${fmt(r.pts)}`}`);
if (clue) r.note = `${right ? `Clue ${clue}:` : 'Not found.'} ${stage.clue(clue)}`;
if ((c.clues || c.shape) && small) dot(S[state].c, 30, 'ring');
if (c.tap && state && !right && !inView(S[state].c)) { zoomTo(null, true); closeUp(null); }
if (c.tap) { r.note = mapGame.note(right); if (!right && small) dot(S[state].c, 30, 'ring'); }
return r;
}
const NAMES_PHOTO = /^Wh\w+( city| state)? is this( skyline)?( in)?\?$|^Which state’s capitol is this|^Which city is this capitol in/;
function settle(right, share = +right) {
cancelAnimationFrame(raf); settled = performance.now();
const c = cur(), t = Math.min(elapsed(), secs(c)) - (c.clues ? skipped : 0);
const r = c.list ? settleList(c, t) : settleOne(c, t, right, share);
reveal(c);
if (c.photo) {
const maker = $('maker'), was = maker.offsetHeight; credit(maker, c.photo);
if (window.CARDS_IN && maker.offsetHeight > was) maker.firstChild.textContent = 'Photo: ';
r.note = (NAMES_PHOTO.test(c.q) ? '' : Stats.words(c) + ' ') + PHOTOS[c.photo][0];
}
if (c.pick) for (const b of $('picks').children) if (isRight(c, b.value)) b.className = 'right';
const port = AIRPORT_OF.get(c.q);
if (port?.was) { r.note = `${c.a}. ${port.code} was ${port.was}`; $('say').textContent += `. ${port.code} was ${port.was}`; }
const duel = DUELS.of.get(c.q);
if (duel) { $('source').className = 'seen'; $('picks').classList.add('seen'); r.note = `${duel.ask} ${duel.two.map(two => two.join(': ')).join('. ')}`; }
const mix = mixOf(c); if (mix?.tell && !c.photo) r.note = `${Stats.words(c)} ${mix.tell}`;
if (mix?.tell && c.shape && !right) $('say').textContent += `. This is ${mix.tell}`;
if (mix?.after && !right) $('say').textContent += `. ${mix.tell}`;
if (mix?.where && !right) $('say').textContent += `. This is in ${mix.where}`;
rounds.done(c, r, right);
Stats.record(c, r);
if (G.timer) G.spent += t;
if (G.timer && !c.list && !right) { G.set.push(...G.set.splice(G.i, 1)); if (!G.back.includes(c.a)) G.back.push(c.a); }
else { G.done.push(r); G.i++; }
G.el = G.at = 0; G.got = []; G.when = [];
score(true); $('guess').value = ''; $('guess').placeholder = 'Enter for next'; $('skip').textContent = 'Next';
if (c.pick) {
const e = $('say'), text = e.textContent; e.textContent = ''; const room = e.offsetHeight + 1; e.textContent = text;
for (const [from, to] of right ? [[`${c.a} in `, 'Right in ']] : [[`It was ${c.a}. `, ''], ['It was ', '']]) if (e.offsetHeight > room) e.textContent = e.textContent.replace(from, to);
}
const pause = c.list ? 2500 : 1800;
keep(); wait = setTimeout(() => { next(); moved = performance.now(); }, pause);
}
let moved = -1e9;
const tooSoon = () => performance.now() - moved < 250;
let settled = -1e9;
function onward() { if (performance.now() - settled < 250) return; next(); moved = performance.now(); }
function check(final) {
if (!G || wait || waiting) return;
const c = cur(), g = norm($('guess').value); if (!g) return;
const short = final && !c.miles && S[$('guess').value.trim().toUpperCase()] && !(c.a && accepts(c).includes(g));
if (short) { say('bad', 'Type the whole name'); $('guess').select(); return; }
if (c.miles) return final ? rounds.miles(c, $('guess').value) : undefined;
if (c.list) {
const id = c.st.find(id => norm(S[id].n) === g) || final && c.st.find(id => near(g, norm(S[id].n)));
if (id && !G.got.includes(id)) {
(G.when ||= G.got.map(() => 0)).push(elapsed()); G.got.push(id); $('guess').value = ''; paint(id, 'got pop'); burst(id);
say('ok', `${S[id].n}${speedy() && !G.timer ? `, +${Math.round(nameWorth(c, G.got.length - 1, G.when.at(-1)))}` : ''}. ${count(c)}`);
if (G.got.length === c.st.length) settle(true);
return;
}
if (final) { say('bad', id ? `You already have ${S[id].n}` : 'Not on this list'); $('guess').value = ''; if (!id) shake(); }
return;
}
if (accepts(c).includes(g) || final && (spaceless(c, $('guess').value) || accepts(c).some(a => near(g, a, accepts(c))))) return settle(true);
if (final && c.clues) {
const s = FIFTY.find(s => norm(s.n) === g) || FIFTY.find(s => near(g, norm(s.n)));
if (s) return nextClue(`Not ${s.n}. `);
say('bad', 'That isn’t a state, try again'); $('guess').select(); return shake();
}
if (final) { say('bad', 'Not that one, try again'); $('guess').select(); shake(); }
}
function shake() { $('form').classList.remove('no'); void $('form').offsetWidth; $('form').classList.add('no'); }
function leave() {
if (!$('end').hidden || !RUNS[G?.mode] || !G.done.length) { home(); START.reopen(); return; }
G.set.length = G.i = G.done.length; finish(true);
}
function result() { show('end'); repaint(); $('joy').replaceChildren(); rounds.recap(G.set.slice(0, G.done.length), G.done); dots(); }
function finish(early) {
const other = further(); if (other && other.i >= other.set.length) G = other;
if (!early) window.COUNT?.(G, true);
stop(); result(); $('guess').blur();
const daily = G.mode === 'daily', run = RUNS[G.mode], quick = G.set.filter(c => !c.list).length;
const right = G.done.filter((r, i) => !G.set[i].list && r.tier !== 'miss').length, perfect = quick > 4 && right === quick;
if (daily) {
const s = load('streak', {n: 0, last: 0});
if (s.last < G.day) save('streak', {n: s.last === G.day - 1 ? s.n + 1 : 1, last: G.day});
Stats.finished(G.day, total());
}
const record = daily ? Stats.topped(G.day) : newBest(), said = daily ? `${load('streak', {n: 1}).n}-day streak` : '';
$('step').textContent = ''; $('score').textContent = said;
$('which').textContent = daily ? `Game ${G.day}` : MODES[G.mode][0] + (G.timer ? ', timer' : '');
if (G.timer) timerResult(right);
else {
marks(right, quick, record);
$('sum').textContent = record ? 'That is your best yet.' : perfect ? 'A perfect round.' : '';
roll($('total'), 0, run ? right : total(), 700, run ? n => `${n} of ${quick}` : fmt);
}
cheer(record || perfect || G.timer && G.done.length && G.done.every(r => r.tier === 'fast' || !r.got) && !G.back.length);
$('marks').hidden = !!G.timer;
$('versus').hidden = !G.vs; if (G.vs) $('versus').textContent = verdict();
$('list').replaceChildren(...G.done.map((r, i) => resultRow(r, i, said)));
if (daily && G.day === today()) $('sum').textContent = `${$('sum').textContent} The next game comes tomorrow.`.trim();
$('key').innerHTML = `<span>${MARK.right}Right</span><span>${MARK.wrong}Missed</span>${G.done.some(r => r.at) ? `<span>${MARK.city}City</span><span>${MARK.tap}Your tap</span>` : ''}`;
$('key').hidden = !quick; $('share').hidden = true; $('copy').textContent = 'Share';
const left = Stats.missed().length;
if (G.mode === 'missed') $('sum').textContent += left ? ` ${left} still to retry.` : ' That clears your missed questions for now.';
$('retry').hidden = G.mode === 'missed' || right === quick && !G.back?.length && !G.set.some((c, i) => c.list && Stats.leftOut(c, G.done[i]).length);
$('again').textContent = daily || G.vs || G.mode === 'missed' && !left ? 'Play a quick round' : G.mode === 'missed' ? 'Keep practicing' : 'Play again';
document.dispatchEvent(new Event('round-over'));
}
const bestRun = () => Math.max(...G.done.map((r, i) => streakAt(i + 1)));
function newBest() {
if (['list', 'missed', 'weak', 'challenge'].includes(G.mode) || G.timer) return false;
const top = load('best', {}), mine = G.mode + '+', old = top[mine];
if (total() <= (old || 0)) return false;
top[mine] = total(); save('best', top);
return !!old;
}
function marks(right, quick, record) {
const run = RUNS[G.mode], li = G.set.findIndex(c => c.list), good = G.done.filter((r, i) => !G.set[i].list && r.tier !== 'miss'), top = load('best', {})[G.mode + '+'];
const time = run ? G.done.reduce((n, r) => n + r.t, 0) / quick : good.reduce((n, r) => n + r.t, 0) / good.length;
$('marks').replaceChildren(...[
run ? [fmt(total()), 'points'] : quick && [`${right} of ${quick}`, 'questions right'],
li >= 0 && [`${G.done[li].got.length} of ${G.set[li].st.length}`, 'on the list'],
time >= 0 && quick && [`${time.toFixed(1)} s`, run ? `per ${run}` : 'average right answer'],
bestRun() > 1 && [bestRun(), 'longest run'],
run && top && !record && [fmt(top), 'your best']
].filter(Boolean).slice(0, 4).map(([n, t]) => { const e = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = n; s.textContent = t; e.append(b, s); return e; }));
}
function timerResult(right) {
const li = G.set.findIndex(c => c.list), list = G.set[li], found = list ? G.done[li].got.length : right, of = list ? list.st.length : G.of, all = found === of;
const times = load('times', {}), key = list && G.mode === 'list' ? list.q : G.mode, old = times[key], t = Math.floor(G.spent * 10 + 1e-6) / 10;
const time = clockTime(t, true), was = old && clockTime(old, true);
if (all && !(old <= t)) { times[key] = t; save('times', times); }
$('total').textContent = all ? time : `${found} of ${of}`;
$('sum').textContent = [
G.mode === 'list' && `${list.q}.`,
all ? `You got all ${of}${G.back.length ? `, ${G.back.length} of them after a skip` : ''}.` : `In ${time}.`,
!all ? old ? `Your best time for all ${of} is ${was}.` : `Get all ${of} to set a best time.`
: !old ? 'That is the time to beat.'
: t < old ? `That is your best yet. It was ${was}.`
: t === old ? 'That ties your best.' : `Your best is ${was}.`,
].filter(Boolean).join(' ');
}
const MARK = {
right: '<i class="right"><svg viewBox="0 0 14 14"><path d="M3 7.4 6 10.2 11 4.4"/></svg></i>',
wrong: '<i class="wrong"><svg viewBox="0 0 14 14"><path d="M4 4l6 6M10 4l-6 6"/></svg></i>',
city: '<svg class="pinned" viewBox="0 0 12 12"><circle cx="6" cy="6" r="5"/></svg>', tap: '<svg class="pinned yours" viewBox="0 0 12 12"><circle cx="6" cy="6" r="5"/></svg>'
};
function soFar(c) {
const done = G.done.slice(-5).reverse();
$('so-far').hidden = !done.length || !!c.clues || !!c.list;
$('so-far').lastChild.innerHTML = done.map(r => `<li>${MARK[r.tier === 'miss' ? 'wrong' : 'right']}<b></b><span>${G.timer ? r.t.toFixed(1) + ' s' : fmt(r.pts)}</span></li>`).join('');
[...$('so-far').lastChild.children].forEach((li, i) => {
const r = done[i], was = G.set[G.done.length - 1 - i];
li.children[1].textContent = was.list ? `${r.got.length} of ${was.st.length} found` : was.a; li.firstChild.role = 'img'; li.firstChild.ariaLabel = r.tier === 'miss' ? 'Missed' : 'Right';
});
}
function resultRow(r, i, said) {
const c = G.set[i], el = document.createElement('li'), missed = c.list && c.st.filter(id => !r.got.includes(id)).map(id => S[id].n);
const back = () => { result(); $('step').textContent = ''; $('score').textContent = said; };
el.innerHTML = MARK[r.tier === 'miss' ? 'wrong' : 'right'] + '<span><b></b><small></small></span><span></span>';
const [mark, , points] = el.children;
mark.role = 'img'; mark.ariaLabel = r.tier === 'miss' ? 'Missed' : 'Right';
el.querySelector('b').append(c.list ? `${r.got.length} of ${c.st.length} found` : r.tier === 'miss' ? answerLink(c, back) : c.a);
el.querySelector('small').textContent = (r.note || Stats.words(c)) + (missed?.length > 25 ? `. Missed: the ${missed.length} states crossed on the map` : missed?.length ? `. Missed: ${missed.join(', ')}` : '');
points.textContent = G.timer ? c.list ? clockTime(r.t, true) : `${r.t.toFixed(1)} s` : !c.list && r.pts ? `${r.t.toFixed(1)} s, ${fmt(r.pts)}` : fmt(r.pts);
if (G.vs) { const f = document.createElement('small'); f.textContent = `Friend ${fmt(G.vs[i])}`; points.append(f); }
return el;
}
function shareText() {
const sq = {fast: '⬛', mid: '🔳', slow: '🔲', miss: '⬜'}, li = G.set.findIndex(c => c.list);
const name = G.mode === 'daily' ? 'game ' + G.day : MODES[G.mode][0].toLowerCase(), hits = G.done.filter(r => r.tier !== 'miss').length;
const lines = [`KnowMy50 ${name}: ${G.timer ? $('total').textContent : RUNS[G.mode] ? `${hits} of ${G.done.length}` : `${fmt(total())} of ${fmt(best())}`}`];
const row = G.done.filter((r, i) => !G.set[i].list).map(r => sq[r.tier]);
for (let i = 0; i < row.length; i += 10) lines.push(row.slice(i, i + 10).join(''));
if (li >= 0) lines.push(`List: ${G.done[li].got.length} of ${G.set[li].st.length}`);
const link = challengeLink();
lines.push(...link ? ['Can you beat me? Same questions:', link] : [SITE]);
return lines.join('\n');
}
/* ---------- challenge a friend ---------- */
let dared = null;
const sum = list => list.reduce((a, b) => a + b, 0);
const things = set => {
const n = set.filter(c => !c.list).length, long = set.find(c => c.list);
const list = long && (secs(long) < 60 ? `${secs(long)}-second list` : `${secs(long) / 60}-minute list`);
return [n && `${n} question${n === 1 ? '' : 's'}`, list && (n ? 'a ' + list : list)].filter(Boolean).join(' and ');
};
function challengeLink() {
if (G.timer) return '';
const odd = G.set.filter(c => !DUELS.of.has(c.q)), known = odd.length && new Set(everyQuestion().map(Challenge.code));
if (!odd.every(c => known.has(Challenge.code(c)))) return '';
return SITE + Challenge.write(G.set, G.done.map(r => r.pts), G.mode === 'daily' ? G.day : 0, speedy());
}
function dare() {
if (!location.hash.startsWith('#vs=')) return false;
const d = Challenge.read(location.hash, everyQuestion());
if (d.set) d.set = d.set.map(c => c.shape ? {...c, pick: 1} : c);
stop(); G = null; show('dare'); fill();
$('step').textContent = 'KnowMy50'; $('score').textContent = '';
const ok = !!d.set?.length, n = d.set?.length + d.lost;
dared = ok ? d : null;
$('dare-go').hidden = !ok; $('dare-home').textContent = 'See all games'; $('dare-home').className = ok ? 'bare' : 'go';
if (!ok) {
$('dare-title').textContent = d.broken ? 'This link is incomplete' : 'This challenge has expired';
$('dare-text').textContent = d.broken ? 'Part of it went missing on the way. Ask your friend to copy it again.' : 'Its questions have been replaced since your friend played.';
return true;
}
const old = load('daily', null), mine = old?.day === today() ? old : null;
d.daily = d.day === today() && Challenge.same(d.set, mine ? mine.set : dailySet(d.day)) ? mine || {mode: 'daily', day: d.day, set: d.set, i: 0, el: 0, got: [], done: []} : null;
const over = d.daily && d.daily.i >= d.set.length;
$('dare-title').textContent = `A friend scored ${fmt(sum(d.points))}`;
$('dare-text').textContent = (load('stats', null) ? '' : 'KnowMy50 is a quick game about the 50 states. ') + (over ? 'You already played this one today.' : `You get the same ${things(d.set)}${d.daily ? ', and it counts as today’s game' : ''}.`)
+ (d.lost ? ` ${d.lost} of the ${n} your friend played ${d.lost === 1 ? 'has' : 'have'} changed since, so ${d.lost === 1 ? 'it is' : 'they are'} left out of both scores.` : '');
$('dare-go').textContent = over ? 'See who won' : 'Beat that score';
return true;
}
function takeDare() {
G = dared.daily || {mode: 'challenge', day: today(), set: dared.set, i: 0, el: 0, got: [], done: []};
if (!dared.daily) G.old = dared.old;
G.vs = dared.points; run();
}
function verdict() {
const them = sum(G.vs), gap = total() - them;
return `${gap > 0 ? `You win by ${fmt(gap)}.` : gap < 0 ? `Your friend wins by ${fmt(-gap)}.` : 'It’s a tie.'} Your friend scored ${fmt(them)}.`;
}
let rolling = 0;
function roll(el, from, to, ms, write) {
cancelAnimationFrame(rolling); rolling = 0;
if (calm.matches || from === to) return void (el.textContent = write(to));
const began = performance.now();
const step = now => {
const t = Math.min(1, Math.max(0, now - began) / ms), n = Math.round(from + (to - from) * (1 - (1 - t) ** 3));
el.textContent = write(n); rolling = t < 1 ? requestAnimationFrame(step) : 0;
};
step(began);
}
let shown = 0;
function score(count) {
const now = total();
if (G.timer || G.vs) $('score').textContent = standing();
else if (count) roll($('score'), shown, now, 450, fmt);
else if (!rolling || shown !== now) { cancelAnimationFrame(rolling); rolling = 0; $('score').textContent = fmt(now); }
shown = now;
}
const standing = () => G.timer ? clockTime(G.spent + G.el) : G.vs ? `${fmt(total())} vs ${fmt(sum(G.vs.slice(0, G.done.length)))}` : fmt(total());
/* ---------- learn ---------- */
const learnPage = LearnPage({S, path, figures: FIGURES.states, whole: WHOLE, held, idOf, fmt, ids, load, save, show, fill, look, paint, ahead, pictures, pictureOf, photoUrl, flagUrl, credit, whenIn, start});
/* ---------- light and dark ---------- */
const isDark = () => document.documentElement.dataset.theme === 'dark';
const nameTheme = () => { $('theme').title = isDark() ? 'Switch to light mode' : 'Switch to dark mode'; $('theme').setAttribute('aria-label', $('theme').title); };
$('theme').addEventListener('pointerdown', e => e.preventDefault());
$('theme').addEventListener('click', () => { const t = isDark() ? 'light' : 'dark'; document.documentElement.dataset.theme = t; save('theme', t); nameTheme(); });
nameTheme();
/* ---------- controls ---------- */
const LEVELS = {...Object.fromEntries(Object.entries(HARD).map(([k, hard]) => [k, [k, hard]])), ...Object.fromEntries(Object.keys(DUELS.rounds).map(k => ['vs-' + k, [`vs-${k}-easy`, `vs-${k}-hard`]]))};
function ask(title, picks) {
$('level-name').textContent = title;
$('levels').innerHTML = picks.map(([id, name, note]) => `<button id="${id}" type="button">${symbol(id)}<b>${name}</b><small>${note.replace(/\S+-\S+/, '<nobr>$&</nobr>')}</small></button>`).join('');
picks.forEach(([, , , go], i) => $('levels').children[i].addEventListener('click', () => { $('level').close(); go(); }));
$('level').showModal();
}
for (const k in CARDS) {
const card = $('mode-' + k), levels = LEVELS[k];
if (TIMED[k]) {
card.addEventListener('click', () => {
const best = load('times', {})[k];
ask(CARDS[k][0], [['level-down', 'Countdown', `${TIMED[k]}, for points`, () => start(k)],
['level-up', 'Timer', `No time limit${best ? `, best ${clockTime(best, true)}` : ', beat your best time'}`, () => start(k, true)]]);
});
continue;
}
if (!levels) { if (MODES[k]) card.addEventListener('click', () => start(k)); else card.remove(); continue; }
card.addEventListener('click', () => ask(CARDS[k][0], levels.map((mode, i) => [['level-easy', 'level-hard'][i], ['Easy', 'Hard'][i], MODES[mode][1], () => start(mode)])));
}
for (const e of [...$('practice').children]) if (!e.querySelector('button')) { $('groups').querySelector(`[data-open=${e.dataset.in}]`).remove(); e.remove(); }
for (const k in POPULAR) $('now-' + k).addEventListener('click', () => start(k));
START.closer($('level'), 'level-close');
$('level').addEventListener('click', e => { if (e.target === $('level')) $('level').close(); });
$('daily').addEventListener('click', () => start('daily'));
$('reading').addEventListener('click', () => learnPage.card(load('front', {}).reading[0]));
const dayFact = () => { if (!window.CARDS_IN) return whenIn(dayFact); learnPage.card(FACT[0], Math.max(0, DECKS[FACT[0]].cards.findIndex(c => c.h === FACT[2])), () => { home(); START.reopen(); }); };
$('day-fact').addEventListener('click', dayFact);
$('back').addEventListener('click', () => document.body.classList.contains('inside') ? $('places-back').click() : $('lesson').hidden ? leave() : learnPage.reading() ? learnPage.back() : home()); $('menu').addEventListener('click', home);
$('again').addEventListener('click', () => start(G.mode === 'daily' || G.vs || G.mode === 'missed' && !Stats.missed().length ? 'quick' : G.mode, !!G.timer));
$('retry').addEventListener('click', () => start('missed'));
$('guess').addEventListener('input', () => { check(false); if (!wait && G && cur()?.miles) $('skip').textContent = $('guess').value ? 'Enter' : 'Skip'; });
$('form').addEventListener('submit', e => { e.preventDefault(); wait ? onward() : check(true); });
$('skip').addEventListener('pointerdown', e => e.preventDefault());
$('skip').addEventListener('click', () => {
if (!wait && tooSoon()) return;
wait ? onward() : cur().miles && $('guess').value ? check(true) : waiting ? dropPicture() : cur().clues ? nextClue('') : settle(false);
if (!$('ask').hidden) cursor();
});
async function share(text) {
if (APP) return APP.share(text);
if (navigator.share && matchMedia('(pointer: coarse)').matches) try { return await navigator.share({text}); } catch (e) { if (e.name === 'AbortError') return; }
try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; }
catch { $('share').hidden = false; $('share').value = text; $('share').focus(); $('share').select(); }
}
$('copy').addEventListener('click', () => share(shareText()));
$('dare-go').addEventListener('click', takeDare); $('dare-home').addEventListener('click', home);
addEventListener('hashchange', () => loadVariety().then(dare));
addEventListener('pagehide', keep);
document.addEventListener('progress-changed', e => {
const y = scrollY;
if (e.detail?.start && $('stats-top').hidden || !$('home').hidden) home(); else if (!$('stats-top').hidden) { Stats.open(); scrollTo(0, y); } else if (!$('places-top').hidden) Places.draw();
});
Stats.init({flagUrl, leftOut, answerLink, stateCard, load, save, wipe, paint, start, show: view => { G = null; show(view); }, sports: SPORTS,
name: id => S[id].n, title: k => MODES[k]?.[0], easier: k => Object.keys(HARD).find(e => HARD[e] === k), stateAt: el => STATES.find(s => path[s.id] === el)?.id,
questions: () => { const all = {...BANK, city: ALL_CITIES, air: AIRPORTS.flatMap(airportQs), area: AREA_QS, sky: SKIES, sight: SIGHTS, park: PARK_QS, hall: [...HALLS, ...HALL_CLUES()], duel: DUELS.all,
...rounds.topics, find: FIND, shape: SHAPES, mystery: MYSTERIES, left: LEFT_OUT(), school: picked(COLLEGES), team: picked(BANK.team),
flag: FIFTY.map(s => flagQ(s.id)), fact: [...BANK.fact, ...FACT_DECKS.flatMap(cardQs)]}; for (const k in all) all[k] = [...all[k], ...mixedKind(k), ...k === 'find' ? finds() : []]; return all; }});
const initPlaces = () => Places.init({load, save, wipe, paint, flagUrl, parks: learnPage.parkSpots(PARKS), show: view => { G = null; show(view); }, name: id => S[id]?.n, states: [...STATES].sort((a, b) => a.n.localeCompare(b.n)), stateAt: mapGame.at,
view: () => ({box, u: box[2] / ($('map').clientWidth || 1), whole: WHOLE[2]})});
const hasPlaces = () => typeof Places !== 'undefined';
const loadSoon = once(() => new Promise(done => {
for (const {href} of document.querySelectorAll('link[rel=soon]')) {
const e = document.createElement('script'); e.async = false; e.src = href;
if (href.includes('/places.js')) { e.onload = () => { initPlaces(); done(); }; e.onerror = done; }
document.head.append(e);
}
}));
$('places-open').addEventListener('click', () => {
const screen = document.body.className;
if (!hasPlaces()) loadSoon().then(() => { if (hasPlaces() && document.body.className === screen) $('places-open').click(); });
});
if (location.hash.startsWith('#vs=')) await loadVariety();
if (START.wants === 'places-open') await loadSoon();
dare() || home();
START.ready();
loadSoon();
loadVariety().then(prepare);
})();
