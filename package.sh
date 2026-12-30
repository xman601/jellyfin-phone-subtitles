#!/bin/sh
# Builds one zip per supported Jellyfin version and lists them in manifest.json, the plugin catalog.
set -e
cd "$(dirname "$0")"
dotnet build src -c Release
python3 package.py
