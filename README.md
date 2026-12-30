# Countdown

Open index.html in a modern browser or serve this directory with `python3 -m http.server 8000` and open http://localhost:8000. No build, API key or account is needed for local use. The separate single-file edition contains the same local experience.

## Try it

Choose **Try the 30-second demo**. Six sample photos appear. Tap the screen for controls, including Exit. Exit leads to the preview. Return home to start fresh. **Create a Celebration** opens six setup steps. Pick photos and confirm with Add photos. Choose your own playable audio files (MP3 recommended, up to 10 MiB each). No music is bundled. Set a midnight song for the fade and switch. Use the rehearsal before projecting. The guest countdown uses the actual event time, so rehearsing won't trigger guests' devices.

The date is interpreted in the selected time zone. For daylight saving transitions avoid ambiguous repeated times. Set every phone to automatic date and time. For a custom event change the greeting and closing line too. The year-in-review mode uses capture months, then undated pictures. Guests' new uploads take priority. At very short intervals not every photo can appear. Reloading or leaving local mode clears local uploads.

## GitHub Pages

1. Unzip and put the contents of Countdown in a GitHub repository with index.html at the root. Keep assets and filenames intact.
2. In Settings → Pages choose Deploy from a branch, main and / (root). Save and open the HTTPS Pages URL after deployment. For a subfolder install, use the URL ending in that folder and a slash.
3. Local shows work immediately. For QR uploads and multiple devices complete the next section. The companion single-file HTML is for local use only.

## Optional Supabase connection

Use a new Supabase project. Run **setup.sql** once in SQL Editor as the project owner. It creates private tables, the public party RPC and a 15-minute scheduled cleanup. Enable Cron in Integrations if pg_cron is unavailable. Check Cron for the countdown-cleanup job. Run the following separately in SQL Editor, replacing the sample with a unique random password of at least 16 characters. Keep it out of your repository.

```sql
insert into countdown_private.admin(password) values ('REPLACE_WITH_A_LONG_RANDOM_SECRET');
```

Edit config.js to contain your project URL without a trailing slash and public publishable key from Connect. Commit that file and let Pages redeploy. Never use the service role or secret key.

```js
const endpoint = "https://YOUR-PROJECT.supabase.co",
      publicKey = "sb_publishable_REPLACE_ME";
```

On step 5 choose Create shared room and enter the creation password. Save the private host link before mirroring. Opening it on a second device gives access to the remote, album ZIP and settings. Only distribute the guest QR or guest link. Anyone with the host URL controls the event. The most recent host URL is stored in that browser. Keep shared computers private or clear site data afterward. Only one person should edit settings at once. Continue through Preview and Launch. Guest uploads are automatic. The same invitation opens the album after the show if sharing is enabled. For direct album access append &album=1 to the guest URL after midnight. Host can download the ZIP before expiry. It contains the resized JPEGs and captions, not the original camera files. Expiration is measured from the target instant. Access ends then and the scheduled deletion follows within 15 minutes. Provider backups may persist.

### Scope and privacy

Designed for small trusted parties. Media is stored as base64 in private Postgres rows for simple transactional deletion. Allow at least 34% extra database space plus overhead. Each room caps submissions at 500 items and roughly 100 MiB before encoding. Check current Supabase limits and plan for download bandwidth across all devices. Smaller files help on iPhones. The client resizes photos to a maximum 1920 px edge, stripping original metadata after reading capture date when supported. Browser support for HEIC and audio codecs varies. Only upload material you can share.

Guest limits are per browser identifier and can be bypassed by changing browsers. The QR is a bearer invitation. Do not post it publicly. For public events add server-side rate limits, content moderation and abuse protection first. No real-time moderation or recovery for lost host links is included. Database administrators can access the data. The creation password is stored in the private schema, so use a dedicated value.

## TV and offline operation

On iPhone, open the site in Safari, use landscape orientation, start Screen Mirroring from Control Center and choose the Apple TV on the same network. Use Focus, keep the phone powered, disable auto-lock for the event if necessary and leave the tab foregrounded. Tap Launch to allow audio. Use the other device for private settings. Safari may restrict fullscreen, background audio, volume or vibration. Use the TV volume control if necessary. AirPlay can letterbox the phone's aspect ratio. Test on the target hardware.

The open tab keeps loaded media in memory and runs the countdown locally. Active rooms poll roughly every 4.5 seconds. Remote commands are last-command-wins, so wait between taps. Downloads resume after reconnection. Failed submissions need a retry. A reload while offline, eviction of the tab, or a lost AirPlay connection can interrupt the show.

## Credits

Fredoka and Quicksand from wwlo.online, Caveat from Google Fonts (OFL licenses in assets). Bundled JSZip, exifr and QR Code Generator by Kazuhiko Arase under MIT. Example photography from Unsplash under https://unsplash.com/license. Source links below.
- https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1
- https://images.unsplash.com/photo-1500530855697-b586d89ba3ee
- https://images.unsplash.com/photo-1502680390469-be75c86b636f
- https://images.unsplash.com/photo-1513151233558-d860c5398176
- https://images.unsplash.com/photo-1517849845537-4d257902454a
- https://images.unsplash.com/photo-1529156069898-49953e39b3ac
