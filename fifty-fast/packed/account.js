(() => {
const config = window.KnowMy50Cloud, app = window.FiftyFastApp;
if (!config || app && !app.accounts) { document.getElementById('login').hidden = true; return; }
const $ = id => document.getElementById(id), PRE = 'fifty-fast-', SESSION = 'knowmy50-session', DEVICES = 20, STALE = 2 * 60e3, HOLD = 5 * 60e3;
const get = k => { try { return JSON.parse(localStorage.getItem(PRE + k)); } catch { return null; } };
const put = (k, v) => v == null ? localStorage.removeItem(PRE + k) : localStorage.setItem(PRE + k, JSON.stringify(v));
const name = () => crypto.getRandomValues(new Uint32Array(2)).join('-');
const progress = () => Object.fromEntries(Progress.KEYS.map(k => [k, get(k)]).filter(([, v]) => v != null));
const playing = () => document.body.classList.contains('play');
const active = () => { const a = get('account'); return a && !a.out ? a : null; };
const alone = job => navigator.locks ? navigator.locks.request('fifty-fast-account', job) : job();
/* ---------- Supabase ---------- */
let loading = null, db, email = '';
const connect = () => loading ??= import(new URL('cloud.js', document.baseURI)).then(({createClient}) => {
db = createClient(config.url, config.key, {auth: {detectSessionInUrl: false, storageKey: SESSION, autoRefreshToken: false}});
}).catch(e => { loading = null; throw e; });
const ask = async request => { const {data, error} = await request; if (error) throw Object.assign(new Error(error.message), {code: error.code, status: error.status}); return data; };
async function player() {
const {session} = await ask(db.auth.getSession()).catch(e => { if (localStorage.getItem(SESSION)) throw e; return {}; }), user = session?.user || null;
email = user?.email || ''; return user;
}
/* ---------- saving ---------- */
class Gone extends Error {}
class Newer extends Error {}
const VERSION = 1;
let state = '', timer = 0, held = false;
function write(next) {
let changed = false;
for (const k of Progress.KEYS) {
if (k === 'daily' && playing()) continue;
if (next[k] !== undefined && !Progress.same(next[k], get(k))) { put(k, next[k]); changed = true; }
}
return changed;
}
async function fetched(uid) {
const from = what => ask(db.from('progress').select(what).eq('player', uid).maybeSingle()), {base, version} = get('account') || {};
if (base && version) {
const row = await from('version,v:data->v,saves:data->saves');
if (!row) return null;
if (row.version === version) return {version, data: {v: row.v, saves: row.saves, progress: base}};
}
return from('version,data');
}
function finished() {
const a = get('account'), d = get('daily'); if (!a || !d || d.i < d.set.length || a.base?.daily?.day === d.day && a.base.daily.i >= d.set.length) return;
try { put('account', {...a, late: [...(a.late || []).filter(g => g.day !== d.day), d].slice(-7)}); } catch {}
}
const landed = (days, late = []) => { const left = late.filter(g => !days.includes(g.day)); return left.length ? left : undefined; };
const remembered = ({base, version, saves, pending}) => base && version && saves && !pending ? {version, data: {v: VERSION, saves, progress: base}} : null;
async function exchange(uid, busy) {
let sent, result, version, saves;
for (let tries = 0; ; tries++) {
if (tries > 4) throw new Error('Too many devices saving at once');
const known = !tries && unsaved() && remembered(get('account')); if (busy && !known) return false;
const row = known || await fetched(uid), cloud = row?.data, a = get('account'), table = db.from('progress');
if (a?.uid !== uid) throw new Error('Another account is signed in');
if (!cloud && a.base) throw new Gone();
if (cloud?.v > VERSION) throw new Newer();
const base = a.pending && cloud?.saves[a.device] === a.pending.id ? a.pending.snap : a.base;
sent = progress(); result = Progress.merge(cloud?.progress, sent, base);
const late = row ? (a.late || []).filter(g => g.day < result.daily?.day) : [];
if (late.length) {
let at = row.version;
for (const daily of [...late, cloud.progress.daily]) at &&= (await ask(table.update({data: {...cloud, progress: {...cloud.progress, daily}}}).eq('player', uid).eq('version', at).select('version')))[0]?.version;
if (at) { const now = get('account'); put('account', {...now, late: landed(late.map(g => g.day), now.late)}); }
continue;
}
if (cloud && Progress.same(result, cloud.progress)) { if (known) continue; ({version} = row); ({saves} = cloud); break; }
const id = name(), {[a.device]: _, ...others} = cloud?.saves || {};
saves = Object.fromEntries([...Object.entries(others).slice(1 - DEVICES), [a.device, id]]);
put('account', {...a, base, pending: {id, snap: sent}});
const data = {v: VERSION, saves, progress: result};
try {
const done = await ask(row ? table.update({data}).eq('player', uid).eq('version', row.version).select('version') : table.insert({player: uid, data}).select('version'));
if (done.length) { version = done[0].version; break; }
} catch (e) {
if (e.code === '23503') throw new Gone();
if (e.code !== '23505') throw e;
}
}
const next = Progress.merge(result, progress(), sent), {pending, ...a} = get('account');
put('account', {...a, late: landed([result.daily?.day], a.late), base: result, version, saves, at: Date.now()});
if (a.late) document.dispatchEvent(new Event('game-saved'));
return !busy && write(next);
}
async function sync(leaving) {
const busy = playing(); if (!active() || busy && leaving !== true) return;
clearTimeout(timer);
state = 'saving'; draw();
try {
await connect();
await alone(async () => {
const a = active(); if (!a) return;
if ((await player())?.id !== a.uid) { put('account', {...a, out: 'expired'}); return; }
if (await exchange(a.uid, busy)) refresh();
});
state = ''; held = busy && !!active() && unsaved();
} catch (e) {
state = e instanceof Newer ? 'newer' : 'failed';
if (e instanceof Gone) { state = ''; await forget(); note = 'That account was deleted. Your progress is still on this device.'; }
}
draw();
}
const signOut = async () => { await db?.auth.signOut({scope: 'local'}).catch(() => {}); email = ''; try { localStorage.removeItem(SESSION); } catch {} };
const forget = async () => { put('account', null); await signOut(); };
const soon = (wait = 1500) => { clearTimeout(timer); timer = setTimeout(sync, wait); };
const unsaved = () => { const {base} = active(), here = progress(); return !Progress.same(here, base) && !Progress.same(Progress.merge(base, here, base), base); };
const stale = () => !(Date.now() - active().at < STALE);
function played() {
const a = active(); if (!a) return;
if (a.late) return soon();
held = true; connect().catch(() => {}); soon(Math.max(1500, (a.at || 0) + HOLD - Date.now()));
}
function refresh() {
if (document.querySelector('dialog[open]')) return;
document.dispatchEvent(new CustomEvent('progress-changed'));
}
/* ---------- signing in and out ---------- */
function attach(user) {
const uid = user.id, who = (user.email || uid).toLowerCase(), a = get('account'), mine = !a || a.who === who;
if (!mine) {
put('kept-' + a.who, {account: a, progress: progress()});
for (const k of Progress.KEYS) put(k, null);
const kept = get('kept-' + who);
for (const [k, v] of Object.entries(kept?.progress || {})) put(k, v);
put('account', kept?.account);
}
const {out, ...old} = get('account') || {};
put('account', old.uid === uid ? old : {uid, who, device: name()});
put('kept-' + who, null);
return !mine;
}
async function welcome(user) {
const changed = await alone(() => attach(user));
document.dispatchEvent(new CustomEvent('progress-changed', {detail: {start: changed}}));
}
async function leave() {
await sync();
await alone(async () => { const a = get('account'); if (a) put('account', {...a, out: true}); await signOut(); });
note = ''; draw(); document.dispatchEvent(new Event('account-changed'));
}
async function remove() {
await connect();
await alone(async () => {
if ((await player())?.id !== get('account').uid) { put('account', {...get('account'), out: 'expired'}); throw new Error('Signed out'); }
await ask(db.rpc('delete_account'));
await forget();
});
}
/* ---------- on screen ---------- */
let note = '';
const make = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const press = (text, cls, f) => { const b = make('button', text, cls); b.type = 'button'; b.addEventListener('click', f); return b; };
const privacy = () => { const a = make('a', 'Privacy'); a.href = 'privacy.html'; a.target = '_blank'; return a; };
const offer = press('Save your progress', 'bare', () => open('up')); offer.id = 'account-offer'; $('key').after(offer);
const log = press('Save it to an account', 'bare', () => open('up')); log.id = 'account-places'; $('places-note').before(log);
const keep = press('Save them to an account', 'bare', () => open('up')); keep.id = 'account-stats'; $('stats-where').after(' ', keep);
const root = document.documentElement, page = make('section'), inside = make('div'); page.id = 'account-box'; page.hidden = true; page.setAttribute('aria-labelledby', 'account-title');
const back = press('Back', 'bare arrow', () => root.dataset.account === 'delete' && active() ? account() : close()); back.id = 'account-back';
page.append(back, inside); $('app').append(page);
addEventListener('keydown', e => { if (e.key === 'Escape' && !page.hidden && !document.querySelector('dialog[open]')) back.click(); });
let y = 0, under = '', opener = null;
function close() {
if (page.hidden) return;
page.hidden = true; inside.replaceChildren(); delete root.dataset.account; scrollTo(0, document.body.className === under ? y : 0); opener?.focus({preventScroll: true});
}
const saves = () => { try { put('trial', 1); put('trial'); return true; } catch { return false; } };
const LOST_ON_CLOSE = 'This browser isn’t saving anything, because its storage is full or turned off.';
function draw() {
const a = get('account'), on = !!a && !a.out, ok = saves();
offer.hidden = on || !ok || !/^Game /.test($('which').textContent);
log.hidden = keep.hidden = on || !ok; START.who(on);
$('places-where').textContent = on ? 'Your log is saved to your account. Only you can see it.' : ok ? 'Your log is saved on this device only.' : LOST_ON_CLOSE;
$('stats-where').textContent = note || (on ? how() : a?.out === 'expired' ? 'You were signed out. Sign in again to keep saving your progress. Nothing here is lost.' : ok ? 'Your stats are saved on this device only.' : LOST_ON_CLOSE);
if (!page.hidden && page.dataset.kind === 'account') on ? account() : close();
}
const how = () => state === 'newer' ? 'Close the game and open it again to get the latest version, then your progress will save.' : state === 'saving' ? 'Saving your progress…'
: state === 'failed' ? navigator.onLine ? 'Not saved yet. The game will keep trying.' : 'Not saved yet. It will be saved when you’re back online.' : held ? 'Your latest answers will be saved to your account in a few minutes.' : 'Your progress is saved to your account.';
function fill(kind, ...parts) {
const fresh = page.hidden || page.dataset.kind !== kind, title = parts[0]; title.id = 'account-title'; title.tabIndex = -1;
if (page.hidden) { y = scrollY; under = document.body.className; opener = document.activeElement; page.hidden = false; }
page.dataset.kind = kind; inside.replaceChildren(...parts); root.dataset.account = kind === 'delete' ? kind : '';
if (fresh) { scrollTo(0, 0); title.focus({preventScroll: true}); }
}
const heading = text => { const h = make('h2', text); h.setAttribute('aria-level', 1); return h; };
let leaving = false;
function account() {
const {who} = get('account'), out = press(leaving ? 'Signing out…' : 'Sign out', 'other', async () => { leaving = true; account(); await leave(); leaving = false; close(); });
const saved = make('p', how()), foot = make('div', '', 'foot'); saved.setAttribute('role', 'status'); out.disabled = leaving;
foot.append(press('Delete account', 'bare', () => open('delete')), privacy());
fill('account', heading( 'Your account'), make('p', email || (who.includes('@') ? who : ''), 'who'), saved, out, foot);
}
const tell = (title, text) => fill('told', heading(title), make('p', text), press('Done', 'go', close));
const PROBLEMS = {
email_address_invalid: 'That email address doesn’t look right.', validation_failed: 'That email address doesn’t look right.',
user_already_exists: 'That email already has an account. Choose “I have an account” to sign in.', email_exists: 'That email already has an account. Choose “I have an account” to sign in.',
invalid_credentials: 'That email and password don’t match an account.', weak_password: 'That password is too easy to guess. Try a longer one.',
over_request_rate_limit: 'Too many tries. Wait a few minutes and try again.', signup_disabled: 'New accounts are closed right now.'
};
const NAMES = {taken: 'Someone already has that name. Try another.', invalid: 'Use 2 to 20 letters, numbers or spaces.', refused: 'That name can’t be used. Try another.', wait: 'You’ve changed your name 3 times this week. Try again in a few days.'};
async function rename(text) {
await connect(); if (!await player()) throw new Error('Signed out');
const said = await ask(db.rpc('set_name', {name: text})); return said === 'ok' ? '' : NAMES[said] || NAMES.invalid;
}
const LEAST = 8;
function open(kind, address = '') {
note = '';
const up = kind === 'up', del = kind === 'delete', form = make('form'), email = make('input'), pass = make('input'), nick = make('input'), say = make('p'), go = make('button', del ? 'Delete account' : up ? 'Create account' : 'Sign in', 'go');
const title = heading(del ? 'Delete your account?' : up ? 'Create your account' : 'Sign in'); say.setAttribute('role', 'status');
Object.assign(email, {type: 'email', name: 'email', autocomplete: 'username', value: address});
Object.assign(pass, {type: 'password', name: 'password', autocomplete: up ? 'new-password' : 'current-password'});
Object.assign(nick, {type: 'text', name: 'nickname', autocomplete: 'nickname', maxLength: 20});
const field = (text, input, line = input) => { const l = make('label', text), f = make('div'); l.htmlFor = input.id = 'account-' + input.name; f.append(l, line); return f; };
const look = make('div', '', 'look'), eye = press('Show', 'bare', () => {
const shown = pass.type === 'password'; pass.type = shown ? 'text' : 'password';
eye.textContent = shown ? 'Hide' : 'Show'; eye.setAttribute('aria-label', shown ? 'Hide password' : 'Show password'); pass.focus();
});
Object.assign(pass, {autocapitalize: 'none', spellcheck: false}); eye.setAttribute('aria-label', 'Show password'); look.append(pass, eye);
const stop = (text, box) => { say.textContent = text; box?.focus(); };
form.noValidate = true;
form.addEventListener('submit', async e => {
e.preventDefault(); if (go.disabled) return;
say.textContent = '';
const who = {email: email.value.trim(), password: pass.value};
if (!del && (!who.email || !email.checkValidity())) return stop(PROBLEMS.validation_failed, email);
if (pass.type === 'text') eye.click();
if (!del && !who.password) return stop('Type a password.', pass);
if (up && who.password.length < LEAST) return stop(`Use at least ${LEAST} characters.`, pass);
go.disabled = true;
try {
await connect();
if (del) {
let done = true;
try { await remove(); } catch (e) { if (active()) throw e; done = false; }
state = ''; draw(); document.dispatchEvent(new Event('account-changed'));
return done ? tell('Account deleted', 'Your progress is still on this device.') : tell('You were signed out', 'Sign in again to delete your account.');
} else {
const {user, session} = await ask(up ? db.auth.signUp(who) : db.auth.signInWithPassword(who));
if (!session) throw new Error('Supabase is waiting for the address to be confirmed');
await welcome(user);
const wrong = up && nick.value.trim() ? await rename(nick.value).catch(() => 'That name wasn’t saved.') : '';
state = ''; draw(); sync().then(() => document.dispatchEvent(new Event('account-changed')));
return wrong ? tell('Your account is ready', `${wrong} You can choose a name on the leaderboard, in Stats.`) : close();
}
} catch (e) { stop(!navigator.onLine ? 'No connection. Check your internet and try again.' : PROBLEMS[e.code] || 'That didn’t work. Please try again.'); draw(); }
go.disabled = false;
});
form.append(...(del ? [] : up ? [field('Email', email), field(`Password, ${LEAST} or more characters`, pass, look), field('Leaderboard name, optional', nick)] : [field('Email', email), field('Password', pass, look)]), go);
const parts = [title, make('p', del ? 'This erases your account, the progress saved in it and your place on the leaderboard. It can’t be undone. Progress on this device stays.'
: up ? 'Your streak, scores, Learn progress and places will be the same on every device. What you’ve done here is included.'
: 'What you’ve done on this device is added to your account.'), form, say];
if (!del) parts.push(press(up ? 'I have an account' : 'Create an account', 'other', () => open(up ? 'in' : 'up', email.value)));
if (up) parts.push(make('p', 'Keep your password somewhere safe. We can’t reset it for you yet. Everyone can see your leaderboard name and daily game points, but not your email.', 'small'));
if (up) parts.push(privacy());
fill(kind, ...parts);
if (!del && !matchMedia('(pointer:coarse)').matches) (address ? pass : email).focus();
}
window.KnowMy50Account = {
who: () => active()?.uid || '', signUp: () => open('up'), signIn: () => open('in'), rename, sync, soon,
async report(tag, seen) { await connect(); return ask(db.rpc('report_name', {tag, seen})); },
behind: () => !!active()?.late,
async board(day, skip) {
if (active()) { await connect(); return ask(db.rpc('leaderboard', {day, skip})); }
const r = await fetch(config.url + '/rest/v1/rpc/leaderboard', {method: 'POST', headers: {apikey: config.key, 'content-type': 'application/json'}, body: JSON.stringify({day, skip})});
if (!r.ok) throw new Error('The leaderboard answered ' + r.status);
return r.json();
}
};
START.login(() => {
if (!active()) return open('in');
account(); if (held) sync();
});
document.addEventListener('round-over', () => { finished(); played(); draw(); });
document.addEventListener('places-changed', () => soon(5000));
document.addEventListener('stats-open', () => { draw(); if (active() && stale()) soon(); });
document.addEventListener('visibilitychange', () => {
if (active() && (document.hidden ? unsaved() : stale())) sync(document.hidden);
});
addEventListener('online', () => { if (active() && (stale() || unsaved())) sync(); });
addEventListener('storage', e => { if (e.key === PRE + 'account') draw(); });
draw();
if (active()) (window.requestIdleCallback || setTimeout)(() => { if (active() && (stale() || unsaved())) sync(); });
})();
