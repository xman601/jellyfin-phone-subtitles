import datetime, hashlib, json, pathlib, re, zipfile

RAW = "https://raw.githubusercontent.com/xman601/jellyfin-phone-subtitles/main/releases/"
DLL = "Jellyfin.Plugin.PhoneSubtitles.dll"
CHANGELOG = "Phones move to the TV when you start playing there, instead of staying on the last device. The setup page lists your screens. Slow subtitle extraction no longer times out."
BUILDS = [("net10.0", "12", "12.0.0.0"), ("net9.0", "10", "10.11.0.0")]

release = re.search(r"<Release>(.+?)</Release>", pathlib.Path("src/Jellyfin.Plugin.PhoneSubtitles.csproj").read_text())[1]
path = pathlib.Path("manifest.json")
catalog = json.loads(path.read_text()) if path.exists() else [{
    "guid": "b0d7a3c4-52a1-4e0e-9d0b-6f2f0c1c7e85",
    "name": "Phone Subtitles",
    "overview": "Subtitles on guests' phones",
    "description": "Guests scan a QR code and follow subtitles on their phone, in sync with the TV, while the TV stays subtitle-free.",
    "owner": "xman601",
    "category": "Subtitles",
    "versions": [],
}]
pathlib.Path("releases").mkdir(exist_ok=True)
new = []
for framework, suffix, abi in BUILDS:
    version = f"{release}.{suffix}"
    out = pathlib.Path(f"releases/phone-subtitles-{version}.zip")
    if any(v["version"] == version for v in catalog[0]["versions"]):
        raise SystemExit(f"{version} is already published. Raise <Release> in the project file.")
    # A fixed date keeps the zip identical when the DLL is.
    entry = zipfile.ZipInfo(DLL, (2026, 1, 1, 0, 0, 0))
    entry.external_attr = 0o644 << 16
    entry.compress_type = zipfile.ZIP_DEFLATED
    with zipfile.ZipFile(out, "w") as z:
        z.writestr(entry, pathlib.Path(f"src/bin/Release/{framework}/{DLL}").read_bytes())
    new.append({
        "version": version,
        "changelog": CHANGELOG,
        "targetAbi": abi,
        "sourceUrl": RAW + out.name,
        "checksum": hashlib.md5(out.read_bytes()).hexdigest(),  # Jellyfin's catalog format uses MD5
        "timestamp": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
catalog[0]["versions"] = new + catalog[0]["versions"]
path.write_text(json.dumps(catalog, indent=2) + "\n")
print(*(v["version"] for v in new))
