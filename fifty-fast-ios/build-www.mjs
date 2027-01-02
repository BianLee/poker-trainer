// Copies the web game into www/ and adds the parts only the app has. The game itself is never edited here,
// so every change to ../fifty-fast reaches the app the next time this runs.
import {cpSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {build, transformSync} from 'esbuild';

const here = p => fileURLToPath(new URL(p, import.meta.url));
rmSync(here('www'), {recursive: true, force: true});
cpSync(here('../fifty-fast'), here('www'), {recursive: true});
for (const f of ['sw.js', 'manifest.webmanifest', 'check-style.mjs', 'version.mjs', 'numbers.html', 'numbers.js', 'posthog.js']) rmSync(here('www/' + f));   // the app is already offline and already installed, the next two are tools, two are a page for the website's owner, and the last is analytics, which the app doesn't have
// What version.mjs makes cards.js, cards-more.js and trips.txt from, which the page doesn't load, and the visit counts, which are only for the website.
const COUNTS = ['visits.js', 'count.js'];
for (const f of ['learn.js', 'learn-map.js', 'pictures.js', 'drives.txt', 'mystery.txt', ...COUNTS]) rmSync(here('www/' + f));
rmSync(here('www/shots'), {recursive: true, force: true});   // shown by Android when it installs the website
rmSync(here('www/packed'), {recursive: true, force: true});   // the website's copies without notes; this packs the code itself
for (const f of readdirSync(here('www/photos'))) if (f.endsWith('.webp')) rmSync(here('www/photos/' + f));   // for browsers without AVIF; iOS 16, which the app needs, has it
// Accounts are off in the app until native.js sets FiftyFastApp.accounts, and only they need Supabase's library.
if (!/\baccounts\s*[:=]\s*true/.test(readFileSync(here('src/native.js'), 'utf8'))) rmSync(here('www/cloud.js'));
// Comments and spacing go. Names shared between the files stay, since each file is packed on its own.
for (const f of readdirSync(here('www')).filter(f => /\.(js|css)$/.test(f) && f !== 'cloud.js')) {
  const {code} = transformSync(readFileSync(here('www/' + f), 'utf8'), {loader: f.split('.').pop(), minify: true, target: 'safari16', legalComments: 'none', charset: 'utf8'});
  writeFileSync(here('www/' + f), code);
}

await build({entryPoints: [here('src/native.js')], outfile: here('www/native.js'), bundle: true, minify: true, format: 'iife', target: 'safari16'});
cpSync(here('src/native.css'), here('www/native.css'));
writeFileSync(here('www/motion.js'), transformSync(readFileSync(here('src/motion.js'), 'utf8'), {loader: 'js', minify: true, target: 'safari16', charset: 'utf8'}).code);

// native.js goes before the game's own scripts, because the game looks for FiftyFastApp as it runs.
let html = readFileSync(here('www/index.html'), 'utf8');
const swap = (from, to) => { if (!html.includes(from)) throw new Error('index.html no longer has ' + from); html = html.replace(from, () => to); };
swap('<base href="/fifty-fast/">', '');   // in the app the game is at the top
swap('<link rel="manifest" href="manifest.webmanifest">', '');
for (const f of COUNTS) swap(html.match(new RegExp(`<link rel="soon" href="${f}[^>]*>\n?`))?.[0] ?? f, '');
swap('</head>', '<link rel="stylesheet" href="native.css"></head>');
swap('<script fetchpriority="low" src="data.js', '<script src="native.js"></script><script fetchpriority="low" src="data.js');   // map.js and start.js are in the head, before there is a page for native.js to use
swap('</body>', '<script src="motion.js"></script></body>');
// A page in an app never zooms, by a pinch, a double tap or a tap into a text box. Capacitor only stops a pinch once it has begun,
// which left the page a little too large with no way back. The maps zoom by themselves (zoom.js).
swap('initial-scale=1,', 'initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no,');
const badge = html.match(/<a id="app-store".*?<\/a>/);   // the website's link to this very app
if (!badge) throw new Error('index.html no longer has the App Store badge');
swap(badge[0], '');   // its picture stays, for the story picture (story.js)
writeFileSync(here('www/index.html'), html);
