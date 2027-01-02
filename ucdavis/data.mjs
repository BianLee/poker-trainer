/* Makes data/index.html: who is in the directory, in charts. page.mjs calls it, so the numbers are new after every run.
   The charts are plain HTML and work without the script, which only adds the pie view, the small labels and "show all". */
import {readFileSync} from 'node:fs';
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const TOP = 15, SLICES = 7, FROM = 2000;

export function dataPage(sites, {esc, num, DARK, COUNTER, DISCORD}) {
  const tally = f => { const n = new Map(); for (const s of sites) for (const x of [f(s)].flat()) if (x) n.set(x, (n.get(x) || 0) + 1); return n; };
  const known = f => sites.filter(s => [f(s)].flat().filter(Boolean).length).length;
  const share = (n, all) => { const p = n / all * 100; return p < 1 ? 'less than 1%' : Math.round(p) + '%'; };
  const people = n => `${num(n)} ${n === 1 ? 'person' : 'people'}`;

  /* A pie of parts ({c: color, n, t: label}), clockwise from the top. */
  const pie = (parts, all) => {
    let from = 0;
    const at = t => `${(100 + 98 * Math.sin(t)).toFixed(2)} ${(100 - 98 * Math.cos(t)).toFixed(2)}`;
    return `<svg class="pie" viewBox="0 0 200 200" role="img" aria-label="${parts.map(p => `${p.t} ${share(p.n, all)}`).join(', ')}">${parts.map(p => { const a = from * 2 * Math.PI, b = (from += p.n / all) * 2 * Math.PI; return `<path class="${p.c}" d="M100 100L${at(a)}A98 98 0 ${b - a > Math.PI ? 1 : 0} 1 ${at(b)}Z" data-n="${people(p.n)}" data-t="${p.t}, ${share(p.n, all)}"/>`; }).join('')}</svg>`;
  };
  const VIEW = '<button type="button" data-view="bars" aria-pressed="true">Bar chart</button> <button type="button" data-view="pie" aria-pressed="false">Pie chart</button>';

  /* Majors, from the fewest people to the most. */
  const majors = [...tally(s => s.fields)].sort((a, b) => a[1] - b[1] || b[0].localeCompare(a[0])), withMajor = known(s => s.fields), best = majors.at(-1), next = majors.slice(-4, -1).reverse().map(x => x[0]);
  const rows = majors.map(([f, n], i) => `<li${i < majors.length - TOP ? ' class="rest"' : ''}><a href="../?field=${esc(encodeURIComponent(f))}" data-n="${people(n)}" data-t="${esc(f)}, ${share(n, withMajor)}"><span class="name">${esc(f)}</span><span class="track"><span class="bar" style="width:${(n / best[1] * 100).toFixed(2)}%"></span><span class="n">${num(n)}</span></span></a></li>`).join('\n');

  /* More slices than these can't be told apart, so the pie puts the smaller majors together. */
  const named = majors.reduce((n, m) => n + m[1], 0), large = majors.slice(-SLICES).reverse(), rest = named - large.reduce((n, m) => n + m[1], 0);
  const slices = [...large.map(([f, n], i) => ({t: esc(f), n, c: 'm' + i, to: `../?field=${esc(encodeURIComponent(f))}`})), {t: `${majors.length - SLICES} other majors`, n: rest, c: 'other'}];
  const key = slices.map(p => `<li><${p.to ? `a href="${p.to}"` : 'span'}><i class="key ${p.c}"></i>${p.t} <small>${share(p.n, named)}</small></${p.to ? 'a' : 'span'}></li>`).join('\n');

  /* Class years, one column each. The few people from before 2000 are in the table. */
  const years = [...tally(s => s.year)].sort((a, b) => a[0] - b[0]), year = new Map(years), withYear = known(s => s.year), early = years.filter(y => y[0] < FROM).reduce((n, y) => n + y[1], 0), last = years.at(-1)[0];
  const span = Array.from({length: last - FROM + 1}, (_, i) => FROM + i), most = years.reduce((a, b) => b[1] > a[1] ? b : a), step = [5, 10, 20, 25, 50, 100, 200, 500].find(x => most[1] / x <= 5), top = Math.ceil(most[1] * 1.06 / step) * step;
  const grid = Array.from({length: top / step + 1}, (_, i) => `<span class="line" style="bottom:${i * step / top * 100}%"><i>${i * step}</i></span>`).join('');
  const cols = span.map(y => { const n = year.get(y) || 0; return `<a${n ? ` href="../?year=${y}"` : ''} data-n="${people(n)}" data-t="Class of ${y}" aria-label="Class of ${y}: ${people(n)}"><span class="col" style="height:${(n / top * 100).toFixed(2)}%">${y === most[0] ? `<b>${n}</b>` : ''}</span>${y % 5 ? '' : `<span class="x">${y}</span>`}</a>`; }).join('');

  /* Two groups, as bars or as a pie. Each group keeps its color in both. */
  const say = {Graduate: 'did or are doing a graduate degree at UC Davis', Undergraduate: 'did or are doing an undergraduate degree at UC Davis', Alumni: 'are alumni', Student: 'are students now'};
  const pair = (k, id, title, names) => {
    const n = tally(s => s[k]), all = known(s => s[k]), parts = names.map(([v, label], i) => ({v, label, c: 'g' + i, n: n.get(v) || 0})).sort((a, b) => a.n - b.n), big = parts.at(-1);
    return `<section class="pair" id="${id}">
<h2>${title}</h2>
<p>Of the ${num(all)} people where this is known, ${share(big.n, all)} ${say[big.v]}. For the other ${num(sites.length - all)}, it isn’t clear from their site.</p>
<p class="view" role="group" aria-label="Chart type" hidden>${VIEW}</p>
${pie(parts.map(p => ({...p, t: p.label})), all)}
<ol class="rows">
${parts.map(p => `<li><a href="../?${k}=${p.v}" data-n="${people(p.n)}" data-t="${p.label}, ${share(p.n, all)}"><span class="name"><i class="key ${p.c}"></i>${p.label}</span><span class="track"><span class="bar ${p.c}" style="width:${(p.n / big.n * 100).toFixed(2)}%"></span><span class="n"><span class="count">${num(p.n)} </span><small>${share(p.n, all)}</small></span></span></a></li>`).join('\n')}
</ol>
</section>`;
  };

  return `<!DOCTYPE html>
<!-- Made by ucdavis/data.mjs. Change that file, not this one. -->
<html lang="en">
<head>
<meta charset="utf-8">
<title>UC Davis personal websites in numbers: majors, class years, degrees</title>
<meta name="description" content="Charts of the ${num(sites.length)} UC Davis students and alumni in the directory: most common majors, people per class year, undergraduate and graduate, students and alumni.">
<link rel="canonical" href="https://bianlee.github.io/ucdavis/data/">
<meta property="og:title" content="The UC Davis directory in numbers">
<meta property="og:image" content="https://bianlee.github.io/ucdavis/share.jpg">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="../icon.svg">
<style>${(read('engineering.css') + read('data.css')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n+/g, '').trim()}</style>
<script>${DARK}document.documentElement.classList.add('js')</script>
</head>
<body>
<article>
<p class="by"><a href="../">UC Davis personal websites</a></p>
<h1>The directory in numbers</h1>
<p class="by">Updated every week</p>
<p>These charts show who is in the directory: ${num(sites.length)} UC Davis students and alumni with a personal website. They don’t show UC Davis as a whole. People who build websites, and people who are on GitHub, are much easier to find. Click a bar to see the people in it.</p>

<section id="majors">
<h2>Majors</h2>
<p>${esc(best[0])} is the most common, with ${people(best[1])}, or ${share(best[1], withMajor)} of the ${num(withMajor)} whose major is known. After it come ${next.slice(0, -1).map(esc).join(', ')} and ${esc(next.at(-1))}. Someone with two majors counts in both.</p>
<p class="view" role="group" aria-label="Chart type" hidden>${VIEW}</p>
${pie(slices, named)}
<ol class="legend">
${key}
</ol>
<p class="note">In the pie, someone with two majors counts twice, so the shares are a little smaller than in the text above.</p>
<ol class="rows">
${rows}
</ol>
<p class="view" hidden><button type="button" id="all" aria-expanded="false">Show all ${majors.length} majors</button></p>
</section>

<section id="years">
<h2>Class years</h2>
<p>The class of ${most[0]} is the largest, with ${people(most[1])}. A class year is known for ${num(withYear)} people. The chart starts in ${FROM}, and ${people(early)} finished before that, the first in ${years[0][0]}.</p>
<div class="chart"><div class="grid" aria-hidden="true">${grid}</div><div class="cols">${cols}</div></div>
<details><summary>All years as a table</summary>
<table><thead><tr><th scope="col">Class of</th><th scope="col">People</th></tr></thead><tbody>${years.map(([y, n]) => `<tr><td>${y}</td><td>${n}</td></tr>`).join('')}</tbody></table>
</details>
</section>

${pair('level', 'degrees', 'Undergraduate and graduate', [['Graduate', 'Graduate'], ['Undergraduate', 'Undergraduate']])}

${pair('status', 'status', 'Students and alumni', [['Alumni', 'Alumni'], ['Student', 'Students']])}

<p class="end">Majors, degrees and years are read from each person’s own site, so some may be missing or wrong. <a href="../engineering/">How this site was built</a>. For questions, <a href="${DISCORD}" target="_blank" rel="noopener">ask on Discord</a>.</p>
</article>
<p id="tip" aria-hidden="true" hidden><b></b><span></span></p>
<script>${read('data.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n+/g, '\n').trim()}</script>
${COUNTER}
</body>
</html>
`;
}
