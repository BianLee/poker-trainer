const {chromium}=require(process.argv[2]),assert=require('assert');const U='http://localhost:8123/fifty-fast/';
const S=process.argv[3],{createHmac}=require('crypto'),b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt=o=>{const h=b64({alg:'HS256',typ:'JWT'})+'.'+b64({exp:Math.floor(Date.now()/1000)+3000,...o});return h+'.'+createHmac('sha256',S).update(h).digest('base64url')};
const ANON=jwt({role:'anon'}),C='http://localhost:54321',CFG=`window.KnowMy50Cloud={url:'${C}',key:'${ANON}'};`;
const errs=[];
// The game looks for news from other devices once its last save is two minutes old. Here every opening and return comes later than that.
const LATER=()=>{if(!location.host)return;const old=()=>{const a=JSON.parse(localStorage['fifty-fast-account']||'null');if(a&&a.at)localStorage['fifty-fast-account']=JSON.stringify({...a,at:1})};old();addEventListener('online',old)};
(async()=>{
 const b=await chromium.launch();;
 const dev=async(who,o={})=>{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',...o});  await c.route('**/cloud-config.js*',r=>r.fulfill({contentType:'text/javascript',body:CFG}));await c.addInitScript(LATER);const p=await c.newPage();p.who=who;p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));await p.goto(U);return p};
 const get=(p,k)=>p.evaluate(k=>JSON.parse(localStorage.getItem('fifty-fast-'+k)),k);
 const seed=(p,o)=>p.evaluate(o=>{for(const k in o)localStorage.setItem('fifty-fast-'+k,JSON.stringify(o[k]))},o);
 // Phones leave Places and Stats through the tab bar, and other screens through Back.
 const home=async p=>p.click(await p.locator('#tabs').isVisible()?'[data-tab=home]':'#back');
 const stats=async p=>{if(!await p.locator('#tabs').isVisible())await home(p);await p.click('[data-tab=stats]')};
 const made=new Set();   // the first time someone signs in, they sign up
 const fill=async(p,pass)=>{await p.fill('#account-box [type=email]',p.who+'@example.com');await p.fill('#account-box [type=password]',pass);await p.click('#account-box .go')};
 const signin=async p=>{const up=!made.has(p.who);made.add(p.who);await p.click(up?'#account-stats':'#login');await fill(p,'pass-'+p.who);await saved(p)};
 const saved=p=>p.waitForSelector('p:visible:has-text("Your progress is saved")');
 const id=Date.now(),ann='ann'+id,bob='bob'+id;
 const today=await (await dev(ann)).evaluate(()=>+document.querySelector('#step').textContent.replace(/\D/g,''));
 const st=(q,days={})=>({v:1,q,lists:{},days,long:0});
 // landing has no sign-in
 const a=await dev(ann); assert.equal(await a.locator('#home, #modes').filter({hasText:/sign in|save your/i}).count(),0); assert(!await a.locator('#account-stats').isVisible());
 await seed(a,{stats:st({'x|y':[5,3,9,2,100,1]},{[today]:4000}),streak:{n:1,last:today},best:{quick:500}});
 await stats(a); await a.screenshot({path:'/tmp/out.png',fullPage:true});
 await a.click('#account-stats'); await a.waitForSelector('#account-box .go:has-text("Create")'); await a.screenshot({path:'/tmp/box.png'}); await a.click('#account-back');
 // mistakes: a bad address, a short password, an account that doesn't exist
 await a.click('#account-stats'); await a.fill('#account-box [type=email]','nonsense'); await a.click('#account-box .go'); await a.waitForSelector('text=doesn’t look right');
 await fill(a,'short'); await a.waitForSelector('text=at least 8'); await a.click('text=I have an account'); assert.equal(await a.inputValue('#account-box [type=email]'),ann+'@example.com');
 await a.screenshot({path:'/tmp/signin.png'}); await fill(a,'not-the-password'); await a.waitForSelector('text=don’t match an account'); assert.equal(await get(a,'account'),null); await a.click('#account-back');
 await signin(a); await a.screenshot({path:'/tmp/in.png',fullPage:true});
 // second device, its own progress
 const c=await dev(ann); await seed(c,{stats:st({'x|y':[2,2,4,1.5,50,0]},{[today-1]:3000}),streak:{n:4,last:today-1},best:{quick:900}});
 await stats(c); await signin(c);
 assert.deepEqual((await get(c,'stats')).q['x|y'],[7,5,13,1.5,100,1]); assert.deepEqual(await get(c,'streak'),{n:5,last:today}); assert.equal((await get(c,'best')).quick,900);
 await a.reload(); await a.waitForFunction(()=>JSON.parse(localStorage['fifty-fast-streak']).n===5); await a.click('[data-tab=home]'); await a.waitForFunction(()=>/5-day/.test(document.querySelector('#score').textContent)); console.log('two devices ok');
 // places: logged on one device, shown on another, taken back there, gone from both
 if(await a.locator('#back').isVisible())await home(a); await a.click('[data-tab=places]'); assert(!await a.locator('#account-places').isVisible()); await a.click('#places-more'); await a.click('#places-rows .chip:has-text("Nevada")'); await a.waitForTimeout(6500);
 await c.reload(); await c.click('[data-tab=places]'); await c.click('#places-more'); await c.waitForSelector('#places-rows .chip[aria-pressed=true]:has-text("Nevada")'); await c.waitForTimeout(1200);
 await c.click('#places-rows .chip:has-text("Nevada")'); await c.click('#places-been'); await c.waitForTimeout(6500);
 await a.evaluate(()=>dispatchEvent(new Event('online'))); await a.waitForSelector('#places-rows .chip[aria-pressed=false]:has-text("Nevada")'); assert.match(await a.textContent('#places-note'),/saved to your account/); await home(a); await home(c); console.log('places ok');
 // lost acknowledgement
 await a.waitForTimeout(500);
 await a.evaluate(()=>{const s=JSON.parse(localStorage['fifty-fast-stats']);s.q['x|y'][0]++;s.q['x|y'][1]++;s.q['x|y'][4]=200;localStorage['fifty-fast-stats']=JSON.stringify(s)});
 let lost=0; await a.route('**/rest/v1/progress*',async r=>{ if(r.request().method()==='PATCH'&&lost++<1){await r.fetch();await r.abort();} else r.continue()});
 await a.evaluate(()=>dispatchEvent(new Event('online'))); await a.waitForTimeout(6000);
 await a.reload(); await a.waitForTimeout(2000); assert(lost>=1); assert.equal((await get(a,'stats')).q['x|y'][0],8);
 await c.reload(); await c.waitForTimeout(2000); assert.equal((await get(c,'stats')).q['x|y'][0],8); console.log('lost reply ok',lost);
 // offline play then back
 await c.context().setOffline(true); await c.click('#daily').catch(()=>{}); await c.waitForTimeout(300); if(await c.locator('#ask').isVisible())await home(c);
 await c.click('[data-open=trivia]'); await c.click('#mode-quick'); for(let i=0;i<150&&!await c.locator('#end').isVisible();i++){await c.click('#skip').catch(()=>{});await c.waitForTimeout(60)} assert(await c.locator('#end').isVisible());
 const n=Object.keys((await get(c,'stats')).q).length; assert(n>1); await c.waitForTimeout(2500); await c.context().setOffline(false); await c.waitForTimeout(3000);
 await a.reload(); await a.waitForTimeout(2000); assert.equal(Object.keys((await get(a,'stats')).q).length,n); console.log('offline ok',n);
 // someone else on the same computer
 await stats(a); await a.click('#login'); await a.click('text=Sign out'); await a.waitForSelector('#account-stats'); a.who=bob; await signin2(a);
 async function signin2(p){await signin(p);await p.waitForTimeout(500)}
 assert.equal((await get(a,'stats'))?.q?.['x|y'],undefined); assert(await a.locator('#stats-top').isVisible());
 await stats(a); await a.click('#login'); await a.click('text=Sign out'); await a.waitForSelector('#account-stats'); a.who=ann;await a.waitForTimeout(1200); await signin2(a);
 assert.equal((await get(a,'stats')).q['x|y'][0],8); console.log('two people ok');
 // rules: nobody else's progress can be read, changed or added to
 const uid=(await get(a,'account')).uid,A=jwt({role:'authenticated',aud:'authenticated',sub:uid}),bobId=(await get(a,'kept-'+bob+'@example.com')).account.uid,B=jwt({role:'authenticated',aud:'authenticated',sub:bobId});
 const go=async(path,t,o={})=>{const r=await fetch(C+'/rest/v1/'+path,{...o,headers:{apikey:ANON,authorization:'Bearer '+(t||ANON),'content-type':'application/json',prefer:'return=representation'}});let j=null;try{j=await r.json()}catch{}return [r.status,j]};
 const post=(player,data)=>({method:'POST',body:JSON.stringify({player,data})}),patch=o=>({method:'PATCH',body:JSON.stringify(o)});
 assert.equal((await go('progress?select=player',A))[1].length,1); assert.deepEqual((await go('progress?select=player',B))[1].map(r=>r.player),[bobId]);
 assert.deepEqual(await go('progress?select=data&player=eq.'+uid,B),[200,[]]); assert.equal((await go('progress?select=data',''))[0],401);
 assert.deepEqual(await go('progress?player=eq.'+uid,B,patch({data:{}})),[200,[]]); assert.equal((await go('progress?player=eq.'+uid,B,{method:'DELETE'}))[0],403); assert.equal((await go('progress?player=eq.'+uid,A,{method:'DELETE'}))[0],403);
 assert.equal((await go('progress?player=eq.'+bobId,B,patch({player:uid})))[0],403); assert.equal((await go('progress?player=eq.'+bobId,B,patch({version:1})))[0],403); assert.equal((await go('progress?player=eq.'+bobId,B,patch({data:{x:'y'.repeat(2500001)}})))[0],400);
 const no='00000000-0000-4000-8000-000000000001'; assert.equal((await go('progress',B,post(no,{})))[0],403); assert.equal((await go('progress',jwt({role:'authenticated',sub:no}),post(no,{})))[1].code,'23503'); assert.equal((await go('rpc/delete_account','',{method:'POST',body:'{}'}))[0],401);
 for(const t of ['users','sessions'])assert((await go(t,A))[0]>=400); console.log('rules ok');
 // delete on a, c finds out, keeps progress
 await stats(a); await a.click('#login'); await a.click('text=Delete account'); await a.waitForSelector('#account-box .go:has-text("Delete")'); await a.screenshot({path:'/tmp/del.png'}); await a.click('#account-box .go:has-text("Delete")'); await a.waitForSelector('text=Account deleted'); await a.click('#account-back'); assert(await a.locator('#account-stats').isVisible());
 assert.deepEqual((await go('progress?select=player',A))[1],[]); assert.equal((await go('progress?select=player',B))[1].length,1); assert.equal((await get(a,'stats')).q['x|y'][0],8); assert.equal(await get(a,'account'),null);
 // its address is that of a mode's own page by now, so the game is opened anew; opened again within two minutes, a device asks nothing, so its last save is made older
 await c.evaluate(()=>{const a=JSON.parse(localStorage['fifty-fast-account']);a.at-=3e5;localStorage['fifty-fast-account']=JSON.stringify(a)});
 await c.goto('http://localhost:8123/fifty-fast/'); await c.waitForTimeout(2500); assert.equal(await get(c,'account'),null); assert.equal((await get(c,'stats')).q['x|y'][0],8);
 await stats(c); made.delete(ann); await signin(c); assert.equal((await get(c,'stats')).q['x|y'][0],8); assert.deepEqual((await go('progress?select=player',A))[1],[]); console.log('delete ok');
 // offer after the daily game only
 const d=await dev('d'+id); await d.click('#daily'); for(let i=0;i<150&&!await d.locator('#end').isVisible();i++){await d.click('#skip').catch(()=>{});await d.waitForTimeout(60)} assert(await d.locator('#account-offer').isVisible()); await d.screenshot({path:'/tmp/end.png'});
 await d.click('#again'); for(let i=0;i<150&&!await d.locator('#end').isVisible();i++){await d.click('#skip').catch(()=>{});await d.waitForTimeout(60)} assert(!await d.locator('#account-offer').isVisible());
 // the Sign in button on the start page
 const t=await dev('t'+id,{viewport:{width:360,height:740}}); assert.equal(await t.getAttribute('#login','aria-label'),'Sign in'); await t.screenshot({path:'/tmp/login.png'}); assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth),360);
 await t.click('#login'); await t.waitForSelector('#account-box .go:text-is("Sign in")'); await t.screenshot({path:'/tmp/loginbox.png'}); await t.click('#account-box .other'); await fill(t,'pass-t'+id); await t.waitForFunction(()=>document.querySelector('#login').ariaLabel==='Account'&&!document.querySelector('#account-box').checkVisibility()); assert(await t.locator('#home').isVisible());
 await t.reload(); assert.equal(await t.getAttribute('#login','aria-label'),'Account'); await t.click('#login'); await saved(t); assert.match(await t.textContent('#account-box .who'),/^t\d+@/);
 await t.click('#account-box button:text-is("Sign out")'); await t.waitForFunction(()=>!document.querySelector('#account-box').checkVisibility()); assert.equal(await t.getAttribute('#login','aria-label'),'Sign in');
 // pressed before account.js has arrived
 await t.route('**/account.js*',async r=>{await new Promise(k=>setTimeout(k,1500));await r.continue()}); await t.reload({waitUntil:'commit'}); await t.click('#login'); assert(!await t.locator('#account-box').count()); await t.waitForSelector('#account-box .go:text-is("Sign in")'); console.log('start page button ok');
 console.log('errors',[...new Set(errs)]); await b.close();
})().catch(e=>{console.error(e,errs);process.exit(1)});
