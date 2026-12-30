// Non-admin users turning the plugin on for themselves. Usage: node users.js PORT (needs envPORT.json from setup.py)
const {chromium,devices}=require('playwright');const fs=require('fs');const P=process.argv[2];const E=JSON.parse(fs.readFileSync(`env${P}.json`));
const sl=ms=>new Promise(r=>setTimeout(r,ms));const ok=(n,c,x='')=>console.log(c?'PASS':'FAIL',P,n,x);const D=devices['iPhone 13'];delete D.defaultBrowserType;
const it=E.items['Test Film'],CFG='/Plugins/b0d7a3c4-52a1-4e0e-9d0b-6f2f0c1c7e85/Configuration';
const call=async(m,p,b,t,dev='setup')=>{const r=await fetch(E.base+p,{method:m,headers:{...(b&&{'Content-Type':'application/json'}),Authorization:`MediaBrowser Client="Test", Device="${dev}", DeviceId="${dev}", Version="1"`+(t?`, Token="${t}"`:'')},body:b&&JSON.stringify(b)});const x=await r.text();let j=null;try{j=JSON.parse(x)}catch{}return{s:r.status,j}};
const state=async k=>{const r=await fetch(E.base+'/PhoneSubs/state',{headers:{'X-PhoneSubs-Key':k}});return{s:r.status,j:r.ok?await r.json():null}};
const play=(t,dev,sec)=>call('POST','/Sessions/Playing',{ItemId:it,MediaSourceId:it,PositionTicks:sec*1e7,IsPaused:false,CanSeek:true},t,dev);
(async()=>{const b=await chromium.launch();let ph,web;try{
const id=Date.now(),A='alice'+id,B='bob'+id,T={};
for(const n of[A,B]){await call('POST','/Users/New',{Name:n,Password:'pw12345'},E.token);T[n]=(await call('POST','/Users/AuthenticateByName',{Username:n,Pw:'pw12345'},null,'tv-'+n)).j.AccessToken}
const meA=await call('GET','/PhoneSubs/me',null,T[A]);ok('starts off, not admin',meA.s===200&&!meA.j.on&&!meA.j.key);
ok('signed out refused',(await call('GET','/PhoneSubs/me')).s===401&&(await call('POST','/PhoneSubs/me/on')).s===401);
ok('user cannot read admin config',(await call('GET',CFG,null,T[A])).s===403);
// phone sign in
const pc=await b.newContext({...D});ph=await pc.newPage();const errs=[];ph.on('pageerror',e=>errs.push(e.message));ph.on('dialog',d=>d.accept());
await ph.goto(E.base+'/PhoneSubs');await ph.tap('#setup');await ph.waitForSelector('#signin:not([hidden])');await sl(500);await ph.screenshot({path:`shots/signin${P}.png`});
await ph.fill('[name=user]',A);await ph.fill('[name=password]','nope');await ph.tap('#login button');await ph.waitForSelector('text=Wrong username or password');ok('wrong password message',true);
await ph.fill('[name=password]','pw12345');await ph.tap('#login button');await ph.waitForSelector('#off:not([hidden])');await ph.screenshot({path:`shots/off${P}.png`});
await ph.tap('#turnOn');await ph.waitForSelector('#on:not([hidden])');ok('turn on',true);await ph.screenshot({path:`shots/on${P}.png`,fullPage:true});
await ph.reload();await ph.waitForSelector('#on:not([hidden])');ok('stays signed in',true);
const kA=(await call('GET','/PhoneSubs/me',null,T[A])).j.key;const kB=(await call('POST','/PhoneSubs/me/on',null,T[B])).j.key;
ok('own codes',kA&&kB&&kA!==kB);ok('turning on again keeps code',(await call('POST','/PhoneSubs/me/on',null,T[A])).j.key===kA);
// scope
await play(T[B],'tv-'+B,100);let sA=(await state(kA)).j,sB=(await state(kB)).j;ok('A cannot see B',sA.playing.length===0&&sA.owner===A);ok('B sees own',sB.playing.length===1);
const c=await fetch(E.base+`/PhoneSubs/cues/${sB.playing[0].id}/2`,{headers:{'X-PhoneSubs-Key':kA}});ok('A cannot read B subtitles',c.status===404);
await ph.tap('#use');await ph.tap('#go');await ph.waitForSelector('text=This code follows '+A);await ph.screenshot({path:`shots/idle${P}.png`});
await play(T[A],'tv-'+A,30);await ph.waitForFunction(()=>/ [34]\ds/.test(document.querySelector('#now').textContent),null,{timeout:15000});ok('phone shows own subtitles only',(await state(kA)).j.playing.length===1);
// household switch must not disturb user codes
const cfg=(await call('GET',CFG,null,E.token)).j;ok('household sees both',(await state(cfg.JoinKey)).j.playing.length>=2);
await call('POST',CFG,{...cfg,HouseholdCodeEnabled:false},E.token);ok('household off',(await state(cfg.JoinKey)).s===401);ok('user codes survive admin save',(await state(kA)).s===200);await call('POST',CFG,cfg,E.token);
// replace, off
const k2=(await call('POST','/PhoneSubs/me/replace',null,T[A])).j.key;ok('replace',k2!==kA&&(await state(kA)).s===401&&(await state(k2)).s===200);
await ph.waitForSelector('text=This code no longer works',{timeout:5000});ok('old phone cut off at once',true);
await ph.tap('#setup');await ph.waitForSelector('#on:not([hidden])');await ph.tap('#turnOff');await ph.waitForSelector('#off:not([hidden])');ok('turn off',(await state(k2)).s===401);ok('B unaffected',(await state(kB)).s===200);
// quick connect
await ph.tap('#signOut');await ph.waitForSelector('#signin:not([hidden])');await ph.waitForSelector('#quick:not([hidden])');await ph.tap('#quick');await ph.waitForSelector('#waiting:not([hidden])');const code=await ph.locator('#code').textContent();
await call('POST','/QuickConnect/Authorize?code='+code,null,T[A]);await ph.waitForSelector('#off:not([hidden])',{timeout:10000});ok('quick connect',(await ph.locator('#who span').textContent()).endsWith(A));
// already signed in to the web app
const wc=await b.newContext({viewport:{width:1100,height:800}});web=await wc.newPage();await web.goto(E.base+'/web/');await web.waitForSelector('#txtManualName, .btnManual, .cardImageContainer',{timeout:30000});await sl(1000);
if(!await web.locator('#txtManualName').isVisible())await web.locator('.btnManual').click();await web.fill('#txtManualName',B);await web.fill('#txtManualPassword','pw12345');await web.keyboard.press('Enter');await sl(4000);
await web.goto(E.base+'/PhoneSubs/setup');await web.waitForSelector('#on:not([hidden])',{timeout:8000});ok('uses web app sign-in',(await web.locator('#who span').textContent()).endsWith(B)&&await web.locator('#signOut').isHidden());
ok('no page errors',!errs.length,errs.join('|'));fs.writeFileSync(`kb${P}`,kB);
}catch(e){console.log('FAIL',P,e.message.slice(0,400));if(ph)await ph.screenshot({path:`shots/failu${P}.png`})}
await b.close()})();
