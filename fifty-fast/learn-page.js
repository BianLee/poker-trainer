// The Learn page: its groups of topics, the topics, and the cards with their pictures and maps. What the cards say is in learn.js.
// game.js calls LearnPage once and hands over the parts of the game it uses: the map (path, whole, fill, look, paint), pictures (held, ahead...) and storage.
function LearnPage({S, path, figures, whole, held, idOf, fmt, ids, load, save, show, fill, look, paint, ahead, pictures, pictureOf, photoUrl, flagUrl, credit, whenIn, start}) {
  const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
  const LONG = 20;   // topics with this many cards get a list to jump from
  // The groups Learn opens with: name, cover photo and topics. A new topic needs a place in one of them.
  const SHELVES = {
    states: ['The states', 'state-UT', 'states flags capitals statehouses only extremes growth'],
    cities: ['Cities and travel', 'sky-new-york', 'skylines cities codes routes numbers'],
    nature: ['Nature', 'horseshoe-bend', 'parks water outdoors'],
    places: ['Landmarks and history', 'hollywood', 'sights visits screen events history moments'],
    food: ['Food and companies', 'lobster', 'made dishes crops brands']
  };
  let L = null;   // {k: topic, i: card} while a card is open
  let shelf = '';   // the group that is open
  const ordinal = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const upper = s => s[0].toUpperCase() + s.slice(1);

  // Each state's figures, and where it ranks among the 50, 1st being the most. From states.txt, and from STATE_FACTS once that is in (see the rows below).
  const ranked = of => {
    const all = JOINED.map(([id]) => [id, of(id)]).filter(r => r[1]).sort((a, b) => b[1] - a[1]);
    return Object.fromEntries(all.map(([id, n]) => [id, {n, rank: `${ordinal(all.findIndex(r => r[1] === n) + 1)} of ${all.length}`}]));
  };
  const FIGURE = Object.fromEntries(figures.map(([, row]) => row.split('|').map(x => x.trim())).map(v => [idOf(v[0]), v.map(Number)])), column = of => ranked(id => FIGURE[id] && of(FIGURE[id]));
  const PEOPLE_IN = column(v => v[7]), SIZE_OF = column(v => v[5]), DENSITY = column(v => v[7] / v[6]), INCOME = column(v => v[4]);
  const inMillions = n => n < 1e6 ? fmt(Math.round(n / 1000) * 1000) : `${(n / 1e6).toFixed(1)} million`;
  const some = (list, n) => list.length <= n + 1 ? list.join(', ') : `${list.slice(0, n).join(', ')} and ${list.length - n} more`;   // never "and 1 more"
  let HOME, AGE;
  function stateCard([id, date], i) {
    const schools = [...SCHOOLS, ...MORE.flatMap(b => b.school || []), ...MORE_SCHOOLS].filter(r => r[0] === id).slice(0, 2).map(r => `${upper(r[1].replace(/^the /, ''))} ${r[2].split('/')[0]}`);
    // The full name: from the other names if it is there (Golden State Warriors), or as it is when a place is already in it (Real Salt Lake)
    const full = ([, place, , also], n) => also?.split(',').find(x => x.endsWith(' ' + n)) || (/United|FC$|City|Miami|Louisville|Salt Lake|Athletics/.test(n) ? n : `${place} ${n}`);
    const teams = Object.values(TEAMS).flat().filter(r => r[0] === id).flatMap(r => r[2].split('/').map(n => full(r, n)));
    // In groups, each with its name. A row is left out if what it needs didn't load.
    const groups = () => {
      const f = STATE_FACTS[id], v = FIGURE[id], parks = DECKS.parks.cards.filter(c => ids(c.part).includes(id)).map(c => LONGER[pinned(c)] || pinned(c));
      HOME ??= ranked(id => STATE_FACTS[id].home); AGE ??= ranked(id => STATE_FACTS[id].age);
      const grown = v && Math.round((v[7] / f.census - 1) * 1000) / 10, prices = v && Math.round(v[3] - 100), [first, ...next] = f.cities.map(c => c[1]);
      return [['Overview', [
        ['Nickname', [NICKNAMES[id]].flat().map(n => upper(n.replace(/^the /, ''))).join(', ')], ['Capital', CAPITALS[id]], ['Capitol', 'See the building'], ['Largest city', `${first}, ${inMillions(f.big)} people`], ['Next largest', next.slice(0, 2).join(', ')],
        ['Joined', `${ordinal(i + 1)} state, ${date}`], ['Time zone', f.time]
      ]], ['People and money', [
        ['Population', v && `${inMillions(v[7])}, ${PEOPLE_IN[id].rank}`], ['Since 2020', v && (grown ? `${grown > 0 ? 'Up' : 'Down'} ${Math.abs(grown).toFixed(1)}%` : 'About the same')],
        ['Density', v && `${DENSITY[id].n < 10 ? DENSITY[id].n.toFixed(1) : fmt(Math.round(DENSITY[id].n))} per square mile, ${DENSITY[id].rank}`], ['Median age', `${f.age.toFixed(1)}, ${AGE[id].rank}`],
        ['Median income', v && `$${fmt(v[4])} a household, ${INCOME[id].rank}`], ['Median home', `$${fmt(f.home)}, ${HOME[id].rank}`], ['Prices', v && (prices ? `${Math.abs(prices)}% ${prices > 0 ? 'above' : 'below'} the US average` : 'About the US average')]
      ]], ['Nature and sports', [
        ['Size', v && `${fmt(v[5])} square miles, ${SIZE_OF[id].rank}`], ['Highest point', HIGHEST[id]], [parks.length === 1 ? 'National park' : 'National parks', some(parks, 5)], ['State bird', f.bird], ['State flower', f.flower],
        ['College teams', schools.join(', ')], ['Pro teams', some(teams, 4)]
      ]]].map(([name, rows]) => [name, rows.filter(r => r[1])]);
    };
    return {h: `${S[id].n} (${id})`, state: id, photo: PHOTOS['state-' + id] && 'state-' + id, on: id, see: id, get groups() { return groups(); }};
  }
  DECKS.states.cards = JOINED.map(stateCard);
  DECKS.skylines.cards = SKYLINES.map(([photo, city, st, x, y], i) => ({photo, h: `${city}, ${S[st].n}`, get t() { return SKYLINES[i][5]; }, part: st, see: st, pins: [[[x, y], city]]}));

  // The groups, or the topics of one group.
  function topics(g = '') {
    show('learn'); document.body.classList.add('topics'); document.body.classList.toggle('shelf', !!g); L = null; shelf = g; fill();
    $('topics').hidden = false; $('card').hidden = true; $('step').textContent = $('score').textContent = '';
    $('topics').querySelector('h2').textContent = g ? SHELVES[g][0] : 'Learn the facts'; $('topics').querySelector('p').hidden = !!g;
    const at = load('learn', {}), share = (k, n = DECKS[k].cards.length) => Math.min(1, (at[k] || 0) / n);
    const mark = (b, text, done) => { b.querySelector('.count').textContent = text; b.style.setProperty('--far', done); };
    for (const [k, d] of Object.entries(DECKS)) {
      const n = d.cards.length, on = at[k] || 0;
      mark($('deck-' + k), !on ? `${n} cards` : on >= n ? 'Finished' : `Card ${on + 1} of ${n}`, share(k));
    }
    for (const k in SHELVES) {
      const all = topicsIn(k), n = all.reduce((sum, k) => sum + DECKS[k].cards.length, 0);
      mark($('shelf-' + k), `${n} cards`, all.reduce((sum, k) => sum + share(k) * DECKS[k].cards.length, 0) / n);
    }
    // Under the groups: up to four topics to go on with, or to begin with, and the 50 states by their flags.
    const begun = Object.keys(at).reverse().filter(k => DECKS[k] && at[k] > 0 && at[k] < DECKS[k].cards.length), some = g ? topicsIn(g) : [...begun, ...FIRST.filter(k => !begun.includes(k))].slice(0, 4);
    $('shelved').append(...$('topics').querySelectorAll('[id^=shelf-],[id^=deck-]'));
    $('decks').replaceChildren(...g ? some.map(k => $('deck-' + k)) : Object.keys(SHELVES).map(k => $('shelf-' + k)));
    $('start-with').hidden = $('by-state').hidden = !!g;
    if (!g) { $('start-with').firstChild.textContent = begun.length ? 'Topics you started' : 'Good ones to start with'; if (begun.length) some.length = Math.min(some.length, Math.max(begun.length, 2)); $('start-with').lastChild.replaceChildren(...some.map(k => $('deck-' + k))); fifty(); }
    credits([...new Set([...(g ? [] : Object.values(SHELVES).map(x => x[1])), ...some.map(k => coverOf(DECKS[k]).photo)])].filter(Boolean));
    covers(); ahead(firsts(g ? topicsIn(g) : []));
  }
  const FIRST = ['parks', 'flags', 'sights', 'skylines'];
  let y = 0;   // how far down the topics were when a card was opened
  function fifty() {
    if ($('fifty').firstChild) return;
    $('fifty').replaceChildren(...DECKS.states.cards.map((c, i) => [S[c.state].n, c.state, i]).sort(([a], [b]) => a.localeCompare(b)).map(([name, id, i]) => {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<img src="${flagUrl(id)}" alt=""${window.Capacitor ? '' : ' loading="lazy"'} decoding="sync"><span>${name}</span>`;
      b.addEventListener('click', () => { y = scrollY; learn('states', i); }); return b;
    }));
  }
  const topicsIn = g => SHELVES[g][2].split(' ');
  // The card each topic opens on, so that its photo is there when the topic is.
  const firsts = (some = Object.keys(DECKS)) => some.flatMap(k => pictures(DECKS[k].cards[load('learn', {})[k] || 0] || DECKS[k].cards[0]));
  // The picture on each topic: the deck's cover photo or four flags, or what its first card shows.
  const coverOf = d => ({photo: d.cover || d.cards[0].photo, flags: d.flags || d.cards[0].flags});
  const showCover = i => { i.src = i.dataset.src; i.removeAttribute('data-src'); };
  const coversLeft = (all = true) => [...$('topics').querySelectorAll(`${all ? '' : ':is(#decks,#start-with) '}img[data-src]`)];   // the ones on the screen come first
  const covers = () => coversLeft().forEach(showCover);
  // One at a time while the start page is open, so that the topics open with their photos in place.
  // A first visit loads only the groups (`again` is asked at the start); the topics in them wait for Learn to open.
  const again = !!(navigator.serviceWorker?.controller || window.Capacitor), soon = () => coversLeft(again);
  async function coversAhead() { for (let i; (i = soon()[0]);) { showCover(i); await i.decode().catch(() => {}); } }
  // From a state to its capitol's card, and Back to the same place.
  function hallLink(e, id) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = e.textContent; b.setAttribute('aria-label', `See ${S[id].n}’s capitol`);
    b.addEventListener('click', () => {
      const {i, back = null} = L, at = scrollY;
      learn('statehouses', DECKS.statehouses.cards.findIndex(c => c.see === id), () => { learn('states', i, back); scrollTo(0, at); }); scrollTo(0, 0);
    });
    e.replaceChildren(b); return e;
  }
  // back: where Back goes when the card was opened from an answer. The player's place in the topic is then left as it was.
  function learn(k, i = load('learn', {})[k] || 0, back = L?.back) {
    if (!window.CARDS_IN) return whenIn(() => learn(k, i, back));
    const d = DECKS[k], n = d.cards.length;
    if (i > n) i = 0;
    const fresh = !L; show('learn'); L = {k, i: Math.max(0, i), back}; if (!back) { const at = load('learn', {}); delete at[k]; save('learn', {...at, [k]: L.i}); }   // the topic read last comes last
    document.body.classList.toggle('states', k === 'states');
    $('topics').hidden = true; $('card').hidden = false;
    $('step').textContent = ''; $('score').textContent = L.i < n ? `${L.i + 1} of ${n}` : '';
    const c = d.cards[L.i], done = !c;
    $('fact').textContent = done ? `That’s all ${n} cards` : c.h;
    $('why').textContent = done ? `Next, see how much of it stuck. ${d.test ? d.test + ',' : `${n > 15 ? 'Fifteen questions' : 'One question per card'},`} against the clock.` : c.t || '';
    $('why').hidden = !$('why').textContent;
    $('rows').replaceChildren(...(c?.groups || []).map(([name, rows]) => {
      const box = document.createElement('section'), head = document.createElement('h3'), list = document.createElement('dl'); head.textContent = name;
      list.append(...rows.flatMap(r => r.map((t, j) => { const e = document.createElement(j ? 'dd' : 'dt'); e.textContent = t; if (t === 'Capital' && !j) e.className = 'starred'; return r[0] === 'Capitol' && j ? hallLink(e, c.state) : e; })));
      box.append(head, list); return box;
    }));
    const key = c?.solid || c?.striped ? [['got', c.solid], ['part', c.striped]].filter(x => x[1]) : [];
    $('fills').replaceChildren(...key.map(([cls, t]) => { const s = document.createElement('span'), b = document.createElement('i'); b.className = cls; s.append(b, t); return s; }));
    $('tap').hidden = k !== 'states' || done;
    $('jump').hidden = n < LONG; $('jump').textContent = `All ${n}`; $('jump').setAttribute('aria-label', `Choose from all ${n} cards`);
    picture(c || coverOf(d));
    ahead(d.cards.slice(L.i + 1, L.i + 5).flatMap(pictures));   // so the next photos are already here
    upNext(d, L.i + 1); $('prev').disabled = !L.i; step(done); $('restart').hidden = !done;
    if (done) return fill();
    drawCard(c, fresh);
  }
  // The cards after this one, whose photos are on their way already. On the last ones, those before it.
  function upNext(d, from) {
    const n = d.cards.length, list = d.cards.slice(Math.max(0, Math.min(from, n - 4)), Math.max(4, Math.min(from + 4, n))).filter(c => c !== d.cards[L.i]);
    $('next-cards').firstChild.textContent = from + 4 > n ? `More in ${d.name}` : 'Coming up';
    $('next-cards').children[1].replaceChildren(...list.map(c => {
      const b = document.createElement('button'), {photo, flags} = {photo: PHOTOS[c.photo] && c.photo, flags: ids(c.flags || c.state)}, img = document.createElement('img'), words = document.createElement('span');
      b.type = 'button'; b.className = photo ? '' : 'flag'; if (photo || flags.length) { img.src = photo ? photoUrl(photo) : flagUrl(flags[0]); img.alt = ''; img.onerror = () => img.remove(); b.append(img); }
      words.textContent = c.h; b.append(words); b.addEventListener('click', () => learn(L.k, d.cards.indexOf(c))); return b;
    }));
    credits([...new Set(list.map(c => c.photo))].filter(p => PHOTOS[p]), $('next-cards').lastChild, 'Photos above: ');
  }
  // A picture that has already loaded is put in as it is, so it shows at once.
  function image(c, alt) {
    const u = pictureOf(c), done = held[u]?.complete && held[u].naturalWidth && !held[u].isConnected, img = done ? held[u] : new Image();
    img.alt = alt; img.decoding = 'sync'; img.hidden = false; img.onerror = () => { img.hidden = true; }; if (!done) img.src = u;
    return img;
  }
  function picture(c) {
    const has = PHOTOS[c.photo], list = ids(c.flags || c.state), img = has ? image({photo: c.photo}, has[0]) : new Image(), old = $('photo');
    old.removeAttribute('id'); img.id = 'photo'; img.hidden = !has; old.replaceWith(img);
    $('flags').hidden = !list.length; $('flags').className = c.state ? 'one' : 'n' + list.length;
    $('flags').replaceChildren(...list.map(id => image({flag: id}, `Flag of ${S[id].n}`)));
    $('credit').hidden = !has; if (has) credit($('credit'), c.photo);
  }
  // The part of the map to show: the states asked for, with room around them, in the map's own shape.
  function around(list, least = 150, more = 1.5) {
    if (!list.length) return whole;
    const b = list.map(id => path[id].getBBox()), x0 = Math.min(...b.map(b => b.x)), y0 = Math.min(...b.map(b => b.y)), x1 = Math.max(...b.map(b => b.x + b.width)), y1 = Math.max(...b.map(b => b.y + b.height));
    const w = Math.max((x1 - x0) * more, (y1 - y0) * more * whole[2] / whole[3], least);
    if (w >= whole[2]) return whole;
    const hgt = w * whole[3] / whole[2];
    return [(x0 + x1 - w) / 2, (y0 + y1 - hgt) / 2, w, hgt];
  }
  function drawCard(c, still) {
    for (const s of STATES) paint(s.id, '');
    $('fx').replaceChildren(); ids(c.part).forEach(id => paint(id, 'part')); ids(c.on).forEach(id => paint(id, 'got'));
    // Solid states go last so their outlines stay whole.
    ids(c.on).forEach(id => $('land').append(path[id]));
    const to = around(ids(c.see), ...(c.state ? [75, 1.3] : []));   // a state is drawn bigger on its own card, so that its cities have room
    if (still) look(to);
    look(to, () => annotate(c, to));
  }
  const add = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text) e.textContent = text; $('fx').append(e); return e; };
  // A star for a capital: ten points around a place, every other one further in.
  const star = ([x, y], r) => 'M' + Array.from({length: 10}, (_, i) => { const t = i * Math.PI / 5, d = i % 2 ? r * .45 : r; return `${(x + d * Math.sin(t)).toFixed(2)} ${(y - d * Math.cos(t)).toFixed(2)}`; }).join('L') + 'Z';
  const spot = ([at]) => SPOTS[at] || at;   // a pin is a key in SPOTS, or a place on the map
  function annotate(c, view) {
    const u = view[2] / ($('map').clientWidth || 1), [vx, vy, vw, vh] = view, taken = c.state ? [{x: vx + vw - 48 * u, y: vy + vh - 92 * u, width: 48 * u, height: 92 * u}] : [];   // where the zoom buttons are
    const free = b => b.x > vx + 4 * u && b.y > vy + 4 * u && b.x + b.width < vx + vw - 4 * u && b.y + b.height < vy + vh - 4 * u && !taken.some(t => b.x < t.x + t.width && t.x < b.x + b.width && b.y < t.y + t.height && t.y < b.y + b.height);
    const label = (text, spots, cls) => {
      const e = add('text', {class: cls, 'font-size': (cls === 'pin' ? 15 : 13) * u}, text);
      for (const [x, y, anchor] of spots) { e.setAttribute('x', x); e.setAttribute('y', y); e.setAttribute('text-anchor', anchor); const b = e.getBBox(); if (free(b)) { taken.push(b); return true; } }
      e.remove(); return false;
    };
    const pins = [...(c.pins || []).map(p => [spot(p), p[1]]), ...(c.state ? [[CAPITAL_AT[c.state], CAPITALS[c.state]]] : [])];
    const towns = c.state ? STATE_FACTS[c.state].cities.filter(([, t]) => t !== CAPITALS[c.state]) : [];
    if (c.overlay) {   // the usual inset is drawn at 35% of the scale of the lower 48
      const b = path.AK.getBBox();
      for (const cls of ['real case', 'real']) add('path', {d: S.AK.d, class: cls, transform: `translate(440 300) scale(${1 / .35}) translate(${-b.x - b.width / 2} ${-b.y - b.height / 2})`});
      label('Alaska at its true size', [[480, 230, 'middle']], 'pin');
    }
    if (c.line) { add('path', {d: LINES[c.line], class: 'case'}); add('path', {d: LINES[c.line], class: 'river'}); }
    if (c.away) {   // an arrow towards a place too far off to be on the map
      const [text, [x1, y1], [x2, y2]] = c.away, t = Math.atan2(y2 - y1, x2 - x1), tip = a => `${x2 - 11 * u * Math.cos(t + a)} ${y2 - 11 * u * Math.sin(t + a)}`;
      add('path', {d: `M${x1} ${y1}L${x2} ${y2}M${tip(.5)}L${x2} ${y2}L${tip(-.5)}`, class: 'river'});
      for (let i = 0; i <= 4; i++) taken.push({x: x1 + (x2 - x1) * i / 4 - 6 * u, y: y1 + (y2 - y1) * i / 4 - 6 * u, width: 12 * u, height: 12 * u});
      label(text, [[x2 + 14 * u, y2 + 5 * u, 'start'], [x2, y2 + 24 * u, 'middle'], [x2 - 14 * u, y2 + 5 * u, 'end'], [x2, y2 - 30 * u, 'middle']], 'pin');
    }
    if (vw < whole[2] * .8 && !c.away) {   // a small map of the whole country shows where this is
      const w = vw * .24, h = w * whole[3] / whole[2], lit = [...ids(c.on), ...ids(c.part)], m = 8 * u, near = 15 * u;   // a city this near to the small map would lose its dot
      // In the corner that covers the least of what the card is about.
      const cost = ([x, y]) => {
        let n = 0;
        for (let i = 0; i <= 8; i++) for (let j = 0; j <= 6; j++) n += lit.some(id => path[id].isPointInFill(new DOMPoint(x + w * i / 8, y + h * j / 6)));
        return n + 9 * [...pins, ...towns.slice(0, 3)].map(p => p[0]).filter(p => p[0] > x - near && p[0] < x + w + near && p[1] > y - near && p[1] < y + h + near).length;
      };
      const R = vx + vw - w - m, B = vy + vh - h - m, [x, y] = [...(c.state ? [] : [[R, B]]), [vx + m, B], [R, vy + m], [vx + m, vy + m]].map(p => [p, cost(p)]).sort((a, b) => a[1] - b[1])[0][0];
      add('rect', {x: x - 5 * u, y: y - 5 * u, width: w + 10 * u, height: h + 10 * u, class: 'frame'});
      const s = add('svg', {x, y, width: w, height: h, viewBox: whole.join(' '), style: `--part:var(--accent);--line:${whole[2] * u / w * .5}px`}), use = document.createElementNS(NS, 'use'); use.setAttribute('href', '#land'); s.append(use);
      if (c.state && S[c.state].a < 1500) { const o = document.createElementNS(NS, 'circle'); for (const [k, v] of Object.entries({cx: S[c.state].c[0], cy: S[c.state].c[1], r: 42, class: 'here'})) o.setAttribute(k, v); s.append(o); }
      taken.push({x: x - 9 * u, y: y - 9 * u, width: w + 18 * u, height: h + 18 * u});
    }
    const room = ([x, y], r) => ({x: x - r * u, y: y - r * u, width: 2 * r * u, height: 2 * r * u}), dot = ([x, y], cls) => add('circle', {cx: x, cy: y, r: (cls ? 4.5 : 6) * u, class: 'spot' + (cls || '')});
    const sides = ([x, y]) => [[x + 11 * u, y + 5 * u, 'start'], [x - 11 * u, y + 5 * u, 'end'], [x, y - 13 * u, 'middle'], [x, y + 23 * u, 'middle'], [x + 9 * u, y - 11 * u, 'start'], [x - 9 * u, y - 11 * u, 'end'], [x + 9 * u, y + 21 * u, 'start'], [x - 9 * u, y + 21 * u, 'end']];
    for (const [at] of pins) taken.push(room(at, 7));
    // The three largest cities get their dots first, so that no name covers one. A city whose dot would touch another, or whose name has no room, gives its place to the next.
    const next = () => { for (let t; (t = towns.shift());) if (free(room(t[0], 5.5))) { taken.push(room(t[0], 5.5)); return t; } }, before = [taken.length, [...towns]];
    let shown = [next(), next(), next()].filter(Boolean);
    for (const [at, t] of pins) {
      c.state ? add('path', {d: star(at, 9 * u), class: 'spot star'}) : dot(at);
      if (!label(t, sides(at), 'pin') && c.state) { taken.length = before[0]; towns.splice(0, towns.length, ...before[1]); label(t, sides(at), 'pin'); shown = [next(), next(), next()].filter(Boolean); }   // the capital's name comes before the other cities
    }
    for (let i = 0, t; (t = shown[i]); i++) {
      const e = dot(t[0], ' big');
      if (!label(t[1], sides(t[0]), 'pin big')) { e.remove(); const other = next(); if (other) shown.push(other); }
    }
    const names = c.state ? S[c.state].nb.filter(id => id !== 'DC') : [...new Set([...ids(c.on), ...ids(c.part), ...ids(c.away && c.see)])];
    for (const id of names.sort((a, b) => S[b].a - S[a].a)) {
      const spots = middle(id, view, u).map(([x, y]) => [x, y + 5 * u, 'middle']);
      label(S[id].n, spots, 'name') || label(id, spots, 'name');
    }
  }
  // Places inside the visible part of a state for its name, roomiest first.
  function middle(id, [x, y, w, h], u) {
    const pts = [], out = [];
    for (let i = 1; i < 28; i++) for (let j = 1; j < 17; j++) {
      const p = new DOMPoint(x + w * i / 28, y + h * j / 17);
      (path[id].isPointInFill(p) ? pts : out).push([p.x, p.y]);
    }
    const room = p => Math.min(...out.map(o => Math.hypot(p[0] - o[0], (p[1] - o[1]) * 1.6)), (p[0] - x) * .7, (x + w - p[0]) * .7, p[1] - y, y + h - p[1]);
    const c = S[id].c, near = c[0] > x + 40 * u && c[0] < x + w - 40 * u && c[1] > y + 12 * u && c[1] < y + h - 12 * u;
    return [...(near ? [c] : []), ...pts.map(p => [p, room(p)]).sort((a, b) => b[1] - a[1]).slice(0, 12).map(p => p[0])];
  }
  const button = (id, {photo, flags}, name, about) => {
    const urls = photo ? [photoUrl(photo)] : ids(flags).slice(0, 4).map(flagUrl);
    return `<button id="${id}" class="deck"><span class="pic${photo ? '' : ' flags'}">${urls.map(u => `<img data-src="${u}" alt="" decoding="sync">`).join('')}</span><span class="words">${name}<small><span class="about">${about} </span><span class="count"></span></small></span></button>`;
  };
  $('decks').innerHTML = Object.entries(SHELVES).map(([k, [name, photo]]) => button('shelf-' + k, {photo}, name, `${topicsIn(k).length} topics,`)).join('');
  $('shelved').innerHTML = Object.entries(DECKS).map(([k, d]) => button('deck-' + k, coverOf(d), d.name, d.about + '.')).join('');
  const credits = (photos, to = $('covers'), say = 'Photos on this page: ') => to.replaceChildren(!photos.length ? '' : say, ...photos.filter(p => PHOTOS[p]).flatMap((p, i) => { const s = document.createElement('span'); credit(s, p, 'short'); return [i ? '; ' : '', s]; }), photos.length ? '. All from Wikimedia Commons, cropped.' : '');
  for (const k in SHELVES) $('shelf-' + k).addEventListener('click', () => topics(k));
  for (const k in DECKS) $('deck-' + k).addEventListener('click', () => { y = scrollY; const i = load('learn', {})[k] || 0; learn(k, i >= DECKS[k].cards.length ? 0 : i); });
  $('learn').addEventListener('click', () => topics());
  // Next is an arrow with its word kept for screen readers. After the last card the same button starts the test, and says so.
  function step(done) {
    const b = $('more'), word = done ? 'Test yourself' : 'Next';
    b.lastChild.textContent = word; b.classList.toggle('worded', done); done ? b.removeAttribute('title') : b.title = word;
  }
  $('more').addEventListener('click', () => L.i < DECKS[L.k].cards.length ? learn(L.k, L.i + 1) : start('test-' + L.k));
  $('prev').addEventListener('click', () => learn(L.k, L.i - 1));
  $('restart').addEventListener('click', () => learn(L.k, 0));
  // Long topics can be read in any order: a box with every card. Topics about places list them by name, from A to Z.
  // The others list their headlines, since a pin's name (Kent, Eads) doesn't say what such a card is about.
  const BY_NAME = ['states', 'skylines', 'cities', 'parks', 'codes'];
  const LONGER = {'Great Smoky Mtns': 'Great Smoky Mountains', 'St. John': 'Virgin Islands'};   // what the map has no room for
  const pinned = c => c.away?.[0] || c.pins?.[0][1] || c.h, nameOf = (c, i, all) => c.state ? S[c.state].n : all.some(o => o !== c && pinned(o) === pinned(c)) ? c.h : LONGER[pinned(c)] || pinned(c);
  let box = null;
  $('jump').addEventListener('click', () => {
    if (!box) {
      box = document.createElement('dialog'); box.id = 'jump-box'; box.setAttribute('aria-labelledby', 'jump-name'); box.innerHTML = '<div><h3 id="jump-name"></h3><div class="chips"></div></div>'; document.body.append(box); START.closer(box);
      box.addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) learn(L.k, +b.value); if (b || e.target === box) box.close(); });
    }
    const d = DECKS[L.k], names = BY_NAME.includes(L.k), list = d.cards.map((c, i, all) => [names ? nameOf(c, i, all) : c.h, i]); box.querySelector('h3').textContent = d.name;
    if (names) list.sort(([a], [b]) => a.localeCompare(b));
    box.querySelector('.chips').classList.toggle('lines', !names);
    box.querySelector('.chips').replaceChildren(...list.map(([name, i]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.value = i; b.textContent = name; b.setAttribute('aria-pressed', i === L.i); return b;
    }));
    box.showModal(); box.firstChild.scrollTop = 0;
  });
  $('land').addEventListener('click', e => { const s = L?.k === 'states' && STATES.find(s => path[s.id] === e.target), i = s ? JOINED.findIndex(j => j[0] === s.id) : -1; if (i >= 0) learn('states', i); });
  addEventListener('keydown', e => {
    if (!L || box?.open || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' && L.i < DECKS[L.k].cards.length) learn(L.k, L.i + 1);
    if (e.key === 'ArrowLeft' && L.i) learn(L.k, L.i - 1);
  });
  const open = () => L && DECKS[L.k].cards[L.i];
  // An iPhone's address bar also resizes the page, and that must not undo a zoom.
  let wide = innerWidth;
  addEventListener('resize', () => { if ($('map').classList.contains('zoomed') && innerWidth === wide) return; wide = innerWidth; if (open()) drawCard(open(), true); });
  // The player has zoomed the map: the names are placed again to suit what is now on show.
  function zoomed(box) { if (open()) { $('fx').replaceChildren(); annotate(open(), box); } }
  return {coversAhead, firsts, reading: () => !!L || !!shelf, back: () => { if (L?.back) return L.back(); const card = !!L; topics(card ? shelf : ''); if (card) scrollTo(0, y); }, close: () => { L = null; shelf = ''; }, card: learn, zoomed, parkSpots: parks => parks.map(p => ({name: p.name, st: p.st, at: SPOTS[p.pin]}))};
}
