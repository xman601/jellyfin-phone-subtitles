# Phone Subtitles for Jellyfin

Follow subtitles on your phone, in sync with the TV, while the TV itself stays subtitle-free. Any Jellyfin user can turn it on for themselves and share a QR code with guests, who need no app and no account.

![Phone page](docs/screenshots.png)

## Install

1. In Jellyfin, open Dashboard > Plugins and find the list of plugin repositories (Manage Repositories, or the Repositories tab).
2. Add a repository with this URL:
   ```
   https://raw.githubusercontent.com/xman601/jellyfin-phone-subtitles/main/manifest.json
   ```
3. Find Phone Subtitles in the plugin catalog, install it, and restart Jellyfin. Jellyfin picks the build for your version (10.11 or 12).
4. Open Dashboard > Phone Subtitles. If you opened the dashboard through `localhost`, enter the server's network address there first.
5. Give your users the setup link shown there.

## Turn it on (any user)

1. In Jellyfin's web app, tap your profile picture and choose Phone Subtitles. Or open `https://your-server/PhoneSubs/setup` and sign in with your Jellyfin account or Quick Connect.
2. Tap "Turn on", then "Use on this phone". Friends can scan the QR code on the same page.
3. Turn subtitles off on the TV and play something. The TV must be signed in as you.

The URL only works while this GitHub repository is public.

To install by hand instead, unzip the file for your server from `releases/` into a new folder named `PhoneSubtitles` inside Jellyfin's `plugins` folder, then restart.

## Who can see what

- **A user's code** shows only that user's current video playback: title, device name, position and subtitles, plus the username. Users are off until they turn it on, and can replace their code or turn it off at any time.
- **The household code**, on the admin page, follows every user's playback, whether or not they turned the plugin on. By default it hides playback from outside the home network. Admins can switch it off.

No code can browse the library or control playback. Anyone who has a code can use it until it is replaced or turned off.

## Limits

- The link in the user menu appears only in Jellyfin's web app and apps that show it. The plugin adds it by inserting a script into the web app's page as the server sends it, so a future Jellyfin version could hide the link. The setup page keeps working either way.
- Picture-based subtitles (PGS from Blu-rays, VobSub from DVDs) cannot be shown. The track list marks them.
- Playback at speeds other than 1x drifts, because Jellyfin players do not tell the server their speed.
- Players that report their position late or roughly will be slightly off. The timing buttons fix this, and the phone remembers the setting for each TV.
- Over plain `http`, phones cannot use the browser's keep-awake feature, so the page plays a silent video instead. `https` is more reliable.
- The first use of a subtitle track inside a large video can take a while, because the server has to extract it.

## Jellyfin for Android TV

Checked against the 0.20.3 source. Its default player reports its position every 3 seconds, so play and pause follow quickly, and a skip on the TV takes about 3 seconds to reach the phone. Use the default player: the newer experimental one in the app's playback settings does not report skips made with the remote. External players do not report playback until they finish, so they cannot be followed.

## Build

Needs the .NET 10 SDK and Python 3: `./package.sh` builds the zips in `releases/` and adds them to `manifest.json`. Raise `Release` in the project file and update `CHANGELOG` in `package.py` first, because published versions should not change. `net9.0` is the Jellyfin 10.11 build and `net10.0` is the Jellyfin 12 build.

Includes [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT licence.
