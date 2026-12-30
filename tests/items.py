import json,sys,urllib.request as u
f=f"env{sys.argv[1]}.json";E=json.load(open(f));h={"Authorization":f'MediaBrowser Token="{E["token"]}"'}
g=lambda p:json.load(u.urlopen(u.Request(E["base"]+p,headers=h)))
print([ (x["Name"],x.get("Locations")) for x in g("/Library/VirtualFolders")])
i=g("/Items?recursive=true&fields=MediaStreams&includeItemTypes=Movie")["Items"];print([(x["Name"],x["Type"]) for x in i])
E["items"]={x["Name"].split(" (")[0]:x["Id"] for x in i};json.dump(E,open(f,"w"))
