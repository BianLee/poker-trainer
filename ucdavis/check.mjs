/* Opens the page the way visitors do, on phone and computer sizes, and stops with an error when something is broken or has
   become too heavy. Run: node ucdavis/check.mjs [chromium firefox webkit]. The workflow runs it before a new list goes live. */
import {createServer} from 'node:http';
import {existsSync, readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {extname} from 'node:path';
import {gzipSync} from 'node:zlib';

const root = new URL('../', import.meta.url), TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'};
const bad = [], note = (ok, text) => { if (!ok) bad.push(text); };
const read = f => readFileSync(new URL('ucdavis/' + f, root));
const kb = f => gzipSync(read(f)).length / 1024;

/* What a first visit downloads, in KB. Raise a limit only on purpose. */
const LIMIT = {'index.html': 14, 'list.js': 8, 'cards.json': 200}, size = {};
for (const [f, most] of Object.entries(LIMIT)) { size[f] = +kb(f).toFixed(1); note(size[f] < most, `${f} is ${size[f]} KB, more than ${most}`); }

const sites = JSON.parse(read('sites.json')), cards = JSON.parse(read('cards.json'));
note(cards.sites.length === sites.length, 'cards.json does not hold every site');
note(sites[0] && cards.sites[0][1] === 'https://bianlee.me/', "Bian's card is not the first");
const without = cards.sites.filter(c => typeof c[8] !== 'string');
for (const c of cards.sites) if (typeof c[8] === 'string') note(existsSync(new URL(`ucdavis/shots/${c[8].split('.')[0]}.webp`, root)), 'no picture file for ' + c[1]);
const twice = k => { const seen = new Set(), again = []; for (const s of sites) { const v = k(s); if (seen.has(v)) again.push(v); seen.add(v); } return again; };
for (const x of [...twice(s => s.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').toLowerCase()), ...twice(s => s.name.toLowerCase())]) bad.push('listed twice: ' + x);

const server = createServer((q, r) => {
  const f = new URL('.' + decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'), root);
  if (!existsSync(f)) { r.writeHead(404).end(); return; }
  r.writeHead(200, {'content-type': TYPES[extname(f.pathname)] || 'text/plain'}).end(readFileSync(f));
});
await new Promise(r => server.listen(0, r));
const at = `http://localhost:${server.address().port}/ucdavis/`;
const need = createRequire(import.meta.url), browsers = (() => { try { return need('playwright'); } catch { return need('playwright-core'); } })();

for (const name of process.argv.slice(2).length ? process.argv.slice(2) : ['chromium']) {
  const browser = await browsers[name].launch();
  for (const [w, h] of [[390, 844], [320, 640], [820, 1180], [1280, 720], [1440, 900]]) {
    const say = (ok, text) => note(ok, `${name} ${w}px: ${text}`), page = await browser.newPage({viewport: {width: w, height: h}});
    page.on('pageerror', e => say(false, 'error ' + e.message));
    page.on('response', r => say(r.status() < 400, r.status() + ' ' + r.url()));
    const count = async () => +(await page.textContent('#count')).replace(/\D/g, '');
    const look = when => page.evaluate(() => {
      const r = [...document.querySelectorAll('#list li')].map(x => x.getBoundingClientRect());
      let over = 0;
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (r[i].left < r[j].right - 1 && r[j].left < r[i].right - 1 && r[i].top < r[j].bottom - 1 && r[j].top < r[i].bottom - 1) over++;
      const spill = [...document.querySelectorAll('header button, header a, #tools button, #tools select, .tag')].filter(x => x.offsetWidth && getComputedStyle(x).display !== 'inline' && x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).textOverflow !== 'ellipsis').map(x => x.textContent.slice(0, 20));
      return {cards: r.length, over, side: document.documentElement.scrollWidth - innerWidth, spill, tools: Math.round(document.getElementById('tools').getBoundingClientRect().top)};
    }).then(x => { say(x.cards > 0, when + ': no cards'); say(!x.over, `${when}: ${x.over} cards overlap`); say(x.side <= 0, `${when}: scrolls sideways by ${x.side}px`); say(!x.spill.length, `${when}: text too wide in ${x.spill}`); return x; });
    await page.goto(at, {waitUntil: 'load'});
    await page.waitForFunction(() => ready, null, {timeout: 15000}).catch(() => say(false, 'the full list did not load'));
    await page.waitForTimeout(400);
    await look('start');
    say(await count() === sites.length, 'wrong number of sites');
    say(await page.evaluate(() => document.getElementById('find').offsetWidth) > (w > 620 ? 210 : w > 340 ? 180 : 145), 'the search field is too narrow');
    /* On a phone the wide side changes on the way down, and the gaps stay the same. */
    const sides = async () => page.evaluate(() => { const r = [...document.querySelectorAll('#list li')].map(x => [x.offsetLeft, x.offsetTop, x.offsetWidth, x.offsetHeight]), L = r.filter(x => !x[0]), R = r.filter(x => x[0]); const gaps = new Set(); for (const c of [L, R]) { c.sort((a, b) => a[1] - b[1]); for (let i = 1; i < c.length; i++) gaps.add(c[i][1] - c[i - 1][1] - c[i - 1][3]); } for (const a of L) for (const b of R) if (a[1] < b[1] + b[3] && b[1] < a[1] + a[3]) gaps.add(b[0] - a[2]); const wide = L.reduce((n, x) => n + (x[2] > (list.clientWidth - 12) / 2), 0); return {gaps: [...gaps], wide, all: L.length}; });
    /* Far down, the bar stays at the top and there are cards and pictures. */
    for (let i = 0; i < 12; i++) { await page.evaluate(() => scrollBy({top: innerHeight, behavior: 'instant'})); await page.waitForTimeout(80); }
    await page.waitForTimeout(700);
    const far = await look('scrolled');
    if (w < 621) { const s = await sides(); say(s.gaps.join() === '12', 'gaps between cards: ' + s.gaps); say(s.wide > s.all * .25 && s.wide < s.all * .75, `the left side is wider for ${s.wide} of ${s.all} cards`); }
    say(far.tools === 0, `the filter bar is at ${far.tools}px after scrolling`);
    const broken = await page.evaluate(() => [...document.querySelectorAll('#list img')].filter(i => { const r = i.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && !i.naturalWidth; }).map(i => i.src));
    say(!broken.length, 'pictures missing: ' + broken);
    /* Filters, search and the way back. */
    if (await page.isVisible('#filters')) await page.click('#filters');
    await page.click('.pick [data-v=Alumni]');
    say(await count() === sites.filter(s => s.status === 'Alumni').length, 'the alumni filter counts wrong');
    await look('filtered');
    await page.keyboard.press('Escape');
    await page.fill('#find', 'computer');
    const found = await count();
    say(found > 10 && found < sites.length, 'search found ' + found);
    await page.fill('#find', 'zzqqxx');
    say(await page.isVisible('#none'), 'no message when nothing is found');
    await page.click('#clear');
    say(await count() === sites.length, 'clearing the filters does not bring everyone back');
    await page.evaluate(() => scrollTo({top: 0, behavior: 'instant'}));
    /* With a keyboard: pressing a tag keeps the place. */
    await page.focus('#list .tag'); await page.keyboard.press('Enter');
    say(await page.evaluate(() => document.activeElement.matches('.tag[aria-current]')), 'the place is lost after pressing a tag with the keyboard');
    /* Dark mode goes on, stays after a reload, and goes off again. */
    const dark = () => page.evaluate(() => document.documentElement.classList.contains('dark') && getComputedStyle(document.body).backgroundColor !== 'rgb(233, 240, 248)');
    say(!await dark(), 'dark mode is on from the start');
    await page.click('#theme'); say(await dark(), 'dark mode does not go on');
    await page.reload({waitUntil: 'load'}); say(await dark(), 'dark mode is forgotten');
    await page.click('#theme'); say(!await dark(), 'dark mode does not go off');
    /* A shared address with filters. */
    await page.goto(at + '?status=Student', {waitUntil: 'load'}); await page.waitForFunction(() => ready).catch(() => {});
    say(await count() === sites.filter(s => s.status === 'Student').length, 'a shared address with a filter shows the wrong list');
    say(await page.evaluate(() => [...document.querySelectorAll('a[target=_blank]')].every(a => /noopener/.test(a.rel)) && [...document.querySelectorAll('button, select, input')].every(x => x.textContent.trim() || x.getAttribute('aria-label')) && document.querySelectorAll('h1').length === 1), 'a button or field has no name for screen readers');
    /* The page with the charts. */
    await page.goto(at + 'data/', {waitUntil: 'load'});
    const rows = () => page.evaluate(() => [...document.querySelectorAll('#majors li')].filter(x => x.offsetHeight).length);
    const few = await rows(); await page.click('#all');
    say(few === 15 && await rows() > 30, 'the chart of majors shows ' + few);
    for (const id of ['majors', 'degrees', 'status']) { await page.click(`#${id} [data-view=pie]`); say(await page.isVisible(`#${id} .pie`) && !await page.isVisible(`#${id} .bar`), `no pie in ${id}`); }
    const col = await page.locator('.cols a').nth(20).boundingBox(); await page.mouse.move(col.x + col.width / 2, col.y + col.height / 2); await page.mouse.move(col.x + col.width / 2, col.y + col.height / 2 + 2);
    if (col.y > 0 && col.y + col.height < h) say(/people|person/.test(await page.textContent('#tip')) && await page.isVisible('#tip'), 'no label next to the pointer');
    say(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the charts scroll sideways');
    await page.close();
  }
  await browser.close();
  console.log(name + ' done');
}
server.close();
console.log(`${sites.length} sites, ${without.length} without a picture. Sizes in KB: ${JSON.stringify(size)}`);
for (const c of without) console.log('no picture: ' + c[1]);
if (bad.length) { console.log('\nNOT OK\n' + bad.join('\n')); process.exit(1); }
console.log('ALL OK');
