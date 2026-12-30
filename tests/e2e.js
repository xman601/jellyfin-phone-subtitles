const {chromium,devices}=require('playwright');const fs=require('fs');const P=process.argv[2];const E=JSON.parse(fs.readFileSync(`env${P}.json`));
const sl=ms=>new Promise(r=>setTimeout(r,ms));const ok=(n,c,x='')=>console.log(c?'PASS':'FAIL',P,n,x);
const D=devices['iPhone 13'];delete D.defaultBrowserType;
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});let tv,ph;
try{
const tvc=await b.newContext({viewport:{width:1280,height:800}});tv=await tvc.newPage();const terr=[];tv.on('pageerror',e=>terr.push(e.message));
await tv.goto(E.base+'/web/');
await tv.waitForSelector('#txtManualName, .btnManual, .cardImageContainer',{timeout:30000});await sl(1000);
if(!await tv.locator('#txtManualName').isVisible())await tv.locator('.btnManual').click();
await tv.fill('#txtManualName','admin');await tv.fill('#txtManualPassword','test1234');await tv.keyboard.press('Enter');await sl(4000);
// admin page
await tv.goto(E.base+'/web/#/configurationpage?name=Phone%20Subtitles');
await tv.waitForSelector('.psQr svg',{timeout:15000});await sl(700);const link=await tv.locator('.psLink').textContent();
ok('admin page QR',link.includes('/PhoneSubs#k='+E.key),link.replace(E.key,'KEY'));await tv.screenshot({path:`shots/admin${P}.png`});
// phone before anything plays
const pc=await b.newContext({...D});ph=await pc.newPage();const errs=[];ph.on('pageerror',e=>errs.push(e.message));
await ph.goto(link);await ph.screenshot({path:`shots/start${P}.png`});await ph.tap('#go');await ph.waitForSelector('text=Nothing is playing');ok('idle message',true);
// play
await tv.goto(E.base+'/web/#/details?id='+E.items['Web Film']);await sl(2500);await tv.locator('.btnPlay:visible').first().click();
await tv.waitForFunction(()=>{const v=document.querySelector('video');return v&&v.currentTime>1},null,{timeout:30000});
await ph.waitForSelector('#live:not([hidden])',{timeout:8000});await ph.waitForFunction(()=>document.querySelector('#now').textContent,null,{timeout:15000});
ok('subtitles appear',true,JSON.stringify(await ph.locator('#now').textContent()));
const media=()=>tv.evaluate(()=>document.querySelector('video').currentTime);
// drift: compare the cue on the phone with the video's true time
const drift=async()=>{ // wait for cue change on phone, read video time then
 const txt=await ph.evaluate(()=>new Promise(r=>{const n=document.querySelector('#now');const o=new MutationObserver(()=>{if(n.textContent){o.disconnect();r(n.textContent)}});o.observe(n,{childList:true,characterData:true,subtree:true})}));
 const t=await media();return +(t-Number(txt.match(/ (\d+)s/)[1])).toFixed(2)};
const d=[];for(let i=0;i<5;i++)d.push(await drift());ok('in sync while playing',d.every(x=>Math.abs(x)<0.6),'drift s '+d);
await ph.screenshot({path:`shots/live${P}.png`});
await tv.evaluate(()=>{document.querySelector('video').currentTime=150});await sl(1500);const d2=[await drift(),await drift()];ok('in sync after seek',d2.every(x=>Math.abs(x)<0.6),'drift s '+d2);
await tv.evaluate(()=>document.querySelector('video').pause());await ph.waitForFunction(()=>document.querySelector('#note').textContent==='Paused',null,{timeout:5000});ok('pause',true);
const c1=await ph.locator('#clock').textContent();await sl(2000);ok('phone holds while paused',c1===await ph.locator('#clock').textContent(),c1);
await tv.evaluate(()=>document.querySelector('video').play());
// controls
await ph.tap('#lines');await ph.selectOption('#track',{index:1});await ph.waitForFunction(()=>/española/.test(document.querySelector('#now').textContent),null,{timeout:10000});ok('switch language',true);
await ph.tap('#lines');await ph.tap('[data-set=offset][data-by="250"]');ok('offset',(await ph.locator('#offsetText').textContent())==='0.25 s later');
for(let i=0;i<14;i++)await ph.tap('[data-set=size][data-by="4"]');await sl(300);
ok('no sideways overflow at largest text',await ph.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await ph.screenshot({path:`shots/big${P}.png`});
await ph.setViewportSize({width:750,height:342});await sl(300);await ph.screenshot({path:`shots/land${P}.png`});await ph.setViewportSize({width:390,height:664});
await sl(6500);ok('controls hide',await ph.evaluate(()=>getComputedStyle(document.querySelector('#bar')).opacity==='0'));
const lateD=[await drift()];ok('offset applied',lateD[0]>0.1&&lateD[0]<0.9,lateD+'');
ok('awake video or lock',await ph.evaluate(()=>!!navigator.wakeLock||!document.querySelector('#awake').paused));
// speed
await tv.evaluate(()=>{document.querySelector('video').playbackRate=1.5});await sl(9000);const ds=[];for(let i=0;i<3;i++)ds.push(await drift());console.log('INFO',P,'drift at 1.5x',ds+'');
await tv.goBack();await ph.waitForSelector('text=Nothing is playing',{timeout:8000});ok('stop',true);
ok('no page errors',!errs.length,errs.join('|'));
}catch(e){console.log('FAIL',P,e.message.slice(0,400));if(tv)await tv.screenshot({path:`shots/failtv${P}.png`});if(ph)await ph.screenshot({path:`shots/failph${P}.png`})}
await b.close()})();
