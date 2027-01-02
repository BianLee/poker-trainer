/* Makes index.html, the directory people see, from sites.json and the pictures in shots/. Run: node ucdavis/page.mjs
   The look is in style.css and the filters are in list.js. The page itself only holds the first cards, so it opens fast. The
   other cards are in cards.json, which list.js reads right after the start. all.html is a plain list of everyone, for search
   engines and for people without scripts. */
import {dataPage} from './data.mjs';
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {shotOf} from './shots.mjs';

const here = new URL('./', import.meta.url), read = f => readFileSync(new URL(f, here), 'utf8');
const sites = JSON.parse(read('sites.json'));
let taken = {}; try { taken = JSON.parse(read('shots.json')); } catch {}
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const shown = u => { const x = new URL(u); return (x.hostname.replace(/^www\./, '') + decodeURI(x.pathname).replace(/\/(index\.html?)?$/, '')); };
const issue = (title, body) => esc(`https://github.com/BianLee/bianlee.github.io/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`);
const ADD = issue('Add my site to the UC Davis list', 'My name:\nMy website:\nStudent or alumni:\nUndergraduate or graduate:\nMajor or field:\nClass of:\n');
const FIX = issue('Change my card on the UC Davis list', 'My website:\nWhat to change (student or alumni, undergraduate or graduate, major, class year, picture):\n');
/* For support and for reaching Bian. */
const DISCORD = 'https://discord.com/invite/hMUU5tzVWH';
const REMOVE = issue('Take my site off the UC Davis list', 'The website to take off:\n');
/* Files that change get a new address, so nobody keeps an old copy. */
const v = f => f + '?v=' + createHash('sha1').update(readFileSync(new URL(f, here))).digest('hex').slice(0, 8);

/* Bian made the list and comes first. */
const first = sites.findIndex(s => s.url === 'https://bianlee.me/');
if (first > 0) sites.unshift(...sites.splice(first, 1));

