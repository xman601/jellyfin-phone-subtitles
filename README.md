# Phone Subtitles for Jellyfin

Guests scan a QR code and follow the subtitles on their phone, in sync with the TV. The TV itself can stay subtitle-free. Guests need no app and no Jellyfin account.

![Phone page](docs/screenshots.png)

## Install

1. In Jellyfin, open Dashboard > Plugins and find the list of plugin repositories (Manage Repositories, or the Repositories tab).
2. Add a repository with this URL:
   ```
   https://raw.githubusercontent.com/xman601/jellyfin-phone-subtitles/main/manifest.json
   ```
3. Find Phone Subtitles in the plugin catalog, install it, and restart Jellyfin. Jellyfin picks the build for your version (10.11 or 12).
4. Open Dashboard > Phone Subtitles. If you opened the dashboard through `localhost`, enter the server's network address there first.
5. Turn subtitles off on the TV, scan the code with a phone, and tap "Show subtitles".

The URL only works while this GitHub repository is public.

To install by hand instead, unzip the file for your server from `releases/` into a new folder named `PhoneSubtitles` inside Jellyfin's `plugins` folder, then restart.

## Who can see what

Anyone with the code can see the title, device name and position of current video playback, and the subtitles of what is playing. They cannot browse the library or control playback. "Replace the code" cuts off everyone using the old one. By default, playback from outside the home network is hidden.

## Limits

- Picture-based subtitles (PGS from Blu-rays, VobSub from DVDs) cannot be shown. The track list marks them.
- Playback at speeds other than 1x drifts, because Jellyfin players do not tell the server their speed.
- Players that report their position late or roughly will be slightly off. The timing buttons fix this, and the phone remembers the setting for each TV.
- Over plain `http`, phones cannot use the browser's keep-awake feature, so the page plays a silent video instead. `https` is more reliable.
- The first use of a subtitle track inside a large video can take a while, because the server has to extract it.

## Jellyfin for Android TV

Checked against the 0.20.3 source. Its default player reports its position every 3 seconds, so play and pause follow quickly, and a skip on the TV takes about 3 seconds to reach the phone. Use the default player: the newer experimental one in the app's playback settings does not report skips made with the remote. External players do not report playback until they finish, so they cannot be followed.

## Build

Needs the .NET 10 SDK and Python 3: `./package.sh` builds the zips in `releases/` and adds them to `manifest.json`. Raise `Release` in the project file first, because published versions should not change. `net9.0` is the Jellyfin 10.11 build and `net10.0` is the Jellyfin 12 build.

Includes [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT licence.
