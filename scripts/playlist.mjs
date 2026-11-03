// Reads every audio file in public/music and writes src/playlist.json:
// title, artist, album (from the file's tags) and the exact length in seconds.
// The radio needs the lengths so every listener's shared clock points at the same song.
//
//   npm run playlist
//
// Files play in alphabetical order, so name them 01-..., 02-... to set the order.
import { readdir, writeFile } from 'node:fs/promises';
import { join, parse } from 'node:path';
import { parseFile } from 'music-metadata';

const dir = 'public/music';
const files = (await readdir(dir)).filter((f) => /\.(mp3|m4a|aac|ogg|opus|flac|wav)$/i.test(f)).sort();
if (!files.length) throw new Error(`no audio files in ${dir}`);

const tracks = [];
for (const file of files) {
  const meta = await parseFile(join(dir, file), { duration: true });
  const duration = Math.round((meta.format.duration ?? 0) * 1000) / 1000;
  if (!duration) throw new Error(`could not read the length of ${file}`);
  const name = parse(file).name.replace(/^\d+[\s._-]*/, '');
  const [guessArtist, guessTitle] = name.includes(' - ') ? name.split(' - ', 2) : ['', name];
  tracks.push({
    file,
    title: meta.common.title || guessTitle,
    artist: meta.common.artist || guessArtist,
    album: meta.common.album || '',
    duration,
  });
  console.log(`${String(tracks.length).padStart(2)}. ${tracks.at(-1).artist} - ${tracks.at(-1).title} (${Math.floor(duration / 60)}:${String(Math.round(duration % 60)).padStart(2, '0')})`);
}

await writeFile('src/playlist.json', `${JSON.stringify(tracks, null, 2)}\n`);
const total = tracks.reduce((a, t) => a + t.duration, 0);
console.log(`\n${tracks.length} tracks, ${Math.floor(total / 3600)}h${String(Math.round((total % 3600) / 60)).padStart(2, '0')} per loop -> src/playlist.json`);
