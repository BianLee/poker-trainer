// Places you've been: the player's own log of states, the cities in them, and airports flown from.
// game.js calls Places.init once. places.txt holds the cities and airports to choose from.
//
// Saved in the browser as fifty-fast-places:
//   {v: 1,
//    states: {"CA": [been, changed]},
//    cities: {"San Jose, CA": [been, changed]},
//    airports: {"SJC": [been, changed]}}
// National parks are saved next to it, as fifty-fast-parks: {"Yosemite": [been, changed]}. They came later, and copies of the game
// from before them keep a saved thing they don't know, but drop a part of the log they don't know. A park's name is its id.
// been is 1, or 0 once the player takes it back. changed is when, in seconds. A place taken back stays in the list as a 0,
// so that joining the logs of two devices can't bring it back. Only what the player chose is saved: a state that counts because
// of a city in it is worked out here. The log is read again for every drawing, so anything that arrives meanwhile shows.
// Where someone has been is personal, so nothing here is shared unless the player shares a picture
// of it (story.js). The log leaves the device only for the player's own account (account.js).
const Places = (() => {
const PLANE = 'M16 2.5c1.5 0 2.3 1.7 2.3 3.5v6L29 18.5v3l-10.7-3.2v6L21.5 27v2.2L16 27.7l-5.5 1.5V27l3.2-2.7v-6L3 21.5v-3L13.7 12V6c0-1.8.8-3.5 2.3-3.5z';   // in a 32 by 32 box
let g, st = null, shown = {cities: [], airports: [], parks: []}, loading = null;   // st: the state that is open, or null for all of them
const TREE = 'M16 2l9 11h-4l8 12H18.5v5h-5v-5H3l8-12H7z';   // the same, for a national park
let CITIES = [], AIRPORTS = [], CITY = new Map(), AIRPORT = new Map(), PARKS = [], PARK = new Map();
let tab = 'states';   // the list that is open: states, cities, airports or parks
const SOME = {cities: 8, airports: 4}, MOST = 12;   // how many to offer before the player searches, and how many states with cities to show at first
// Parts of a bigger city, second names and the like in places.txt. They aren't offered when a state opens, so that its real cities are, but they can be searched for.
const PARTS = new Set(`
AK Eagle River|Badger|Knik-Fairview|College|Lakes|Tanaina|Kalifornsky|Meadow Lakes|Elmendorf Air Force Base|Gateway|Farmers Loop|Fishhook
AL East Florence
AR Hot Springs National Park
AZ Maryvale|Deer Valley|Tempe Junction|Alhambra|Ahwatukee Foothills|Central City|Encanto
CO Southglenn
CT North Stamford|East Norwalk|West Torrington
DC Shaw|Adams Morgan|Chevy Chase|Bloomingdale
DE Brookside|Pike Creek Valley|North Star|Wilmington Manor|Edgemoor|Highland Acres|Dover Base Housing
HI East Honolulu|Makakilo City|Schofield Barracks|Royal Kunia|Hālawa Heights
ID Lewiston Orchards
IL North Peoria|West Town|Near North Side|Belmont Cragin|South Lawndale|Logan Square|West Ridge|Lincoln Park|Portage Park|Irving Park|Chicago Lawn|Uptown|Edgewater|Rogers Park|Albany Park|South Shore
KY Lexington-Fayette|Ironville|Meads|Pleasure Ridge Park|Valley Station|Newburg
LA Metairie Terrace
MA South Boston|Framingham Center|North Chicopee
MD South Bel Air
ME West Scarborough|South Portland Gardens|Wells Beach Station|North Bath
MN West Coon Rapids|Minnetonka Mills
MO East Independence
MS West Gulfport
MT Helena Valley Southeast|Helena Valley West Central|Lockwood|Orchard Homes
NC West Raleigh
ND Minot Air Force Base|Grand Forks Air Force Base
NH East Concord|Derry Village
NJ South Vineland
NM Enchanted Hills|South Valley|North Valley
NV Paradise|Sunrise Manor|Spring Valley|Enterprise|Whitney|Winchester|Summerlin South|Sun Valley|Spanish Springs|Cold Springs
NY Jamaica|East Flatbush|East New York|Washington Heights|Astoria|Borough Park|Sunset Park|Sheepshead Bay|Harlem|East Harlem|Elmhurst|Bushwick|Gravesend|Corona|Richmond Hill|Fordham|West Albany|Flatbush|Chinatown|Canarsie|Kings Bridge|Brownsville|Ridgewood|Forest Hills|Jackson Heights|Bayside|Parkchester
PA Center City|Wharton|Whitman|Pennsport
RI Newport East|Valley Falls
SC Hilton Head
SD Rapid Valley
TN New South Memphis|East Chattanooga|Brentwood Estates
UT Sandy Hills|South Jordan Heights
VA East Hampton|Portsmouth Heights|South Suffolk|West Lynchburg
WI North La Crosse
WV Weirton Heights|Cheat Lake|Pea Ridge
WY Ranchettes|South Greeley|Fox Farm-College`.trim().split('\n').flatMap(l => l.slice(3).split('|').map(n => `${n}, ${l.slice(0, 2)}`)));
const $ = id => document.getElementById(id);
const make = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const read = () => ({v: 1, states: {}, cities: {}, airports: {}, ...g.load('places', {}), parks: g.load('parks', {})});
const set = (kind, id, been) => {
  const {parks, ...log} = read(), now = [been ? 1 : 0, Math.round(Date.now() / 1000)];
  if (kind === 'parks') g.save('parks', {...parks, [id]: now}); else { log[kind] = {...log[kind], [id]: now}; g.save('places', log); }
  document.dispatchEvent(new Event('places-changed'));
};
const on = list => Object.keys(list).filter(id => list[id][0]);
const stateOf = city => city.slice(-2), nameOf = city => city.slice(0, -4);
const byName = (a, b) => a.localeCompare(b);

// Everything in the log that counts, with states worked out from their cities and parks. A park in several states marks none of them.
function been() {
  const log = read(), cities = on(log.cities), airports = on(log.airports), parks = on(log.parks);
  return {cities, airports, parks, states: new Set([...on(log.states), ...cities.map(stateOf), ...parks.map(parkIn)].filter(g.name))};
}

const parkIn = id => { const s = PARK.get(id)?.sts; return s?.length === 1 ? s[0] : null; };
// What marks a state by itself, and has to go for the state to be unmarked.
const holding = (id, {cities, parks}) => ({cities: cities.filter(c => stateOf(c) === id), parks: parks.filter(p => parkIn(p) === id)});
const many = (n, one, more) => `${n === 1 ? '' : n + ' '}${n === 1 ? one : more}`, count = (n, one, more) => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;
const held = ({cities, parks}) => [cities.length && many(cities.length, 'city', 'cities'), parks.length && many(parks.length, 'park', 'parks')].filter(Boolean).join(' and ');

/* ---------- what there is to choose from ---------- */
// The same for "St. Paul", "saint paul" and "St Paul".
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f.'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  .replace(/\b(saint|sainte|fort|mount)\b/g, w => ({saint: 'st', sainte: 'ste', fort: 'ft', mount: 'mt'})[w]);
const fetchPlaces = () => loading ||= fetch($('places').href).then(r => { if (!r.ok) throw r; return r.text(); }).then(text => {
  const [cities, airports] = text.split('[Airports]').map(t => t.split('\n').filter(l => l.includes('|') && l[0] !== '#').map(l => l.trim().split('|')));
  CITIES = cities.map(([name, st, x, y], rank) => ({rank, kind: 'cities', id: `${name}, ${st}`, name, st, at: x && [+x, +y], key: plain(name)}));
  AIRPORTS = airports.map(([id, name, city, st, site, x, y]) => ({kind: 'airports', id, name, city, st, site, at: x && [+x, +y], key: plain(`${city} ${name}`)}));
  CITY = new Map(CITIES.map(c => [c.id, c])); AIRPORT = new Map(AIRPORTS.map(a => [a.id, a]));
}).catch(() => { loading = null; });   // tried again the next time the page is opened

const inState = p => !st || (p.sts ? p.sts.includes(st) : p.st === st || p.site === st);
const airportName = a => a.name.includes(a.city) ? a.name : `${a.name}, ${a.city}`;
const label = p => p.kind === 'states' ? g.name(p.id) : p.kind === 'airports' ? `${p.id} ${airportName(p)}` : p.kind === 'parks' ? p.long : st ? p.name : p.id;

const stateNames = {}, stateName = st => stateNames[st] ??= plain(g.name(st) || '');
// What people call the biggest places, where the list has only the full name.
const CALLED = {nyc: 'new york', 'new york city': 'new york', la: 'los angeles', sf: 'san francisco', 'san fran': 'san francisco', philly: 'philadelphia', nola: 'new orleans', okc: 'oklahoma city', slc: 'salt lake city', indy: 'indianapolis', bronx: 'the bronx'};
// The search box finds only what the open list holds. Inside a state it finds everything there.
const wants = kind => st ? kind !== 'states' : kind === tab;
// Names that start with what was typed come first, then names with a later word that does. Cities are already in order of size.
function search(text) {
  const typed = plain(text).replace(/(.) airport$/, '$1'), city = CITIES.some(c => c.key === CALLED[typed] && inState(c)) && CALLED[typed], q = city || typed; if (!q) return [];
  const full = p => p.full ??= `${p.key} ${p.st.toLowerCase()}`, long = p => p.long ??= `${p.key} ${stateName(p.st)}`;   // kept: there are 16,000 to look through at each key press
  const starts = p => full(p).startsWith(q) || long(p).startsWith(q), later = p => full(p).includes(' ' + q) || long(p).includes(' ' + q) && p.key.includes(' ' + q.split(' ')[0]);
  if (wants('states')) {
    const named = s => stateName(s.id), hits = g.states.filter(s => s.id.toLowerCase() === typed || named(s).startsWith(typed) || named(s).includes(' ' + typed));
    return hits.map(s => ({kind: 'states', id: s.id, key: named(s)})).sort((a, b) => b.key.startsWith(typed) - a.key.startsWith(typed)).slice(0, 8);
  }
  const airports = wants('airports') ? AIRPORTS.filter(inState) : [];
  const code = airports.filter(a => a.id.toLowerCase() === typed), exact = [], first = [], rest = [];
  if (wants('cities')) for (const c of CITIES) if (inState(c)) { if (c.key === q) exact.push(c); else if (starts(c)) first.push(c); else if (later(c)) rest.push(c); }
  const others = airports.filter(a => !code.includes(a)), named = others.filter(a => starts(a) || later(a));
  // A state's name finds the airports and parks in it: "Texas" finds DFW, and "California" all nine parks.
  const within = !st && g.states.find(s => stateName(s.id) === typed)?.id;
  const flights = within ? [...new Set([...others.filter(starts), ...others.filter(a => a.st === within || a.site === within), ...named])] : named;
  // Room for airports even when many cities match.
  const cities = [...exact, ...first, ...rest].slice(0, flights.length ? 6 : 8);
  const all = [...city ? [...cities.slice(0, 1), ...code, ...cities.slice(1)] : [...code, ...cities], ...flights.slice(0, st ? 3 : 8)];
  const home = within || !st && g.states.find(s => s.id.toLowerCase() === typed)?.id;
  if (home && wants('parks')) return PARKS.filter(p => p.sts.includes(home));
  const pq = typed.replace(/ (national )?parks?$/, ''), parks = !wants('parks') ? [] : PARKS.filter(p => inState(p) && (p.key.startsWith(pq) || p.key.includes(' ' + pq))).slice(0, st ? 5 : 8), whole = parks.filter(p => p.key === pq);
  all.unshift(...whole); all.push(...parks.filter(p => !whole.includes(p)));
  return all.slice(0, 8);
}

// How many letters are wrong, missing, extra or swapped in q, against the whole of a name or, half a point worse, its beginning, while
// the player is still typing. Gives up past most.
function slips(q, name, most) {
  if (name[0] !== q[0] || q.length > name.length + most) return 9;
  const end = Math.min(name.length, q.length + most); let old = [], row = Array.from({length: end + 1}, (_, j) => j);
  for (let i = 1; i <= q.length; i++) {
    const next = [i]; let least = i;
    for (let j = 1; j <= end; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (q[i - 1] !== name[j - 1]));
      if (i > 1 && j > 1 && q[i - 1] === name[j - 2] && q[i - 2] === name[j - 1]) next[j] = Math.min(next[j], old[j - 2] + 1);
      least = Math.min(least, next[j]);
    }
    if (least > most) return 9;
    old = row; row = next;
  }
  return Math.min(end === name.length ? row[end] : 9, Math.min(...row) + .5);
}
// For a misspelled name, what it is closest to: "San Fransisco", "Albequerque NM", "Yosimite", "Pensylvania".
// With `known`, the names that do start with what was typed, only a far bigger city counts: "Phenix" is Phenix City, but maybe Phoenix.
function guesses(text, known) {
  if (known?.some(p => p.key === plain(text) || p.rank < 200 || p.id.toLowerCase() === text.toLowerCase())) return [];
  let q = plain(text).replace(/ airport$| (national )?parks?$/, '');
  const where = g.states.find(s => q.endsWith(' ' + s.id.toLowerCase()) || q.endsWith(' ' + stateName(s.id)));
  if (where) q = q.slice(0, q.endsWith(' ' + stateName(where.id)) ? -stateName(where.id).length - 1 : -3);
  if (q.length < 5) return [];
  const most = q.length < 8 ? 1 : 2, near = p => inState(p) && (!where || p.st === where.id || p.sts?.includes(where.id));
  const states = where ? [] : g.states.map(s => ({kind: 'states', id: s.id, key: stateName(s.id)}));
  const all = [...states, ...PARKS.filter(near), ...CITIES.filter(near), ...AIRPORTS.filter(near).map(a => ({...a, key: plain(a.city)}))].filter(p => wants(p.kind)).map(p => ({p, n: slips(q, p.key, most)}));
  if (known) return all.filter(x => x.n <= most && Number.isInteger(x.n) && x.p.rank < 200 && !known.includes(x.p)).map(x => x.p).slice(0, 1);
  const best = Math.min(9, ...all.map(x => x.n)); if (best > most) return [];
  return all.filter(x => x.n === best).map(x => x.p).sort((a, b) => (a.rank ?? 1e6) - (b.rank ?? 1e6)).slice(0, 5);
}

/* ---------- the page ---------- */
function chip(text, pressed, tap) {
  const b = make('button', text, 'chip'); b.type = 'button'; b.setAttribute('aria-pressed', pressed); b.addEventListener('click', tap); return b;
}
// Draws the page again and keeps the cursor or keyboard focus where it was.
function draw() {
  const old = document.activeElement, box = old?.closest?.('.chips'), at = box && [...box.children].indexOf(old);
  const now = been(), {states} = now, size = {states: [...states].filter(id => id !== 'DC').length, cities: now.cities.length, airports: now.airports.length, parks: now.parks.length};
  g.wipe(); for (const id of states) { g.paint(id, 'got'); const shape = shapeOf(id); shape.parentNode.append(shape); fly(id); }   // last, so that its whole outline shows
  for (const f of $('place-flags')?.children || []) f.toggleAttribute('hidden', !states.has(f.id.slice(5)));
  marks(now);
  for (const b of $('places-tiles').children) { b.firstChild.textContent = size[b.dataset.kind].toLocaleString('en-US'); b.setAttribute('aria-pressed', b.dataset.kind === tab); }
  $('places-here').hidden = $('places-state').hidden = !st; $('places-tiles').hidden = !!st; $('places-share').hidden = !!st || !states.size || typeof Story === 'undefined' || !Story.ready;
  $('places-undo').hidden = !!st || !lost;
  if (lost) $('places-undo').textContent = `Put ${g.name(lost.id)} and its ${held(lost)} back`;
  $('places-find').placeholder = st ? 'Add a city, airport or park' : {states: 'Add a state', cities: 'Add a city', airports: 'Add an airport', parks: 'Add a national park'}[tab];
  st ? drawState(now) : drawAll(now, size); regions(states);
  found(now);
  if (box && !old.isConnected) (box.children[Math.min(at, box.children.length - 1)] || $('places-find')).focus({preventScroll: true});
}

/* ---------- the flags that fill the states ---------- */
const shapeOf = id => document.querySelector(`#land [data-st="${id}"]`);
// A flag covers its state's whole box and is cut to its shape. Most are centered. These have what matters at the pole side, so they
// start at the state's left edge.
const FROM_LEFT = ['TX', 'NV', 'MN', 'FL', 'GA'];
// Alaska's long chain of islands would push the stars out of the state, so its flag covers the mainland and the rest is its blue.
const MAINLAND = {AK: {part: [.37, .1, .42, .5], color: '#0f1f4c'}};   // part: x, y, width and height, as shares of the state's box
const flags = {};   // id: a promise of {img, color, box, x, y, w, h}, in the map's own units, or of null when the flag doesn't load
const flagOf = id => flags[id] ||= new Promise(done => {
  const img = new Image();
  img.onload = () => {
    const all = shapeOf(id).getBBox(), {part, color} = MAINLAND[id] || {}, b = part ? {x: all.x + all.width * part[0], y: all.y + all.height * part[1], width: all.width * part[2], height: all.height * part[3]} : all;
    const scale = Math.max(b.width / img.naturalWidth, b.height / img.naturalHeight) * 1.02;   // a little over, for the soft edge some of the pictures have
    const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
    done({img, color, box: all, x: b.x - (w - b.width) * (FROM_LEFT.includes(id) ? 0 : .5), y: b.y - (h - b.height) / 2, w, h});
  };
  img.onerror = () => { delete flags[id]; done(null); };   // tried again at the next drawing
  img.src = g.flagUrl(id);
});
// Until its flag is there, a state is gray, and plain black if it doesn't load. The flags lie under the states, each cut to its state's
// shape, and a state lets its own show through. (As patterns filling the states, they took the browser about four times the work to
// draw while the map zooms.)
async function fly(id) {
  const shape = shapeOf(id); if (shape.style.getPropertyValue('--flag')) return;
  shape.style.setProperty('--flag', 'var(--knob)');
  const f = await flagOf(id); if (!f) return shape.style.removeProperty('--flag');
  const {x, y, width, height} = f.box;
  if (!$('place-flags')) $('land').insertAdjacentHTML('beforebegin', '<g id="place-flags"></g>');
  $('place-flags').insertAdjacentHTML('beforeend', `<g id="flag-${id}"><clipPath id="cut-${id}"><path d="${shape.getAttribute('d')}"/></clipPath><g clip-path="url(#cut-${id})">${f.color ? `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${f.color}"/>` : ''}<image href="${f.img.src}" x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" preserveAspectRatio="none"/></g></g>`);
  shape.style.setProperty('--flag', 'transparent');
  $('flag-' + id).toggleAttribute('hidden', !shape.classList.contains('got'));   // taken back meanwhile
}

// Marks the logged cities with dots and the airports with planes, all the same size on the screen however far the map is zoomed in.
// Every mark stays at its real spot. A plane right by a dot joins it, as a larger dot with a plane inside, and of planes on top of
// each other one is drawn. Zooming in pulls them apart, and gives room for names.
function marks({cities, airports, parks} = been()) {
  if (!document.body.classList.contains('places')) return;
  const {box, u} = g.view(), NS = 'http://www.w3.org/2000/svg', w = box[2] / u, h = box[3] / u;
  const svg = (tag, at, into) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); into.append(e); return e; };
  const known = (list, from) => list.map(id => from.get(id)).filter(p => p?.at).map(p => ({p, x: (p.at[0] - box[0]) / u, y: (p.at[1] - box[1]) / u})).filter(m => m.x > -9 && m.x < w + 9 && m.y > -9 && m.y < h + 9);
  const dots = known(cities, CITY).sort((a, b) => a.p.rank - b.p.rank), planes = [];
  const near = (a, b, d) => Math.hypot(a.x - b.x, a.y - b.y) < d;
  for (const m of known(airports, AIRPORT)) if (!planes.some(o => near(o, m, 9))) planes.push({...m, joined: dots.some(d => near(d, m, 10))});
  const trees = known(parks, PARK);
  const all = document.createDocumentFragment();
  const mark = (m, cls) => { const e = svg('g', {class: 'mark ' + cls}, all); e.style.transform = `translate(${m.p.at[0]}px,${m.p.at[1]}px) scale(var(--u))`; return e; };
  const drawn = [...dots.map(m => { const e = mark(m, 'city'); svg('circle', {r: 3.4}, e); return {m, e, r: 5}; }), ...planes.map(m => {
    const e = mark(m, m.joined ? 'flight joined' : 'flight'); if (m.joined) svg('circle', {r: 8.5}, e);
    svg('path', {d: PLANE, transform: `scale(${m.joined ? .4 : .44}) translate(-16 -16)`}, e); return {m, e, r: 9};
  }), ...trees.map(m => { const e = mark(m, 'park'); svg('path', {d: TREE, transform: 'scale(.4) translate(-16 -16)'}, e); return {m, e, r: 8}; })];
  $('fx').replaceChildren(all);
  if (box[2] > g.view().whole * .55) return;
  const taken = [[w - 46, h - 90, w, h], ...drawn.map(({m, r}) => [m.x - r, m.y - r, m.x + r, m.y + r])];   // the zoom buttons, and every mark
  for (const {m, e} of drawn) {   // cities first, the biggest of them before the rest
    const t = svg('text', {}, e); t.textContent = m.p.kind === 'airports' ? m.p.id : m.p.name;
    const long = t.getComputedTextLength(), at = [5, 9, 13].flatMap(r => [[r + 4, 4], [-r - 4 - long, 4], [-long / 2, -r - 5], [-long / 2, r + 13]])
      .find(([x, y]) => { const b = [m.x + x, m.y + y - 11, m.x + x + long, m.y + y + 3]; return b[0] > 3 && b[1] > 3 && b[2] < w - 3 && b[3] < h - 3 && !taken.some(o => b[0] < o[2] && o[0] < b[2] && b[1] < o[3] && o[1] < b[3]) && taken.push(b); });
    if (at) { t.setAttribute('x', at[0]); t.setAttribute('y', at[1]); } else t.remove();
  }
}

// How much of each part of the country the player has seen, by the Census Bureau's four regions, and which states are left.
const REGIONS = {West: 'AK AZ CA CO HI ID MT NM NV OR UT WA WY', Midwest: 'IA IL IN KS MI MN MO ND NE OH SD WI', South: 'AL AR DE FL GA KY LA MD MS NC OK SC TN TX VA WV', Northeast: 'CT MA ME NH NJ NY PA RI VT'};
function regions(states) {
  $('places-regions').hidden = !!st;
  $('places-regions').replaceChildren(...Object.entries(REGIONS).map(([name, list]) => {
    const all = list.split(' '), left = all.filter(id => !states.has(id)), n = all.length - left.length, e = make('div'), top = make('p'), bar = make('i');
    top.append(make('b', name), make('span', `${n} of ${all.length}`)); bar.style.setProperty('--far', n / all.length);
    e.append(top, bar, make('small', !left.length ? 'You’ve been to them all' : !n ? 'None yet' : `Missing: ${left.map(id => g.name(id)).sort().join(', ')}`)); return e;
  }));
}
function drawState(now) {
  const here = holding(st, now), locked = !!held(here);
  $('places-name').textContent = g.name(st);
  $('places-been').hidden = locked; $('places-been').setAttribute('aria-pressed', now.states.has(st));
  $('places-been').textContent = now.states.has(st) ? 'I’ve been here' : 'Mark as been here';
  $('places-drop').hidden = !locked; $('places-drop').textContent = `Remove ${g.name(st)}`;
  for (const [kind, from] of [['cities', CITY], ['airports', AIRPORT], ['parks', PARK]]) {
    $('places-' + kind).replaceChildren(...shown[kind].map(id => {
      const p = from.get(id), yes = now[kind].includes(id), text = p?.kind === 'parks' ? p.name : p ? label(p) : kind === 'cities' ? nameOf(id) : id;
      return chip(text, yes, () => toggle(kind, id, !yes));
    }));
    $('places-' + kind).previousElementSibling.hidden = !shown[kind].length;
  }
}

// One list at a time, chosen with the four numbers above it: a line that says what it is, the player's own, and a way to see the rest.
const whole = new Set();   // the lists shown in full
let kept = new Set();   // parks just taken back, which stay in the list so that a second tap undoes the first
function drawAll({states, cities, airports, parks}, size) {
  const all = whole.has(tab), theirs = id => cities.filter(c => stateOf(c) === id).map(nameOf).sort(byName);
  // A state that is marked opens, and that is where it can be taken back, so a stray tap here loses nothing.
  const go = (text, id, pressed) => { const b = chip(text, true, () => visit(id)); if (!pressed) b.removeAttribute('aria-pressed'); return b; };
  let rows = [], more = '', say = '';
  if (tab === 'states') {
    rows = g.states.filter(s => all || states.has(s.id)).map(s => states.has(s.id) ? go(s.n, s.id, all) : chip(s.n, false, () => toggle('states', s.id, true)));
    say = states.size ? `${size.states} of 50 states${states.has('DC') ? ', and DC' : ''}` : 'Tap a state on the map to mark it. Tap it again to take it back.';
    more = all ? 'Show only mine' : 'Show all states';
  } else if (tab === 'cities') {
    const mine = g.states.filter(s => theirs(s.id).length), cut = !all && mine.length > MOST + 1;
    rows = (cut ? mine.slice(0, MOST) : mine).map(s => { const b = go('', s.id); b.className = 'log-go'; b.append(make('b', s.n), make('small', theirs(s.id).join(', '))); return b; });
    say = cities.length ? `${count(cities.length, 'city', 'cities')} in ${count(mine.length, 'state', 'states')}` : 'No cities yet. Search above, or tap a state on the map.';
    if (cut) more = `Show all ${mine.length} states`;
  } else if (tab === 'airports') {
    rows = airports.sort(byName).map(id => { const a = AIRPORT.get(id); return a ? go(`${id} ${a.city}`, a.st) : chip(id, true, () => toggle('airports', id, false)); });
    say = airports.length ? `${count(airports.length, 'airport', 'airports')} you’ve flown from` : 'No airports yet. Search for the ones you’ve flown from.';
  } else {
    rows = PARKS.filter(p => all || parks.includes(p.id) || kept.has(p.id)).map(p => { const yes = parks.includes(p.id); return chip(p.name, yes, () => { kept.add(p.id); toggle('parks', p.id, !yes); }); });
    say = parks.length ? `${parks.length} of ${PARKS.length} national parks` : 'No national parks yet. Search above, or pick from the list.';
    more = all ? 'Show only mine' : 'Show all parks';
  }
  $('places-rows').replaceChildren(...rows); $('places-rows').hidden = !rows.length; $('places-rows').dataset.kind = tab;
  $('places-say').textContent = say; $('places-more').hidden = !more; $('places-more').textContent = more;
}
const turn = to => { tab = to; kept = new Set(); };

// What matches the search box, under it.
function found(now = been()) {
  const text = $('places-find').value.trim().replace(/\s+/g, ' '), sure = search(text), close = guesses(text, sure.length ? sure : null), list = [...sure, ...close];
  const yes = p => p.kind === 'states' ? now.states.has(p.id) : now[p.kind].includes(p.id);
  const chips = list.map(p => chip(label(p), yes(p), () => p.kind === 'states' && yes(p) ? visit(p.id) : pick(p.kind, p.id, !yes(p))));
  // Somewhere too small for the list can be added as typed, in the state that is open.
  const own = text.replace(/[,|].*/, '').trim().slice(0, 60);
  if (st && own.length > 1 && !list.some(p => p.key === plain(own) || p.id === own.toUpperCase())) {
    const name = own === own.toLowerCase() ? own.replace(/(^|[ -])\p{L}/gu, x => x.toUpperCase()) : own;
    chips.push(chip(`Add “${name}”`, false, () => pick('cities', `${name}, ${st}`, true)));
  }
  $('places-found').replaceChildren(...chips); $('places-all').hidden = !!st || !!text;   // what was found takes the list's place
  $('places-none').hidden = !text || !!sure.length || !!chips.length && (!!st || tab !== 'cities');
  const open = st || tab === 'cities' ? ' Open its state to add it yourself.' : '', what = {states: 'state', airports: 'airport', parks: 'national park'}[!st && tab];
  $('places-none').textContent = !CITIES.length && !wants('states') && tab !== 'parks' ? 'The list of cities and airports didn’t load. Check your connection and open this page again.'
    : close.length ? `Not one of these?${open}` : what ? `No ${what} by that name.` : `Nothing by that name.${open}`;
  // The open list is the only one searched. When the name is on another list, that one is a tap away.
  const here = tab, has = k => { tab = k; try { return search(text).length; } finally { tab = here; } };
  const also = st || text.length < 2 || list.length ? [] : ['states', 'cities', 'airports', 'parks'].filter(k => k !== here && has(k));
  if (also.length) $('places-none').append(' ', ...also.map(k => { const b = make('button', `Look in ${k}`, 'bare'); b.type = 'button'; b.addEventListener('click', () => { turn(k); lost = null; draw(); }); return b; }));
}

const toggle = (kind, id, yes) => { lost = null; set(kind, id, yes); draw(); };
let lost = null;   // the state and cities just removed together, which one tap can put back
function pick(kind, id, yes) {
  if (st && !shown[kind].includes(id)) shown[kind].unshift(id);
  if (!st) turn(kind);
  $('places-find').value = ''; toggle(kind, id, yes); $('places-find').focus({preventScroll: true});
}

function open(id = null) {
  const now = been(); st = id; $('places-find').value = '';
  // The player's own first, then the biggest. The order holds while the state is open, so nothing moves under a finger.
  const some = (mine, all) => [...mine, ...all.filter(p => p.st === st || p.site === st).map(p => p.id).filter(x => !mine.includes(x) && !PARTS.has(x)).slice(0, all === CITIES ? SOME.cities : SOME.airports)];
  if (st) shown = {cities: some(now.cities.filter(c => stateOf(c) === st).sort(byName), CITIES), airports: some(now.airports.filter(a => AIRPORT.get(a) && inState(AIRPORT.get(a))), AIRPORTS), parks: PARKS.filter(inState).map(p => p.id)};
  draw(); document.body.classList.toggle('inside', !!st);
}

// Opened from the log, a state starts at its name, and Back returns to the same spot in the log.
let y = null;
function visit(id) {
  y = scrollY; open(id);
  scrollTo(0, matchMedia('(min-width: 900px)').matches ? 0 : scrollY + $('places-here').getBoundingClientRect().top - 16);
}

function page() {
  st = null; y = lost = null; whole.clear(); kept.clear(); g.show('places');
  $('step').textContent = $('score').textContent = '';
  open();
  if (!CITIES.length) fetchPlaces().then(() => { if (document.body.classList.contains('places')) { const typed = $('places-find').value; open(st); $('places-find').value = typed; found(); } });
}

function init(game) {
  g = game;
  PARKS = g.parks.map(p => ({kind: 'parks', id: p.name, name: p.name, long: p.name === 'American Samoa' ? 'National Park of American Samoa' : `${p.name} National Park`, 
    sts: p.st, at: p.at, key: plain(p.name)})).sort((a, b) => byName(a.name, b.name));
  PARK = new Map(PARKS.map(p => [p.id, p]));
  $('places-tiles').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; turn(b.dataset.kind); lost = null; draw(); });   // what was typed stays, and is looked for among these
  $('places-more').addEventListener('click', () => { whole.has(tab) ? whole.delete(tab) : whole.add(tab); kept.clear(); draw(); });
  $('places-open').addEventListener('click', page);
  $('places-find').addEventListener('input', () => found());
  $('places-form').addEventListener('submit', e => { e.preventDefault(); const b = $('places-found').querySelector('[aria-pressed=false]'); b ? b.click() : $('places-find').select(); });
  $('places-found').addEventListener('pointerdown', e => e.preventDefault());   // keeps the phone keyboard open
  $('places-none').addEventListener('pointerdown', e => e.preventDefault());
  $('places-been').addEventListener('click', () => toggle('states', st, !been().states.has(st)));
  $('places-share').addEventListener('click', async () => {
    await fetchPlaces();   // it knows where everything is
    const {states, cities, airports, parks} = been();
    const filled = Object.fromEntries(await Promise.all([...states].map(async id => [id, await flagOf(id)])));
    const spots = (list, from) => list.map(id => from.get(id)?.at).filter(Boolean);
    Story.open({states, flags: filled, cities: cities.length, airports: airports.length, parks: parks.length, dots: spots(cities, CITY), towns: cities.map(id => CITY.get(id)).filter(p => p?.at), flights: spots(airports, AIRPORT), trees: spots(parks, PARK)});
  });
  $('places-back').addEventListener('click', () => { open(); $('places-find').blur(); if (y != null) scrollTo(0, y); y = null; });
  const setAll = ({id, cities, parks}, been) => { for (const c of cities) set('cities', c, been); for (const p of parks) set('parks', p, been); set('states', id, been); };
  $('places-undo').addEventListener('click', () => { const back = lost; lost = null; setAll(back, true); draw(); });
  // Its cities and parks go with it, so this has a button of its own that says so.
  $('places-drop').addEventListener('click', () => { const gone = {id: st, ...holding(st, been())}; setAll(gone, false); lost = gone; y = null; open(); scrollTo(0, 0); });
  // A tap marks a state and opens it, and the next one unmarks it. A state with cities or parks only opens, so a stray tap can't lose them.
  // Airports don't matter here: they never mark a state, and they stay in the log without it.
  $('map').addEventListener('click', e => {
    if (!document.body.classList.contains('places')) return;
    const id = g.stateAt(e); if (!id) return;
    const now = been(), {states} = now; lost = y = null;
    if (!states.has(id)) set('states', id, true);
    else if (!held(holding(id, now))) { set('states', id, false); return st && st !== id ? draw() : open(); }
    open(id);
  });
  let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; if (document.body.classList.contains('places')) draw(); } });
}
return {init, draw, marks: () => marks(), PLANE, TREE};
})();
