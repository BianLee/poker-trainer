/* A new player's first look: three questions to tap right on the start page's map, above today's game. No clock, no sign-in, nothing to skip:
   every other button still works, and starting anything else ends it. start.js draws it with the rest of the page, before the questions
   are here, so these three are written out. Anyone with progress saved never sees it. */
const welcome = (() => {
  const ASKS = [   // [question, state, right answer, the choices, whether the state is filled in from the start]
    ['Which state is highlighted?', 'AZ', 'Arizona', ['Nevada', 'New Mexico', 'Arizona', 'Utah'], true],
    ['Which state is the Magnolia State?', 'MS', 'Mississippi', ['Georgia', 'Mississippi', 'Alabama', 'Louisiana']],
    ['What is the capital of Nevada?', 'NV', 'Carson City', ['Las Vegas', 'Reno', 'Henderson', 'Carson City']]
  ];
  const PLAYED = ['welcomed', 'stats', 'daily', 'streak', 'best', 'times', 'learn', 'places', 'parks', 'account'];
  const $ = id => document.getElementById(id), root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const known = () => { try { return PLAYED.some(k => localStorage.getItem('fifty-fast-' + k)); } catch { return true; } };
  let i = 0, right = 0, began = 0, wait = 0, over = false;
  const land = id => $('land').querySelector(`[data-st=${id}]`);

  function light(pop) {   // the states of the questions so far
    ASKS.forEach(([, id, , , lit], k) => land(id).classList.toggle('lit', k < i || k === i && (!!lit || !!wait)));
    if (!pop || calm.matches) return;
    const path = land(ASKS[i][1]), [x, y] = STATES.find(s => s.id === ASKS[i][1]).c;
    path.classList.add('pop'); path.addEventListener('animationend', () => path.classList.remove('pop'), {once: true});
    for (let k = 0; k < 9; k++) {
      const e = document.createElementNS('http://www.w3.org/2000/svg', 'circle'), t = k * Math.PI / 4.5;
      for (const [a, v] of Object.entries({cx: x, cy: y, r: 7, class: 'bit'})) e.setAttribute(a, v);
      e.style.setProperty('--x', Math.cos(t) * 80 + 'px'); e.style.setProperty('--y', Math.sin(t) * 80 + 'px');
      e.addEventListener('animationend', () => e.remove()); $('fx').append(e);
    }
  }
  function ask() {
    const [q, , , names] = ASKS[i];
    $('try-q').textContent = q; $('try-n').textContent = `${i + 1} of ${ASKS.length}`;
    [...$('try-picks').children].forEach((b, k) => { b.className = ''; b.textContent = names[k]; });
    $('try-picks').className = ''; light(); began = performance.now();
  }
  function pick(b) {
    if (wait || i >= ASKS.length || performance.now() - began < 250) return;   // the second of two quick taps
    const [, , a] = ASKS[i], ok = b.textContent === a, t = (performance.now() - began) / 1000;
    if (ok) right++; else b.className = 'wrong';
    for (const o of $('try-picks').children) if (o.textContent === a) o.className = 'right';
    $('try-picks').className = 'seen';
    $('try-say').textContent = ok ? `✓ ${a} in ${t.toFixed(1)} seconds` : `✗ It was ${a}`;
    wait = setTimeout(() => { wait = 0; i++; i < ASKS.length ? ask() : done(); }, 1800);   // as in settle() in game.js
    light(ok);
  }
  function done() {
    try { localStorage.setItem('fifty-fast-welcomed', '1'); } catch {}
    $('try-q').textContent = `${right === ASKS.length ? `You got all ${right}` : `You got ${right} of ${ASKS.length}`}. Now try it against the clock.`;
    $('try-n').textContent = ''; $('try-picks').hidden = true; root.classList.remove('trying'); light();
  }
  // Called whenever the start page is drawn, since game.js fills in the map afresh each time.
  function draw() {
    if (!over && i < ASKS.length && known()) over = true;
    const on = !over;
    if (on === $('try').hidden) {
      $('try').hidden = !on; root.classList.toggle('new', on); root.classList.toggle('trying', on);
      if (on) {
        $('try-picks').innerHTML = '<button type="button"></button>'.repeat(4); $('try-say').textContent = 'New here? Try these three';
        $('try-picks').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b); }); ask();
      } else { clearTimeout(wait); wait = 0; for (const [, id] of ASKS) land(id).classList.remove('lit', 'pop'); }
    } else if (on) light();
  }
  // Another screen has opened. Whoever got through the questions, or played something, is done with them.
  const left = () => { if (i >= ASKS.length) over = true; };
  return {draw, left};
})();
