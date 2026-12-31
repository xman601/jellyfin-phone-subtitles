// One account, two devices: something was played on a phone that never said it stopped, then the TV starts.
// Usage: node switch.js PORT
const {chromium,devices}=require('playwright');const fs=require('fs');const P=process.argv[2];const E=JSON.parse(fs.readFileSync(`env${P}.json`));
const sl=ms=>new Promise(r=>setTimeout(r,ms));const ok=(n,c,x='')=>console.log(c?'PASS':'FAIL',P,n,x);const D=devices['iPhone 13'];delete D.defaultBrowserType;
const T={},PH=E.items['Web Film'],TV=E.items['Test Film'];
const call=async(m,p,b,dev)=>{const r=await fetch(E.base+p,{method:m,headers:{...(b&&{'Content-Type':'application/json'}),Authorization:`MediaBrowser Client="${dev==='TV'?'Jellyfin for Android TV':'Jellyfin Mobile'}", Device="${dev}", DeviceId="sw-${dev}", Version="1", Token="${T[dev]||E.token}"`},body:b&&JSON.stringify(b)});const x=await r.text();return x?JSON.parse(x):null};
const rep=(dev,kind,it,sec,paused=false)=>call('POST','/Sessions/Playing'+kind,{ItemId:it,MediaSourceId:it,PositionTicks:Math.round(sec*1e7),IsPaused:paused,CanSeek:true},dev);
(async()=>{const b=await chromium.launch();let g,beat;try{
const u='erin'+Date.now();await call('POST','/Users/New',{Name:u,Password:'pw'},'setup');
for(const d of['Phone','TV'])T[d]=(await (await fetch(E.base+'/Users/AuthenticateByName',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`MediaBrowser Client="${d==='TV'?'Jellyfin for Android TV':'Jellyfin Mobile'}", Device="${d}", DeviceId="sw-${d}", Version="1"`},body:JSON.stringify({Username:u,Pw:'pw'})})).json()).AccessToken;
const key=(await call('POST','/PhoneSubs/me/on',null,'TV')).key;
g=await(await b.newContext({...D})).newPage();await g.goto(E.base+'/PhoneSubs#k='+key);await g.tap('#go');
await rep('Phone','',PH,30);await g.waitForFunction(()=>/Web Film/.test(document.querySelector('#title').textContent),null,{timeout:8000});ok('follows the phone',true);
await rep('Phone','/Progress',PH,33,true); // paused, then the app is swiped away without a stop
await sl(1000);let t0=Date.now();await rep('TV','',TV,100);beat=setInterval(()=>rep('TV','/Progress',TV,100+(Date.now()-t0)/1000),3000);
await sl(5000);const title=await g.locator('#title').textContent();await g.screenshot({path:`shots/switch${P}.png`});
ok('moves to the TV by itself',/Test Film/.test(title),title);
ok('can switch by hand',await g.locator('#track option[value=switch]').count()===1);
if(await g.locator('#other').count()){
// both really playing: must not jump, but must offer
await rep('Phone','/Progress',PH,40);await sl(1500);ok('stays on the TV when the phone plays too',/Test Film/.test(await g.locator('#title').textContent()));
await g.waitForSelector('#other:not([hidden])');ok('offers the other screen',/Phone/.test(await g.locator('#other').textContent()));await g.screenshot({path:`shots/offer${P}.png`});
await g.tap('#other');await g.waitForFunction(()=>/Web Film/.test(document.querySelector('#title').textContent),null,{timeout:5000});ok('switches on tap',true);
await sl(4000);ok('stays where the person chose',/Web Film/.test(await g.locator('#title').textContent()));
clearInterval(beat);await rep('TV','/Stopped',TV,120);await rep('Phone','/Stopped',PH,45);
await g.waitForSelector('text=Nothing is playing');await call('GET','/Users/Me',null,'TV');
const me=await call('GET','/PhoneSubs/me',null,'TV');ok('setup lists idle TV',me.screens.some(s=>s.device==='TV'&&!s.playing),JSON.stringify(me.screens));}
}catch(e){console.log('FAIL',P,e.message.slice(0,300))}clearInterval(beat);await b.close()})();
