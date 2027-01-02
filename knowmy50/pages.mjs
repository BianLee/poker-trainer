/* Makes the page at each mode's address, such as state-capitals-quiz/index.html, out of the game's own data, so the answers in the tables are the
   ones the game uses. Run it after changing the data or a page's words: node knowmy50/pages.mjs, then node fifty-fast/version.mjs.
   Someone who arrives from a search or a link reads this page and presses Play. The game then shows the same address, see ADDRESS in ../fifty-fast/app.js.
   A new mode needs an entry in PAGES here and a line there; this file stops with an error if the two don't match.
   The daily and "for adults" pages are written by hand. Only their links at the bottom are made here, and sitemap.xml is too. */
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const SITE = 'https://bianlee.github.io/knowmy50/', here = new URL('.', import.meta.url), game = new URL('../fifty-fast/', here);
const text = f => readFileSync(new URL(f, game), 'utf8');
const D = runInNewContext(['map.js', 'outlines.js', 'data.js', 'questions.js', 'learn-map.js', 'learn.js', 'pictures.js'].map(text).join('\n')
  + ';({STATES, OUTLINES, CAPITALS, NICKNAMES, FACTS, LISTS, MORE, AREA_CODES, TEAMS, DECKS, PHOTOS, SKYLINES, JOINED, CAPITOLS, STATE_FACTS, SCHOOLS})');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '’'), num = n => (+n).toLocaleString('en-US');
const S = Object.fromEntries(D.STATES.map(s => [s.id, s])), FIFTY = D.STATES.filter(s => s.id !== 'DC').sort((a, b) => a.n.localeCompare(b.n)), n = id => S[id].n;
const names = ids => ids.map(n).sort((a, b) => a.localeCompare(b)), and = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1);
const rows = file => { let group = ''; return text(file).split('\n').flatMap(l => { if (!l || l[0] === '#') return []; if (l[0] === '[') { group = l.slice(1, -1); return []; } return [{group, f: l.split('|').map(x => x.trim())}]; }); };

/* ---------- parts of a page ---------- */
const section = (title, ...body) => `<section><h2>${title}</h2>\n${body.join('\n')}</section>`, p = t => `<p>${t}</p>`, ul = l => `<ul>${l.map(x => `<li>${x}</li>`).join('\n')}</ul>`;
const table = (heads, body) => `<div class="wide"><table><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>\n${body.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('\n')}</tbody></table></div>`;
const faq = pairs => section('Common questions', ...pairs.map(([q, a]) => `<h3>${q}</h3>\n<p>${a}</p>`));
const quiz = pairs => `<div class="quiz">${pairs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}</div>`;   // the answer opens with a tap
const cards = (deck, pick = () => true) => D.DECKS[deck].cards.filter(pick).map(c => `<h3>${esc(c.h)}</h3>\n<p>${esc(c.t)}</p>`).join('\n');
const play = (k, words) => `<a href="../#play=${k}">${words}</a>`;
const LEVELS = 'You choose easy or hard before you start.', TYPE = 'You type each answer, and small spelling slips still count.';

