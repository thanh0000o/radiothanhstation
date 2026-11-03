# radio thanh

A 3D hi-fi you can play in the browser: turntable, tuner, amplifier, graphic equalizer, double cassette deck, CD player and two speakers, seen through a fisheye lens with neon displays and old-monitor scan lines.

Every button works. The record spins and the tonearm follows the track, the equalizer presets change the sound, the woofers move with the bass, and the lid, cassette doors and CD tray open.

## Coming soon and the pin

Until the radio launches, `/` is the radio desktop in the style of the original thanhlambeets.com (`index.html`, `src/desk.ts`, `src/desk.css`): a ticker on top, the stereo in a RADIO_THANH.EXE window, a playlist, a chat that opens at launch and a taskbar. The stereo itself lives at `/station` (`station.html`) behind a pin (`src/gate.ts`). The pin is read from the `VITE_RADIO_PIN` environment variable at build time, so set it in Vercel and not in the code. In `npm run dev` without a pin the stereo opens straight away. The pin only keeps casual visitors out; anyone who digs through the page code can still find the stereo.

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
