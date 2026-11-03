import './desk.css';
import { StereoController, type Track } from './radio-stereo/controller';
import type { Source } from './radio-stereo/layout';
import { tracks } from './tracks';
import { isLive, defaultStreamUrl, watchStation, offline, type StationState } from './station';
import { loadWeather, describe, glyph } from './weather';

// Same terminal green as the original thanhlambeets.com, used for the neon displays.
const NEON = '#39ff14';

// Test mode: the test tapes as a playlist. Live mode: one endless track, the AzuraCast stream.
const controller = isLive
  ? new StereoController([{ title: 'radio thanh', artist: 'live from brussels', album: 'radio thanh', src: defaultStreamUrl }], { stream: true })
  : new StereoController(tracks);
let station: StationState = offline();

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const pad2 = (n: number) => String(n).padStart(2, '0');
const hhmm = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const clock = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${pad2(total % 60)}`;
};
const songName = (t: { artist: string; title: string }) => (t.artist ? `${t.artist} - ${t.title}` : t.title);

/* ---------- playlist (test mode only; a live radio has no playlist to pick from) ---------- */
const playlistWin = $('w-playlist');
let rows: HTMLButtonElement[] = [];
if (isLive) {
  playlistWin.remove();
} else {
  const list = $<HTMLOListElement>('playlist');
  rows = controller.tracks.map((track, index) => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = '<span class="n"></span><span class="t"></span>';
    (button.firstElementChild as HTMLSpanElement).textContent = `${index + 1}.`;
    (button.lastElementChild as HTMLSpanElement).textContent = songName(track);
    button.addEventListener('click', () => controller.dispatch({ type: 'track', index }));
    li.append(button);
    list.append(li);
    return button;
  });
  $('track-count').textContent = `${controller.tracks.length} tracks`;
}

/* ---------- what is playing, in one place for both modes ---------- */
type Now = { name: string; art: string; elapsed: number; duration: number; next: string };
const now = (): Now => {
  const s = controller.state;
  if (isLive) {
    const song = station.song;
    const elapsed = song ? Math.min(station.duration || Infinity, station.elapsed + (Date.now() - station.at) / 1000) : 0;
    return {
      name: song ? songName(song) : 'radio thanh',
      art: song?.art ?? '',
      elapsed,
      duration: station.duration,
      next: station.next ? `next: ${songName(station.next)}` : '',
    };
  }
  const track = controller.tracks[s.track];
  const following = controller.tracks[(s.track + 1) % controller.tracks.length];
  return { name: songName(track), art: '', elapsed: s.position, duration: s.duration, next: `next: ${songName(following)}` };
};

/** Listener count: from AzuraCast when live; in test mode it's just you, if you're listening. */
const listeners = () => (isLive ? station.listeners : controller.state.playing ? 1 : 0);
/** off | test | auto (automatic playlist) | live (a DJ is on) */
const airState = () => (!isLive ? 'test' : !station.online ? 'off' : station.onAir ? 'live' : 'auto');

/* ---------- ticker ---------- */
const tickerA = $('ticker-a');
const tickerB = $('ticker-b');
let tickerText = '';
const setTicker = (n: Now) => {
  const air = airState();
  const parts = [
    'RADIO THANH',
    air === 'test' ? 'COMING SOON' : air === 'live' ? `ON AIR: ${station.dj.toUpperCase() || 'LIVE DJ'}` : air === 'auto' ? 'NON-STOP' : 'OFF AIR',
    `NOW PLAYING: ${n.name.toUpperCase()}`,
    `LISTENERS: ${listeners()}`,
    'LIVE FROM BRUSSELS',
    air === 'test' ? 'CHAT OPENS AT LAUNCH' : 'SAY HI IN THE CHAT',
    'PORTFOLIO: THANHLAMBEETSTWEE.COM',
  ];
  const text = parts.join('  •  ') + '  •  ';
  if (text === tickerText) return;
  tickerText = text;
  tickerA.textContent = text + text;
  tickerB.textContent = text + text;
};

/* ---------- CONTROLS.EXE, LISTENERS.EXE and the tray ---------- */
const nowTitle = $('now-title');
const lcdTime = $('lcd-time');
const lcdState = $('lcd-state');
const lcdNext = $('lcd-next');
const progress = $('progress');
const cover = $('cover');
const play = $<HTMLButtonElement>('play');
const volume = $<HTMLInputElement>('volume');
const error = $('error');
const lamp = $('lamp');
const lampText = $('lamp-text');
const listenersNum = $('listeners-num');
const listenersNote = $('listeners-note');
const trayDot = $('tray-dot');
const trayListeners = $('tray-listeners-text');

if (isLive) {
  document.querySelectorAll<HTMLButtonElement>('[data-action="prev"], [data-action="next"]').forEach((b) => {
    b.disabled = true;
    b.title = 'this is a live radio: everyone hears the same thing';
  });
}

let coverArt = '-';
const render = () => {
  const s = controller.state;
  const n = now();
  const air = airState();
  nowTitle.textContent = n.name;
  lcdTime.textContent = clock(n.elapsed);
  progress.style.width = n.duration > 0 ? `${Math.min(100, (n.elapsed / n.duration) * 100)}%` : '0%';
  lcdNext.textContent = n.next;
  if (n.art !== coverArt) {
    coverArt = n.art;
    cover.classList.toggle('has-art', Boolean(n.art));
    cover.style.backgroundImage = n.art ? `url("${n.art.replace(/"/g, '%22')}")` : '';
  }
  const where = isLive ? (s.playing ? 'TUNED IN' : 'PRESS PLAY') : s.source.toUpperCase();
  lcdState.textContent = !s.power ? 'STANDBY'
    : air === 'off' ? 'OFF AIR'
    : s.playing ? `${air === 'live' ? 'LIVE' : 'PLAYING'} · ${where}` : `PAUSED · ${where}`;
  play.innerHTML = s.playing ? '&#10073;&#10073;' : '&#9654;';
  play.setAttribute('aria-label', s.playing ? 'Pause' : 'Play');
  play.setAttribute('aria-pressed', String(s.playing));
  rows.forEach((row, i) => row.setAttribute('aria-current', String(i === s.track)));
  document.querySelectorAll<HTMLButtonElement>('[data-source]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.source === s.source));
  });
  if (document.activeElement !== volume) volume.value = String(s.volume);
  error.textContent = s.error;

  const count = listeners();
  lamp.dataset.state = air;
  trayDot.dataset.state = air;
  lampText.textContent = air === 'live' ? `ON AIR · ${(station.dj || 'live dj').toUpperCase()}`
    : air === 'auto' ? 'NON-STOP' : air === 'test' ? 'TEST TAPES' : 'OFF AIR';
  listenersNum.textContent = String(count).padStart(3, '0');
  listenersNote.textContent = air === 'test' ? (count ? 'test mode · just you' : 'test mode · press play') : 'hear what i hear';
  trayListeners.textContent = `${count} listening`;
  setTicker(n);
};
controller.subscribe(render);
render();
setInterval(render, 1000);

