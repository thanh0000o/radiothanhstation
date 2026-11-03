// The radio station behind the page.
//
// Before launch there is no server, so the page runs in "test" mode and plays the test tapes.
// To go live, set two environment variables in Vercel and redeploy:
//   VITE_AZURACAST_URL      the address of the AzuraCast server, e.g. https://radio.thanhlambeets.com
//   VITE_AZURACAST_STATION  the station's short name in AzuraCast, e.g. radiothanh
// The page then reads AzuraCast's public "now playing" API and plays the station's stream.

const BASE = ((import.meta.env.VITE_AZURACAST_URL as string | undefined) ?? '').replace(/\/+$/, '');
const STATION = (import.meta.env.VITE_AZURACAST_STATION as string | undefined) ?? '';

export const isLive = Boolean(BASE && STATION);

/** AzuraCast's default stream address for a station; the API's own listen_url replaces it when it arrives. */
export const defaultStreamUrl = isLive ? `${BASE}/listen/${STATION}/radio.mp3` : '';

export type Song = { title: string; artist: string; album: string; art: string };
export type Played = Song & { playedAt: number };

export type StationState = {
  /** The server answered and the station is broadcasting. */
  online: boolean;
  /** A DJ is broadcasting live (not the automatic playlist). */
  onAir: boolean;
  dj: string;
  listeners: number;
  song: Song | null;
  /** Seconds into the current song and its length, as of `at` (ms). */
  elapsed: number;
  duration: number;
  at: number;
  next: Song | null;
  history: Played[];
  streamUrl: string;
};

type ApiSong = { title?: string; artist?: string; album?: string; art?: string; text?: string };
type ApiNowPlaying = {
  is_online?: boolean;
  station?: { listen_url?: string };
  listeners?: { current?: number; total?: number; unique?: number };
  live?: { is_live?: boolean; streamer_name?: string };
  now_playing?: { song?: ApiSong; elapsed?: number; duration?: number } | null;
  playing_next?: { song?: ApiSong } | null;
  song_history?: { played_at?: number; song?: ApiSong }[];
};

const toSong = (s?: ApiSong): Song | null => {
  if (!s) return null;
  const title = s.title || s.text || '';
  if (!title) return null;
  return { title, artist: s.artist ?? '', album: s.album ?? '', art: s.art ?? '' };
};

const parse = (d: ApiNowPlaying): StationState => ({
  online: d.is_online !== false,
  onAir: Boolean(d.live?.is_live),
  dj: d.live?.streamer_name ?? '',
  listeners: d.listeners?.current ?? d.listeners?.total ?? 0,
  song: toSong(d.now_playing?.song),
  elapsed: d.now_playing?.elapsed ?? 0,
  duration: d.now_playing?.duration ?? 0,
  at: Date.now(),
  next: toSong(d.playing_next?.song),
  history: (d.song_history ?? [])
    .map((h) => { const s = toSong(h.song); return s ? { ...s, playedAt: (h.played_at ?? 0) * 1000 } : null; })
    .filter((h): h is Played => h !== null),
  streamUrl: d.station?.listen_url || defaultStreamUrl,
});

export const offline = (): StationState => ({
  online: false, onAir: false, dj: '', listeners: 0, song: null,
  elapsed: 0, duration: 0, at: Date.now(), next: null, history: [], streamUrl: defaultStreamUrl,
});

/**
 * Calls `onUpdate` with the station's state now and then every `every` ms.
 * Does nothing in test mode. Returns a function that stops it.
 */
export const watchStation = (onUpdate: (state: StationState) => void, every = 15000) => {
  if (!isLive) return () => undefined;
  let stopped = false;
  let timer = 0;
  const load = async () => {
    try {
      const res = await fetch(`${BASE}/api/nowplaying/${encodeURIComponent(STATION)}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      if (!stopped) onUpdate(parse(await res.json() as ApiNowPlaying));
    } catch {
      if (!stopped) onUpdate(offline());
    }
    if (!stopped) timer = window.setTimeout(load, document.hidden ? every * 4 : every);
  };
  void load();
  return () => { stopped = true; clearTimeout(timer); };
};
