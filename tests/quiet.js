// An app closed in the middle of playing, and subtitles that take long to extract. Usage: node quiet.js PORT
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
let n=0;await g.route('**/PhoneSubs/cues/**',r=>n++<5?r.fulfill({status:202}):r.continue());
await sl(1000);let t0=Date.now();await rep('TV','',TV,100);beat=setInterval(()=>rep('TV','/Progress',TV,100+(Date.now()-t0)/1000),3000);
await sl(3000);ok('no jump while both look active',/Web Film/.test(await g.locator('#title').textContent()));
await g.waitForFunction(()=>/Test Film/.test(document.querySelector('#title').textContent),null,{timeout:45000});ok('moves once the closed app goes quiet',true,Math.round((Date.now()-t0)/1000)+' s');
await g.waitForFunction(()=>/ 1\d\ds/.test(document.querySelector('#now').textContent),null,{timeout:15000});ok('keeps waiting for slow subtitles',n>5,n+' requests');
await g.evaluate(()=>document.querySelector('#lines').click());
}catch(e){console.log('FAIL',P,e.message.slice(0,300))}clearInterval(beat);await b.close()})();