document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((button) => {
  const type = button.dataset.action as 'prev' | 'next' | 'toggle';
  button.addEventListener('click', () => controller.dispatch({ type }));
});
document.querySelectorAll<HTMLButtonElement>('[data-source]').forEach((button) => {
  button.addEventListener('click', () => controller.dispatch({ type: 'source', source: button.dataset.source as Source }));
});
volume.addEventListener('input', () => controller.dispatch({ type: 'volume', value: Number(volume.value) }));

/* ---------- RECENTLY_PLAYED.LOG ---------- */
const recentList = $<HTMLOListElement>('recent');
const recentEmpty = $('recent-empty');
const recentCount = $('recent-count');
type Line = { at: number; name: string; art: string };
const showRecent = (lines: Line[]) => {
  recentList.replaceChildren(...lines.slice(0, 8).map((p) => {
    const li = document.createElement('li');
    const art = document.createElement('span');
    art.className = 'recent-art';
    if (p.art) art.style.backgroundImage = `url("${p.art.replace(/"/g, '%22')}")`;
    const time = document.createElement('time');
    time.textContent = hhmm(new Date(p.at));
    const name = document.createElement('span');
    name.textContent = p.name;
    li.append(art, time, name);
    return li;
  }));
  recentEmpty.hidden = lines.length > 0;
  recentCount.textContent = String(Math.min(8, lines.length));
};
if (isLive) recentEmpty.textContent = 'waiting for the station...';

/* ---------- CHAT.EXE: welcome lines and a bot that announces each song ---------- */
const chat = $('chat-log');
const chatLine = (who: string, text: string, at = new Date(), bot = false) => {
  const p = document.createElement('p');
  if (bot) p.className = 'bot';
  const time = document.createElement('time');
  time.textContent = `[${hhmm(at)}]`;
  const name = document.createElement('b');
  name.textContent = `${who}:`;
  p.append(time, ' ', name, ' ', document.createTextNode(text));
  chat.append(p);
  const bots = chat.querySelectorAll('.bot');
  if (bots.length > 6) bots[0].remove();
  chat.scrollTop = chat.scrollHeight;
};
const t0 = Date.now();
[
  [3, 'welcome to radio thanh :)'],
  [2, isLive ? 'press play on the stereo or in CONTROLS.EXE to tune in' : 'the station is still being built. press play on the stereo to hear the test tapes'],
  [1, isLive ? 'the chat is almost ready, until then the bot keeps you posted' : 'the chat opens when we go live. until then you can find me on my portfolio'],
].forEach(([ago, text]) => chatLine('thanh', text as string, new Date(t0 - (ago as number) * 60000)));

