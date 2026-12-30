# Replays Jellyfin for Android TV 0.20.3's default player: position sampled every 0.5 s, reported every 3 s,
# and immediate reports on pause/resume/seek that carry the last sample rather than the true position.
import json,re,time,urllib.request as u
E=json.load(open("env8012.json"));B=E["base"];it=E["items"]["Test Film"];K=re.search("<JoinKey>([0-9a-f]+)",open("c8012/plugins/configurations/Jellyfin.Plugin.PhoneSubtitles.xml").read())[1]
H='MediaBrowser Client="Jellyfin for Android TV", Device="Shield", DeviceId="shield", Version="0.20.3"'
def post(p,b,t=None):
    d=u.urlopen(u.Request(B+p,method="POST",data=json.dumps(b).encode(),headers={"Content-Type":"application/json","Authorization":H+(f', Token="{t}"' if t else "")})).read();return json.loads(d) if d else None
T=post("/Users/AuthenticateByName",{"Username":"admin","Pw":"test1234"})["AccessToken"]
def rep(k,s,paused=False):post("/Sessions/Playing"+k,{"ItemId":it,"MediaSourceId":it,"PositionTicks":int(s*1e7),"IsPaused":paused},T)
def phone():return json.load(u.urlopen(u.Request(B+"/PhoneSubs/state",headers={"X-PhoneSubs-Key":K})))["playing"][0]["positionMs"]/1000
pos,last,playing,sample=20.0,time.time(),True,20.0;nr=ns=0
def true():
    global pos,last
    n=time.time();pos+=(n-last) if playing else 0;last=n;return pos
def run(sec,name):
    global sample,ns,nr
    end=time.time()+sec;errs=[];t0=time.time();settled=None
    while time.time()<end:
        n=time.time()
        if n>=ns:sample=true();ns=n+.5
        if playing and n>=nr:sample=true();rep("/Progress",sample);nr=n+3
        e=phone()-true();errs.append(e)
        settled=settled if abs(e)<.1 and settled is not None else (time.time()-t0 if abs(e)<.1 else None)
        time.sleep(.05)
    print(f"{name:14} worst {max(map(abs,errs)):6.2f}s  settled within 0.1s after {settled and round(settled,1)}s  final {errs[-1]:.3f}s")
rep("",20);nr=time.time()+3;run(7,"playing")
true();playing=False;rep("/Progress",sample,True);run(3,"paused")
true();playing=True;rep("/Progress",sample);nr=time.time()+3;run(5,"resumed")
true();rep("/Progress",sample);pos=200.0;nr=time.time()+3;run(6,"seek to 200s")
rep("/Stopped",true())
