const {chromium,devices}=require('playwright');const fs=require('fs');const P=process.argv[2];const E=JSON.parse(fs.readFileSync(`env${P}.json`));
const sl=ms=>new Promise(r=>setTimeout(r,ms));const ok=(n,c,x='')=>console.log(c?'PASS':'FAIL',P,n,x);const D=devices['iPhone 13'];delete D.defaultBrowserType;
const it=E.items['Test Film'];const T={};
const call=async(dev,p,b)=>{const r=await fetch(E.base+p,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`MediaBrowser Client="Test", Device="${dev}", DeviceId="${dev}", Version="1"`+(T[dev]?`, Token="${T[dev]}"`:'')},body:JSON.stringify(b)});const t=await r.text();return t?JSON.parse(t):0};
const rep=(dev,k,s)=>call(dev,'/Sessions/Playing'+k,{ItemId:it,MediaSourceId:it,PositionTicks:s*1e7,IsPaused:false,CanSeek:true});
(async()=>{const b=await chromium.launch();let ph,ad;try{
for(const d of['Living room','Bedroom']){T[d]=(await call(d,'/Users/AuthenticateByName',{Username:'admin',Pw:'test1234'})).AccessToken;await rep(d,'',d=='Bedroom'?300:30)}
const pc=await b.newContext({...D});await pc.addInitScript(()=>{Object.defineProperty(Navigator.prototype,'wakeLock',{value:undefined})});ph=await pc.newPage();
await ph.goto(E.base+'/PhoneSubs');ok('no key message',await ph.locator('text=Scan the QR code to join').isVisible());
await ph.goto(E.base+'/PhoneSubs#k='+E.key);await ph.reload();await ph.tap('#go');await ph.waitForSelector('#choose:not([hidden])');await ph.screenshot({path:`shots/choose${P}.png`});
await ph.tap('#choose button:has-text("Bedroom")');await ph.waitForFunction(()=>/ 3\d\ds/.test(document.querySelector('#now').textContent),null,{timeout:15000});ok('screen chooser',true);
ok('silent video plays without wake lock',await ph.evaluate(()=>{const v=document.querySelector('#awake');return !v.paused&&v.currentTime>0}));
await ph.tap('#lines');for(let i=0;i<12;i++)await ph.tap('[data-set=size][data-by="4"]');
const fits=()=>ph.evaluate(()=>{const l=document.querySelector('#lines').getBoundingClientRect(),n=document.querySelector('#now').getBoundingClientRect();return n.height>0?n.top>=l.top-1&&n.bottom<=l.bottom+1:null});
const F=async n=>{let r=null;for(let i=0;i<30&&r===null;i++){r=await fits();await sl(150)}ok('largest text not cut off '+n,r===true)};
await F('portrait');await ph.screenshot({path:`shots/big${P}.png`});await ph.setViewportSize({width:750,height:342});await sl(400);await F('landscape');await ph.screenshot({path:`shots/land${P}.png`});await ph.setViewportSize({width:390,height:664});
await ph.tap('#lines');await ph.selectOption('#track','switch');await ph.waitForSelector('#choose:not([hidden])');ok('switch screens',true);await ph.tap('#choose button:has-text("Living")');await ph.waitForSelector('#live:not([hidden])');
const ac=await b.newContext({viewport:{width:1280,height:900}});ad=await ac.newPage();await ad.goto(E.base+'/web/');await ad.waitForSelector('#txtManualName, .btnManual, .cardImageContainer',{timeout:30000});await sl(1000);
if(!await ad.locator('#txtManualName').isVisible())await ad.locator('.btnManual').click();await ad.fill('#txtManualName','admin');await ad.fill('#txtManualPassword','test1234');await ad.keyboard.press('Enter');await sl(4000);
await ad.goto(E.base+'/web/#/configurationpage?name=Phone%20Subtitles');await ad.waitForSelector('.psQr svg');await sl(500);
await ad.fill('.psAddress','http://192.168.1.10:8096/');await ad.click('.psForm button[type=submit]');await ad.waitForFunction(()=>document.querySelector('.psLink').textContent.startsWith('http://192.168.1.10:8096/PhoneSubs#k='),null,{timeout:8000});ok('save address',true);
await ad.click('.psReset');await sl(800);await ad.screenshot({path:`shots/confirm${P}.png`});await ad.locator('.dialog button.button-submit, .dialog button:has-text("OK"), .MuiDialog-root button:has-text("OK"), .dialog button:has-text("Got It")').first().click();
await ad.waitForFunction(k=>!document.querySelector('.psLink').textContent.includes(k),E.key,{timeout:8000});ok('replace code',true);
await ph.waitForSelector('text=This link no longer works',{timeout:20000});ok('old phones cut off',true);
}catch(e){console.log('FAIL',P,e.message.slice(0,400));if(ad)await ad.screenshot({path:`shots/failad${P}.png`});if(ph)await ph.screenshot({path:`shots/failph${P}.png`})}
await b.close()})();
