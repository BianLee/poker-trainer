// The leaderboard: names, points, ties, long lists, and what other players can't get at. Run by account.sh, on the same servers.
const {chromium}=require(process.argv[2]),assert=require('assert'),{execFileSync}=require('child_process');const U='http://localhost:8123/fifty-fast/',C='http://localhost:54321';
const S=process.argv[3],{createHmac}=require('crypto'),b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt=o=>{const h=b64({alg:'HS256',typ:'JWT'})+'.'+b64({exp:Math.floor(Date.now()/1000)+3000,...o});return h+'.'+createHmac('sha256',S).update(h).digest('base64url')},ANON=jwt({role:'anon'});
const sql=q=>execFileSync('psql',['-qXAt','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p','55432','-U','postgres','-c',q]).toString().trim();
const as=id=>jwt({role:'authenticated',aud:'authenticated',sub:id});
const go=async(path,t,body,method=body?'POST':'GET')=>{const r=await fetch(C+'/rest/v1/'+path,{method,body:body&&JSON.stringify(body),headers:{apikey:ANON,authorization:'Bearer '+(t||ANON),'content-type':'application/json'}});return [r.status,await r.json().catch(()=>null)]};
const board=(t,o={})=>go('rpc/leaderboard',t,o).then(r=>r[1]),name=(t,n)=>go('rpc/set_name',t,{name:n}).then(r=>r[1]);
// A finished daily game: seven answers in t seconds for pts each, then a list with n of its 10 names.
const game=(day,o={})=>{const {pts=900,t=3,n=10,lt=30,lp=300*n}=o;return {mode:'daily',day,i:8,set:[...Array(7).fill({q:'x',a:'Ohio',st:['OH']}),{list:1,secs:45,st:[...'abcdefghij']}],done:[...Array(7).fill({pts,t,tier:'fast'}),{pts:lp,t:lt,got:[...'abcdefghij'].slice(0,n)}]}};
const save=(id,t,daily,days={})=>go('progress?on_conflict=player',t,{player:id,data:{v:1,progress:{stats:{days},daily,places:{secret:1}}}}).then(r=>r[0]===409?patch(id,t,daily,days):r);
const patch=(id,t,daily,days)=>go('progress?player=eq.'+id,t,{data:{v:1,progress:{stats:{days},daily}}},'PATCH');
// The game looks for news from other devices once its last save is two minutes old. Here every opening and return comes later than that.
const LATER=()=>{if(!location.host)return;const old=()=>{const a=JSON.parse(localStorage['fifty-fast-account']||'null');if(a&&a.at)localStorage['fifty-fast-account']=JSON.stringify({...a,at:1})};old();addEventListener('online',old)};
(async()=>{
 const newest=+sql("select ((now()+interval '14 hours') at time zone 'utc')::date - date '2026-12-26'"),today=+sql("select (now() at time zone 'utc')::date - date '2026-12-26'"),ids=[1,2,3].map(n=>`10000000-0000-4000-8000-00000000000${n}`),[A,B,D]=ids.map(as);
 sql(`insert into auth.users(id,email,created_at) values ${ids.map((i,n)=>`('${i}','secret${n}@example.com',now())`)}`);
 // points: impossible days and scores are dropped, and nothing odd stops a save
 const day=newest,has=id=>sql(`select string_agg(day||':'||points,',' order by day) from public.scores where player='${id}'`);
 sql(`insert into public.scores values ('${ids[0]}',1,9000)`);   // from before the checks
 assert.equal((await save(ids[0],A,game(day),{1:10000,2:10000,x:7}))[0],201); assert.equal(has(ids[0]),`1:9000,${day}:9300`);
 assert.equal((await save(ids[0],A,game(day,{pts:1000})))[0],204); assert.equal(has(ids[0]),`1:9000,${day}:9300`);   // the first result stays
 const bad=[game(day+1),game(-3),game('x'),game(1e9),game(day,{t:.1}),game(day,{t:-1}),game(day,{t:1e9}),game(day,{pts:'NaN'}),game(day,{pts:-1}),game(day,{lt:.5}),{...game(day),set:[]},{...game(day),done:[]},{...game(day),done:7},{...game(day),done:Array(8).fill(null)},{day},7,'x',[1,2],null,
  (g=>{g.done[7]={...g.done[7],got:Array(10).fill('a')};return g})(game(day)),(g=>{g.done[7]={...g.done[7],got:{}};return g})(game(day))];
 for(const g of bad){assert([201,204].includes((await save(ids[1],B,g,{1:9000,[day]:9000}))[0]),JSON.stringify(g));assert.equal(has(ids[1]),'',JSON.stringify(g))}
 // no answer is worth more than its time allows: 7 of 10 seconds late at 250, and a list with 4 of 10 names
 assert.equal((await save(ids[2],D,game(day,{pts:1000,t:10,n:4,lp:3000})))[0],201); assert.equal(has(ids[2]),`${day}:${Math.round(7*251+1201)}`); sql(`delete from public.scores where player='${ids[2]}'`);
 // a new account can't fill in the days before it was made: one of them counts, as when someone played as a guest first
 sql(`update auth.users set created_at=now()+interval '2 days' where id='${ids[1]}'`); for(const d of [today-2,today-1,today])await save(ids[1],B,game(d)); assert.equal(has(ids[1]),`${today-2}:9300`);
 sql(`update auth.users set created_at=now() where id='${ids[1]}'`); for(const d of [today-1,today])await save(ids[1],B,game(d)); assert.equal(has(ids[1]),`${today-2}:9300,${today-1}:9300,${today}:9300`); sql(`delete from public.scores where player='${ids[1]}'`);
 // lists too long to be real are dropped at once
 {const g=game(today),l=[...Array(20000).keys()].map(String),from=Date.now();g.set[7].st=l;g.done[7]={pts:1,t:600,got:l};assert.equal((await save(ids[1],B,g))[0],204);assert.equal(has(ids[1]),'');assert(Date.now()-from<1500,'slow save')}
 // names
 assert.deepEqual(await board(''),[]);
 assert.equal(await name(A,'  Ann   Lee '),'ok'); assert.equal(await name(B,'ann lee'),'taken'); assert.equal(await name(B,'José'),'ok');
 for(const n of ['a','x'.repeat(21),'a@b.com','<b>hi</b>','--','a\u202eb','😀😀'])assert.equal(await name(D,n),'invalid',n); for(const n of ['sh1t head','KnowMy50','F u c k','çunt','ni99er','Adm1n'])assert.equal(await name(D,n),'refused',n);
 for(const n of ['Dickinson','Cockburn','Scunthorper'.slice(0,3)+'x']){assert.equal(await name(D,n),'ok',n);assert.equal(await name(D,n),'ok')} assert.equal(await name(D,'Fourth'),'wait'); assert.equal(await name(D,'Coxx'),'wait'); assert.equal(await name(D,''),'ok'); assert.equal(await name(D,'Scux'),'ok'); assert.equal(await name(D,''),'ok');
 // what others see
 const all=await board(''); assert.deepEqual(all.map(r=>[r.place,r.name,r.points,r.games,r.you]),[[1,'Ann Lee',18300,2,false],[2,'José',0,0,false]]); assert.deepEqual(Object.keys(all[0]).sort(),['games','line','masked','name','place','points','tag','you']);
 assert.deepEqual((await board(A,{day})).map(r=>[r.name,r.points,r.you]),[['Ann Lee',9300,true]]);
 for(const [t,who] of [['','nobody'],[B,'another player']]){for(const p of ['scores','tags','names_used','reports','refused_names','progress?player=eq.'+ids[0],'players?player=eq.'+ids[0]]){const [s,j]=await go(p,t);assert(s>=400||j.length===0,who+' read '+p)}}
 assert.equal((await go('scores',A,{player:ids[0],day:2,points:1}))[0],403); assert.equal((await go('players',D,{player:ids[2],name:'Sneaky'}))[0],403); assert.equal((await go('players?player=eq.'+ids[0],A,{name:'x'},'PATCH'))[0],403); assert.equal((await go('rpc/set_name','',{name:'Nobody'}))[0],401);
 assert.deepEqual((await go('players',A))[1].map(r=>r.name),['Ann Lee']); console.log('names, points and privacy ok');
 // reports: one each, three from people who play hide a name, and the player keeps the points and can pick another
 const tag=all[0].tag,rep=(t,g=tag,seen='Ann Lee')=>go('rpc/report_name',t,{tag:g,seen}).then(r=>r[1]),R=[4,5,6,7].map(n=>`10000000-0000-4000-8000-00000000000${n}`);
 sql(`insert into auth.users(id,email,created_at) values ${R.map((i,n)=>`('${i}','rep${n}@example.com',now()-interval '9 days')`)}`); sql(`insert into public.scores select id,2,1 from auth.users where email in ('rep0@example.com','rep1@example.com','rep2@example.com')`);
 assert.equal((await go('rpc/report_name','',{tag,seen:'Ann Lee'}))[0],401); assert.equal(await rep(A),'invalid'); assert.equal(await rep(B,tag,'Old name'),'changed'); assert.equal(await rep(B,ids[0]),'changed');
 // three accounts made just now can't hide a name, even with a daily game each
 const F=[8,9,10].map(n=>`10000000-0000-4000-8000-0000000000${String(n).padStart(2,'0')}`); sql(`insert into auth.users(id,email,created_at) values ${F.map((i,n)=>`('${i}','new${n}@example.com',now())`)}`); for(const i of F){await save(i,as(i),game(today));assert.equal(await rep(as(i)),'ok')} assert.equal(await go('rpc/leaderboard','',{}).then(r=>r[1].find(r=>r.tag===tag).name),'Ann Lee'); sql(`delete from auth.users where email like 'new%'`);
 const seenName=async t=>(await board(t)).find(r=>r.tag===tag).name;
 for(const i of [0,0,3,1]){assert.equal(await rep(as(R[i])),'ok');assert.equal(await seenName(''),'Ann Lee')} assert.equal(await rep(as(R[2])),'ok');
 assert.equal(await seenName(''),'Name hidden'); const own=(await board(A)).find(r=>r.you); assert.deepEqual([own.name,own.masked,own.points],['Ann Lee',true,18300]);
 assert.equal(await name(B,'ANN LEE'),'refused'); assert.equal(await name(A,'Ann Two'),'ok'); assert.equal(await seenName(''),'Ann Two'); sql(`delete from public.refused_names; delete from public.names_used where player='${ids[0]}'`); assert.equal(await name(A,'Ann Lee'),'ok');
 sql(`insert into public.reports(reporter,player,name) select '${ids[1]}','${ids[0]}','n'||n from generate_series(1,20) n`); assert.equal(await rep(B),'limit'); sql('delete from public.reports'); console.log('reports ok');
 // in the browser: 130 players, two of them equal
 sql(`with u as (insert into auth.users(id,email) select gen_random_uuid(),'bot'||n||'@example.com' from generate_series(1,130) n returning id,email), p as (insert into public.players select id,'Player '||substr(email,4,length(email)-15) from u) insert into public.scores select id,1,least(9999,10000-substr(email,4,length(email)-15)::int/2*2) from u`);
 const b=await chromium.launch(),errs=[],CFG=`window.KnowMy50Cloud={url:'${C}',key:'${ANON}'};`;
 const dev=async(w,h,dark,url=U)=>{const c=await b.newContext({viewport:{width:w,height:h},serviceWorkers:'block'});await c.route('**/cloud-config.js*',r=>r.fulfill({contentType:'text/javascript',body:CFG}));await c.addInitScript(LATER);const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(e.message));if(dark)await p.addInitScript(()=>localStorage.setItem('fifty-fast-theme','"dark"'));await p.goto(url,{waitUntil:'networkidle'});return p};
 const flat=async(p,n)=>{const w=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(w>0)errs.push(n+' is wider by '+w);await p.waitForTimeout(150);await p.screenshot({path:`/tmp/board-${n}.png`})};
 const lines=p=>p.locator('#board-rows tr').count(),show=async p=>{await p.click('[data-tab=stats]');await p.click('[data-show=board]');await p.waitForSelector('#board-rows tr')};
 await Promise.all([[393,760],[320,568],[1280,800],[740,360]].map(async([w,h])=>{
  const p=await dev(w,h,w===320); await show(p); await flat(p,w+'-out'); assert.equal(await lines(p),100); assert(!await p.locator('#map').isVisible()); assert(!await p.locator('#stats-first').isVisible());
  await p.click('#board-more'); await p.waitForFunction(()=>document.querySelectorAll('#board-rows tr').length>=132); assert(!await p.locator('#board-more').isVisible());
  await p.click('[data-show=you]'); assert(await p.locator('#stats-first').isVisible()&&!await p.locator('#stats-board').isVisible()); await flat(p,w+'-you'); await p.click('[data-show=board]');
  // a name chosen while signing up, that someone else has
  const mail=`w${w}@example.com`; await p.evaluate(([d,g])=>{localStorage.setItem('fifty-fast-daily',JSON.stringify(g));localStorage.setItem('fifty-fast-stats',JSON.stringify({v:1,q:{'x|y':[2,2,4,2,1,0]},lists:{},days:{[d]:4321},long:1}))},[today,game(today,{pts:500,n:4,lp:821})]); await p.click('#board-join .go');
  await p.fill('#account-box [type=email]',mail); await p.fill('#account-box [type=password]','pass-word-1'); await p.fill('#account-box [name=nickname]','ANN LEE'); await flat(p,w+'-signup'); await p.click('#account-box .go'); await p.waitForSelector('text=already has that name'); await flat(p,w+'-taken'); await p.click('#account-back');
  await p.waitForSelector('#board-join input'); await flat(p,w+'-join'); await p.fill('#board-join input','q'); await p.click('#board-join .go'); await p.waitForSelector('text=Use 2 to 20'); await p.fill('#board-join input','Width '+w); await p.click('#board-join .go');
  await p.waitForSelector('#board-rows .you'); assert.match(await p.textContent('#board-rows .you'),new RegExp(`Width ${w} \\(you\\)14,321`)); assert.equal(await lines(p),101); await p.locator('#board-rows .you').scrollIntoViewIfNeeded(); await flat(p,w+'-in');
  await p.click('[data-span=today]'); await p.waitForFunction(()=>document.querySelectorAll('#board-rows tr').length<10); await flat(p,w+'-today');
  // hide a player, bring them back, report one
  await p.click('[data-span=all]'); await p.waitForFunction(()=>document.querySelectorAll('#board-rows tr').length===101); await p.click('#board-rows button:text-is("Ann Lee")'); await flat(p,w+'-about'); await p.click('text=Hide this player'); assert.equal(await p.locator('#board-rows button:text-is("Ann Lee")').count(),0); assert.equal(await lines(p),100);
  await p.reload({waitUntil:'networkidle'}); await show(p); assert.equal(await p.locator('#board-rows button:text-is("Ann Lee")').count(),0); await p.click('text=Show the player you hid'); await p.click('#board-rows button:text-is("Ann Lee")'); await p.click('text=Report this name'); await p.waitForSelector('text=Thanks for telling us'); await flat(p,w+'-told'); await p.click('#board-box .x');
  await p.click('[data-span=today]'); await p.click('text=Change name'); await p.fill('#board-me input','New '+w); await p.click('#board-me .go'); await p.waitForSelector(`#board-rows .you:has-text("New ${w}")`); await p.click('text=Change name'); await flat(p,w+'-change'); await p.click('text=Cancel'); assert(await p.locator('text=Change name').isVisible());
  // reopening keeps the leaderboard, and leaving takes the name off
  await p.click('[data-tab=home]'); await p.click('[data-tab=stats]'); await p.waitForSelector('#board-rows .you'); await p.click('text=Change name'); await p.click('text=Leave the leaderboard'); await p.waitForSelector('#board-join input'); assert.equal(await p.locator('#board-rows .you').count(),0);
  await p.context().setOffline(true); await p.click('[data-span=all]'); await p.waitForFunction(()=>document.querySelectorAll('#board-rows tr').length===100);
  await p.evaluate(()=>{const n=Date.now;Date.now=()=>n()+600e3}); await p.click('[data-show=you]'); await p.click('[data-show=board]'); await p.waitForSelector('text=This may be out of date'); assert.equal(await lines(p),100); await p.context().setOffline(false);
  await p.click('#login'); await p.click('text=Sign out'); await p.waitForSelector('#board-join:has-text("Make an account")'); assert(!/"you":true|"who":"\w/.test(await p.evaluate(()=>localStorage['fifty-fast-board']||'')));
 }));
 // players hidden on one device are hidden on the other, also those hidden before the list moved to the account
 { sql('insert into public.tags (player) select player from public.players on conflict do nothing'); const mail='hides@example.com',hid=p=>p.evaluate(()=>[...document.querySelectorAll('#board-rows .bare')].map(b=>b.textContent)),has=async(p,name,yes)=>{await p.waitForFunction(([n,y])=>[...document.querySelectorAll('#board-rows .bare')].some(b=>b.textContent===n)===y,[name,yes])};
  const wake=p=>p.evaluate(()=>dispatchEvent(new Event('online'))),sign=async(p,up)=>{await p.click('#login');if(up===await p.locator('text=I have an account').isVisible().then(v=>!v))await p.click(up?'#account-box .other':'text=I have an account');await p.fill('#account-box [type=email]',mail);await p.fill('#account-box [type=password]','pass-word-1');await p.click('#account-box .go');await p.waitForFunction(()=>!document.querySelector('#account-box').checkVisibility())};
  const x=await dev(393,760),y=await dev(1280,800);await show(x);const [n1,n2]=await hid(x),tag=await x.evaluate(n=>JSON.parse(localStorage['fifty-fast-board']).all.rows.find(r=>r.name===n).tag,n1);
  await x.evaluate(([t,n])=>{localStorage['fifty-fast-hidden']=JSON.stringify({[t]:n})},[tag,n1]);await x.reload({waitUntil:'networkidle'});await show(x);await has(x,n1,false);
  await x.click('[data-tab=home]');await sign(x,true);await sign(y,false);await show(y);await has(y,n1,false);await show(x);
  await y.click(`#board-rows button:text-is("${n2}")`);await y.click('text=Hide this player');await y.waitForTimeout(3000);await wake(x);await has(x,n2,false);
  await x.click('text=Show 2 players you hid');await x.waitForTimeout(3000);await wake(y);await has(y,n1,true);await has(y,n2,true);assert(!await y.isVisible('#board-back'));
  await x.context().close();await y.context().close();console.log('hidden players on both devices'); }
 // how long the leaderboard takes to show, when every trip to the server takes 400 ms (300 to 750 on the real one)
 const slow=n=>fetch(C+'/wait/'+n),times={},open=async(p,rest)=>{await p.click('[data-tab=stats]');await p.waitForSelector('[data-show=board]:visible');await p.waitForTimeout(rest);return p.evaluate(async()=>{const t=performance.now();document.querySelector('[data-show=board]').click();while(!document.querySelector('#board-rows tr'))await new Promise(requestAnimationFrame);return Math.round(performance.now()-t)})};
 for(const [from,url] of Object.entries({now:U,...(process.env.OLD&&{before:process.env.OLD})})){
  const q=await dev(393,760,false,url),t=times[from]={}; await q.click('#login'); await q.click('#account-box .other'); await q.fill('#account-box [type=email]',from+'-slow@example.com'); await q.fill('#account-box [type=password]','pass-word-1'); await q.fill('#account-box [name=nickname]','Slow '+from); await q.click('#account-box .go'); await q.waitForFunction(()=>!document.querySelector('#account-box').checkVisibility()); await q.waitForTimeout(500);
  await slow(400); const o=await dev(393,760,false,url); t['signed out, first visit']=await open(o,1000);
  await q.evaluate(()=>localStorage.removeItem('fifty-fast-board')); await q.goto('about:blank'); await q.goto(url,{waitUntil:'networkidle'}); t['signed in, first time']=await open(q,1000);
  await q.goto('about:blank'); await q.goto(url,{waitUntil:'commit'}); t['signed in, straight away']=await open(q,0);
  // a game just played shows up by itself
  await q.waitForTimeout(3000); await q.evaluate(g=>{localStorage['fifty-fast-daily']=JSON.stringify(g);document.dispatchEvent(new Event('round-over'))},game(today,{pts:1,n:0})); await q.click('[data-tab=home]'); await q.click('[data-tab=stats]'); await q.waitForSelector('#board-rows .you:has-text("7")'); await slow(0);
 }
 // a real game, played through: the server has to come to the same points as the page
 for(const [from,url] of Object.entries({now:U,...(process.env.OLD&&{before:process.env.OLD})})){
  const q=await dev(393,760,false,url); await q.route(/\/game\.js/,async r=>{const x=await r.fetch();r.fulfill({response:x,body:(await x.text()).replace('START.ready();','START.ready();window.T={cur,isRight,settle,get G(){return G},get busy(){return waiting||wait}};')})}); await q.reload(); await q.click('#login'); await q.click('#account-box .other'); await q.fill('#account-box [type=email]',from+'-real@example.com'); await q.fill('#account-box [type=password]','pass-word-1'); await q.fill('#account-box [name=nickname]','Real '+from); await q.click('#account-box .go'); await q.waitForFunction(()=>!document.querySelector('#account-box').checkVisibility());
  await q.click('#daily');
  for(let i=0;i<8;i++){await q.waitForFunction(i=>T.G.i===i&&!T.busy,i); await q.waitForTimeout([400,900,3000,500,7000,600,800,400][i]);
   await q.evaluate(async i=>{const c=T.cur(),g=document.getElementById('guess'),say=t=>{g.value=t;g.dispatchEvent(new InputEvent('input',{bubbles:true}))};
    if(c.list){for(const id of c.st){await new Promise(r=>setTimeout(r,350));say(STATES.find(s=>s.id===id).n)}}
    else if(c.pick)[...document.querySelectorAll('#picks button')].find(b=>T.isRight(c,b.value)===(i!==3)).click();else T.settle(i!==3,i===3?0:1)},i)}
  await q.waitForSelector('#total:visible'); await q.waitForTimeout(2000); const pts=+(await q.textContent('#total')).replace(/\D/g,'');   // the total counts up
  let got='';for(let i=0;i<30&&!got;i++){await q.waitForTimeout(200);got=sql(`select s.points from public.scores s join public.players p using(player) where p.name='Real ${from}'`)} assert(pts>3000); if(from==='now')assert.equal(+got,pts);else assert(+got<=pts&&+got>pts*.9,from); console.log('a real game',from,pts,+got);   // copies from before speed counted for more can show a little more than the server allows
 }
 console.log(times); for(const [k,ms] of Object.entries(times.now))assert(ms<100,k+' took '+ms);
 sql(`delete from auth.users where id='${ids[0]}'`); assert(!(await board('')).some(r=>r.name==='Ann Lee')); console.log('leaderboard page ok; errors',errs); await b.close(); process.exit(errs.length?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
