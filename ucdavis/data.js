/* Bars or a pie, all majors or the largest, and a small label next to the pointer. */
const tip = document.getElementById('tip'), majors = document.getElementById('majors'), all = document.getElementById('all');
for (const v of document.querySelectorAll('.view')) v.hidden = false;
majors.classList.add('short');
const many = all.textContent;
all.onclick = () => { const short = majors.classList.toggle('short'); all.textContent = short ? many : 'Show only the largest'; all.setAttribute('aria-expanded', !short); };
for (const s of document.querySelectorAll('#majors,.pair')) s.addEventListener('click', e => {
  const b = e.target.closest('[data-view]');
  if (!b) return;
  s.classList.toggle('round', b.dataset.view === 'pie');
  for (const x of s.querySelectorAll('[data-view]')) x.setAttribute('aria-pressed', x === b);
});
const show = (el, x, y) => {
  tip.hidden = !el;
  if (!el) return;
  tip.firstChild.textContent = el.dataset.n; tip.lastChild.textContent = el.dataset.t;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.transform = `translate(${Math.max(6, Math.min(innerWidth - w - 6, x - w / 2))}px,${y - h - 14 < 6 ? y + 20 : y - h - 14}px)`;
};
document.addEventListener('pointermove', e => show(e.target.closest?.('[data-n]'), e.clientX, e.clientY));
document.addEventListener('pointerleave', () => show());
addEventListener('scroll', () => show(), {passive: true});
document.addEventListener('focusin', e => { const el = e.target.closest('[data-n]'); if (el?.matches(':focus-visible')) { const r = el.getBoundingClientRect(); show(el, r.x + r.width / 2, r.y); } });
document.addEventListener('focusout', () => show());
