/* The drawings on the Play page, one for each popular mode and each group of modes, so that nobody takes the page for Learn, which has the photos
   (Bian, 2 January 2027). Each is drawn on 200 by 120, on the card's own color: ART[key] = [color, shapes]. Loaded in the head after map.js.
   art() puts the shapes in the page once, and the country's outline that two of them share, and a card shows them with artOf(key). A new group or popular mode needs a drawing here. */
// The corners of each part of a state's shape. In map.js it starts from a point and goes on in steps.
const corners = d => d.split('M').slice(1).map(part => {
  let x = 0, y = 0; const all = part.match(/-?(?:\d+\.?\d*|\.\d+)/g).map(Number), out = [];
  for (let i = 0; i < all.length; i += 2) out.push([x += all[i], y += all[i + 1]]);
  return out;
});
// The same shape with only the corners that show in a small drawing, which is a fifth of the work to draw.
const COARSE = {}, coarse = d => COARSE[d] ??= corners(d).map(part => {
  let [x, y] = part[0], out = `M${Math.round(x)} ${Math.round(y)}`, n = 1;
  for (const [a, b] of part) if (Math.hypot(a - x, b - y) > 5) { out += `L${Math.round(a)} ${Math.round(b)}`; x = a; y = b; n++; }
  return n > 2 ? out + 'z' : '';
}).join('');
const ART = (() => {
  const W = '#fff', R = '#e5263c', B = '#1747b5', N = '#0c2a78', Y = '#ffc42e', O = '#ff8f1f', G = '#35c088', S = '#58cdf5', P = '#9a6bff';
  const star = (x, y, r, f = W) => `<path fill="${f}" d="M${Array.from({length: 10}, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .42 : r; return (x + q * Math.cos(a)).toFixed(1) + ' ' + (y + q * Math.sin(a)).toFixed(1); }).join('L')}z"/>`;
  const box = (x, y, w, h, f, r = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${more}/>`;
  const dot = (x, y, r, f, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${more}/>`;
  const g = (to, ...of) => `<g transform="${to}">${of.join('')}</g>`;
  const word = (s, x, y, size, f, more = '') => `<text x="${x}" y="${y}" font-family="Overpass,sans-serif" font-weight="800" font-size="${size}" text-anchor="middle" fill="${f}" ${more}>${s}</text>`;
  const land = f => STATES.filter(s => !['AK', 'HI'].includes(s.id) && f(s)).map(s => coarse(s.d)).join('');
  const state = id => STATES.find(s => s.id === id).d;
  const pin = (x, y, f = R) => g(`translate(${x} ${y})`, `<path fill="${f}" stroke="#fff" stroke-width="3" stroke-linejoin="round" d="M0 0C-5-10-15-17-15-28a15 15 0 0 1 30 0C15-17 5-10 0 0z"/>`, dot(0, -28, 5.5, W));
  const windows = (x, y, across, down, f = Y) => `<path stroke="${f}" stroke-width="4" d="${Array.from({length: across * down}, (_, i) => `M${x + i % across * 8} ${y + Math.floor(i / across) * 11}v5`).join('')}"/>`;
  // Three flags that are easy to draw: Texas, Colorado and Alaska, each 60 by 40.
  const TX = box(0, 0, 60, 40, W) + box(0, 20, 60, 20, R) + box(0, 0, 21, 40, B) + star(10.5, 20, 8);
  const CO = box(0, 0, 60, 40, B) + box(0, 13.3, 60, 13.4, W) + `<path d="M36.5 15.500A9 9 0 1 0 36.5 24.5" fill="none" stroke="${R}" stroke-width="6.5"/>` + dot(29, 20, 5.8, Y);
  const AK = box(0, 0, 60, 40, N) + [[8, 11], [15, 14], [20, 19], [26, 23], [25, 31], [36, 33], [39, 26]].map(([x, y]) => star(x, y, 3, Y)).join('') + star(51, 8, 5, Y);
  const flag = (f, x, y, turn) => g(`translate(${x} ${y}) rotate(${turn})`, box(-4, -5, 4, 76, '#e9c79a', 2), box(-1, -2, 64, 44, W, 2), f);
  const shield = (x, y, k) => g(`translate(${x} ${y}) scale(${k})`, `<path fill="${B}" stroke="#fff" stroke-width="2.5" stroke-linejoin="round" d="M4 4c4 2 8 1.5 12-1.500C20 5.5 24 6 28 4c5 11 2 21-12 27C2 25 -1 15 4 4z"/><path fill="${R}" d="M4 5c4 2 8 1.5 12-1.500C20 6.5 24 7 28 5l1.6 5H2.400z"/>`, word('95', 16, 23.5, 13, W));
  const colors = [R, Y, G, '#2f7bff', P, O];

  return {
    all: ['#1747b5', `<g transform="translate(12 4) scale(.19)"><use href="#art-land" fill="${S}" stroke="${S}" stroke-width="14" stroke-linejoin="round"/><use href="#art-land" fill="${S}" stroke="#1747b5" stroke-width="3"/></g>` +
      word('50', 100, 88, 78, W, `stroke="${N}" stroke-width="13" stroke-linejoin="round" paint-order="stroke" letter-spacing="-3"`)],
    caps: ['#b01f34', box(20, 102, 160, 12, '#ffd9a0', 2) + box(30, 70, 140, 34, W) + box(66, 56, 68, 48, W) + [37, 49, 145, 157].map(x => box(x, 78, 6, 18, '#e9a8ae')).join('') +
      '<path d="M60 58 100 42l40 16z" fill="#ffe7c2"/>' + [72, 84, 96, 108, 120].map(x => box(x, 64, 7, 40, '#e9a8ae')).join('') +
      `${box(78, 36, 44, 10, '#ffe7c2', 2)}<path d="M76 38a24 27 0 0 1 48 0z" fill="${Y}"/>` + box(96, 3, 8, 10, W, 2) + star(100, 27, 9, W)],
    flags: ['#0e6b58', g('translate(-22 -11) scale(1.22)', flag(TX, 24, 37, -12), flag(AK, 117, 24, 12), flag(CO, 69, 34, 0))],
    find: ['#5a35b5', `<g transform="translate(19 -13) scale(.28)"><path d="${land(s => ['NV', 'ID', 'WY', 'CO', 'AZ', 'NM'].includes(s.id))}" fill="#c9b6ff" stroke="#5a35b5" stroke-width="4" stroke-linejoin="round"/><path d="${state('UT')}" fill="${Y}" stroke="#fff" stroke-width="7" stroke-linejoin="round"/></g>` +
      dot(88, 69, 13, 'none', 'stroke="#fff" stroke-width="3" opacity=".9"') +
      `<path transform="translate(82 64) rotate(-14 6 6)" d="M0 6a6 6 0 0 1 12 0v19a5.5 5.5 0 0 1 11 1 5.5 5.5 0 0 1 10.5 2A5 5 0 0 1 43 30v13c0 12-8 19-18 19-9 0-13-4-17-11L-5 37c-4-7 4-11 8-6z" fill="#fff" stroke="${N}" stroke-width="3" stroke-linejoin="round"/>`],

    states: ['#0f63a8', `<g transform="translate(12 4) scale(.19)"><use href="#art-land" fill="#fff" stroke="#fff" stroke-width="16" stroke-linejoin="round"/>${colors.map((f, k) => `<path d="${land(s => s.k % 6 === k)}" fill="${f}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>`).join('')}</g>` +
      pin(56, 56) + pin(143, 78, N)],
    photos: ['#a8480b', g('translate(8 30) rotate(-9)', box(0, 0, 66, 76, W, 5), box(5, 5, 56, 54, S), `<path transform="translate(-61.5 -84) scale(.24)" d="${state('TX')}" fill="${B}"/>`) +
      g('translate(122 22) rotate(9)', box(0, 0, 66, 76, W, 5), box(5, 5, 56, 54, B), box(5, 23, 56, 18, W), `<path d="M44 26A11 11 0 1 0 44 38" fill="none" stroke="${R}" stroke-width="7"/>`, dot(36, 32, 6, Y)) +
      g('translate(67 12)', box(0, 0, 66, 80, W, 5), box(5, 5, 56, 58, N), `<path d="M9 63V40h11V26h10v37zM33 63V18l5-9 5 9v45zM46 63V33h11v30z" fill="${S}"/>`) +
      `<path d="m117 92 20 20" stroke="${N}" stroke-width="12" stroke-linecap="round"/>` + dot(103, 78, 20, '#fff6e0', `stroke="${N}" stroke-width="6"`) + word('?', 103, 91, 34, R)],
    cities: ['#14704a', box(16, 44, 26, 49, S) + windows(23, 51, 2, 4, N) + box(46, 22, 28, 71, W) + windows(53, 31, 2, 5, '#2f7bff') + `<path d="M78 93V34l13-18 13 18v59z" fill="${Y}"/>` + windows(85, 42, 2, 4, '#a8480b') +
      box(108, 54, 30, 39, O) + windows(115, 62, 3, 3, W) + box(142, 36, 26, 57, S) + windows(149, 44, 2, 4, N) +
      box(4, 93, 192, 24, '#26323f', 6) + '<path d="M12 105h176" stroke="#ffc42e" stroke-width="4" stroke-dasharray="16 12"/>' + shield(154, 62, 1.35) +
      '<path transform="translate(146 2) rotate(62 16 16) scale(.95)" d="M16 2.500c1.5 0 2.3 1.7 2.3 3.500v6L29 18.500v3l-10.7-3.200v6L21.5 27v2.200L16 27.700l-5.5 1.500V27l3.2-2.700v-6L3 21.500v-3L13.7 12V6c0-1.800.8-3.5 2.3-3.500z" fill="#fff"/>'],
    duels: ['#5a35b5', g('translate(8 20) rotate(-6 42 44)', box(0, 0, 84, 84, O, 8, 'stroke="#fff" stroke-width="5"'), `<path d="${Array.from({length: 8}, (_, i) => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return `M${(42 + 24 * c).toFixed(1)} ${(42 + 24 * s).toFixed(1)}l${(9 * c).toFixed(1)} ${(9 * s).toFixed(1)}`; }).join('')}" stroke="#fff3c4" stroke-width="6" stroke-linecap="round"/>`, dot(42, 42, 17, '#fff3c4')) +
      g('translate(108 20) rotate(6 42 44)', box(0, 0, 84, 84, '#2f7bff', 8, 'stroke="#fff" stroke-width="5"'), [0, 60, 120].map(a => `<path transform="rotate(${a} 42 42)" d="M42 12v60M34 17l8 8 8-8M34 67l8-8 8 8" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`).join('')) +
      dot(100, 62, 19, W, `stroke="#5a35b5" stroke-width="5"`) + word('or', 100, 69, 21, N)],
    teams: ['#a61c30', `<path d="M24 8v104" stroke="#e9c79a" stroke-width="6" stroke-linecap="round"/><path d="M27 12 124 34 27 58z" fill="${Y}"/>` + star(50, 35, 12, R) +
      dot(150, 42, 31, O) + `<path d="M119 42h62M150 11v62M128 20c13 13 13 31 0 44M172 20c-13 13-13 31 0 44" fill="none" stroke="${N}" stroke-width="3"/>` +
      g('translate(92 85) rotate(-18)', '<path d="M-42 0C-26-28 26-28 42 0 26 28-26 28-42 0z" fill="#8a4a1f" stroke="#fff" stroke-width="3"/>', '<path d="M-16 0h32M-11-5V5M-4-5V5M4-5V5M11-5V5M-30-13c4 8 4 18 0 26M30-13c-4 8-4 18 0 26" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>') +
      dot(166, 95, 17, W) + `<path d="M155 84c6 6 6 16 0 22M177 84c-6 6-6 16 0 22" fill="none" stroke="${R}" stroke-width="2.5" stroke-dasharray="3 2"/>`],
    trivia: ['#0c2a78', `<path d="M16 20h66a8 8 0 0 1 8 8v42a8 8 0 0 1-8 8H42L24 94V78h-8a8 8 0 0 1-8-8V28a8 8 0 0 1 8-8z" fill="${S}"/>` + word('?', 49, 67, 54, N) +
      `<path d="M150 28h34a8 8 0 0 1 8 8v30a8 8 0 0 1-8 8h-4v14L164 74h-14z" fill="${R}"/><path d="m160 51 7 8 14-16" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M104 84c0-12-18-20-18-42a32 32 0 0 1 64 0c0 22-18 30-18 42z" fill="${Y}" stroke="#0c2a78" stroke-width="5"/><path d="M106 42l6 9 6-9 6 9 6-9M112 51v30M124 51v30" fill="none" stroke="#a8480b" stroke-width="3.5" stroke-linejoin="round"/>` +
      box(103, 85, 30, 8, W, 4) + box(106, 95, 24, 8, W, 4) + box(111, 105, 14, 7, W, 3.5)]
  };
})();
const art = () => `<svg width="0" height="0" aria-hidden="true"><path id="art-land" d="${STATES.filter(s => !['AK', 'HI'].includes(s.id)).map(s => coarse(s.d)).join('')}"/>${Object.entries(ART).map(([k, [, shapes]]) => `<symbol id="art-${k}" viewBox="0 0 200 120">${shapes}</symbol>`).join('')}</svg>`;
const artOf = k => `<svg class="art" viewBox="0 0 200 120" aria-hidden="true"><use href="#art-${k}"/></svg>`;
// One state on its own, for the fact of the day. Its corners tell how large it is.
function stateArt(id) {
  const d = STATES.find(s => s.id === id).d, all = corners(d).flat(), xs = all.map(c => c[0]), ys = all.map(c => c[1]);
  const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y, edge = Math.max(w, h) * .03;
  return `<svg class="art" viewBox="${[x - edge, y - edge, w + 2 * edge, h + 2 * edge].map(n => n.toFixed(1)).join(' ')}" aria-hidden="true"><path d="${d}" fill="#ffc42e" stroke="#fff" stroke-width="${(edge * .8).toFixed(1)}" stroke-linejoin="round"/></svg>`;
}