let lastAnnounced = '';
const announce = (name: string) => {
  if (!name || name === lastAnnounced) return;
  lastAnnounced = name;
  chatLine('radio-bot', `now playing "${name}"`, new Date(), true);
};

/* test mode: log what you play yourself */
const played: Line[] = [];
let lastLogged = -1;
if (!isLive) {
  controller.subscribe(() => {
    const s = controller.state;
    if (!s.playing || s.track === lastLogged) return;
    lastLogged = s.track;
    const name = songName(controller.tracks[s.track]);
    played.unshift({ at: Date.now(), name, art: '' });
    played.length = Math.min(played.length, 8);
    showRecent(played);
    announce(name);
  });
}

/* live mode: everything comes from AzuraCast */
let lastOnAir = false;
watchStation((next) => {
  station = next;
  if (next.song) {
    const update: Partial<Track> = { title: next.song.title, artist: next.song.artist, album: next.song.album };
    if (next.streamUrl) update.src = next.streamUrl;
    controller.setNowPlaying(update);
    announce(songName(next.song));
  }
  if (next.onAir && !lastOnAir) chatLine('radio-bot', `${next.dj || 'a dj'} is live on air now!`, new Date(), true);
  lastOnAir = next.onAir;
  showRecent(next.history.map((h) => ({ at: h.playedAt, name: songName(h), art: h.art })));
  render();
});

/* ---------- WEATHER.EXE + tray ---------- */
const weatherBox = $('weather');
const trayWeather = $('tray-weather-text');
const drawWeather = async () => {
  try {
    const w = await loadWeather();
    trayWeather.textContent = `${glyph(w.code)} ${w.temp}°`;
    weatherBox.innerHTML = `
      <div class="weather-now"><span class="weather-glyph"></span><span class="weather-temp"></span><span class="weather-desc"></span></div>
      <p class="weather-meta"></p>
      <div class="weather-days"></div>`;
    (weatherBox.querySelector('.weather-glyph') as HTMLElement).textContent = glyph(w.code);
    (weatherBox.querySelector('.weather-temp') as HTMLElement).textContent = `${w.temp}°C`;
    (weatherBox.querySelector('.weather-desc') as HTMLElement).textContent = describe(w.code);
    (weatherBox.querySelector('.weather-meta') as HTMLElement).textContent =
      `feels like ${w.feels}° · hi ${w.high}° lo ${w.low}° · rain ${w.rain}% · wind ${w.wind} km/h · sun ${w.sunrise}-${w.sunset}`;
    const days = weatherBox.querySelector('.weather-days') as HTMLElement;
    w.days.forEach((d) => {
      const cell = document.createElement('div');
      const name = document.createElement('b');
      name.textContent = d.day;
      cell.append(name, `${glyph(d.code)} ${d.high}°/${d.low}°`);
      days.append(cell);
    });
  } catch {
    trayWeather.textContent = 'bxl';
    weatherBox.innerHTML = '<p class="weather-loading">the weather service did not answer. try again later.</p>';
  }
};
void drawWeather();
setInterval(drawWeather, 20 * 60 * 1000);

/* ---------- clock ---------- */
const clockEl = $('clock');
const tick = () => { clockEl.textContent = hhmm(new Date()); };
tick();
setInterval(tick, 15000);

/* ---------- windows: drag, focus, minimise, taskbar tabs ---------- */
const desktop = $('desktop');
const wins = Array.from(document.querySelectorAll<HTMLElement>('.win'));
const byId = (id: string) => document.getElementById(id) as HTMLElement | null;
const tabs = $('task-tabs');
const wide = () => window.matchMedia('(min-width: 960px)').matches;
const MARGIN = 8;
let zTop = 10;

// Keeps a window fully inside the browser window.
const clampWin = (win: HTMLElement, x = win.offsetLeft, y = win.offsetTop) => {
  const maxX = Math.max(MARGIN, desktop.clientWidth - win.offsetWidth - MARGIN);
  const maxY = Math.max(MARGIN, desktop.clientHeight - win.offsetHeight - MARGIN);
  win.style.left = `${Math.round(Math.min(maxX, Math.max(MARGIN, x)))}px`;
  win.style.top = `${Math.round(Math.min(maxY, Math.max(MARGIN, y)))}px`;
};

