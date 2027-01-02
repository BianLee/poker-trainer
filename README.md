# bianlee.github.io

The site at https://bianlee.github.io/. Its two main projects:

| | What it is | Code |
| --- | --- | --- |
| [KnowMy50](https://bianlee.github.io/knowmy50/) | A free US geography and sports game, on the web and [on iPhone](https://apps.apple.com/us/app/knowmy50-us-geography-games/id6853277859) | `fifty-fast/`, `knowmy50/`, `fifty-fast-ios/`, `backend/` |
| [UC Davis personal websites](https://bianlee.github.io/ucdavis/) | A directory of more than 2,000 student and alumni websites, updated every week | `ucdavis/` |

## KnowMy50

Quick games about the 50 states, with no ads and no account needed.

- **Daily game:** everyone gets the same questions each day, and faster answers earn more points.
- **Practice:** states, capitals, flags, shapes, skylines, cities, national parks, airport and area codes, interstates, college mascots, pro teams and trivia.
- **Learn:** one fact at a time on the map, with no clock.
- **Places you've been:** a map of the states, cities and airports you have visited.
- **Challenges:** send a friend a link with the same questions and your score to beat.
- **Accounts:** optional. They save progress across devices and add you to the leaderboard.

The game is plain HTML, CSS and JavaScript, and works offline after the first visit. Accounts run on Supabase. Logos and screenshots are on the [press page](https://bianlee.github.io/knowmy50/press/).

### Where things are

- `fifty-fast/` is the game itself, described below.
- `knowmy50/` is the address people visit, with a page for each mode.
- `fifty-fast-ios/` wraps the same game as an iPhone app. [Its README](fifty-fast-ios/README.md) says how to build it.
- `backend/` holds accounts, saved progress and the leaderboard. [Its README](backend/README.md) has the details.

### After a change

1. If questions, cities, states, parks or teams changed, run `node knowmy50/pages.mjs`.
2. Run `node fifty-fast/version.mjs`, so returning players get the new files.
3. Run `node fifty-fast/check-style.mjs`. It has to say that sizes match and versions are up to date.

### Inside `fifty-fast/`

- The game was first called Fifty Fast. The folder, the `fifty-fast-` names in browser storage and `FiftyFastApp` keep the old name, because renaming them would lose players' progress and break installed copies.
- Players see it at `/knowmy50/`. `version.mjs` makes that page, `../knowmy50/index.html`, from `index.html`, and it loads copies of the code from `packed/`, so never edit either. The other files stay in this folder, which the `<base>` tag says. `/fifty-fast/` still opens the game, and then shows the new address.
- Every mode and tab has its own address, such as `/knowmy50/state-capitals-quiz/`. `ADDRESS` in `app.js` changes the address bar during play, and a real page with Play, the rules and the answers is at each, for search engines and links.
- The About section in `index.html` describes the game for new players, search engines and AI assistants. Keep it true when modes change.
- Those pages are made from the game's data: after changing the data or their words, run `node knowmy50/pages.mjs` and then `version.mjs`. It also makes `sitemap.xml`. A new mode needs a line in `ADDRESS` and an entry in `PAGES` there. Three are written by hand: the daily, college mascot and "for adults" pages. `#play=` and a mode's name opens the game at that mode, and `#open=learn` a tab.
- `data.js` holds the questions, lists, schools and teams.
- `colleges.js` holds the other NCAA schools.
- `game.js` holds the rules, scoring and screens.
- `challenge.js` reads and writes challenge links, which hold the questions and the score to beat.
- `maptap.js` and `maptap.css` run Find it on the map, where the player taps the state asked for.
- `pin.js` and `pin.css` run Pin the city, where the player taps where a city is and closer taps earn more. Its cities come from `populations.txt`.
- `mystery.txt` holds the written clues for Mystery state, with their sources, and `mystery.js` makes the rest and runs that round and State outlines.
- `outlines.js` holds each state's shape on its own, from the same data as `map.js`.
- `zoom.js` and `zoom.css` zoom the maps that players tap: pinch, drag, wheel, and the + and − buttons.
- `learn.js` holds the Learn cards, and `learn-map.js` the rivers, roads and places drawn on them, from Natural Earth.
- `flags/` holds the state flags, `photos/` the photos (`sky-` for city skylines, `state-` for one place in each state, the rest for Learn cards). `pictures.js` holds their credits and the list of skylines, and `photos.css` lays out the two photo rounds.
- `story.js` draws the player's map as a picture for an Instagram story and shares or saves it.
- `places.js` and `places.css` run Places you've been, the player's own log of states, cities and airports. `places.txt` holds the cities (from GeoNames, CC BY 4.0) and airports (from OurAirports) to choose from.
- `map.js` holds the state shapes, from US Census Bureau data via us-atlas.
- `account.js` and `account.css` run the optional sign-in, `progress.js` puts progress from two devices together, and `privacy.html` says what is kept. `cloud-config.js` turns it on, and `cloud.js` is Supabase's library, built in `backend/`.
- `sw.js` saves the game for offline play. It reads the files to save from the `<script>` and `<link>` tags in `index.html`, so there is no list to update.
- `app.js` and `phone.css` handle the home screen, the phone keyboard and small screens. `manifest.webmanifest` and `icons/` describe the installed app.
- `fonts/` holds Overpass, under the SIL Open Font License.

## UC Davis personal websites

A directory of personal websites by UC Davis students and alumni. Visitors can search it, filter by student or alumni, major and class year, or open a random site. There is also a page of [charts](https://bianlee.github.io/ucdavis/data/) and one on [how it was built](https://bianlee.github.io/ucdavis/engineering/).

It is a static page with no server or database. Every Monday a GitHub Action, `.github/workflows/ucdavis.yml`:

1. Finds sites from public GitHub, ORCID, DBLP and Bluesky profiles, links on listed sites, and the lists kept by hand.
2. Opens each address and lists it only if its owner says they study or studied at UC Davis. Sites that ask not to be indexed are left out.
3. Takes a picture of each new site.
4. Tests the page in Chrome, Firefox and Safari's engine. If something breaks, the old page stays up.

### Add, change or remove a site

[Open an issue](https://github.com/BianLee/bianlee.github.io/issues/new) with the website and what to change, or [ask on Discord](https://discord.com/invite/hMUU5tzVWH).

To do it in the code, edit `ucdavis/own.json`. Pushing it to `main` runs the finder again.

- `add`: sites that are always listed.
- `look`: addresses to check like any other.
- `hide`: sites that are never listed.

### Inside `ucdavis/`

- `find.mjs` finds and checks the sites and writes `sites.json`. `tags.mjs` reads the major, degree and class year from each site.
- `people.json` holds people who list UC Davis in public registers such as ORCID and Wikidata, and other finds checked by hand.
- `shots.mjs` takes the pictures in `shots/`, and `shots.json` has the day each was taken.
- `page.mjs` makes `index.html`, `cards.json`, `all.html`, `engineering/` and, with `data.mjs`, `data/`. Don't edit those by hand. Change the script, then run `node ucdavis/page.mjs`.
- `list.js` runs the search and filters, and `style.css` holds the look.
- `check.mjs` tests the page and stops it from getting too heavy.

## The rest of the site

- `index.html` is the homepage, a grid of small cards. To add a page, copy one `<li>` and give it a square icon.
- `fonts/` holds Figtree, the homepage's font, under the SIL Open Font License.
- `count.js` counts visits to the homepage and the UC Davis pages with GoatCounter.
- `robots.txt` and `sitemap.xml` tell search engines which pages there are. `knowmy50/pages.mjs` makes `sitemap.xml`.
- `poker-trainer/` teaches Texas Hold'em: https://bianlee.github.io/poker-trainer/
  - `index.html` is the page.
  - `engine.js` holds the poker rules, charts, bots and the coach's maths.
  - `icon.svg` is its icon. The homepage does not list this page.

## Run it locally

Run `python3 -m http.server` in this folder, then open http://localhost:8000. There is nothing to install. The pages that scripts make are already in the repository.
