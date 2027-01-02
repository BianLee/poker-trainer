/* Draws the start page as the page is read, so it appears complete instead of in pieces. game.js needs all the question files, so it
takes over later: until then START remembers the last button pressed, and START.ready() presses it. Loaded in the head, after map.js, art.js and symbols.js. */
const CARDS = {
find: ['Find it on the map', 'Tap each state'],
caps: ['State capitals', 'Type each capital'],
mystery: ['Mystery state', 'Guess it from clues'],
list: ['Lists', 'Name all you can'],
all: ['All 50 states', 'Type every one'],
flags: ['State flags', 'Whose flag is it?'],
shapes: ['State outlines', 'Name it by its shape'],
skylines: ['Skylines', 'Which city is it?'],
sights: ['State photos', 'Which state is it?'],
parks: ['National parks', 'Which state is it in?'],
capitols: ['State capitols', 'Whose capitol is it?'],
domes: ['Capitol facts', 'Match each to its state'],
cities: ['Cities', 'Which state is it in?'],
pins: ['Pin the city', 'Tap where it is'],
near: ['Closest city', 'Which is nearest?'],
ranks: ['Biggest to smallest', 'Put cities in order'],
airports: ['Airports', 'Match codes to cities'],
area: ['Area codes', 'Which city has it?'],
drives: ['Driving distance', 'Guess the miles'],
roads: ['Interstates', 'Which one gets you there?'],
'vs-mix': ['A bit of everything', 'All ten topics'],
'vs-people': ['City population', 'Which is bigger'],
'vs-growth': ['Growth since 2020', 'Which grew faster'],
'vs-prices': ['Cost of living', 'Which costs more'],
'vs-income': ['Household income', 'Which earns more'],
'vs-weather': ['Snow, heat and rain', 'Which gets more'],
'vs-place': ['Farther north or west', 'Which is farther'],
'vs-land': ['State size and age', 'Bigger or older'],
'vs-states': ['2024 vote by state', 'More red or more blue'],
'vs-counties': ['2024 vote by county', 'More red or more blue'],
'vs-capitols': ['Capitol buildings', 'Taller or older'],
schools: ['College mascots', 'Match them to schools'],
teams: ['Pro teams', 'Match them to cities'],
quick: ['Quick questions', '10 on anything'],
trivia: ['Trivia', 'Places, food, TV, history'],
missed: ['Missed questions', '']
};
const POPULAR = {
all: ['Name 50 states', 'In three minutes'],
caps: ['Name 50 state capitals', '15 seconds each'],
flags: ['Name 50 state flags', '15 seconds each'],
find: ['Find states on the map', 'Tap each state']
};
const GROUPS = {
states: ['States', 'Map, capitals, lists', ['find', 'all', 'caps', 'domes', 'mystery', 'list']],
photos: ['Identify', 'Flags, skylines, capitols', ['flags', 'shapes', 'skylines', 'sights', 'capitols', 'parks']],
cities: ['Cities and roads', 'Map, airports, drives', ['cities', 'pins', 'near', 'ranks', 'airports', 'area', 'drives', 'roads']],
duels: ['This or that', 'Bigger or hotter?', Object.keys(CARDS).filter(k => k.startsWith('vs-'))],
teams: ['Sports', 'Mascots and team names', ['schools', 'teams']],
trivia: ['Trivia', 'Questions on anything', ['quick', 'trivia', 'missed']]
};
const DAY_FACTS = `parks|CA|Redwood has the tallest trees on Earth
extremes|RI|Rhode Island is the smallest state
sights|WY|Devils Tower was the first national monument
codes|GA|ATL is the busiest airport in the world
made|ME|Maine catches the most lobster
parks|HI|Hawaii has the largest active volcano on Earth
moments|AZ|The O.K. Corral is in Tombstone, Arizona
visits|CA|The Hollywood Sign was an ad for houses
parks|MN|Voyageurs is a park you see by boat
only|AK|Alaska and Russia are only about 50 miles apart
crops|ND|North Dakota makes the most honey
outdoors|ID|Apollo astronauts trained at Craters of the Moon
cities|NE|Omaha is in Nebraska, facing Iowa
parks|NM|Carlsbad Caverns has a room almost 4,000 feet long
sights|WA|The Space Needle was built for a world’s fair
history|WA|Mount St. Helens blew its top in Washington
made|VT|More than half of US maple syrup is from Vermont
parks|AK|Katmai is where bears catch salmon at a waterfall
capitals|FL|Florida’s capital is Tallahassee
outdoors|MA|Thoreau spent two years at Walden Pond
parks|KY|Mammoth Cave is the longest known cave on Earth
sights|NJ|Atlantic City built the first boardwalk
crops|CA|California now grows more oranges than Florida
history|FL|Apollo 11 left from Florida
parks|WA|Mount Rainier has more ice than any other peak in the lower 48
visits|VA|The Pentagon is in Virginia, not Washington
outdoors|FL|A road over the sea leads to Key West
events|ID|Boise State plays football on a blue field
parks|NV|Great Basin has some of the oldest trees on Earth
only|MI|Lake Superior is the largest Great Lake
parks|SD|The Badlands are in South Dakota`.split('\n').map(l => l.split('|'));
const FACT = DAY_FACTS[new Date().getDate() - 1];
const START = (() => {
const $ = id => document.getElementById(id), EPOCH = Date.UTC(2026, 11, 27) / 864e5;
const load = (k, or) => { try { return JSON.parse(localStorage.getItem('fifty-fast-' + k)) ?? or; } catch { return or; } };
const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 - EPOCH + 1; };
const button = (id, title, note) => `<button id="${id}">${symbol(id.replace('mode-', ''))}${title}<small>${note}</small><i class="top"></i></button>`;
const root = document.documentElement, phone = matchMedia('(max-width:600px)');
const who = on => { const b = $('login'); b.title = on ? 'Account' : 'Sign in'; b.setAttribute('aria-label', b.title); };
function player(left) {
const d = load('daily', null), s = load('streak', {n: 0, last: 0}), live = s.last >= today() - 1 ? s.n : 0;
const [full, short] = d?.day !== today() ? ['Play today’s game', 'Play'] : d.i >= d.set.length ? ['See today’s result', 'See result'] : ['Finish today’s game', 'Finish'];
$('daily').textContent = short; $('daily').setAttribute('aria-label', full);
$('today-note').textContent = [live ? `${live}-day streak` : '', short === 'See result' ? `${live ? 'n' : 'N'}ext one tomorrow` : live ? '' : '7 questions and a list'].filter(Boolean).join(', ');
$('mode-missed').querySelector('small').textContent = left ? `${left} to retry` : 'None to retry'; $('mode-missed').disabled = !left;
$('step').textContent = `Game ${today()}`;
$('score').textContent = live ? `${live}-day streak` : '';
const a = load('account', null); who(!!a && !a.out);
$('login').hidden = !!window.FiftyFastApp && !window.FiftyFastApp.accounts;
lobby(live ? s : null, left); welcome.draw();
}
function lobby(streak, left) {
const {days = {}, reading, recent = [], tops = {}} = load('front', {}), now = today(), one = 864e5;
const got = d => d in days || !!streak && d <= streak.last && d > streak.last - streak.n, week = Array.from({length: 7}, (_, i) => now - 6 + i).filter(d => d > 0);
$('week').hidden = !week.some(got);
$('week').innerHTML = week.map(d => { const t = new Date(Date.now() - (now - d) * one); return `<span class="${got(d) ? 'done' : ''}"><i>${got(d) ? TICK : ''}</i>${'SMTWTFS'[t.getDay()]}</span>`; }).join('');
$('week').setAttribute('aria-label', `${week.filter(got).length} of the last ${week.length} daily games played`);
const rows = [left && ['mode-missed', 'missed', 'Missed questions', `${left} to retry`], reading && ['reading', 'learn', reading[1], `Card ${reading[2]} of ${reading[3]}`]].filter(Boolean), own = rows.length || recent.length;
for (const k of [...recent, 'cities', 'skylines', 'pins']) if (rows.length < 3 && CARDS[k] && !rows.some(r => r[1] === k)) rows.push(['mode-' + k, k, ...CARDS[k]]);
$('go-on').innerHTML = `<h3 aria-level="2">${own ? 'Keep going' : 'Good ones to start with'}</h3><div>${rows.map(([id, sym, title, note]) => `<button type="button" data-for="${id}">${symbol(sym)}${title}<small>${note}</small></button>`).join('')}</div>`;
for (const k in CARDS) { const e = $('mode-' + k)?.querySelector('.top'); if (e) e.textContent = tops[k] ? `Best ${tops[k]}` : ''; }
}
const TICK = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7.4 5.9 10.2 11 4.4"/></svg>';
let pressed = '', wanted = false, account = null;
const press = e => { const b = e.target.closest('button'); if (b?.id && b.id !== 'login' && b.id !== 'group-back' && !(b.id === 'get' && b.onclick)) pressed = b.id; };
const login = f => { account = f; if (wanted) f(); };
function open(g) {
for (const e of $('practice').children) e.classList.toggle('in', e.dataset.in === g);
$('group-name').textContent = GROUPS[g][0]; root.dataset.group = g; scrollTo(0, 0); $('group-name').focus({preventScroll: true});
}
let at = 0;
let from = '', last = 'home';
const close = () => { delete root.dataset.group; };
const TABS = {home: ['Play', 'quick', 'menu'], learn: ['Learn', 'learn', 'learn'], places: ['Places', 'places', 'places-open'], stats: ['Stats', 'stats', 'stats-open']};
let card = '';
function view(name, playing = '') {
card = playing;
const same = ['ask', 'end'].includes(last) && ['ask', 'end', 'learn'].includes(name) || last === 'learn' && ['learn', 'end'].includes(name);
if (name !== 'home') { welcome.left(); if (!same) from = root.dataset.group || ''; close(); }
last = name;
for (const b of $('tabs').querySelectorAll('button')) b.dataset.tab === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
}
let y = 0; addEventListener('click', () => { if (document.body.classList.contains('home')) y = scrollY; }, true);
const reopen = () => { if (phone.matches && from) open(from); else scrollTo(0, y); };
const cover = (k, [title, note]) => `${artOf(k)}<span>${title}<small>${note}</small></span>`, color = k => `style="background:${ART[k][0]}"`;
const GO = '<svg class="now" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5v11l9-5.5z"/></svg>';
function drawGroups() {
$('groups').innerHTML = Object.entries(GROUPS).map(([g, group]) => `<button data-open="${g}" ${color(g)}>${cover(g, group)}</button>`).join('');
$('practice').innerHTML = Object.entries(GROUPS).map(([g, group]) => `<section data-in="${g}"><h3 aria-level="2" ${color(g)}>${cover(g, group)}</h3><div>${group[2].map(k => button('mode-' + k, ...CARDS[k])).join('')}</div></section>`).join('');
$('popular').innerHTML = `${art()}<h3 aria-level="2">Popular</h3><div>${Object.entries(POPULAR).map(([k, words]) => `<button type="button" id="now-${k}" ${color(k)}>${cover(k, words)}${GO}</button>`).join('')}</div>`;
$('day-fact').innerHTML = `<span><small>Fact of the day</small>${FACT[2]}</span>${stateArt(FACT[1])}`;
$('tabs').innerHTML = '<b>KnowMy50</b>' + Object.entries(TABS).map(([k, [title, sym]]) => `<button data-tab="${k}">${symbol(sym)}${title}</button>`).join('');
$('groups').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { at = scrollY; open(b.dataset.open); } });
$('tabs').addEventListener('click', e => {
const k = e.target.closest('button')?.dataset.tab || (e.target.closest('b') && 'home'); if (!k) return;
if (k === 'home' && document.body.classList.contains('home')) { close(); pressed = ''; scrollTo(0, 0); } else $(TABS[k][2]).click();
});
$('group-back').addEventListener('click', () => { close(); scrollTo(0, at); });
phone.addEventListener('change', () => { close(); if (document.body.classList.contains('home')) player(load('missed-left', 0)); });
view('home');
}
function draw() {
$('map').insertAdjacentHTML('afterbegin', PATTERNS);
$('land').innerHTML = STATES.map(s => `<path d="${s.d}" class="k${s.k}" data-st="${s.id}"/>`).join('');
const android = /Android/.test(navigator.userAgent), badge = $('app-store'); if (badge) badge.hidden = android;
$('get').hidden = !android || /; wv\)/.test(navigator.userAgent) || !!load('installed', 0) || matchMedia('(display-mode: standalone)').matches;
drawGroups(); player(load('missed-left', 0));
if (location.hash.startsWith('#vs=')) {
document.body.className = 'dare'; $('home').hidden = $('modes').hidden = $('lobby').hidden = true;
$('dare').hidden = false; $('dare').style.visibility = 'hidden';
$('step').textContent = 'Challenge'; $('score').textContent = '';
}
for (const b of $('tabs').querySelectorAll('button')) if (TABS[opens]) b.dataset.tab === opens ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
addEventListener('click', press);
$('go-on').addEventListener('click', e => { const b = e.target.closest('button'); if (b) $(b.dataset.for).click(); });
$('login').addEventListener('click', () => account ? account() : wanted = true);
}
const calm = matchMedia('(prefers-reduced-motion:reduce)');
let turns = [], lit = 0;
function glow() {
if (calm.matches || document.hidden || !document.body.classList.contains('home') || root.dataset.group || root.classList.contains('trying') ||
document.querySelector('dialog[open]') || $('map').getBoundingClientRect().bottom < 0) return;
if (!turns.length) turns = STATES.filter(s => s.id !== 'DC').map(s => [Math.random(), s.d]).sort((a, b) => a[0] - b[0]);
const e = document.createElementNS('http://www.w3.org/2000/svg', 'path');
e.setAttribute('d', turns.pop()[1]); e.setAttribute('class', lit++ % 2 ? 'glow gold' : 'glow');
e.addEventListener('animationend', () => e.remove()); $('fx').append(e);
}
function ready() {
setInterval(glow, 950);
delete root.dataset.going;
removeEventListener('click', press); $('dare').style.visibility = '';
if (pressed) $(pressed)?.click();
}
function closer(box, id = '') {
const x = document.createElement('button');
x.type = 'button'; x.className = 'x'; x.id = id; x.setAttribute('aria-label', 'Close');
x.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3 17 17M17 3 3 17"/></svg>';
x.addEventListener('click', () => box.close()); box.append(x);
box.tabIndex = -1;
box.showModal = () => { HTMLDialogElement.prototype.showModal.call(box); if (!document.activeElement.matches('input')) box.focus(); };
return x;
}
const asked = location.hash.match(/^#play=([\w-]+)$/)?.[1];
if (asked === 'daily' || CARDS[asked]) pressed = asked === 'daily' ? asked : 'mode-' + asked;
const again = !!history.state?.deep, own = {learn: 'learn', 'states-visited-map': 'places', stats: 'stats', 'daily-us-geography-game': 'daily'}[location.pathname.match(/^\/knowmy50\/([\w-]+)\/$/)?.[1]];
const opens = location.hash.match(/^#open=(learn|places|stats)$/)?.[1] || own;
if (TABS[opens]) pressed = TABS[opens][2]; else if (own && again) pressed = own;
if (pressed) root.dataset.going = own && again ? 'again' : '';
return {stays: !!(own && pressed), get wants() { return pressed; }, get card() { return card; }, today, player, draw, ready, login, who, view, reopen, closer};
})();