const FIRST = 24;
const picture = s => { const f = shotOf(s.url); return existsSync(new URL('shots/' + f, here)) ? `shots/${f}?v=${(taken[f] || '').replace(/-/g, '')}` : ''; };
const hue = s => parseInt(createHash('sha1').update(s).digest('hex').slice(0, 4), 16) % 5;
const initials = n => n.split(/\s+/).filter(Boolean).map(w => [...w][0]).slice(0, 2).join('').toUpperCase();
const count = f => { const n = new Map(); for (const s of sites) for (const x of [f(s)].flat()) if (x) n.set(x, (n.get(x) || 0) + 1); return n; };
const fields = [...count(s => s.fields)].sort((a, b) => a[0].localeCompare(b[0])), years = [...count(s => s.year)].sort((a, b) => b[0] - a[0]);
/* The style goes in the page itself, so a phone doesn't wait for one more file. */
const css = read('style.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n+/g, '').trim();
const num = n => n.toLocaleString('en'), COUNT = num(sites.length);
const ABOUT = `${COUNT} personal websites by UC Davis students and alumni. Search them, or filter by major, class year, and student or alumni.`;

/* One plain line under the name, such as: Alumni, Computer Science, ’24. Each word filters the list. list.js makes the same. */
const tag = (k, value, text, label) => `<a class="tag" href="?${k}=${esc(encodeURIComponent(value))}" data-k="${k}" data-v="${esc(value)}"${label ? ` aria-label="${label}"` : ''}>${esc(text)}</a>`;
const card = (s, i) => {
  const pic = picture(s), tags = [s.status && tag('status', s.status, s.status), !s.status && s.level && tag('level', s.level, s.level), ...(s.fields || []).map(f => tag('field', f, f)), s.year && tag('year', s.year, '’' + String(s.year).slice(2), 'Class of ' + s.year)].filter(Boolean);
  return `<li>
<div class="pic">${pic ? `<img src="${pic}" alt="" width="560" height="350"${i ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async">` : `<span class="none c${hue(s.url)}" aria-hidden="true">${esc(initials(s.name))}</span>`}</div>
<h2 dir="auto"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a></h2>${tags.length ? `
<div class="tags">${tags.join(', ').replace(', <a class="tag" href="?year', ',&nbsp;<a class="tag" href="?year')}</div>` : ''}
<p class="at">${esc(shown(s.url))}</p>${s.about ? `
<p class="say" dir="auto">${esc(s.about)}</p>` : ''}
</li>`;
};
/* A small file is an almost empty picture, which says little in the moving wall. */
const wall = sites.filter(s => picture(s) && s.about && s.status && statSync(new URL('shots/' + shotOf(s.url), here)).size > 14e3).filter((s, i, a) => i % Math.max(1, Math.floor(a.length / 12)) === 0).slice(0, 12);
/* One line per site. list.js makes the same cards from it. */
const names = fields.map(f => f[0]);
writeFileSync(new URL('cards.json', here), JSON.stringify({fields: names, sites: sites.map(s => [s.name, s.url, decodeURI(new URL(s.url).pathname) === new URL(s.url).pathname && shown(s.url) === shown(s.url).replace(/%/g, '') && shown(s.url) === s.url.replace(/^https?:\/\/(?:www\.)?/, '').replace(/\/(index\.html?)?$/, '') ? 0 : shown(s.url), s.about || 0, s.status ? s.status[0] : 0, s.level ? s.level[0] : 0, (s.fields || []).map(f => names.indexOf(f)), s.year || 0, picture(s) ? picture(s).replace('shots/', '').replace('.webp?v=', '.') : hue(s.url)])}).replace(/\],\[(?=")/g, '],\n['));
/* Dark mode is off until someone presses the button; then the device remembers the choice. */
const DARK = `try{if(localStorage.ucdTheme==='dark')document.documentElement.classList.add('dark')}catch(e){}`;
/* Counts visits at bianlee.goatcounter.com, without cookies. count.js is GoatCounter's own script. */
const COUNTER = '<script data-goatcounter="https://bianlee.goatcounter.com/count" async src="/count.js"></script>';
const choice = (k, label, options) => `<div class="pick" role="group" aria-label="${label}">${options.map(([x, t]) => `<button type="button" data-k="${k}" data-v="${x}" aria-pressed="${!x}">${t}</button>`).join('')}</div>`;

writeFileSync(new URL('index.html', here), `<!DOCTYPE html>
<!-- Made by ucdavis/page.mjs. Change that file, not this one. -->
<html lang="en">
<head>
<meta charset="utf-8">
<title>UC Davis personal websites: students and alumni</title>
<meta name="description" content="${ABOUT}">
<link rel="canonical" href="https://bianlee.github.io/ucdavis/">
<meta property="og:title" content="UC Davis personal websites">
<meta property="og:description" content="${ABOUT}">
<meta property="og:url" content="https://bianlee.github.io/ucdavis/">
<meta property="og:type" content="website">
<meta property="og:image" content="https://bianlee.github.io/ucdavis/share.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#022851">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="icon.svg">
<link rel="preload" href="fonts/bricolage.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/figtree.woff2" as="font" type="font/woff2" crossorigin>
${''/* An iPhone zooms in on a field with small text unless the page names a largest zoom. Zooming with two fingers still works there. */}<style>${css}</style>
<link rel="preload" href="${v('cards.json')}" as="fetch" type="application/json" fetchpriority="low" crossorigin>
<script src="${v('list.js')}" defer></script>
<script>${DARK}document.documentElement.classList.add('js');try{if(localStorage.ucdTop==='hidden')document.documentElement.classList.add('slim')}catch(e){}if(/iPhone|iPad|iPod/.test(navigator.userAgent))document.querySelector('meta[name=viewport]').content+=',maximum-scale=1'</script>
</head>
<body>
<header>
<div class="bar"><strong>UC Davis personal websites</strong><button type="button" id="fold" aria-expanded="true" aria-controls="top"><span>Hide top</span><svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="M1 7l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg></button></div>
<div id="top">
<img class="mark" src="seal.webp" alt="" width="480" height="494" decoding="async">
<div class="in">
<h1>The personal websites of UC Davis</h1>
<p>Directory of ${COUNT} student and alumni portfolios. Updated every week. <a href="data/">See the data</a>. Questions? <a href="${DISCORD}" target="_blank" rel="noopener">Ask on Discord</a>.</p>
<div class="do"><button type="button" id="any" class="gold">Open a random site</button><a class="line" href="${ADD}" target="_blank" rel="noopener">Add yours</a></div>
</div>
${wall.length > 8 ? `<div class="wall" aria-hidden="true">${[0, 1, 2].map(c => { const col = wall.filter((_, i) => i % 3 === c).map(s => `<img src="${picture(s)}" alt="" width="560" height="350" loading="lazy" decoding="async">`).join(''); return `<div>${col}${col}</div>`; }).join('')}</div>` : ''}
</div>
</header>
<main>
<form id="tools" role="search">
<input id="find" type="search" placeholder="Search a name, site or topic" aria-label="Search" autocomplete="off">
<button type="button" id="filters" aria-expanded="false" aria-controls="more">Filters</button>
<div id="more">
${choice('status', 'Student or alumni', [['', 'Everyone'], ['Student', 'Students'], ['Alumni', 'Alumni']])}
${choice('level', 'Degree at UC Davis', [['', 'Any degree'], ['Undergraduate', 'Undergraduate'], ['Graduate', 'Graduate']])}
<select id="field" aria-label="Major or field"><option value="">All majors</option>${fields.map(([f, n]) => `<option value="${esc(f)}">${esc(f)} (${n})</option>`).join('')}</select>
<select id="year" aria-label="Class year"><option value="">All class years</option>${years.map(([y, n]) => `<option value="${y}">Class of ${y} (${n})</option>`).join('')}</select>
</div>
<button type="button" id="theme" aria-label="Dark mode" aria-pressed="false" title="Dark mode"><svg class="moon" viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><svg class="sun" viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
</form>
<p id="state"><span id="count" role="status" tabindex="-1">${COUNT} sites</span> <button type="button" id="clear" hidden>Clear filters</button> <select id="sort" aria-label="Order"><option value="">A to Z</option><option value="new">Newest class first</option><option value="old">Oldest class first</option><option value="mix">Shuffled</option></select></p>
<ul id="list" data-n="${sites.length}" data-src="${v('cards.json')}">
${sites.slice(0, FIRST).map(card).join('\n')}
</ul>
<noscript><p><a href="all.html">See everyone as a plain list</a></p></noscript>
<p id="none" hidden>No site matches all of that. Try taking a filter off.</p>
</main>
<footer>
<div class="in">
<p>These are UC Davis students and alumni, found from public pages. Majors and years are added automatically, so some may be missing or wrong.</p>
<p>Is this you? <a href="${FIX}" target="_blank" rel="noopener">Correct your card</a> or <a href="${REMOVE}" target="_blank" rel="noopener">ask to be taken off</a>. <a href="all.html">Everyone as a plain list</a></p>
<p>Questions or ideas? <a href="${DISCORD}" target="_blank" rel="noopener">Ask on Discord</a>. <a href="data/">The directory in numbers</a>. <a href="engineering/">How this site was built</a></p>
<p>Not run by or connected to UC Davis. Made by <a href="https://bianlee.me/" target="_blank" rel="noopener">Bian Lee</a>. <a href="../" target="_blank" rel="noopener">More from Bian</a></p>
</div>
</footer>
${COUNTER}
</body>
</html>
`);
/* Everyone in plain text. */
const line = s => `<li><a href="${esc(s.url)}">${esc(s.name)}</a> <small>${esc([s.status, s.level, ...(s.fields || []), s.year && 'Class of ' + s.year].filter(Boolean).join(', '))}</small>${s.about ? ` ${esc(s.about)}` : ''}</li>`;
writeFileSync(new URL('all.html', here), `<!DOCTYPE html>
<!-- Made by ucdavis/page.mjs. Change that file, not this one. -->
<html lang="en">
<head>
<meta charset="utf-8">
<title>All UC Davis personal websites, as a plain list</title>
<meta name="description" content="A plain list of ${COUNT} personal websites by UC Davis students and alumni.">
<link rel="canonical" href="https://bianlee.github.io/ucdavis/all.html">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="icon.svg">
<style>@font-face{font-family:Figtree;src:url(fonts/figtree.woff2) format("woff2");font-weight:400 500;font-display:swap}body{max-width:46em;margin:0 auto;padding:24px 16px 64px;color:#10233b;font:400 15px/1.5 Figtree,"Segoe UI",sans-serif}h1{font-size:26px;font-weight:500}ol{padding-left:3em}li{margin:0 0 10px}a{color:#1f5c99}.dark{color-scheme:dark;background:#000}.dark body{color:#d3deea}.dark a{color:#86b8ec}small{color:#52647a}.dark small{color:#a3b4c8}</style>
<script>${DARK}</script>
</head>
<body>
<h1>UC Davis personal websites</h1>
<p>${COUNT} sites by students and alumni. <a href="./">See them with pictures and filters</a>.</p>
<ol>
${sites.map(line).join('\n')}
</ol>
${COUNTER}
</body>
</html>
`);
mkdirSync(new URL('data/', here), {recursive: true});
writeFileSync(new URL('data/index.html', here), dataPage(sites, {esc, num, DARK, COUNTER, DISCORD}));
/* How it works, in short. The numbers that change are filled in here. */
const PICTURES = sites.filter(picture).length, CODE = 'https://github.com/BianLee/bianlee.github.io/tree/main/ucdavis';
mkdirSync(new URL('engineering/', here), {recursive: true});
writeFileSync(new URL('engineering/index.html', here), `<!DOCTYPE html>
<!-- Made by ucdavis/page.mjs. Change that file, not this one. -->
<html lang="en">
<head>
<meta charset="utf-8">
<title>How the UC Davis personal websites directory was built</title>
<meta name="description" content="How a static page finds, checks and shows ${COUNT} personal websites by UC Davis students and alumni, and updates itself every week.">
<link rel="canonical" href="https://bianlee.github.io/ucdavis/engineering/">
<meta property="og:title" content="How the UC Davis directory was built">
<meta property="og:image" content="https://bianlee.github.io/ucdavis/share.jpg">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="../icon.svg">
<style>${read('engineering.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n+/g, '').trim()}</style>
<script>${DARK}</script>
</head>
<body>
<article>
<p class="by"><a href="../">UC Davis personal websites</a></p>
<h1>How this site was built</h1>
<p class="by">January 2027</p>
<p>This directory is a static page that updates itself every Monday. There is no server and no database, only a few Node scripts that run on GitHub Actions and a page served by GitHub Pages.</p>
<h2>Finding the sites</h2>
<p>Each week a script collects about 10,000 addresses that could be someone’s personal website. Most come from GitHub: profiles, class projects, teammates, clubs, and website code that mentions UC Davis. Others come from public ORCID, DBLP and Bluesky profiles, and from links on sites that are already listed. People can also <a href="${ADD}" target="_blank" rel="noopener">add their own</a>.</p>
<h2>Checking them</h2>
<p>The script opens every address. A site stays if its owner says they study or studied at UC Davis. Staff pages, labs, companies and sites that ask not to be indexed are left out. Major, degree and class year are read from the site’s own words, and when they’re unclear they’re left out.</p>
<h2>Searching with Exa</h2>
<p>Exa MCP helped find more. Exa is a search engine made for AI, and MCP is the standard way to connect to it. It isn’t part of the Monday script. A search such as “personal site, UC Davis, ecology PhD” returns up to 100 results, and the real students and alumni among them go into a list that the script opens like any other address. About 90 searches gave 676 new addresses, and about 560 of them made the list.</p>
<h2>Publishing</h2>
<p>Chrome takes a picture of each new site, about 12 KB each and ${num(PICTURES)} so far. Then the new page is tested in Chrome, Firefox and Safari’s engine. If something breaks, the old page stays up.</p>
<h2>Keeping it fast</h2>
<p>The page itself holds only the first ${FIRST} cards. The rest come in one file of about ${Math.round(gzipSync(readFileSync(new URL('cards.json', here))).length / 1024)} KB, only the cards near your screen are drawn, and pictures load as you scroll. Search and filters run on your device. There is no framework. Visits are counted with GoatCounter, without cookies.</p>
<p>The code is <a href="${CODE}" target="_blank" rel="noopener">on GitHub</a>. For questions, <a href="${DISCORD}" target="_blank" rel="noopener">ask on Discord</a>.</p>
</article>
${COUNTER}
</body>
</html>
`);
console.log(`${sites.length} sites on the page, ${sites.filter(picture).length} with a picture`);
