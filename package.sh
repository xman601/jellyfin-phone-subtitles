#!/bin/sh
# Builds one installable zip per supported Jellyfin version into dist/.
set -e
cd "$(dirname "$0")"
dotnet build src -c Release
version=0.1.0.0
mkdir -p dist
for pair in net9.0:10.11.0.0:jellyfin-10.11 net10.0:12.0.0.0:jellyfin-12; do
  tf=${pair%%:*}; rest=${pair#*:}; abi=${rest%%:*}; label=${rest#*:}
  work=$(mktemp -d); dir="$work/PhoneSubtitles_$version"; mkdir "$dir"
  cp "src/bin/Release/$tf/Jellyfin.Plugin.PhoneSubtitles.dll" "$dir/"
  cat > "$dir/meta.json" <<J
{"guid":"b0d7a3c4-52a1-4e0e-9d0b-6f2f0c1c7e85","name":"Phone Subtitles","description":"Follow subtitles on your phone while the TV stays clean.","overview":"Subtitles on guests' phones","owner":"local","category":"Subtitles","version":"$version","targetAbi":"$abi","status":"Active","autoUpdate":false,"assemblies":["Jellyfin.Plugin.PhoneSubtitles.dll"]}
J
  out="$PWD/dist/phone-subtitles-$version-$label.zip"; rm -f "$out"
  (cd "$work" && python3 -m zipfile -c "$out" "PhoneSubtitles_$version")
  rm -r "$work"
done
ls dist
