// Safety of accounts: what each kind of visitor can reach through the data API, that deleting an account leaves no trace of it in the
// database, and that progress survives a sign-in that ran out, signing out without a connection, and two devices saving at once.
const {chromium}=require(process.argv[2]),assert=require('assert'),{execFileSync}=require('child_process'),{createHmac}=require('crypto');
const S=process.argv[3],U='http://localhost:8123/fifty-fast/',C='http://localhost:54321',b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt=o=>{const h=b64({alg:'HS256',typ:'JWT'})+'.'+b64({exp:Math.floor(Date.now()/1000)+3000,...o});return h+'.'+createHmac('sha256',S).update(h).digest('base64url')};
const ANON=jwt({role:'anon'}),CFG=`window.KnowMy50Cloud={url:'${C}',key:'${ANON}'};`,errs=[],bad=[];
const sql=q=>execFileSync('psql',['-qAtX','-h','127.0.0.1','-p','55432','-U','postgres','-c',q],{encoding:'utf8'}).trim();
const dump=()=>execFileSync('pg_dump',['--data-only','--inserts','-h','127.0.0.1','-p','55432','-U','postgres','postgres'],{encoding:'utf8',maxBuffer:1e9});
const check=async(what,f)=>{try{await f();console.log('ok  ',what)}catch(e){bad.push(what);console.log('FAIL',what,'\n    ',String(e.message).split('\n').slice(0,16).join('\n     '))}};
const api=async(path,t,o={})=>{const r=await fetch(C+path,{...o,headers:{apikey:ANON,authorization:'Bearer '+(t||ANON),'content-type':'application/json',prefer:'return=representation'}});let j=null;try{j=await r.json()}catch{}return [r.status,j]};
const rpc=(f,t,o={})=>api('/rest/v1/rpc/'+f,t,{method:'POST',body:JSON.stringify(o)});
(async()=>{
 const b=await chromium.launch(),id=Date.now();
 const dev=async()=>{const c=await b.newContext({viewport:{width:1200,height:850},serviceWorkers:'block'});await c.route('**/cloud-config.js*',r=>r.fulfill({contentType:'text/javascript',body:CFG}));const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(e.message));await p.goto(U);return p};
 const get=(p,k)=>p.evaluate(k=>JSON.parse(localStorage.getItem('fifty-fast-'+k)),k);
 const sign=async(p,who,up)=>{await p.click('#login');if(up)await p.click('#account-box .other');await p.fill('#account-box [type=email]',who+'@example.com');await p.fill('#account-box [type=password]','pass-'+who);if(up)await p.fill('#account-box [name=nickname]',who);await p.click('#account-box .go');await p.waitForFunction(()=>!document.querySelector('#account-box').checkVisibility());await p.waitForFunction(()=>JSON.parse(localStorage['fifty-fast-account']||'{}').at)};
 // one more right answer to a made-up question, or n
 const answer=(p,q,n=1)=>p.evaluate(([q,n])=>{const s=JSON.parse(localStorage['fifty-fast-stats']||'{"v":1,"q":{},"lists":{},"days":{},"long":0}'),x=s.q[q]||[0,0,0,0,0,0];s.q[q]=[x[0]+n,x[1]+n,x[2]+n,1,Date.now(),0];localStorage['fifty-fast-stats']=JSON.stringify(s)},[q,n]);
 const count=async(p,q)=>(await get(p,'stats')).q[q]?.[0]||0;
 // Saves, and looks for news from other devices, which the game does by itself once the last save is five minutes old.
 const sync=async p=>{const at=await p.evaluate(()=>{const a=JSON.parse(localStorage['fifty-fast-account']||'null');if(a&&!a.out)localStorage['fifty-fast-account']=JSON.stringify({...a,at:1});dispatchEvent(new Event('online'));return 1});await p.waitForFunction(at=>{const a=JSON.parse(localStorage['fifty-fast-account']||'null');return !a||a.out||a.at>at},at,{timeout:6000}).catch(()=>{});await p.waitForTimeout(150)};
 const token=p=>p.evaluate(()=>JSON.parse(localStorage['knowmy50-session']).access_token);
 const ann='ann'+id%1e8,bob='bob'+id%1e8,a=await dev(),z=await dev();
 await answer(a,'x|y',3);await sign(a,ann,true);await answer(z,'secret of bob|y',2);await sign(z,bob,true);
 const A=await token(a),B=await token(z),ua=(await get(a,'account')).uid,ub=(await get(z,'account')).uid;
 await check('the data API offers only what the game uses',async()=>{
  const tables=JSON.parse(sql(`select json_object_agg(relname,array(select r||' '||p from unnest('{anon,authenticated}'::text[]) r,unnest('{select,insert,update,delete,truncate}'::text[]) p where case when p in('delete','truncate') then has_table_privilege(r,oid,p) else has_any_column_privilege(r,oid,p) end)) from pg_class where relnamespace='public'::regnamespace and relkind in('r','v','m','p','S')`));
  for(const[t,can]of Object.entries(tables))assert.deepEqual(can,{progress:['authenticated select','authenticated insert','authenticated update'],players:['authenticated select']}[t]||[],t);
  assert.equal(sql("select count(*) from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity"),'0');
  const f=JSON.parse(sql(`select json_object_agg(proname,array(select r from unnest('{anon,authenticated}'::text[]) r where has_function_privilege(r,oid,'execute'))) from pg_proc where pronamespace='public'::regnamespace`));
  for(const[n,can]of Object.entries(f))assert.deepEqual(can,{leaderboard:['anon','authenticated'],set_name:['authenticated'],report_name:['authenticated'],delete_account:['authenticated'],tally:['anon','authenticated'],numbers:['authenticated']}[n]||[],n);
 });
 await check('only a listed account gets the numbers',async()=>{
  const u=ua;sql("insert into public.counts values ((now() at time zone 'America/New_York')::date,'age/0',3)");
  for(const t of [A,B])assert.deepEqual(await rpc('numbers',t),[200,null]);assert.ok((await rpc('numbers',null))[0]>=400);
  for(const t of [A,null]){assert.ok((await api('/rest/v1/watchers',t,{method:'POST',body:JSON.stringify({player:u})}))[0]>=400);for(const x of ['watchers','counts'])assert.ok((await api('/rest/v1/'+x+'?select=*',t))[0]>=400)}
  sql(`insert into public.watchers values ('${u}')`);const [s,got]=await rpc('numbers',A);assert.equal(s,200);assert.equal(got.totals.new,3);assert.equal(got.days.at(-1).new,3);assert.equal(got.daily.length,9);assert.equal(got.later.length,7);
  assert.deepEqual(await rpc('numbers',B),[200,null]);
  const q=await dev();await q.goto(U+'numbers.html');const sign=async who=>{await q.fill('#email',who+'@example.com');await q.fill('#password','pass-'+who);await q.click('#go')};
  await sign(bob);await q.waitForFunction(()=>/can’t see/.test(document.querySelector('#wrong').textContent));assert.ok(await q.isHidden('#numbers'));
  await sign(ann);await q.waitForSelector('#numbers:not([hidden])');assert.equal(await q.textContent('#n-new'),'3');await q.reload();await q.waitForSelector('#numbers:not([hidden])');await q.click('#out');await q.waitForSelector('#enter:not([hidden])');
  await a.goto(U+'numbers.html');await a.waitForSelector('#numbers:not([hidden])');assert.ok(await a.isHidden('#out'));await a.goto(U);await q.context().close();   // signed in to the game already
 });
 await check('daily games finished offline all reach the leaderboard',async()=>{
  const day=+sql("select (now() at time zone 'utc')::date - date '2026-12-26'"),who='lea'+id%1e8,p=await dev(),q=await dev(),has=u=>sql(`select string_agg(day||':'||points,',' order by day) from public.scores where player='${u}'`);
  const play=(p,d,pts)=>p.evaluate(([day,pts])=>{localStorage['fifty-fast-daily']=JSON.stringify({mode:'daily',day,i:8,set:[...Array(7).fill({q:'x',a:'Ohio',st:['OH']}),{list:1,secs:45,st:[...'abcdefghij']}],done:[...Array(7).fill({pts,t:3,tier:'fast'}),{pts:3000,t:30,got:[...'abcdefghij']}]});document.dispatchEvent(new Event('round-over'))},[d,pts]);
  await sign(p,who,true);await sign(q,who);const u=(await get(p,'account')).uid;sql(`update auth.users set created_at=now()-interval '9 days' where id='${u}'`);
  await p.context().setOffline(true);for(const [d,n] of [[day-2,500],[day-1,600],[day,700]])await play(p,d,n);await p.waitForTimeout(2500);assert.equal(has(u),'');assert.equal((await get(p,'account')).late.length,3);
  await p.context().setOffline(false);await sync(p);await p.waitForTimeout(800);assert.equal(has(u),`${day-2}:6500,${day-1}:7200,${day}:7900`);
  assert.equal((await get(p,'account')).late,undefined);assert.equal(sql(`select data#>>'{progress,daily,day}' from public.progress where player='${u}'`),String(day));
  // Finished offline here, while another device already saved a newer game: both count, and the newer one stays.
  sql(`delete from public.scores where player='${u}'`);await p.context().setOffline(true);await play(p,day-1,400);await answer(p,'late|y',2);sql(`update public.progress set data=data #- '{progress,daily}' where player='${u}'`);await play(q,day,900);await sync(q);await p.context().setOffline(false);await sync(p);await p.waitForTimeout(800);
  assert.equal(has(u),`${day-1}:5800,${day}:9300`);assert.equal(sql(`select data#>>'{progress,daily,day}' from public.progress where player='${u}'`),String(day));await sync(q);assert.equal(await count(q,'late|y'),2);
  sql(`delete from auth.users where id='${u}'`);await p.context().close();await q.context().close();
 });
 await check('nobody else\'s email, progress or places can be read',async()=>{
  for(const t of ['progress','players']){const[s,rows]=await api(`/rest/v1/${t}?select=*`,B);assert.equal(s,200);assert(rows.every(r=>r.player===ub),t)}
  for(const t of ['scores','tags','names_used','reports','refused_names','users'])assert((await api(`/rest/v1/${t}?select=*`,B))[0]>=400,t);
  const told=JSON.stringify([await rpc('leaderboard',B),await rpc('leaderboard',''),await rpc('leaderboard','',{skip:100})]);assert(told.includes(ann));for(const s of [ua,ub,'@example.com','x|y'])assert(!told.includes(s),s);
  assert((await api('/auth/v1/admin/users',B))[0]>=400);assert((await api('/auth/v1/admin/users/'+ua,B))[0]>=400);
  assert((await api('/auth/v1/user',B))[1].id===ub);
 });
 await check('nobody else\'s data can be changed',async()=>{
  const was=sql(`select md5(data::text) from public.progress where player='${ua}'`);
  assert.deepEqual(await api('/rest/v1/progress?player=eq.'+ua,B,{method:'PATCH',body:'{"data":{}}'}),[200,[]]);
  assert((await api('/rest/v1/progress?on_conflict=player',B,{method:'POST',body:JSON.stringify({player:ua,data:{}})}))[0]>=400);
  for(const m of ['PATCH','DELETE'])assert((await api('/rest/v1/players?player=eq.'+ua,B,{method:m,body:'{"name":"zzz"}'}))[0]>=400);
  assert((await api('/rest/v1/scores',B,{method:'POST',body:JSON.stringify({player:ub,day:1,points:10000})}))[0]>=400);
  assert.equal(sql(`select md5(data::text) from public.progress where player='${ua}'`),was);
 });
 await check('two devices saving at the same moment both count',async()=>{
  const c=await dev();await sign(c,ann);await sync(a);const n=await count(a,'x|y');await answer(a,'x|y',2);await answer(c,'x|y',5);await answer(c,'only on c|y');
  await Promise.all([sync(a),sync(c)]);await sync(a);await sync(c);assert.equal(await count(a,'x|y'),n+7);assert.equal(await count(c,'x|y'),n+7);assert.equal(await count(a,'only on c|y'),1);await c.context().close();
 });
 await check('a sign-in that ran out keeps progress, says so, and picks up again',async()=>{
  const n=await count(a,'x|y');await answer(a,'x|y',4);
  sql(`delete from auth.sessions where user_id='${ua}'`);
  await a.evaluate(()=>{const s=JSON.parse(localStorage['knowmy50-session']);s.expires_at=1;s.expires_in=0;localStorage['knowmy50-session']=JSON.stringify(s)});
  await a.reload();await a.waitForFunction(()=>JSON.parse(localStorage['fifty-fast-account']).out);assert.equal(await count(a,'x|y'),n+4);
  await a.click('[data-tab=stats]');assert.match(await a.textContent('#stats-where'),/signed out/);await a.click('[data-tab=home]');
  await answer(a,'x|y');await sign(a,ann);await sync(a);assert.equal(await count(a,'x|y'),n+5);assert.doesNotMatch(await a.textContent('#stats-where'),/signed out/);
  assert.equal(sql(`select data#>>'{progress,stats,q,x|y,0}' from public.progress where player='${ua}'`),String(n+5));
 });
 await check('signing out without a connection keeps progress and removes the sign-in',async()=>{
  const n=await count(a,'x|y');await a.context().setOffline(true);await answer(a,'x|y',2);await a.click('#login');await a.click('text=Sign out');await a.waitForFunction(()=>!document.querySelector('#account-box').checkVisibility());
  assert.equal(await count(a,'x|y'),n+2);assert(!await a.evaluate(()=>localStorage['knowmy50-session']),'the sign-in is still in the browser');
  await a.context().setOffline(false);await sign(a,bob);assert.equal(await count(a,'x|y'),0);assert.equal(await count(a,'secret of bob|y'),2);
  await a.click('#login');await a.click('text=Sign out');await a.waitForFunction(()=>!document.querySelector('#account-box').checkVisibility());await sign(a,ann);await sync(a);assert.equal(await count(a,'x|y'),n+2);assert.equal(await count(a,'secret of bob|y'),0);
 });
 await check('progress of a kind this copy of the game doesn\'t know stays in the account',async()=>{
  sql(`update public.progress set data=jsonb_set(jsonb_set(data,'{progress,future}','{"k":1}'),'{progress,stats,later}','5') where player='${ua}'`);
  await answer(a,'x|y');await sync(a);await sync(a);assert.equal(sql(`select data#>>'{progress,future,k}',data#>>'{progress,stats,later}' from public.progress where player='${ua}'`),'1|5');
 });
 await check('someone who has answered every question can still save',async()=>{
  const c=await dev();await c.evaluate(()=>{const q={};for(let i=0;i<14100;i++)q[('Which city has more people: Fort Wayne, IN or Charlotte, NC? '+i+'|Charlotte, NC')]=[12,10,45.67,1.23,1798412345678,0];localStorage['fifty-fast-stats']=JSON.stringify({v:1,q,lists:{},days:{},long:0})});
  await sign(c,'max'+id%1e8,true);await c.context().close();
 });
 await check('saving downloads the progress again only after another device saved, and redraws nothing when there is no news',async()=>{
  await sync(a);await sync(a);let full=0;const seen=r=>{if(/select=version%2Cdata($|&)/.test(r.url()))full++};a.on('request',seen);
  await a.evaluate(()=>{window.drawn=0;document.addEventListener('progress-changed',()=>drawn++)});
  for(let i=0;i<3;i++){await answer(a,'traffic '+'cab'[i]+'|y');await sync(a)}assert.deepEqual([full,await a.evaluate(()=>drawn)],[0,0]);
  const c=await dev();await sign(c,ann);await answer(c,'traffic c|y',4);await sync(c);await sync(a);assert.deepEqual([full,await a.evaluate(()=>drawn),await count(a,'traffic c|y')],[1,1,5]);
  assert.equal(sql(`select data#>>'{progress,stats,q,traffic b|y,0}' from public.progress where player='${ua}'`),'1');await c.context().close();a.off('request',seen);
 });
 await check('a save is one request, practice waits, and coming back soon asks nothing',async()=>{
  const p=await dev(),asked=[];await sign(p,ann);await p.waitForTimeout(500);p.on('request',r=>{const u=new URL(r.url());if(u.origin===C&&r.method()!=='OPTIONS'&&!/leaderboard/.test(u))asked.push(r.method()+' '+u.pathname.replace('/rest/v1/',''))});
  const over=()=>p.evaluate(()=>document.dispatchEvent(new Event('round-over'))),took=()=>asked.splice(0).join(),hide=yes=>p.evaluate(yes=>{Object.defineProperty(document,'hidden',{value:yes,configurable:true});document.dispatchEvent(new Event('visibilitychange'))},yes);
  await answer(p,'one|y');await over();await p.waitForTimeout(2200);assert.equal(took(),'','practice was saved at once');assert.match(await p.textContent('#stats-where'),/in a few minutes/);
  await hide(true);await p.waitForTimeout(700);assert.equal(took(),'PATCH progress');assert.equal(sql(`select data#>>'{progress,stats,q,one|y,0}' from public.progress where player='${ua}'`),'1');
  await hide(false);await p.reload();await p.waitForTimeout(1200);assert.equal(took(),'','coming back soon');
  await answer(p,'two|y');await p.reload();await p.waitForTimeout(1200);assert.equal(took(),'PATCH progress','left without saving');
  // in the middle of a game: saved when the player leaves, and nothing on the device changes even when another device has saved
  await answer(p,'three|y');await p.evaluate(()=>document.body.classList.add('play'));await hide(true);await p.waitForTimeout(700);assert.equal(took(),'PATCH progress');await hide(false);
  await answer(a,'away|y');await sync(a);await answer(p,'four|y');await hide(true);await p.waitForTimeout(700);assert.equal(took(),'PATCH progress');assert.equal(await count(p,'away|y'),0);await hide(false);
  await p.evaluate(()=>document.body.classList.remove('play'));await sync(p);await sync(a);for(const x of [p,a])for(const q of ['one|y','two|y','three|y','four|y','away|y'])assert.equal(await count(x,q),1,q);
  // the daily game is saved at once, then a round of practice after it waits again
  took();const day=+sql("select (now() at time zone 'utc')::date - date '2026-12-26'");
  await p.evaluate(day=>{localStorage['fifty-fast-daily']=JSON.stringify({mode:'daily',day,i:8,set:[...Array(7).fill({q:'x',a:'Ohio',st:['OH']}),{list:1,secs:45,st:[...'abcdefghij']}],done:[...Array(7).fill({pts:500,t:3,tier:'fast'}),{pts:3000,t:30,got:[...'abcdefghij']}]});document.dispatchEvent(new Event('round-over'))},day);
  await p.waitForTimeout(2200);assert.equal(took(),'PATCH progress');assert.equal(sql(`select points from public.scores where player='${ua}' and day=${day}`),'6500');await answer(p,'five|y');await over();await p.waitForTimeout(2200);assert.equal(took(),'');
  await p.context().close();
 });
 await check('deleting an account leaves nothing of it',async()=>{
  await rpc('leaderboard',B);const tag=sql(`select tag from public.tags where player='${ua}'`);assert.equal((await rpc('report_name',B,{tag,seen:ann}))[1],'ok');
  const tagB=sql(`select tag from public.tags where player='${ub}'`);assert.equal((await rpc('report_name',await token(a),{tag:tagB,seen:bob}))[1],'ok');
  sql(`insert into public.scores values('${ua}',1,5000)`);const T=await token(a);assert(dump().includes(ann));
  await a.click('#login');await a.click('text=Delete account');await a.click('#account-box .go:has-text("Delete")');await a.waitForSelector('text=Account deleted');
  const left=dump().split('\n').filter(l=>l.includes(ua)||l.includes(ann)||l.includes(tag));assert.deepEqual(left.map(l=>l.slice(0,220)),[]);
  assert.deepEqual((await api('/rest/v1/progress?select=player',T))[1],[]);assert((await rpc('set_name',T,{name:'ghost'}))[1]!=='ok');assert.equal(sql("select count(*) from public.players where name='ghost'"),'0');
  assert(await count(a,'x|y')>0,'progress stays here');assert.equal(sql(`select count(*) from public.progress where player='${ub}'`),'1');
 });
 console.log('errors',[...new Set(errs)],bad.length?'FAILED '+bad.length:'all ok');await b.close();process.exit(bad.length?1:0);
})().catch(e=>{console.error(e,errs);process.exit(1)});