/* ---------- figures ---------- */
const people = rows('populations.txt').map(({f: [place, now, then, lat, lon]}) => { const [city, st] = place.split(', '); return {place, city, st, now: +now, then: +then, lat: +lat, lon: +lon}; }).sort((a, b) => b.now - a.now);
const town = place => people.find(c => c.place === place) || (() => { throw new Error('No ' + place + ' in populations.txt'); })();
const miles = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 7917.5 * Math.asin(Math.sqrt(h)); };
const figures = rows('states.txt').map(({f: [name, , , price, income, , land, pop, high, joined, parks]}) => ({name, price: +price, income: +income, land: +land, pop: +pop, high: +high, joined, parks: +parks}));
const top = (key, k = 5, sign = -1) => [...figures].sort((a, b) => sign * (a[key] - b[key])).slice(0, k);
const biggest = {}; for (const {group, f: [place]} of rows('cities.txt')) if (group === 'Biggest in each state') { const [city, st] = place.split(', '); biggest[st] ??= city; }
const lists = [...D.LISTS, ...D.MORE.flatMap(b => b.lists || [])].map(([name, st]) => [name, st.split(' ')]);
const airports = rows('airports.txt').map(({f: [code, name, city]}) => ({code, name, city})).sort((a, b) => a.code.localeCompare(b.code));
const areas = Object.values(D.AREA_CODES).join(';').split(';').map(x => x.trim().match(/^(\d+) (.+), (\w\w)$/)).map(([, code, city, st]) => ({code, city, st})).sort((a, b) => a.code - b.code);
const drives = rows('drives.txt').map(({group, f: [way, mi, road]}) => ({group, way: way.split(' to '), mi: +mi, road})), cityOf = place => esc(place);
const SHORT = {'Great Smoky Mtns': 'Great Smoky Mountains', 'Black Canyon': 'Black Canyon of the Gunnison'};   // as in bank.js
const parks = D.DECKS.parks.cards.map(c => { const pin = c.pins?.[0][1]; return {name: SHORT[pin] || pin || c.ask[1], st: c.part?.split(' ') || []}; }).sort((a, b) => a.name.localeCompare(b.name));
const halls = D.DECKS.statehouses.cards, credited = k => { const [, by, licence, file] = D.PHOTOS[k]; return `<small>Photo: <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(' ', '_'))}">${esc(by || 'Wikimedia Commons')}</a>, ${esc(licence)}</small>`; };
const same = FIFTY.filter(s => D.CAPITALS[s.id] === biggest[s.id]), letters = Object.entries(Object.groupBy(FIFTY, s => s.n[0]));
const bordersMost = Math.max(...FIFTY.map(s => s.nb.length)), samples = (key, want) => { const all = D.MORE.flatMap(b => b[key] || []); return want.map(q => { const r = all.find(x => x[0] === q) || D.FACTS.find(x => x[0] === q); if (!r) throw new Error('No question ' + q); return [q, r[1]]; }); };
const shape = id => { const [w, h, d] = D.OUTLINES[id]; return `<figure><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="The outline of ${n(id)}"><path d="${d}"/></svg><figcaption>${n(id)}</figcaption></figure>`; };
// The game names the place a team plays in; a list needs the name the team goes by.
const OWN = {Rangers: {'Dallas area': 'Texas'}, Athletics: {'former Oakland': ''}, Panthers: {'Miami area': 'Florida'}, Warriors: {'San Francisco': 'Golden State'}, Valkyries: {'San Francisco': 'Golden State'}, 'Golden Knights': {'Las Vegas': 'Vegas'}};
const fullName = (place, team) => `${OWN[team]?.[place] ?? place} ${team}`.trim().replace(/'/g, '’');
const clues = {}; { let id = ''; for (const l of text('mystery.txt').split('\n')) if (l[0] === '[') clues[id = l.slice(1, 3)] = []; else if (l && l[0] !== '#') clues[id].push(l.split(' | ')[1]); }

const REGIONS = {Northeast: 'CT ME MA NH RI VT NJ NY PA', Midwest: 'IL IN MI OH WI IA KS MN MO NE ND SD', South: 'DE FL GA MD NC SC VA WV AL KY MS TN AR LA OK TX', West: 'AZ CO ID MT NV NM UT WY AK CA HI OR WA'};
for (const k in REGIONS) REGIONS[k] = REGIONS[k].split(' ');
if (new Set(Object.values(REGIONS).flat()).size !== 50) throw new Error('REGIONS needs all 50 states');
// The well-known colleges: state, school, team
const schools = D.SCHOOLS.map(([st, name, team]) => ({st, team, name: name.replace(/^the /, '')})).sort((a, b) => a.name.replace('University of ', '').localeCompare(b.name.replace('University of ', '')));
const shared = Object.entries(Object.groupBy(schools, x => x.team)).filter(([, l]) => l.length > 1).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
const BIG4 = ['NFL', 'NBA', 'MLB', 'NHL'], teamsIn = id => BIG4.flatMap(k => D.TEAMS[k].filter(t => t[0] === id).flatMap(([, place, team]) => team.split('/').map(x => fullName(place, x))));

// A labeled map, for the map quiz. The small states in the northeast have their letters in the sea.
{
  const sea = ['VT', 'NH', 'MA', 'RI', 'CT', 'NJ', 'DE', 'MD', 'DC'], out = {VT: [872, 92], NH: [897, 74], MA: [944, 160], RI: [942, 184], CT: [922, 206], NJ: [902, 238], DE: [892, 262], MD: [894, 284], DC: [868, 306]};
  const move = {FL: [22, 6], LA: [-12, 4], MI: [22, 6], ID: [0, 22], CA: [-8, 0], HI: [-20, -14], KY: [8, 2], VA: [10, 4], WV: [-4, 4], MN: [-8, 0], OK: [14, 2], NE: [6, 0]};
  const label = ([x, y], id) => `<text x="${x}" y="${(y + 6).toFixed(1)}">${id}</text>`;
  writeFileSync(new URL('us-states-map.svg', here), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 11 1000 598"><title>Map of the 50 US states with their postal abbreviations</title><rect x="-20" y="11" width="1000" height="598" fill="#e4e4e7"/><g fill="#fff" stroke="#77777f" stroke-width="1" stroke-linejoin="round">${
    D.STATES.map(s => `<path d="${s.d}"/>`).join('')}</g><g stroke="#77777f" stroke-width="1">${sea.map(id => `<path d="M${S[id].c.join(' ')}L${out[id][0] - (id === 'VT' || id === 'NH' ? 0 : 12)} ${out[id][1] + (id === 'VT' || id === 'NH' ? 8 : 0)}"/>`).join('')}</g><g font-family="Arial,sans-serif" font-size="17" text-anchor="middle">${
    D.STATES.map(s => label(out[s.id] || s.c.map((v, i) => +(v + (move[s.id]?.[i] || 0)).toFixed(1)), s.id)).join('')}</g></svg>\n`);
}
const map = '<figure class="map"><img src="../us-states-map.svg" width="1000" height="598" loading="lazy" alt="Map of the 50 US states, each labeled with its postal abbreviation"></figure>';

/* ---------- the pages ---------- */
// play: the mode, as in CARDS in start.js, or open: a tab. group puts it under a heading in the list of games. photo is a file in ../fifty-fast/photos.
const PAGES = [
{slug: 'name-all-50-states', play: 'all', group: 'States', link: 'Name all 50 states', photo: 'tile-states', title: 'Name All 50 States Quiz: List Them From Memory', h1: 'Name all 50 states',
  about: 'Can you list all 50 US states from memory? Type them in any order and watch the map fill in, in three minutes or with no limit. Free, with the full list to check after.',
  lead: 'Type every US state you can think of, in any order. Each one fills in on the map as you get it. Play against a three-minute countdown, or with a timer that counts up until you have all 50.', go: 'Start the 50 states quiz',
  body: () => [
    section('How it works', ul(['Pick Countdown for three minutes and points, or Timer to take as long as you need and beat your own best time.', 'Type a whole name, such as Ohio. Two-letter abbreviations don’t count.', 'When you finish, the map shows the states you got and the ones you missed.', 'The states you leave out come back later in Missed questions, so you can practice only those.'])),
    section('Tips for getting all 50', ul(['Walk around the map instead of going through the alphabet: down the West Coast, along the Mexican border and the Gulf, up the East Coast, back along Canada, and then fill in the middle.', 'Clear the pairs together: North and South Carolina, North and South Dakota, Virginia and West Virginia.', 'Four states start with New: New Hampshire, New Jersey, New Mexico and New York.', 'Alaska and Hawaii touch no other state, so a walk around the map skips them. Type them first.'])),
    section('States by first letter', p(`If you get stuck, go through the alphabet. ${letters.filter(([, l]) => l.length === 8).map(([l]) => l).join(' and ')} have the most, with eight states each. No state starts with ${and([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].filter(l => !letters.some(([x]) => x === l))).replace(' and ', ' or ')}.`),
      table(['Letter', 'How many', 'States'], letters.map(([l, s]) => [l, s.length, s.map(x => x.n).join(', ')]))),
    section('List of all 50 states', p('In alphabetical order, with each state’s abbreviation, capital and the date it joined the Union. Play first if you don’t want to see the answers.'),
      table(['#', 'State', 'Abbr.', 'Capital', 'Joined'], FIFTY.map((s, i) => [i + 1, s.n, s.id, D.CAPITALS[s.id], D.JOINED.find(j => j[0] === s.id)[1]]))),
    faq([['Does Washington, D.C. count?', 'No. It is a federal district, not a state, so it isn’t one of the 50. Puerto Rico, Guam and the other territories aren’t either.'],
      ['How long do I get?', 'Three minutes with the countdown, which is less than four seconds a state. With the timer there is no limit.'],
      ['Is there a version where I find them on the map?', 'Yes. The <a href="../us-states-map-quiz/">US states map quiz</a> gives you a state and you tap it. The <a href="../state-capitals-quiz/">capitals quiz</a> is the next step after that.'],
      ['Which were the last states to join?', 'Alaska and Hawaii, both in 1959. Delaware was the first to ratify the Constitution, in 1787.']])]},
{slug: 'us-states-map-quiz', play: 'find', group: 'States', link: 'US states map quiz', photo: 'mount-hood', title: 'US States Map Quiz: Tap Them on a Blank Map', h1: 'US states map quiz',
  about: 'Find the states on a blank US map: tap each one you are asked for. Free, with a labeled map to study, the states by region, and which ones border each other.',
  lead: 'You get a blank map and the name of a state, or a clue such as its capital, a city or a team. Tap the right one. It works on a phone, where you can pinch to zoom in on the small states, and on a computer.', go: 'Start the map quiz',
  body: () => [
    section('A labeled map to study', map, p('Tap Play when you’re ready to try it without the letters.')),
    section('The states by region', p('The four regions the Census Bureau uses. Learning one at a time is easier than all 50 at once.'), ...Object.entries(REGIONS).map(([k, l]) => `<h3>${k} (${l.length})</h3>\n<p>${names(l).join(', ')}.</p>`)),
    section('Where people slip', ul(['New Hampshire and Vermont sit side by side. Vermont is the one on the west, and is wider at the top; New Hampshire is wider at the bottom.', 'Alabama and Mississippi are near mirror images. Mississippi is on the west, along the river.', 'Of the four states that meet at one point, Utah and Colorado are on top, with Arizona and New Mexico below them.', 'Going down the middle from Canada: North Dakota, South Dakota, Nebraska, Kansas, Oklahoma, Texas.'])),
    section('Which states border each other', p(`${and(names(FIFTY.filter(s => s.nb.length === bordersMost).map(s => s.id)))} touch the most other states, with ${bordersMost} each. Maine touches only one, and Alaska and Hawaii touch none.`),
      table(['State', 'Borders'], FIFTY.map(s => [s.n, names(s.nb.filter(x => x !== 'DC')).join(', ') || 'None']))),
    faq([['Can I play it without a mouse?', 'Yes. Tap on a phone or tablet. On a computer the arrow keys and Enter work too.'], ['Is there one for cities?', `Yes, <a href="../us-cities-map-quiz/">Pin the city</a> asks you to tap where a city is, and scores you by the miles you were off.`]])]},
{slug: 'state-capitals-quiz', play: 'caps', group: 'States', link: 'State capitals quiz', photo: 'missouri-capitol', title: 'State Capitals Quiz: All 50, Free', h1: 'State capitals quiz',
  about: 'Test yourself on all 50 US state capitals. Type each one with a clock or without. Free, with the full list of states and capitals and the ones people get wrong.',
  lead: 'All 50 states, one at a time: you type the capital. ' + 'Small spelling slips still count. Play with 15 seconds a question, or use the timer and take your time.', go: 'Start the capitals quiz',
  body: () => [
    section('The capitals people get wrong', p(`The capital is the state’s biggest city in only ${same.length} of the 50 states, so guessing the city you know best is wrong more often than right. These are the ones to learn first:`), cards('capitals', c => ['NY', 'IL', 'CA', 'FL', 'NV', 'WA', 'KY', 'SD'].includes(c.ask[2]))),
    section('All 50 states and capitals', p('In alphabetical order, with each state’s biggest city beside its capital.'), table(['State', 'Capital', 'Biggest city'], FIFTY.map(s => [s.n, D.CAPITALS[s.id], biggest[s.id] === D.CAPITALS[s.id] ? 'The same' : biggest[s.id]]))),
    faq([['Which state capital is the smallest?', 'Montpelier, Vermont, with about 8,000 people.'], ['Which capitals are also the biggest city in their state?', and(same.map(s => `${D.CAPITALS[s.id]}${D.CAPITALS[s.id].includes(s.n) ? '' : ` (${s.n})`}`)) + '.'],
      ['Can I study the capitals before I play?', 'Yes. <a href="../#open=learn">Learn</a> has a set of cards called Tricky capitals, and one on each state.'], ['Is there a quiz on the capitol buildings?', 'Yes, the <a href="../state-capitol-buildings-quiz/">state capitol buildings quiz</a> shows you a photo of each one.']])]},
{slug: 'guess-the-state', play: 'mystery', group: 'States', link: 'Guess the state', photo: 'mammoth-cave', title: 'Guess the State From Clues: Free Game', h1: 'Guess the state from clues',
  about: 'A free guess the state game. You get clues from hard to easy, and the sooner you name the US state, the more points you earn. Try ten sample clues here.',
  lead: 'Mystery state gives you clues about one US state, starting with a hard one. Name it early for the most points, or wait for an easier clue. A wrong guess brings the next clue.', go: 'Start guessing',
  body: () => [section('Try these first', p('Each pair of clues is about one state. Tap to see the answer.'), quiz(['OR', 'DE', 'MN', 'NM', 'IA', 'WV', 'GA', 'NV', 'AR', 'ME'].map(id => [clues[id][0] + ' ' + clues[id][2], n(id)]))),
    section('What the clues are about', p('The first two are history, places and people. Later ones name landmarks, crops, neighbors, the biggest city, the nickname or the capital. A round is five states, and each state has more than one set of clues, so it can come back without giving itself away.')),
    faq([['Is there a limit on guesses?', 'No, but a wrong guess moves you to the next clue, which is worth less. After the last clue the state is missed.'], ['Do you have a daily version?', 'The <a href="../daily-us-geography-game/">daily game</a> mixes several kinds of questions about the states, the same for everyone each day.']])]},
{slug: 'us-states-lists-quiz', play: 'list', group: 'States', link: 'Lists of states', photo: 'tile-trivia', title: 'States That Start With M, Borders and More: Quiz', h1: 'Lists of states quiz',
  about: 'Name the eight states that start with M, the states on the Pacific, or the 13 colonies. A free quiz with more than 60 lists, 45 seconds each, and most of the answers here.',
  lead: `You get a list to complete, such as “states that border Kentucky”, and 45 seconds to name them all. There are more than 60 lists.`, go: 'Start a list',
  body: () => [section('Lists and their answers', p('These are most of the lists the game uses. Play first if you’d rather not see them. For the neighbors of every state, see the <a href="../us-states-map-quiz/">map quiz</a>.'), ...lists.map(([name, st]) => `<h3>${esc(name[0].toUpperCase() + name.slice(1))} (${st.length})</h3>\n<p>${names(st).join(', ')}.</p>`)),
    faq([['Can I play without the clock?', 'Yes. Choose Timer instead of Countdown, and it counts up until you have them all.'], ['Do I need to type the names in order?', 'No, any order works.']])]},
{slug: 'state-flags-quiz', play: 'flags', group: 'Name it from a picture', link: 'State flags quiz', photo: 'alaska-check', title: 'US State Flags Quiz: Guess All 50', h1: 'US state flags quiz',
  about: 'Guess the state from its flag. A free quiz on all 50 US state flags, with pictures of every flag and how to tell the similar ones apart.',
  lead: 'You see a flag and name its state, for all 50. Where a flag has the state’s name written on it, the game covers the name.', go: 'Start the flags quiz',
  body: () => [section('How to tell them apart', cards('flags')), section('All 50 state flags', p('Play first if you don’t want to see the answers.'), `<div class="flags">${FIFTY.map(s => `<figure><img src="../../fifty-fast/flags/${s.id}.webp" alt="Flag of ${s.n}" loading="lazy" height="60"><figcaption>${s.n}</figcaption></figure>`).join('\n')}</div>`),
    faq([['Which state flag isn’t a rectangle?', 'Ohio’s. It is cut like a swallow’s tail.'], ['Which states have changed their flag lately?', 'Mississippi in 2021, and Utah and Minnesota in 2024. The quiz uses the new ones.'], ['Which flag has the British flag on it?', 'Hawaii’s, from the time of the Kingdom of Hawaii.'], ['What else can I name from a picture?', '<a href="../state-shapes-quiz/">State shapes</a>, <a href="../state-capitol-buildings-quiz/">state capitol buildings</a> and <a href="../state-photos-quiz/">places in each state</a>.']])]},
{slug: 'state-shapes-quiz', play: 'shapes', group: 'Name it from a picture', link: 'State shapes quiz', photo: 'state-AL', title: 'State Shapes Quiz: Guess the State by Outline', h1: 'State shapes quiz',
  about: 'Can you guess a US state from its outline alone? A free state shapes quiz, with the shapes of all 50 states and how to tell the lookalikes apart.',
  lead: 'You see the outline of one state, with no neighbors around it and nothing to show its size. Some questions ask which state it is, and others its capital, a city or a team there.', go: 'Start the shapes quiz',
  body: () => [section('Shapes that get mixed up', `<div class="shapes">${['CO', 'WY', 'ND', 'SD', 'AL', 'MS', 'VT', 'NH', 'AR', 'MO', 'UT', 'NV'].map(shape).join('\n')}</div>`, ul(['Colorado and Wyoming are both boxes. Colorado is the longer one.', 'North Dakota has a wavy river for its right side. South Dakota has one too, and a point at its bottom right corner.', 'Alabama has a small foot at the bottom left and a straight left side. Mississippi’s left side is the river, so it wiggles.', 'Vermont is wide at the top, New Hampshire at the bottom.', 'Missouri has a small boot heel hanging from its bottom right corner. Arkansas has the matching notch at its top right.', 'Utah is a box with a bite out of its top right corner. Nevada ends in a point at the bottom.'])),
    section('The shapes of all 50 states', p('Play first if you don’t want to see the answers.'), `<div class="shapes">${FIFTY.map(s => shape(s.id)).join('\n')}</div>`),
    faq([['Are the shapes drawn to the same size?', 'No. Each one fills the screen, so Rhode Island can look as big as Texas.'], ['Is it multiple choice?', 'Yes, with four states to choose from.'], ['Where can I see the states in their places?', 'The <a href="../us-states-map-quiz/">US states map quiz</a> has a labeled map, and asks you to find each state on a blank one.']])]},
{slug: 'city-skylines-quiz', play: 'skylines', group: 'Name it from a picture', link: 'City skylines quiz', photo: 'sky-seattle', title: 'US City Skylines Quiz: Guess the City', h1: 'US city skylines quiz',
  about: 'Guess the American city from a photo of its skyline. Free, with an easy and a hard level, and what to look for in each skyline.',
  lead: `You see a photo of a skyline and say which US city it is. Some questions ask for its state, its area code or a team there instead. The game has ${D.SKYLINES.length} cities, with two or three photos of each. ${LEVELS}`, go: 'Start the skylines quiz',
  body: () => [section('What to look for', p('One thing that gives each of the best-known skylines away:'), ...D.SKYLINES.slice(0, 24).map(r => `<h3>${esc(r[1])}</h3>\n<p>${esc(r[5])}</p>`)), faq([['Which cities are in the hard level?', 'Smaller ones, such as ' + and(D.SKYLINES.slice(-6).map(r => esc(r[1]))) + '.'], ['Is there one with places outside the cities?', 'Yes. <a href="../state-photos-quiz/">Which state is this photo from?</a> has canyons, lighthouses and small towns, and the <a href="../us-cities-map-quiz/">cities map quiz</a> asks where each city is.']])]},
{slug: 'state-photos-quiz', play: 'sights', group: 'Name it from a picture', link: 'Which state is this photo?', photo: 'tile-photos', title: 'Which State Is It? US Photo Quiz', h1: 'Which state is this photo from?',
  about: 'A free photo quiz: see a place in the US and say which state it is in. Canyons, lighthouses, capitols and small towns from all 50 states.',
  lead: 'You see a real photo of a place in the US and say which state it is in. Some questions ask what it is, or for a city in the same state. Every state is in it, from Devils Tower to the Florida Keys.', go: 'Start the photo quiz',
  body: () => [section('Try a few', p('Which state is each one in? Tap to see.'), `<div class="photos">${['state-WY', 'state-NJ', 'state-WA', 'state-AL', 'state-FL', 'state-WI'].map(k => `<details><summary><picture><source srcset="../../fifty-fast/photos/${k}.avif" type="image/avif"><img src="../../fifty-fast/photos/${k}.webp" alt="A place in one of the 50 states" loading="lazy"></picture></summary><p>${esc(D.PHOTOS[k][0])}</p></details>`).join('\n')}</div>`),
    faq([['Are the photos real?', 'Yes. They are from Wikimedia Commons and public collections, and the game credits whoever took each one.'], ['What if I want only national parks?', 'There is a <a href="../national-parks-quiz/">national parks quiz</a> too.']])]},
{slug: 'state-capitol-buildings-quiz', play: 'capitols', group: 'Name it from a picture', link: 'State capitol buildings quiz', photo: halls.find(c => c.part === 'CO').photo, title: 'State Capitol Buildings Quiz: All 50', h1: 'State capitol buildings quiz',
  about: 'Can you tell a state from its capitol? A free photo quiz on all 50 state capitol buildings, with the height and age of each one.',
  lead: 'You see a photo of a state capitol and say which state it belongs to, which city it stands in, or which other city is in that state. All 50 are in it, from gold domes to skyscrapers.', go: 'Start the capitols quiz',
  body: () => [section('Try a few', p('Whose capitol is each one? Tap to see.'), `<div class="photos">${['IA', 'NM', 'LA', 'VT', 'OH', 'AK'].map(id => halls.find(c => c.part === id)).map(c => `<details><summary><picture><source srcset="../../fifty-fast/photos/${c.photo}.avif" type="image/avif"><img src="../../fifty-fast/photos/${c.photo}.webp" alt="One of the 50 state capitols" loading="lazy"></picture></summary><p>${esc(n(c.part))}. ${credited(c.photo)}</p></details>`).join('\n')}</div>`),
    section('All 50 state capitols', p('Height is in feet, to the top of the building. A dash means that no two sources agree, or that the building grew in stages.'), table(['State', 'City', 'Finished', 'Height'], FIFTY.map(s => [s.n, esc(D.CAPITALS[s.id]), ...D.CAPITOLS[s.id].toReversed().map(x => x === '?' ? '–' : x)]))),
    faq([['Which state has the tallest capitol?', 'Louisiana. Its capitol in Baton Rouge is a tower of 34 floors, 450 feet tall. Nebraska’s is second, at 400 feet, and Illinois has the tallest one with a big dome, at 361 feet.'], ['Which is the oldest state capitol still in use?', 'Maryland’s, in Annapolis. It was begun in 1772, and was the US capitol for a while in 1783 and 1784.'], ['Which state capitols have no dome?', 'Eleven: Alaska, Florida, Hawaii, Louisiana, New Mexico, New York, North Dakota, Ohio, Oregon, Tennessee and Virginia.'], ['Capitol or capital?', 'The capitol is the building, and the capital is the city. There is a <a href="../state-capitals-quiz/">state capitals quiz</a> too, and a <a href="../state-capitol-facts-quiz/">trivia quiz</a> with a fact about every capitol.']])]},
{slug: 'state-capitol-facts-quiz', play: 'domes', group: 'Trivia', link: 'State capitol facts quiz', photo: halls.find(c => c.part === 'IA').photo, title: 'State Capitol Trivia Quiz: Facts on All 50', h1: 'State capitol trivia quiz',
  about: 'Which state’s capitol has five domes, and which one sits on an oil field? A free trivia quiz, with a fact about each of the 50 state capitols.',
  lead: 'You read one fact about a state capitol and pick the state it belongs to, out of four. Some questions ask which of four capitols is the tallest, oldest or newest.', go: 'Start the facts quiz',
  body: () => [section('A fact about every state capitol', p('Play first if you don’t want to see the answers.'), cards('statehouses')),
    faq([['Which state capitol is the newest?', 'Florida’s, a tower finished in 1977. Hawaii’s opened in 1969 and New Mexico’s in 1966.'], ['Which is the tallest?', 'Louisiana’s, at 450 feet. The <a href="../state-capitol-buildings-quiz/">state capitol buildings quiz</a> lists the height and age of each one, and shows you the photos.'], ['Is there trivia about other things?', 'Yes, the <a href="../us-trivia/">US trivia quiz</a> covers places, food, TV and history.']])]},
{slug: 'national-parks-quiz', play: 'parks', group: 'Name it from a picture', link: 'National parks quiz', photo: 'state-WA', title: 'US National Parks Quiz: All 65 Parks', h1: 'US national parks quiz',
  about: `Which state is each national park in? A free quiz on all ${parks.length} US national parks, with photos, and the full list of parks by state.`,
  lead: `Name a national park from its photo or a clue, or say which state it is in or which city is closest to it. All ${parks.length} are in the game.`, go: 'Start the parks quiz',
  body: () => [section('National parks by state', p(`${figures.filter(f => f.parks).length} states have at least one. ${and(top('parks', 4).map(f => `${f.name} has ${f.parks}`))}. Yellowstone, Great Smoky Mountains and Death Valley each reach into more than one state.`),
      table(['State', 'Parks', 'Names'], FIFTY.map(s => [s, parks.filter(x => x.st.includes(s.id))]).filter(([, l]) => l.length).map(([s, l]) => { if (l.length !== figures.find(f => f.name === s.n).parks) throw new Error('Parks in ' + s.n); return [s.n, l.length, esc(l.map(x => x.name).join(', '))]; })),
      p(`The other two are in territories: ${and(parks.filter(x => !x.st.length).map(x => ({'American Samoa': 'National Park of American Samoa', 'Virgin Islands': 'Virgin Islands National Park'}[x.name] || (() => { throw new Error('Where is ' + x.name); })())))}.`)),
    section('The record holders', cards('parks', c => ['yellowstone', 'smokies', 'mammoth-cave', 'wrangell'].includes(c.photo))),
    faq([['How many US national parks are there?', `${parks.length} places have “National Park” in their title. The newest is Ocmulgee Mounds in Georgia. The National Park Service also runs hundreds of monuments, seashores and historic sites, which aren’t counted here.`], [`Which states have no national park?`, `${and(figures.filter(f => !f.parks).map(f => f.name))}.`], ['Can I keep track of the parks I’ve been to?', 'Yes, on the <a href="../states-visited-map/">places you’ve been map</a>.']])]},
{slug: 'us-cities-quiz', play: 'cities', group: 'Cities and roads', link: 'US cities quiz', photo: 'tile-cities', title: 'US Cities Quiz: Which State Is It In?', h1: 'US cities quiz',
  about: 'Which state is Reno in? Omaha? A free quiz on US cities and their states, with about 1,000 cities, easy and hard, and the biggest city in every state.',
  lead: `You get a city and pick the state it is in, or a state and pick its city. The easy level has famous ones and the hard level has hundreds of smaller cities. ${LEVELS}`, go: 'Start the cities quiz',
  body: () => [section('Cities people put in the wrong state', cards('cities', c => c.ask && !/Portland/.test(c.h)).split('\n').slice(0, 20).join('\n')), section('The biggest city in every state', table(['State', 'Biggest city'], FIFTY.map(s => [s.n, biggest[s.id]]))),
    faq([['What about names that several states share?', 'The game never offers a state that has a place of the same name as a wrong answer, so Springfield won’t trick you.'], ['How many cities are in it?', `More than ${num(Math.floor(rows('cities.txt').length / 100) * 100)}.`], ['Is there one on a map?', 'Yes. In the <a href="../us-cities-map-quiz/">US cities map quiz</a> you tap where the city is. To put cities in order of size, try the <a href="../biggest-cities-quiz/">biggest US cities quiz</a>.']])]},
{slug: 'us-cities-map-quiz', play: 'pins', group: 'Cities and roads', link: 'Find the city on the map', photo: 'sky-omaha', title: 'US Cities Map Quiz: Pin the City', h1: 'US cities map quiz',
  about: 'Tap where a US city is on a blank map and see how many miles you were off. A free city map quiz, easy and hard.',
  lead: `You get a city, by its name, nickname, team or airport code, and a map with only the state lines. Tap where you think it is. Within 25 miles earns everything, and within 100 still counts as right. ${LEVELS}`, go: 'Start pinning cities',
  body: () => { const w = (a, b) => { const x = town(a), y = town(b); if (x.lon >= y.lon) throw new Error(a + ' is not west of ' + b); return `${x.city} is farther west than ${y.city}.`; }, north = (a, b) => { const x = town(a), y = town(b); if (x.lat <= y.lat) throw new Error(a + ' is not north of ' + b); return x.city === y.city ? `${x.city}, ${n(x.st)} is farther north than ${y.city}, ${n(y.st)}.` : `${x.city} is farther north than ${y.city}.`; };
    return [section('Cities that aren’t where you’d think', p('Worked out from each city’s latitude and longitude:'), ul([w('Reno, NV', 'Los Angeles, CA'), north('Minneapolis, MN', 'Boston, MA'), north('Portland, OR', 'Portland, ME'), w('El Paso, TX', 'Denver, CO'), w('Atlanta, GA', 'Detroit, MI')].map(esc))),
      section('Where the biggest cities are', table(['City', 'State', 'Latitude', 'Longitude'], people.slice(0, 30).map(c => [esc(c.city), n(c.st), c.lat.toFixed(1) + '° N', Math.abs(c.lon).toFixed(1) + '° W']))),
      faq([['How is it scored?', 'By distance and time. A tap within 25 miles gets all the points for closeness, and a tap 500 miles away gets none.'], ['Is there one for whole states?', 'Yes, the <a href="../us-states-map-quiz/">US states map quiz</a>.']])]; }},
{slug: 'closest-city-quiz', play: 'near', group: 'Cities and roads', link: 'Which city is closest?', photo: 'sky-hartford', title: 'Which City Is Closest? US Distance Quiz', h1: 'Which city is closest?',
  about: 'Which is closest to Denver: Dallas, Salt Lake City or Omaha? A free quiz on how near US cities are to each other, with the real miles after each answer.',
  lead: `You get one US city and four others, and pick the one nearest to it, or sometimes the one farthest away. After you answer, the miles to all four show on the map. ${LEVELS}`, go: 'Start the quiz',
  body: () => [section('Distances between big cities', p('In a straight line, in miles, between the ten biggest US cities. Roads are longer.'), (big => table(['', ...big.map(c => esc(c.city))], big.map(a => [esc(a.city), ...big.map(b => a === b ? '' : num(Math.round(miles(a, b) / 10) * 10))])))(people.slice(0, 10))),
    section('Try a few', quiz([['Denver, CO', ['Dallas, TX', 'Salt Lake City, UT', 'Omaha, NE', 'Phoenix, AZ']], ['Atlanta, GA', ['Nashville, TN', 'Miami, FL', 'New Orleans, LA', 'Richmond, VA']], ['Minneapolis, MN', ['Milwaukee, WI', 'Omaha, NE', 'Detroit, MI', 'Denver, CO']], ['Seattle, WA', ['San Francisco, CA', 'Boise, ID', 'Salt Lake City, UT', 'Las Vegas, NV']]].map(([a, four]) => { const home = town(a), by = four.map(town).sort((x, y) => miles(home, x) - miles(home, y)); return [`Which is closest to ${home.city}: ${and(four.map(x => x.split(', ')[0])).replace(' and ', ' or ')}?`, `${by[0].city}, about ${num(Math.round(miles(home, by[0]) / 10) * 10)} miles. ${by[1].city} is about ${num(Math.round(miles(home, by[1]) / 10) * 10)}.`]; }))),
    faq([['Are these driving miles?', 'No, straight lines. The <a href="../driving-distance-game/">driving distance game</a> uses roads.']])]},
{slug: 'biggest-cities-quiz', play: 'ranks', group: 'Cities and roads', link: 'Biggest US cities quiz', photo: 'sky-jacksonville', title: 'Biggest US Cities Quiz: Rank by Size', h1: 'Biggest US cities quiz',
  about: 'Put US cities in order, biggest to smallest. A free ranking quiz, with the 50 biggest US cities and their populations.',
  lead: `You get a few US cities and put them in order, from the most people to the fewest. Now and then it is states, by people, land or highest point. ${LEVELS}`, go: 'Start ranking',
  body: () => [section('The 50 biggest US cities', p('People living inside the city limits: Census Bureau estimates for July 2025, beside the 2020 census.'), table(['#', 'City', 'State', 'July 2025', '2020'], people.slice(0, 50).map((c, i) => [i + 1, esc(c.city), n(c.st), num(c.now), num(c.then)]))),
    section('Why the order looks odd', p('These count only people inside each city’s own limits, not the suburbs. That is why Jacksonville, which covers most of its county, ranks above Miami, Atlanta and Boston, which have far bigger areas around them.')), faq([['What is the biggest US city?', `${people[0].city}, with about ${(people[0].now / 1e6).toFixed(1)} million people. ${people[1].city} is second with about ${(people[1].now / 1e6).toFixed(1)} million.`], ['What is the biggest city in each state?', 'They are listed with the <a href="../us-cities-quiz/">US cities quiz</a>.']])]},
{slug: 'airport-codes-quiz', play: 'airports', group: 'Cities and roads', link: 'Airport codes quiz', photo: 'msy', title: 'US Airport Codes Quiz: Match the City', h1: 'US airport codes quiz',
  about: `Match US airport codes to their cities. A free quiz with ${airports.length} airports, easy and hard, plus the full list of codes and why some look odd.`,
  lead: `Which city does MSY belong to? Match three-letter codes to US cities, airports and states. ${LEVELS}`, go: 'Start the airports quiz',
  body: () => [section('Codes that don’t match the city', cards('codes', c => /MSY|ORD|IAD|CVG|EWR|MCO/.test(JSON.stringify(c.pins || '')))), section(`All ${airports.length} airports in the quiz`, table(['Code', 'Airport', 'City'], airports.map(a => [a.code, esc(a.name), esc(a.city)]))),
    faq([['Why do some codes have four letters, like KJFK?', 'Pilots and air traffic control use a four-letter code. For airports in the lower 48 states it is a K in front of the usual three letters.'], ['Is there one for phone numbers?', 'Yes, the <a href="../area-codes-quiz/">US area codes quiz</a>.']])]},
{slug: 'area-codes-quiz', play: 'area', group: 'Cities and roads', link: 'Area codes quiz', photo: 'sky-miami', title: 'US Area Codes Quiz: Which City Has It?', h1: 'US area codes quiz',
  about: `Which city has area code 305? A free quiz on ${areas.length} US area codes, easy and hard, with the full list of codes and cities.`,
  lead: `You get an area code and pick its city or state, or a city and pick its code. ${LEVELS}`, go: 'Start the area codes quiz',
  body: () => [section('Area codes and their cities', p('The codes in the quiz, in number order. Many cities have newer codes as well, added when the first one ran out of numbers.'), table(['Code', 'City', 'State'], areas.map(a => [a.code, esc(a.city), S[a.st].n]))),
    faq([['Do area codes go in order across the country?', 'No. The low, quick ones went to the biggest cities, because on a dial phone a small number was faster to dial: 212 for New York, 213 for Los Angeles and 312 for Chicago.'], ['Why does one state have a single code?', 'Some states have few enough phone numbers to need only one, such as Wyoming (307) and Alaska (907).'], ['What other codes can I practice?', 'Airports, in the <a href="../airport-codes-quiz/">US airport codes quiz</a>, and road numbers, in the <a href="../interstate-quiz/">interstate highways quiz</a>.']])]},
{slug: 'driving-distance-game', play: 'drives', group: 'Cities and roads', link: 'Driving distance game', photo: 'wyoming-road', title: 'Distance Guessing Game: Drive Between US Cities', h1: 'Driving distance game',
  about: 'How far is it from New York to Chicago by car? Guess the miles between US cities in this free game, and see the route on the map.',
  lead: 'You get two US cities and type how many miles it is to drive between them. Within 20% counts as right, and within 5% earns everything. The route is drawn on the map.', go: 'Start guessing miles',
  body: () => [section('Driving distances between US cities', p('By the usual fastest route, downtown to downtown, rounded to the nearest 10 miles (5 for short drives).'), table(['From', 'To', 'Miles', 'Mostly on'], drives.filter((d, i, l) => l.findIndex(x => x.way.join() === d.way.join()) === i).sort((a, b) => a.mi - b.mi).filter((d, i, l) => i % Math.ceil(l.length / 60) === 0).map(d => [...d.way.map(cityOf), num(d.mi), d.road || '']))),
    faq([['How do I get better at it?', 'Learn two or three drives by heart and compare. Los Angeles to San Diego is 120 miles, and Los Angeles to Phoenix is 370.'], ['Is there an easier one?', 'Yes. <a href="../closest-city-quiz/">Which city is closest?</a> gives you four cities to pick from, and the <a href="../interstate-quiz/">interstate quiz</a> asks which road joins two cities.']])]},
{slug: 'interstate-quiz', play: 'roads', group: 'Cities and roads', link: 'Interstate highways quiz', photo: 'i80', title: 'Interstate Highways Quiz: Which Road?', h1: 'Interstate highways quiz',
  about: 'Which interstate takes you from Houston to New Orleans? A free quiz on US interstates, with the rules behind their numbers.',
  lead: `You get two US cities and pick the interstate that joins them, or say which states and cities a road goes through. ${LEVELS}`, go: 'Start the interstates quiz',
  body: () => [section('What the numbers mean', cards('numbers')), section('Which interstate joins which cities', table(['From', 'To', 'Interstate', 'Miles'], drives.filter(d => d.group === 'Well known interstates').map(d => [...d.way.map(cityOf), d.road, num(d.mi)]))),
    faq([['How far are those drives?', 'The last column has the miles. The <a href="../driving-distance-game/">driving distance game</a> asks you to guess them.']])]},
{slug: 'this-or-that-states', play: 'vs-mix', group: 'States', link: 'This or that: states and cities', photo: 'tile-pair', title: 'Which State Is Bigger? Higher or Lower Game', h1: 'This or that: which state is bigger?',
  about: 'Two US states or cities, one question: which is bigger, older, snowier, pricier or redder? A free higher or lower game, with the states ranked by size.',
  lead: `Two places, one question. Which state is bigger, which city gets more snow, which costs more to live in? Pick one, and the real figures show. ${LEVELS}`, go: 'Play a bit of everything',
  body: () => [section('Pick a topic', ul([['people', 'City population'], ['growth', 'Growth since 2020'], ['prices', 'Cost of living'], ['income', 'Household income'], ['weather', 'Snow, heat and rain'], ['place', 'Farther north or west'], ['land', 'State size and age'], ['states', '2024 vote by state'], ['counties', '2024 vote by county'], ['capitols', 'Capitol buildings']].map(([k, t]) => play('vs-' + k, t)))),
    section('The 50 states by size', p('From the most land to the least, in square miles without the water. People: Census Bureau estimate for July 2026.'), table(['#', 'State', 'Land area', 'People'], top('land', 50).map((f, i) => [i + 1, f.name, num(f.land), num(f.pop)]))),
    section('Income and prices by state', p('Household income: the median in 2025. Prices: 100 is the US average, from the Bureau of Economic Analysis, 2025.'), table(['State', 'Income', 'Prices'], figures.map(f => [f.name, '$' + num(f.income), f.price.toFixed(1)]))),
    faq([['Which states have the most people?', and(top('pop').map(f => `${f.name} (${(f.pop / 1e6).toFixed(1)} million)`)) + '.'], ['Which states are the biggest by land?', and(top('land').map(f => f.name)) + '.'], ['Which states are the cheapest to live in?', `By the price level above, ${and(top('price', 3, 1).map(f => f.name))}. The most expensive are ${and(top('price', 3).map(f => f.name))}.`]])]},
{slug: 'college-mascot-game', play: 'schools', group: 'Sports', link: 'College mascot quiz', photo: 'tile-teams', title: 'College Mascot Quiz: Match Teams to Schools', h1: 'College mascot quiz',
  about: 'Which school are the Lobos? A free college mascot quiz: match teams to schools and schools to states, from the best-known names to more than 1,000 colleges.',
  lead: 'You match schools to their teams, teams to their schools, and schools to the states they’re in. The easy level has 25 questions on well-known schools, and the hard level draws from more than 1,000 NCAA colleges.', go: 'Play College mascots',
  body: () => [section('What it asks', ul(['What is the mascot of Michigan State University? The Spartans.', 'Which of these schools’ teams are the Lobos? The University of New Mexico.', 'Which state is Duke University in? North Carolina.']), p('You pick from four answers. The wrong ones come from nearby schools or states, so a guess isn’t easy.')),
    section('Team names that several schools share', p('Among the well-known schools in the easy level:'), table(['Team', 'Schools'], shared.map(([team, l]) => [esc(team), and(l.map(x => esc(x.name)))]))),
    section(`${schools.length} major colleges and their teams`, p('Everything in the easy level. Play first if you don’t want to see the answers.'), table(['School', 'Team', 'State'], schools.map(x => [esc(x.name), esc(x.team), n(x.st)]))),
    faq([['Which colleges are in the hard level?', 'Schools in NCAA Divisions I, II and III. The team names were taken from Wikipedia’s lists in December 2026.'], ['Is there one for pro teams?', 'Yes, the <a href="../pro-sports-teams-quiz/">pro sports teams quiz</a> asks you to match teams to their cities.']])]},
{slug: 'pro-sports-teams-quiz', play: 'teams', group: 'Sports', link: 'Pro sports teams quiz', photo: 'tile-teams', title: 'Pro Sports Teams Quiz: NFL, NBA, MLB, NHL', h1: 'Pro sports teams quiz',
  about: 'Match US pro sports teams to their cities: NFL, NBA, MLB, NHL, WNBA, MLS and more. Free, with the teams listed by league and by state.',
  lead: 'Match pro teams to their cities, states and leagues, across the NFL, NBA, MLB, NHL, WNBA, MLS, NWSL and UFL.', go: 'Start the teams quiz',
  body: () => [section('Teams by league', p('Teams based in the US. In MLS, clubs named only for their city are left out, since the name would give the answer away.'), ...['NFL', 'NBA', 'MLB', 'NHL', 'WNBA'].map(k => `<h3>${k}</h3>\n<p>${D.TEAMS[k].flatMap(([, place, team]) => team.split('/').map(x => fullName(place, x))).sort((a, b) => a.localeCompare(b)).join(', ')}.</p>`)),
    section('Teams by state', p('NFL, NBA, MLB and NHL teams, listed by the place the game uses for each one. A few play across a state line: the Giants and the Jets have their stadium in New Jersey.'),
      table(['State', 'Teams'], [...FIFTY, S.DC].map(s => [s.n, teamsIn(s.id)]).filter(([, l]) => l.length).map(([name, l]) => [name, l.join(', ')]))),
    faq([['Which states have no team in the big four leagues?', `${and(FIFTY.filter(s => !teamsIn(s.id).length).map(s => s.n))}.`], ['Is there one for college teams?', 'Yes, the <a href="../college-mascot-game/">college mascot quiz</a>, with more than 1,000 schools.']])]},
{slug: 'us-geography-quiz', play: 'quick', group: 'Trivia', link: 'US geography quiz', photo: 'oregon-trail', title: 'US Geography Quiz: Questions and Answers', h1: 'US geography quiz',
  about: 'Ten quick questions on US geography: states, capitals, cities, flags, rivers and landmarks. Free, different every time, with 50 sample questions and answers.',
  lead: 'Ten questions on anything about the US: states, capitals, cities, flags, rivers, parks and teams. You get different ones each time.', go: 'Start the quiz',
  body: () => [section('Sample questions', p('Tap a question to see its answer.'), quiz(D.FACTS.filter(f => !/acc|solid/.test(f[0])).slice(0, 50).map(f => [f[0], f[1]]))), faq([['Is there a new quiz every day?', 'Yes, the <a href="../daily-us-geography-game/">daily game</a> is the same for everyone and changes at midnight.'], ['Is there a harder one?', 'The <a href="../us-states-game-for-adults/">US states game for adults</a> collects the hard levels: area codes, interstates, airports and more.']])]},
{slug: 'us-trivia', play: 'trivia', group: 'Trivia', link: 'US trivia', photo: 'hollywood', title: 'US Trivia Questions: Places, Food, TV, History', h1: 'US trivia quiz',
  about: 'Free US trivia with four choices: places, food, TV, companies and history, all tied to a state or city. Try sample questions with answers.',
  lead: 'Where was the first Walmart? Which state makes the most maple syrup? Trivia about American places, food, TV, companies and history, with four answers to pick from.', go: 'Start the trivia',
  body: () => [section('Sample questions', p('Tap a question to see its answer.'), quiz(D.MORE.flatMap(b => [...(b.past || []).slice(0, 6), ...(b.fact || []).slice(0, 4)]).filter(f => f.length > 1 && /\?$/.test(f[0])).slice(0, 24).map(f => [f[0], f[1]]))),
    section('From history', cards('moments').split('\n').slice(0, 16).join('\n')),
    faq([['Is there trivia on just one subject?', 'Yes: <a href="../us-geography-quiz/">US geography</a>, <a href="../state-capitol-facts-quiz/">state capitols</a>, <a href="../pro-sports-teams-quiz/">pro teams</a> and <a href="../college-mascot-game/">college mascots</a>.']])]},
{slug: 'learn', open: 'learn', group: 'Learn and keep track', link: 'Learn about the 50 states', photo: 'redwood', title: 'Learn the 50 States: Facts, Nicknames, Birds', h1: 'Learn the 50 states',
  about: 'Learn about the 50 states one fact at a time, with photos and maps. Free, with a table of every state’s nickname, bird, flower and time zone.',
  lead: `One fact at a time, each with a photo and shown on the map. There is no clock and no score, and each topic ends with a short test if you want one.`, go: 'Start learning',
  body: () => [section('The topics', p('With one fact from each:'), ...Object.entries(D.DECKS).filter(([, d]) => d.cards?.[0].t).map(([, d]) => `<h3>${esc(d.name)}</h3>\n<p>${esc(d.cards[0].h)}. ${esc(d.cards[0].t)}</p>`)), section('Every state’s nickname', table(['State', 'Nickname'], FIFTY.map(s => [s.n, esc(D.NICKNAMES[s.id].replace(/^t/, 'T'))]))),
    section('State birds and flowers', table(['State', 'Bird', 'Flower'], FIFTY.map(s => [s.n, esc(D.STATE_FACTS[s.id].bird), esc(D.STATE_FACTS[s.id].flower)]))),
    section('Time zones, home values and ages', p('Home value and age are medians for 2025, from the Census Bureau’s American Community Survey. Half the homes, or half the people, are above and half below.'), table(['State', 'Time zone', 'Home value', 'Age'], FIFTY.map(s => { const f = D.STATE_FACTS[s.id]; return [s.n, esc(f.time), '$' + num(f.home), f.age.toFixed(1)]; }))),
    faq([['What should I learn first?', 'Where the states are. The <a href="../us-states-map-quiz/">map quiz</a> page has them by region. Then try the <a href="../state-capitals-quiz/">capitals</a> and the <a href="../state-flags-quiz/">flags</a>.'], ['How do I check that I know them?', 'Try to <a href="../name-all-50-states/">name all 50 states</a> in three minutes.']])]},
{slug: 'states-visited-map', open: 'places', group: 'Learn and keep track', link: 'States you’ve visited map', photo: 'state-FL', title: 'States I’ve Visited Map: Free Tracker', h1: 'Map of the states you’ve visited',
  about: 'Make a map of the US states you have been to. Log states, cities, airports and national parks, see your count, and share the map as a picture. Free.',
  lead: 'Tap each state you’ve been to and it fills with its flag. Add cities, airports and national parks too, then share your map as a picture. It’s free, and you don’t need an account.', go: 'Make your map',
  body: () => [section('What you can log', ul(['All 50 states and Washington, D.C.', 'Cities, from a list of about 16,000', 'Airports you’ve flown from', `All ${parks.length} national parks`])), section('How it works', ul(['Tap a state on the map, or type a place to find it.', 'Your counts for states, cities, airports and parks add up as you go.', 'Share makes a picture of your map, the right size for an Instagram story.', 'Your log is saved on your device. With a free account it is on all your devices.'])),
    faq([['Does an airport layover count?', 'That’s up to you. Airports are logged separately from states and cities, so you can add the airport and leave the state out.'], ['Who can see my map?', 'Only you, unless you share the picture.']])]}
];

/* ---------- writing them ---------- */
const HAND = [{slug: 'daily-us-geography-game', play: 'daily', group: 'Trivia', link: 'Daily US geography game'}, {slug: 'us-states-game-for-adults', group: 'Trivia', link: 'US states game for adults'}];
const ADDRESS = runInNewContext('(' + text('app.js').match(/const ADDRESS = (\{[\s\S]*?\n\})/)[1] + ')'), GROUPS = ['States', 'Name it from a picture', 'Cities and roads', 'Trivia', 'Sports', 'Learn and keep track'], ALL = GROUPS.flatMap(g => [...HAND, ...PAGES].filter(x => x.group === g));
if (ALL.length !== HAND.length + PAGES.length) throw new Error('A page has a group that is not in GROUPS');
for (const [k, slug] of Object.entries(ADDRESS)) if (k !== 'stats' && !ALL.some(x => x.slug === slug && (x.open || x.play?.replace(/^vs-.*/, 'vs')) === k)) throw new Error(`app.js sends ${k} to ${slug}, which has no page here`);
const games = own => `<nav id="more" aria-label="More games"><h2>More from KnowMy50</h2>\n${Object.entries(Object.groupBy(ALL, x => x.group)).map(([g, l]) => `<div><h3>${g}</h3><ul>${l.filter(x => x.slug !== own).map(x => `<li><a href="../${x.slug}/">${x.link}</a></li>`).join('')}</ul></div>`).join('\n')}</nav>`;
// Inside the game the address is this page's. Learn and Places open again in the game when loaded again from there; a mode shows its page, with Play.
// sw.js sees to that. Where it isn't there (a first visit, a hard reload, a browser without service workers) this writes the game in place of the page,
// so the address stays and nothing else is seen. It goes before the title, waits for the game on purpose, and <plaintext> keeps the rest of the page out.
// The same line is written by hand in the pages of the daily game and Stats.
const again = to => `<script>if (history.state?.deep) { try { const r = new XMLHttpRequest(); r.open("GET", "../", false); r.send(); if (r.status !== 200) throw 0; document.write(r.responseText + "<plaintext hidden>"); addEventListener("DOMContentLoaded", () => document.querySelector("plaintext")?.remove()); } catch { location.replace("../${to}"); } }</script>\n`;
const credit = key => { const [what, by, licence, file] = D.PHOTOS[key] || []; return !what || /public domain|CC0/i.test(licence) ? '' : `<p id="credit">Photo: <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(' ', '_'))}">${esc(what)}</a>, ${esc(by)}, ${esc(licence)}</p>\n`; };
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');
const write = (f, made) => { const at = new URL(f, here); mkdirSync(new URL('.', at), {recursive: true}); writeFileSync(at, made); };
for (const g of PAGES) {
  const url = SITE + g.slug + '/', title = g.title, to = g.open ? '#open=' + g.open : '#play=' + g.play, old = new URL(g.slug + '/index.html', here), kept = existsSync(old) ? readFileSync(old, 'utf8') : '', v = f => kept.match(new RegExp(f.replace('.', '\\.') + '\\?v=(\\w+)'))?.[1] || 0;
  if (title.length > 60 || g.about.length > 175) throw new Error(`${g.slug}: title ${title.length}, description ${g.about.length} letters`);
  if (!existsSync(new URL(`photos/${g.photo}.avif`, game))) throw new Error('No photo ' + g.photo);
  const ld = [{'@context': 'https://schema.org', '@type': ['WebApplication', 'Game'], name: g.h1, url, description: g.about, applicationCategory: 'GameApplication', operatingSystem: 'Any', isAccessibleForFree: true, offers: {'@type': 'Offer', price: 0, priceCurrency: 'USD'}, isPartOf: {'@type': 'WebSite', name: 'KnowMy50', url: SITE}},
    {'@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{'@type': 'ListItem', position: 1, name: 'KnowMy50', item: SITE}, {'@type': 'ListItem', position: 2, name: g.h1, item: url}]}];
  write(g.slug + '/index.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<!-- Made by ../pages.mjs. Edit that, then run it. -->
${g.open ? again(to) : ''}<title>${esc(title)} | KnowMy50</title>
<meta name="description" content="${esc(g.about)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(g.about)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}share.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="../../fifty-fast/icons/icon-192.png">
<script>try { const t = JSON.parse(localStorage.getItem("fifty-fast-theme")); if (t) document.documentElement.dataset.theme = t; } catch {}</script>
<link rel="stylesheet" href="../../fifty-fast/sizes.css?v=${v('sizes.css')}">
<link rel="stylesheet" href="../page.css?v=${v('page.css')}">
<script type="application/ld+json">${json(ld)}</script>
</head><body><main>
<header><a href="../">KnowMy50</a></header>
<div id="hero"><picture><source srcset="../../fifty-fast/photos/${g.photo}.avif" type="image/avif"><img src="../../fifty-fast/photos/${g.photo}.webp" alt=""></picture><h1>${g.h1}</h1></div>
<p>${g.lead}</p>
<p><a class="go" href="../${to}">${g.go}</a></p>
${[g.body()].flat().join('\n')}
<p class="again"><a class="go" href="../${to}">${g.go}</a></p>
${games(g.slug)}
${credit(g.photo)}<p id="foot"><a href="../">KnowMy50</a> is free, with no ads, and works on phones and computers. <a href="../../fifty-fast/help.html">Help</a> <a href="../../fifty-fast/privacy.html">Privacy</a></p>
<script async src="../../fifty-fast/visits.js?v=${v('visits.js')}"></script>
</main></body></html>
`);
}
for (const {slug} of HAND) { const f = new URL(slug + '/index.html', here), t = readFileSync(f, 'utf8'); if (!t.includes('<nav id="more"')) throw new Error(slug + ' has no list of games'); writeFileSync(f, t.replace(/<(p|nav) id="more"[\s\S]*?<\/\1>(?=\n(?:<p id|<script|<\/main>))/, () => games(slug))); }
const sitemap = new URL('../sitemap.xml', here), others = ['knowmy50/press/', '', 'poker-trainer/', 'ucdavis/', 'ucdavis/all.html', 'ucdavis/engineering/', 'ucdavis/data/', 'fifty-fast/help.html', 'fifty-fast/privacy.html'].map(x => new URL('../' + x, SITE).href);
// The day a page's own words last changed, for search engines. A code made from the words sits beside it, to see if they did. New links to other games and new ?v= don't count.
const was = Object.fromEntries([...(existsSync(sitemap) ? readFileSync(sitemap, 'utf8') : '').matchAll(/<loc>(.*?)<\/loc><lastmod>(.*?)<\/lastmod><\/url><!-- (\w+) -->/g)].map(([, u, day, code]) => [u, {day, code}]));
const dated = slug => { const u = SITE + slug + '/', words = readFileSync(new URL(slug + '/index.html', here), 'utf8').replace(/<nav id="more"[\s\S]*?<\/nav>|\?v=\w+/g, ''), code = createHash('md5').update(words).digest('hex').slice(0, 8);
  return `<url><loc>${u}</loc><lastmod>${was[u]?.code === code ? was[u].day : new Date().toISOString().slice(0, 10)}</lastmod></url><!-- ${code} -->`; };
writeFileSync(sitemap, `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Made by knowmy50/pages.mjs -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[`<url><loc>${SITE}</loc></url>`, ...ALL.map(x => dated(x.slug)), ...others.map(u => `<url><loc>${u}</loc></url>`)].join('\n')}\n</urlset>\n`);
console.log(`${PAGES.length} pages made, ${ALL.length} in the list`);