const tabFor = new Map<HTMLElement, HTMLButtonElement>();
const focus = (win: HTMLElement) => {
  wins.forEach((w) => w.classList.toggle('is-front', w === win));
  win.style.zIndex = String(++zTop);
  tabFor.forEach((tab, w) => tab.setAttribute('aria-pressed', String(w === win && !w.hidden)));
};
const show = (win: HTMLElement) => {
  win.hidden = false;
  if (wide()) {
    if (!win.dataset.placed) {
      // first time open (the weather): bottom right, next to the controls
      win.dataset.placed = '1';
      const controls = byId('w-controls');
      const x = controls && !controls.hidden ? controls.offsetLeft - win.offsetWidth - 12 : desktop.clientWidth - win.offsetWidth - 14;
      clampWin(win, x, desktop.clientHeight - win.offsetHeight - 14);
    } else clampWin(win);
  }
  focus(win);
  if (!wide()) win.scrollIntoView({ behavior: 'smooth', block: 'start' });
};
const toggle = (win: HTMLElement) => {
  const tab = tabFor.get(win);
  if (win.hidden) show(win);
  else if (win.classList.contains('is-front')) { win.hidden = true; tab?.setAttribute('aria-pressed', 'false'); }
  else focus(win);
};

wins.forEach((win) => {
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.innerHTML = '<span></span>';
  (tab.firstElementChild as HTMLSpanElement).textContent = win.dataset.task ?? '';
  tab.addEventListener('click', () => toggle(win));
  tabs.append(tab);
  tabFor.set(win, tab);

  win.addEventListener('pointerdown', () => focus(win));
  win.querySelectorAll('[data-min]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    win.hidden = true;
    tab.setAttribute('aria-pressed', 'false');
  }));

  const bar = win.querySelector('.win-title') as HTMLElement;
  bar.addEventListener('pointerdown', (e) => {
    if (!wide() || (e.target as HTMLElement).closest('button')) return;
    const startX = e.clientX - win.offsetLeft;
    const startY = e.clientY - win.offsetTop;
    bar.setPointerCapture(e.pointerId);
    desktop.dataset.moved = '1';
    const move = (ev: PointerEvent) => clampWin(win, ev.clientX - startX, ev.clientY - startY);
    const up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
  });
});

// when a window grows (cover art, longer titles), keep it inside the screen
const grow = new ResizeObserver((entries) => {
  if (!wide()) return;
  entries.forEach((e) => { const w = e.target as HTMLElement; if (!w.hidden) clampWin(w); });
});
wins.forEach((w) => grow.observe(w));

$('tray-listeners').addEventListener('click', () => show($('w-listeners')));
$('tray-weather').addEventListener('click', () => toggle($('w-weather')));

/** Puts `win` in the gap between `above` and `below` in a column, or just above `below` when it doesn't fit. */
const between = (win: HTMLElement, x: number, above: HTMLElement | null, below: HTMLElement | null) => {
  const top = above ? above.offsetTop + above.offsetHeight + 12 : 14;
  const bottom = below ? below.offsetTop - 12 : desktop.clientHeight - 14;
  clampWin(win, x, bottom - top >= win.offsetHeight ? top : bottom - win.offsetHeight);
};

// Starting layout: about, listeners and playlist on the left; chat, recently played and controls on the right.
const place = () => {
  if (!wide()) return;
  const W = desktop.clientWidth;
  const H = desktop.clientHeight;
  const p = 14;
  const info = byId('w-info');
  const playlist = byId('w-playlist');
  const listen = byId('w-listeners');
  const chatWin = byId('w-chat');
  const recent = byId('w-recent');
  const controls = byId('w-controls');
  if (info) clampWin(info, p, p);
  if (playlist) clampWin(playlist, p, H - playlist.offsetHeight - p);
  if (listen) between(listen, p, info, playlist);
  if (chatWin) clampWin(chatWin, W - chatWin.offsetWidth - p, p);
  if (controls) clampWin(controls, W - controls.offsetWidth - p, H - controls.offsetHeight - p);
  if (recent) between(recent, W - recent.offsetWidth - p, chatWin, controls);
};
place();
focus($('w-controls'));
window.addEventListener('resize', () => {
  if (!wide()) return;
  if (!desktop.dataset.moved) place();
  else wins.forEach((w) => { if (!w.hidden) clampWin(w); });
});

/* ---------- the 3D stereo ---------- */
const stage = $('stage');
const note = $('note');
const hover = $('hover');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
import('./radio-stereo/scene')
  .then(({ createStereoScene }) => createStereoScene(stage, controller, {
    color: NEON,
    background: '#000000',
    reducedMotion,
    onHover: (name) => { hover.textContent = name ? `{${name}}` : ''; },
  }))
  .then(() => note.remove())
  .catch(() => { note.textContent = 'this browser could not show the 3D stereo. the buttons still work.'; });
