# radio thanh

A 3D hi-fi you can play in the browser: turntable, tuner, amplifier, graphic equalizer, double cassette deck, CD player and two speakers, seen through a fisheye lens with neon displays and old-monitor scan lines.

Every button works. The record spins and the tonearm follows the track, the equalizer presets change the sound, the woofers move with the bass, and the lid, cassette doors and CD tray open.

## Coming soon on the public site

With `VITE_COMING_SOON=1` (set in Vercel for Production only) the page shows COMING SOON on every display on the stereo and in the ticker, opens only the chat and an ANNOUNCEMENT.TXT note that points to the portfolio, and the radio can't be tuned in. Preview deployments, like the test branch, don't have the variable and show the full radio. At launch, delete the variable in Vercel and redeploy.

## How the radio works now

The front page is a radio: there's no pause and no skipping, only TUNE IN, MUTE and the volume.
Without a streaming server, the playlist in `public/music` loops forever on a shared clock (`RADIO_EPOCH` in `src/tracks.ts`).
Every visitor works out from that clock which song is on and how far in it is, so everyone who tunes in hears the same song at the same second. If someone's connection lags, the page catches up by itself every 10 seconds.

### Adding music

1. Put the audio files in `public/music`. They play in alphabetical order, so start the names with `01-`, `02-` and so on.
2. Run `npm run playlist`. It reads the title, artist and exact length of every file and writes `src/playlist.json`.
3. Commit and push.

Use files you have the rights to. Spotify can't be used as a source: its terms don't allow rebroadcasting and its API doesn't give out audio.

### Listener counter

`api/listeners.ts` is a small Vercel function. Tuned-in visitors send a heartbeat every 25 seconds and the count is everyone heard from in the last minute. It needs a database connected to the project in Vercel (Storage): a Neon Postgres database (it makes its own table, `radiothanh_listeners`) or an Upstash Redis database. Until then the page shows `--`.

### Chat

`api/chat.ts` keeps the last 500 messages in the Upstash Redis database and shows the newest 50. Names are at most 20 characters, messages 200, and everyone can post once every 5 seconds. The test links use their own chat (`radiothanh:chat:test`), so test messages never show up on the live site.
To remove a message, open the database in Vercel (Storage), find the list `radiothanh:chat` and delete the line. `npm test` checks the chat.

### The stereo behind a pin

`/station` still shows only the stereo behind a pin (`src/gate.ts`), read from the `VITE_RADIO_PIN` environment variable at build time.

## Going live with AzuraCast

When AzuraCast is ready, the page switches from the shared-clock playlist to the real stream.

To go live:

1. Install AzuraCast on a server with HTTPS and create a station (for example `radiothanh`).
2. In Vercel, under Settings, Environment Variables, add `VITE_AZURACAST_URL` (the server address, like `https://radio.thanhlambeets.com`) and `VITE_AZURACAST_STATION` (the station's short name).
3. Redeploy.

The page then reads `/api/nowplaying/<station>` every 15 seconds and plays the station stream. What changes in live mode:

- LISTENERS.EXE, the tray and the ticker show the real listener count, with an ON AIR lamp when a DJ is live and NON-STOP when AutoDJ plays.
- CONTROLS.EXE shows the cover, elapsed time and the next song. Previous and next are switched off because everyone hears the same thing.
- RECENTLY_PLAYED.LOG shows the station's history with covers, the same for every visitor.
- The playlist window disappears, and the chat bot announces each new song.

The stereo's equalizer and meters read the sound with Web Audio, so the stream must be served with an `Access-Control-Allow-Origin` header. AzuraCast's `/listen/` addresses normally do this; check it if the stereo stays silent.

The chat has its own small backend (see below); AzuraCast doesn't include one.

## Run it

```
npm install
npm run dev
```

Then open the address it prints. `npm run build` makes the static site in `dist/`, which Vercel or any static host can serve.

## Where things live

- `src/radio-stereo/layout.ts`: sizes of every unit, every button and what it does
- `src/radio-stereo/atlas.ts`: the printed front panels
- `src/radio-stereo/displays.ts`: the live neon displays
- `src/radio-stereo/speakers.ts`: the two speakers
- `src/radio-stereo/post.ts`: the fisheye lens, glow, scan lines and colour
- `src/radio-stereo/scene.ts`: lights, camera, clicks and animation
- `src/radio-stereo/controller.ts`: playback, volume and the equalizer
- `src/tracks.ts` and `public/music/`: the playlist

Built with [three.js](https://threejs.org) and Vite.
