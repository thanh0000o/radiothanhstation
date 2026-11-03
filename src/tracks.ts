import type { Track } from './radio-stereo/controller';
import playlist from './playlist.json';

// The playlist comes from the files in public/music.
// To add or change music: put the files in public/music, run `npm run playlist`, commit and push.
export const tracks: Track[] = playlist.map((t) => ({
  title: t.title,
  artist: t.artist,
  album: t.album,
  duration: t.duration,
  src: `${import.meta.env.BASE_URL}music/${encodeURIComponent(t.file)}`,
}));

/**
 * Start of the shared clock. Every listener counts from this moment, so everyone who tunes in
 * lands on the same song at the same second. Changing the playlist reshuffles where "now" falls.
 */
export const RADIO_EPOCH = Date.UTC(2026, 10, 1, 0, 0, 0);
