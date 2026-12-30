import json,sys,time,threading,urllib.request as u,urllib.error
E=json.load(open(f"env{sys.argv[1]}.json"));B=E["base"];it=E["items"]["Test Film"];ok=True
def post(p,b,dev="TV"):
    q=u.Request(B+p,method="POST",data=json.dumps(b).encode(),headers={"Content-Type":"application/json","Authorization":f'MediaBrowser Client="Test", Device="{dev}", DeviceId="{dev}", Version="1", Token="{T[dev]}"'});u.urlopen(q).read()
def login(dev):
    q=u.Request(B+"/Users/AuthenticateByName",data=b'{"Username":"admin","Pw":"test1234"}',headers={"Content-Type":"application/json","Authorization":f'MediaBrowser Client="Test", Device="{dev}", DeviceId="{dev}", Version="1"'});return json.load(u.urlopen(q))["AccessToken"]
T={"TV":login("TV"),"Bedroom":login("Bedroom")}
def g(p,k=E["key"]):
    try:return json.load(u.urlopen(u.Request(B+"/PhoneSubs/"+p,headers={"X-PhoneSubs-Key":k}),timeout=40))
    except urllib.error.HTTPError as e:return e.code
def chk(n,c,x=""):
    global ok;ok&=bool(c);print("PASS" if c else "FAIL",n,x)
def rep(kind,sec,paused=False,dev="TV"):post("/Sessions/Playing"+kind,{"ItemId":it,"MediaSourceId":it,"PositionTicks":int(sec*1e7),"IsPaused":paused,"CanSeek":True},dev)
chk("wrong key",g("state","x")==401);chk("no key on cues",g("cues/a/1","")==401)
s=g("state");chk("idle",s["playing"]==[])
def waited(fn):
    v=g("state")["version"];o={}
    def w():o["s"]=g(f"state?since={v}");o["t"]=time.time()
    t=threading.Thread(target=w);t.start();time.sleep(.5);t0=time.time();fn();t.join();return o["s"],o["t"]-t0
s,d=waited(lambda:rep("",10));p=s["playing"][0];chk("start wakes phone",d<1,f"{d*1000:.0f}ms");print(p)
time.sleep(2);e=g("state")["playing"][0]["positionMs"];chk("extrapolates",abs(e-12000)<400,e)
s,d=waited(lambda:rep("/Progress",100));chk("seek wakes",d<1 and abs(s["playing"][0]["positionMs"]-100000)<200,f"{d*1000:.0f}ms")
s,d=waited(lambda:rep("/Progress",101,True));chk("pause wakes",d<1 and s["playing"][0]["paused"],f"{d*1000:.0f}ms")
time.sleep(1);chk("pause holds",g("state")["playing"][0]["positionMs"]==101000)
for t in p["tracks"]:
    c=g(f"cues/{p['id']}/{t['index']}");chk("cues "+t["label"],isinstance(c,list) and len(c)==200,c[1] if isinstance(c,list) else c)
chk("bad track",g(f"cues/{p['id']}/99")==404);chk("bad session",g("cues/zzz/2")==404)
rep("",5,dev="Bedroom");chk("two screens",len(g("state")["playing"])==2);rep("/Stopped",5,dev="Bedroom")
s,d=waited(lambda:rep("/Stopped",101));chk("stop",s["playing"]==[],f"{d*1000:.0f}ms");chk("cues gone after stop",g(f"cues/{p['id']}/2")==404)
print("ALL OK" if ok else "FAILURES")
