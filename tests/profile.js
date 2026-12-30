// The link in the user menu. Usage: node profile.js PORT
const {chromium,devices}=require('playwright');const fs=require('fs');const P=process.argv[2];const E=JSON.parse(fs.readFileSync(`env${P}.json`));
const sl=ms=>new Promise(r=>setTimeout(r,ms));const ok=(n,c,x='')=>console.log(c?'PASS':'FAIL',P,n,x);const D=devices['iPhone 13'];delete D.defaultBrowserType;
const call=async(m,p,b,t)=>{const r=await fetch(E.base+p,{method:m,headers:{...(b&&{'Content-Type':'application/json'}),Authorization:`MediaBrowser Client="Test", Device="s", DeviceId="s", Version="1"`+(t?`, Token="${t}"`:'')},body:b&&JSON.stringify(b)});const x=await r.text();return x?JSON.parse(x):null};
(async()=>{const b=await chromium.launch();let g;try{
for(const h of[{},{'Accept-Encoding':'gzip, br'},{Range:'bytes=0-9'},{'If-Modified-Since':new Date().toUTCString()}]){const r=await fetch(E.base+'/web/',{headers:h}),t=await r.text();ok('page intact '+JSON.stringify(h),r.status===200&&t.endsWith('</script></body></html>')&&t.split('profile-link').length===2&&!r.headers.get('etag'))}
const j=await fetch(E.base+'/web/manifest.json');ok('other files untouched',j.ok&&!!j.headers.get('etag'));
const n='carol'+Date.now(),u=await call('POST','/Users/New',{Name:n,Password:'pw12345'},E.token);
const login=async(c,name,pw)=>{g=await c.newPage();const errs=[];g.on('pageerror',e=>errs.push(e.message));await g.goto(E.base+'/web/');await g.waitForSelector('#txtManualName, .btnManual, .cardImageContainer',{timeout:30000});await sl(1000);if(!await g.locator('#txtManualName').isVisible())await g.locator('.btnManual').click();await g.fill('#txtManualName',name);await g.fill('#txtManualPassword',pw);await g.keyboard.press('Enter');await sl(4000);return errs};
const errs=await login(await b.newContext({...D}),n,'pw12345');
const modern=g.locator('[aria-label="User Menu"]');
if(await modern.count()){await modern.click();const d=g.locator('#app-user-menu .lnkPhoneSubtitles');await d.waitFor({timeout:8000});await sl(500);await g.screenshot({path:`shots/drop${P}.png`});ok('in profile dropdown',(await d.count())===1);
await g.keyboard.press('Escape');await sl(500);await modern.click();await sl(500);ok('still one after reopening',(await d.count())===1);await d.click();await g.waitForSelector('#off:not([hidden])',{timeout:8000});ok('dropdown opens setup',true);await g.tap('#home');await g.waitForSelector('.lnkPhoneSubtitles',{timeout:15000})}
else await g.locator('.headerUserButton').click();
await g.waitForSelector('#myPreferencesMenuPage .lnkPhoneSubtitles',{timeout:8000});ok('link for ordinary user',(await g.locator('#myPreferencesMenuPage .lnkPhoneSubtitles').count())===1);await sl(400);await g.screenshot({path:`shots/menu${P}.png`});
await g.locator('.lnkSubtitlePreferences').click();await sl(1500);await g.goBack();await g.waitForSelector('#myPreferencesMenuPage .lnkPhoneSubtitles:visible');ok('still one after going back',(await g.locator('#myPreferencesMenuPage .lnkPhoneSubtitles:visible').count())===1);
await g.locator('#myPreferencesMenuPage .lnkPhoneSubtitles:visible').click();await g.waitForSelector('#off:not([hidden])',{timeout:8000});ok('opens setup already signed in',(await g.locator('#who span').textContent()).endsWith(n));await g.screenshot({path:`shots/setup${P}.png`});
await g.tap('#turnOn');await g.waitForSelector('#on:not([hidden])');await g.tap('#home');await g.waitForSelector('.lnkPhoneSubtitles',{timeout:15000});ok('back to Jellyfin',true);ok('no page errors',!errs.length,errs.join('|'));
await login(await b.newContext({viewport:{width:1100,height:800}}),'admin','test1234');await g.goto(E.base+'/web/#/mypreferencesmenu?userId='+u.Id);await g.waitForSelector('.lnkSubtitlePreferences');await sl(800);
ok("hidden in someone else's settings",(await g.locator('#myPreferencesMenuPage .lnkPhoneSubtitles').count())===0);
}catch(e){console.log('FAIL',P,e.message.slice(0,400));if(g)await g.screenshot({path:`shots/failp${P}.png`})}await b.close()})();
