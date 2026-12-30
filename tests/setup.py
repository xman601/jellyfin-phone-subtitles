import json,sys,time,urllib.request as u
P=sys.argv[1];B=f"http://localhost:{P}";tok=""
def r(m,p,b=None,dev="setup"):
    h={"Content-Type":"application/json","Authorization":f'MediaBrowser Client="Test", Device="{dev}", DeviceId="{dev}", Version="1"'+(f', Token="{tok}"' if tok else "")}
    q=u.Request(B+p,method=m,headers=h,data=json.dumps(b).encode() if b is not None else None)
    d=u.urlopen(q,timeout=30).read();return json.loads(d) if d else None
r("GET","/Startup/User");r("POST","/Startup/User",{"Name":"admin","Password":"test1234"})
r("POST","/Startup/Configuration",{"UICulture":"en-US","MetadataCountryCode":"US","PreferredMetadataLanguage":"en"})
r("POST","/Startup/RemoteAccess",{"EnableRemoteAccess":True,"EnableAutomaticPortMapping":False});r("POST","/Startup/Complete")
a=r("POST","/Users/AuthenticateByName",{"Username":"admin","Pw":"test1234"});tok=a["AccessToken"]
r("POST","/Library/VirtualFolders?name=Movies&collectionType=movies&refreshLibrary=true",{"LibraryOptions":{"PathInfos":[{"Path":"/media/Movies"}],"EnableInternetProviders":False}})
for _ in range(40):
    i=r("GET","/Items?recursive=true&includeItemTypes=Movie&fields=MediaStreams")["Items"]
    if len(i)==2 and all(any(s["Type"]=="Subtitle" for s in x.get("MediaStreams",[])) for x in i):break
    time.sleep(1)
c=r("GET","/Plugins/b0d7a3c4-52a1-4e0e-9d0b-6f2f0c1c7e85/Configuration")
json.dump({"token":tok,"key":c["JoinKey"],"items":{x["Name"]:x["Id"] for x in i},"base":B},open(f"env{P}.json","w"));print(P,[x["Name"] for x in i],c)
