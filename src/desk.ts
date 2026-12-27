import './desk.css';
import { StereoController, type Track } from './radio-stereo/controller';
import type { Source } from './radio-stereo/layout';
import { tracks, RADIO_EPOCH } from './tracks';
import { isLive, defaultStreamUrl, watchStation, offline, type StationState } from './station';
import { loadWeather, describe, glyph } from './weather';
import { COMING_SOON } from './radio-stereo/displays';

// Same terminal green as the original thanhlambeets.com, used for the neon displays.
const NEON = '#39ff14';

// Without AzuraCast: the playlist loops on a shared clock, so everyone hears the same song at the same second.
// With AzuraCast (see station.ts): one endless track, the station's stream.
const controller = isLive
  ? new StereoController([{ title: 'radio thanh', artist: 'live from brussels', album: 'radio thanh', src: defaultStreamUrl }], { stream: true })
  : new StereoController(tracks, { epoch: RADIO_EPOCH });
let station: StationState = offline();

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// Public site before launch (VITE_COMING_SOON=1): COMING SOON on the stereo and in the ticker,
// a note pointing to the portfolio, the chat, and the radio can't be tuned in yet.
// Without the flag (the test link) the full radio runs.
if (!COMING_SOON) document.getElementById('w-soon')?.remove();
else document.body.classList.add('coming-soon');
if (COMING_SOON) {
  const dispatch = controller.dispatch;
  const blocked = new Set(['play', 'toggle', 'track', 'next', 'prev']);
  controller.dispatch = (action) => { if (!blocked.has(action.type)) dispatch(action); };
}
const pad2 = (n: number) => String(n).padStart(2, '0');
const hhmm = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const clock = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${pad2(total % 60)}`;
};
const songName = (t: { artist: string; title: string }) => (t.artist ? `${t.artist} - ${t.title}` : t.title);

/* ---------- playlist: read-only, it's a radio (gone completely with AzuraCast) ---------- */
const playlistWin = $('w-playlist');
let rows: HTMLLIElement[] = [];
if (isLive) {
  playlistWin.remove();
} else {
  const list = $<HTMLOListElement>('playlist');
  rows = controller.tracks.map((track, index) => {
    const li = document.createElement('li');
    li.className = 'row';
    const n = document.createElement('span');
    n.className = 'n';
    n.textContent = `${index + 1}.`;
    const t = document.createElement('span');
    t.className = 't';
    t.textContent = songName(track);
    const d = document.createElement('span');
    d.className = 'd';
    d.textContent = clock(track.duration ?? 0);
    li.append(n, t, d);
    list.append(li);
    return li;
  });
  const total = controller.tracks.reduce((a, t) => a + (t.duration ?? 0), 0);
  $('track-count').textContent = `${controller.tracks.length} tracks \u00b7 ${Math.floor(total / 3600)}h${pad2(Math.round((total % 3600) / 60))} loop`;
  (playlistWin.querySelector('.win-status span') as HTMLElement).textContent = 'non-stop';
  (playlistWin.querySelector('.playlist-head') as HTMLElement).textContent = 'ON ROTATION';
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
  // shared clock: show where the radio is, whether or not this visitor tuned in yet
  const point = controller.scheduleAt();
  const index = s.playing ? s.track : point.index;
  const track = controller.tracks[index];
  const following = controller.tracks[(index + 1) % controller.tracks.length];
  return {
    name: songName(track), art: '',
    elapsed: s.playing ? s.position : point.offset,
    duration: track.duration ?? s.duration,
    next: `next: ${songName(following)}`,
  };
};

/** Listener count: from AzuraCast, or from our own counter (/api/listeners). null = no counter connected yet. */
let counted: number | null = null;
const listeners = () => (isLive ? station.listeners : counted);
const countText = (n: number | null, width = 0) => (n === null ? '--' : String(n).padStart(width, '0'));
/** off | auto (non-stop playlist) | live (a DJ is on) */
const airState = () => (!isLive ? 'auto' : !station.online ? 'off' : station.onAir ? 'live' : 'auto');

/* ---------- ticker ---------- */
const tickerA = $('ticker-a');
const tickerB = $('ticker-b');
let tickerText = '';
const setTicker = (n: Now) => {
  const air = airState();
  const parts = COMING_SOON ? [
    'RADIO THANH',
    'COMING SOON',
    'LIVE FROM BRUSSELS - BELGIUM',
    'COMING SOON',
    'VISIT MY PORTFOLIO: THANHLAMBEETSTWEE.COM',
  ] : [
    'RADIO THANH',
    air === 'live' ? `ON AIR: ${station.dj.toUpperCase() || 'LIVE DJ'}` : air === 'auto' ? 'NON-STOP' : 'OFF AIR',
    `NOW PLAYING: ${n.name.toUpperCase()}`,
    `LISTENERS: ${countText(listeners())}`,
    'LIVE FROM BRUSSELS - BELGIUM',
    'PORTFOLIO: THANHLAMBEETSTWEE.COM',
  ];
  const text = parts.join('  •  ') + '  •  ';
  if (text === tickerText) return;
  tickerText = text;
  buildTicker();
};

// Two equal halves side by side; the strip slides exactly one half to the left and wraps.
// Each half is at least as wide as the screen, so there's never a gap on the right.
let builtFor = '';
const buildTicker = () => {
  if (!tickerText) return;
  const key = `${tickerText}|${window.innerWidth}`;
  if (key === builtFor) { measureTicker(); return; }
  builtFor = key;
  tickerA.textContent = tickerText;
  const one = tickerA.getBoundingClientRect().width || 1;
  const copies = Math.max(1, Math.ceil(window.innerWidth / one) + 1);
  const half = tickerText.repeat(copies);
  tickerA.textContent = half;
  tickerB.textContent = half;
  measureTicker();
};

// The loop length is the exact distance from the first half to the second, sub-pixels included.
// Measuring it again after fonts load or the width changes keeps the wrap seamless.
const measureTicker = () => {
  const period = tickerB.getBoundingClientRect().left - tickerA.getBoundingClientRect().left;
  if (period <= 0) return;
  tickerHalf = period;
  // keep the current spot instead of jumping back to the start
  tickerX = -((-tickerX) % tickerHalf);
};

let lastWidth = window.innerWidth;
addEventListener('resize', () => {
  // phones fire resize when the address bar slides; only rebuild when the width really changed
  if (window.innerWidth === lastWidth) return;
  lastWidth = window.innerWidth;
  buildTicker();
});
document.fonts?.ready.then(() => { builtFor = ''; buildTicker(); });
document.fonts?.addEventListener?.('loadingdone', () => { builtFor = ''; buildTicker(); });

// The ticker moves a whole number of pixels every screen refresh, so the pixel font never
// lands between pixels (that uneven 1px/0px stepping is what looks like stutter).
const tickerTrack = tickerA.parentElement as HTMLElement;
tickerTrack.style.animation = 'none';
let tickerHalf = 0;
let tickerX = 0;
let lastFrame = 0;
let frameMs = 1000 / 60;
const scrollTicker = (now: number) => {
  const gap = lastFrame ? now - lastFrame : frameMs;
  lastFrame = now;
  // a long gap means the tab was hidden; don't let it skew the speed
  if (gap < 100) frameMs = frameMs * 0.95 + gap * 0.05;
  if (!reduceMotion && tickerHalf > 0) {
    // about 60 px per second, in whole pixels per frame
    const step = Math.max(1, Math.round((60 * frameMs) / 1000));
    tickerX -= step;
    while (tickerX <= -tickerHalf) tickerX += tickerHalf;
    tickerTrack.style.transform = `translate3d(${Math.round(tickerX)}px, 0, 0)`;
  }
  requestAnimationFrame(scrollTicker);
};
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
requestAnimationFrame(scrollTicker);

/* ---------- CONTROLS.EXE, LISTENERS.EXE and the tray ---------- */
const nowTitle = $('now-title');
const lcdTime = $('lcd-time');
const lcdState = $('lcd-state');
const lcdNext = $('lcd-next');
const progress = $('progress');
const cover = $('cover');
const play = $<HTMLButtonElement>('play');
const mute = $<HTMLButtonElement>('mute');
const volume = $<HTMLInputElement>('volume');
const error = $('error');
const lamp = $('lamp');
const lampText = $('lamp-text');
const listenersNum = $('listeners-num');
const listenersNote = $('listeners-note');
const trayDot = $('tray-dot');
const trayListeners = $('tray-listeners-text');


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
  lcdState.textContent = air === 'off' ? 'OFF AIR'
    : !s.playing ? 'PRESS TUNE IN'
    : s.muted ? 'MUTED'
    : air === 'live' ? `LIVE \u00b7 ${(station.dj || 'dj').toUpperCase()}` : 'ON AIR \u00b7 NON-STOP';
  play.innerHTML = s.playing ? '&#9679; TUNED IN' : '&#9654; TUNE IN';
  play.setAttribute('aria-pressed', String(s.playing));
  play.disabled = s.playing;
  mute.disabled = !s.playing;
  mute.textContent = s.muted ? 'UNMUTE' : 'MUTE';
  mute.setAttribute('aria-pressed', String(s.muted));
  const current = s.playing ? s.track : controller.scheduleAt().index;
  rows.forEach((row, i) => row.setAttribute('aria-current', String(i === current)));
  document.querySelectorAll<HTMLButtonElement>('[data-source]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.source === s.source));
  });
  if (document.activeElement !== volume) volume.value = String(s.volume);
  error.textContent = s.error;

  const count = listeners();
  lamp.dataset.state = air;
  trayDot.dataset.state = air;
  lampText.textContent = air === 'live' ? `ON AIR \u00b7 ${(station.dj || 'live dj').toUpperCase()}`
    : air === 'auto' ? 'NON-STOP' : 'OFF AIR';
  listenersNum.textContent = countText(count, 3);
  listenersNote.textContent = count === null ? 'counter not connected yet' : '';
  trayListeners.textContent = `${countText(count)} listening`;
  setTicker(n);
};
controller.subscribe(render);
render();
setInterval(render, 1000);

play.addEventListener('click', () => controller.dispatch({ type: 'play' }));
mute.addEventListener('click', () => controller.dispatch({ type: 'mute' }));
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

/* ---------- CHAT.EXE: messages from visitors (/api/chat), and a bot that announces each song ---------- */
const chat = $('chat-log');
const chatLine = (who: string, text: string, at: number, color = '') => {
  const p = document.createElement('p');
  p.dataset.at = String(at);
  const name = document.createElement('b');
  name.textContent = `${who}:`;
  name.style.color = color;
  if (at) {
    const day = new Date(at);
    const time = document.createElement('time');
    time.textContent = `[${day.toDateString() === new Date().toDateString() ? hhmm(day) : `${pad2(day.getDate())}/${pad2(day.getMonth() + 1)}`}]`;
    p.append(time, ' ');
  }
  p.append(name, ' ', text);
  // stay at the newest line, unless someone scrolled up to read
  const following = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 24;
  // messages arrive after the first bot lines, so every line goes in by its time
  chat.insertBefore(p, Array.from(chat.children).find((line) => Number((line as HTMLElement).dataset.at) > at) ?? null);
  if (following) chat.scrollTop = chat.scrollHeight;
  return p;
};
const botLine = (text: string) => {
  chatLine('radio-bot', text, Date.now()).className = 'bot';
  const bots = chat.querySelectorAll('.bot');
  if (bots.length > 6) bots[0].remove();
};
(COMING_SOON
  ? ['welcome to radio thanh :)', "we're not on air yet, but you can already leave a message"]
  : ['welcome to radio thanh :)', 'press TUNE IN and you hear the same song as everyone else, at the same second', 'leave a message if you like']
).forEach((text) => chatLine('thanh', text, 0));

type Message = { id: string; name: string; text: string; at: number };
const chatForm = $<HTMLFormElement>('chat-form');
const chatName = $<HTMLInputElement>('chat-name');
const chatText = $<HTMLInputElement>('chat-text');
const chatSend = $<HTMLButtonElement>('chat-send');
const chatStatus = $('chat-status');
const shown = new Set<string>();
// everyone gets their own colour, always the same one for the same name
const nameColor = (name: string) => `hsl(${[...name.toLowerCase()].reduce((h, c) => (h * 31 + c.codePointAt(0)!) % 360, 7)} 85% 25%)`;
const showMessages = (messages: Message[]) => messages.forEach((m) => {
  if (shown.has(m.id)) return;
  shown.add(m.id);
  chatLine(m.name, m.text, m.at, nameColor(m.name));
});
const loadChat = async () => {
  if (document.hidden) return;
  try {
    const { messages } = await (await fetch('/api/chat')).json() as { messages: Message[] | null };
    if (!messages) throw new Error('offline');
    showMessages(messages);
    if (/^(connecting|chat)/.test(chatStatus.textContent!)) chatStatus.textContent = 'online';
  } catch { chatStatus.textContent = 'chat is offline'; }
};
void loadChat();
setInterval(loadChat, 10000);

const NAME_KEY = 'radio-thanh-name';
try { chatName.value = localStorage.getItem(NAME_KEY) ?? ''; } catch { /* storage blocked */ }
chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  chatSend.disabled = true;
  chatStatus.textContent = 'sending...';
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: chatName.value, text: chatText.value }),
    });
    const data = await res.json() as { messages?: Message[] | null; error?: string };
    if (data.messages) {
      showMessages(data.messages);
      chat.scrollTop = chat.scrollHeight;
      chatText.value = '';
      chatStatus.textContent = 'sent!';
      try { localStorage.setItem(NAME_KEY, chatName.value); } catch { /* storage blocked */ }
    } else chatStatus.textContent = data.error ?? 'chat is offline';
  } catch { chatStatus.textContent = 'not sent, try again'; }
  chatSend.disabled = false;
});
$('chat-smileys').addEventListener('click', (e) => {
  const smiley = (e.target as HTMLElement).closest('button')?.textContent;
  if (!smiley || chatText.value.length + smiley.length + 1 > chatText.maxLength) return;
  chatText.value = `${chatText.value.trimEnd()} ${smiley}`.trimStart();
  chatText.focus();
});

let lastAnnounced = '';
const announce = (name: string) => {
  if (COMING_SOON || !name || name === lastAnnounced) return;
  lastAnnounced = name;
  botLine(`now playing "${name}"`);
};

/* shared clock: the history is the same for everyone, worked out from the clock */
if (!isLive) {
  let lastIndex = -1;
  const scheduleHistory = () => {
    const point = controller.scheduleAt();
    if (point.index === lastIndex) return;
    lastIndex = point.index;
    const lines: Line[] = [];
    let at = point.startedAt;
    let i = point.index;
    for (let n = 0; n < 8; n++) {
      i = (i - 1 + controller.tracks.length) % controller.tracks.length;
      at -= (controller.tracks[i].duration ?? 0) * 1000;
      lines.push({ at, name: songName(controller.tracks[i]), art: '' });
    }
    showRecent(lines);
    announce(songName(controller.tracks[point.index]));
  };
  scheduleHistory();
  setInterval(() => { controller.followClock(); scheduleHistory(); }, 1000);
}

/* listener counter: a heartbeat while tuned in, a look at the count otherwise */
if (!isLive) {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
  const ask = async (method: 'GET' | 'POST') => {
    try {
      const res = await fetch('/api/listeners', method === 'POST'
        ? { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) }
        : { cache: 'no-store' });
      const data = res.ok ? await res.json() as { listeners: number | null } : { listeners: null };
      counted = typeof data.listeners === 'number' ? data.listeners : null;
    } catch { counted = null; }
    render();
  };
  let tuned = false;
  const beat = () => void ask(controller.state.playing ? 'POST' : 'GET');
  beat();
  setInterval(beat, 25000);
  controller.subscribe(() => {
    if (controller.state.playing && !tuned) { tuned = true; void ask('POST'); }
  });
  addEventListener('pagehide', () => {
    if (tuned) void fetch(`/api/listeners?id=${id}`, { method: 'DELETE', keepalive: true }).catch(() => undefined);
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
  if (next.onAir && !lastOnAir) botLine(`${next.dj || 'a dj'} is live on air now!`);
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

// Windows can be drawn smaller on small screens (CSS zoom), so positions are worked out in screen pixels.
const zoomOf = (win: HTMLElement) => parseFloat(getComputedStyle(win).zoom || '1') || 1;
/** Position and size of a window in screen pixels, relative to the desktop. */
const boxOf = (win: HTMLElement) => {
  const r = win.getBoundingClientRect();
  const d = desktop.getBoundingClientRect();
  return { x: r.left - d.left, y: r.top - d.top, w: r.width, h: r.height };
};

// Keeps a window fully inside the browser window.
const clampWin = (win: HTMLElement, x?: number, y?: number) => {
  const box = boxOf(win);
  const z = zoomOf(win);
  const maxX = Math.max(MARGIN, desktop.clientWidth - box.w - MARGIN);
  const maxY = Math.max(MARGIN, desktop.clientHeight - box.h - MARGIN);
  const nx = Math.min(maxX, Math.max(MARGIN, x ?? box.x));
  const ny = Math.min(maxY, Math.max(MARGIN, y ?? box.y));
  win.style.left = `${Math.round(nx / z)}px`;
  win.style.top = `${Math.round(ny / z)}px`;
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
      // first time a closed window opens: about top right, playlist next to the chat, weather bottom right
      win.dataset.placed = '1';
      const me = boxOf(win);
      const W = desktop.clientWidth;
      const H = desktop.clientHeight;
      const chatWin = byId('w-chat');
      if (win.id === 'w-info') clampWin(win, W - me.w - 8, 8);
      else if (win.id === 'w-playlist' && chatWin && !chatWin.hidden) { const c = boxOf(chatWin); clampWin(win, c.x + c.w + 10, 8); }
      else clampWin(win, W - me.w - 8, H - me.h - 8);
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
    const start = boxOf(win);
    const startX = e.clientX - start.x;
    const startY = e.clientY - start.y;
    bar.setPointerCapture(e.pointerId);
    desktop.dataset.moved = '1';
    const move = (ev: PointerEvent) => clampWin(win, ev.clientX - startX, ev.clientY - startY);
    const up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
  });
});

// when a window grows (cover art, longer titles), keep it inside the screen
// When a window changes size (fonts loading, a longer title, the cover art), redo the
// starting layout as long as nobody moved a window yet; otherwise just keep it on screen.
let relayout = 0;
const grow = new ResizeObserver((entries) => {
  if (!wide()) return;
  if (!desktop.dataset.moved) {
    cancelAnimationFrame(relayout);
    relayout = requestAnimationFrame(() => place());
    return;
  }
  entries.forEach((e) => { const w = e.target as HTMLElement; if (!w.hidden) clampWin(w); });
});
wins.forEach((w) => grow.observe(w));

$('tray-listeners').addEventListener('click', () => show($('w-listeners')));
$('tray-weather').addEventListener('click', () => toggle($('w-weather')));

// Starting layout (Gerrit's): chat top left; down the bottom left one column with
// listeners, controls and recently played, same left edge and the same gap between them.
// About, playlist and weather start closed in the taskbar.
// Coming soon: the announcement top left with the chat right below it.
const startClosed = COMING_SOON
  ? ['w-info', 'w-playlist', 'w-weather', 'w-listeners', 'w-controls', 'w-recent']
  : ['w-info', 'w-playlist', 'w-weather'];
const chatLog = $('chat-log');
const GAP = 10;
const place = () => {
  if (!wide()) return;
  const H = desktop.clientHeight;
  const p = 8;
  const chatWin = byId('w-chat');
  let y = H - p;
  // the coming soon announcement sits in the top left corner
  const soonWin = byId('w-soon');
  if (soonWin && !soonWin.hidden) clampWin(soonWin, p, p);
  for (const id of ['w-recent', 'w-controls', 'w-listeners']) {
    const w = byId(id);
    if (!w || w.hidden) continue;
    y -= boxOf(w).h;
    clampWin(w, p, y);
    y -= GAP;
  }
  if (chatWin) {
    const top = soonWin && !soonWin.hidden ? p + boxOf(soonWin).h + GAP : p;
    // on short screens the chat gets shorter so it ends above the column; the newest lines stay in view
    chatLog.style.height = '';
    const room = y - top;
    const extra = boxOf(chatWin).h - room;
    if (extra > 0) chatLog.style.height = `${Math.max(60, chatLog.offsetHeight - extra / zoomOf(chatWin))}px`;
    chatLog.scrollTop = chatLog.scrollHeight;
    clampWin(chatWin, p, top);
  }
};
if (wide()) startClosed.forEach((id) => { const w = byId(id); if (w) w.hidden = true; });
// on a phone the coming soon version shows only the note, the chat and the stereo
else if (COMING_SOON) ['w-listeners', 'w-controls', 'w-recent', 'w-playlist', 'w-weather'].forEach((id) => { const w = byId(id); if (w) w.hidden = true; });
// taskbar: portfolio first, then the closed windows, then the open ones
(COMING_SOON
  ? ['w-info', 'w-playlist', 'w-weather', 'w-listeners', 'w-controls', 'w-recent', 'w-chat', 'w-soon']
  : ['w-info', 'w-playlist', 'w-weather', 'w-chat', 'w-controls', 'w-recent', 'w-listeners']
).forEach((id) => {
  const w = byId(id);
  const tab = w ? tabFor.get(w) : undefined;
  if (tab) tabs.append(tab);
});
place();
void document.fonts?.ready.then(() => { if (!desktop.dataset.moved) place(); });
focus(COMING_SOON ? $('w-soon') : $('w-controls'));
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

