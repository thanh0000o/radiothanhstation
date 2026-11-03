import './desk.css';
import { StereoController } from './radio-stereo/controller';
import type { Source } from './radio-stereo/layout';
import { tracks } from './tracks';

// Same terminal green as the original thanhlambeets.com, used for the neon displays.
const NEON = '#39ff14';
const controller = new StereoController(tracks);

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const clock = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/* ---------- playlist ---------- */
const list = $<HTMLOListElement>('playlist');
const rows = controller.tracks.map((track, index) => {
  const li = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.innerHTML = `<span class="n">${index + 1}.</span><span class="t"></span>`;
  (button.querySelector('.t') as HTMLSpanElement).textContent = `${track.artist} - ${track.title}`;
  button.addEventListener('click', () => controller.dispatch({ type: 'track', index }));
  li.append(button);
  list.append(li);
  return button;
});
$('track-count').textContent = `${controller.tracks.length} tracks`;

/* ---------- ticker ---------- */
const tickerA = $('ticker-a');
const tickerB = $('ticker-b');
let tickerText = '';
const setTicker = (nowPlaying: string) => {
  const text = [
    'RADIO THANH', 'COMING SOON', `NOW PLAYING: ${nowPlaying}`, 'LIVE FROM BRUSSELS',
    'CHAT OPENS AT LAUNCH', 'PORTFOLIO: THANHLAMBEETSTWEE.COM',
  ].join('  •  ') + '  •  ';
  if (text === tickerText) return;
  tickerText = text;
  tickerA.textContent = text + text;
  tickerB.textContent = text + text;
};

/* ---------- now playing panel ---------- */
const nowTitle = $('now-title');
const lcdTime = $('lcd-time');
const lcdState = $('lcd-state');
const play = $<HTMLButtonElement>('play');
const volume = $<HTMLInputElement>('volume');
const error = $('error');

const render = () => {
  const s = controller.state;
  const track = controller.tracks[s.track];
  const name = `${track.artist} - ${track.title}`;
  nowTitle.textContent = name;
  lcdTime.textContent = clock(s.position);
  lcdState.textContent = !s.power ? 'STANDBY' : s.playing ? `PLAYING · ${s.source.toUpperCase()}` : `PAUSED · ${s.source.toUpperCase()}`;
  play.innerHTML = s.playing ? '&#10073;&#10073;' : '&#9654;';
  play.setAttribute('aria-label', s.playing ? 'Pause' : 'Play');
  play.setAttribute('aria-pressed', String(s.playing));
  rows.forEach((row, i) => row.setAttribute('aria-current', String(i === s.track)));
  document.querySelectorAll<HTMLButtonElement>('[data-source]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.source === s.source));
  });
  if (document.activeElement !== volume) volume.value = String(s.volume);
  error.textContent = s.error;
  setTicker(name.toUpperCase());
};
controller.subscribe(render);
render();

/* ---------- recently played ---------- */
const recentList = $<HTMLOListElement>('recent');
const recentEmpty = $('recent-empty');
const recentCount = $('recent-count');
const played: { time: string; name: string }[] = [];
let lastLogged = -1;
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
controller.subscribe(() => {
  const s = controller.state;
  if (!s.playing || s.track === lastLogged) return;
  lastLogged = s.track;
  const t = controller.tracks[s.track];
  played.unshift({ time: hhmm(new Date()), name: `${t.artist} - ${t.title}` });
  played.length = Math.min(played.length, 8);
  recentList.replaceChildren(...played.map((p) => {
    const li = document.createElement('li');
    const time = document.createElement('time');
    time.textContent = p.time;
    const name = document.createElement('span');
    name.textContent = p.name;
    li.append(time, name);
    return li;
  }));
  recentEmpty.hidden = true;
  recentCount.textContent = String(played.length);
});

document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((button) => {
  const type = button.dataset.action as 'prev' | 'next' | 'toggle';
  button.addEventListener('click', () => controller.dispatch({ type }));
});
document.querySelectorAll<HTMLButtonElement>('[data-source]').forEach((button) => {
  button.addEventListener('click', () => controller.dispatch({ type: 'source', source: button.dataset.source as Source }));
});
volume.addEventListener('input', () => controller.dispatch({ type: 'volume', value: Number(volume.value) }));

/* ---------- chat (opens at launch) ---------- */
const chat = $('chat-log');
const now = new Date();
const stamp = (minutesAgo: number) => {
  const d = new Date(now.getTime() - minutesAgo * 60000);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
[
  [3, 'welcome to radio thanh :)'],
  [2, 'the station is still being built. press play on the stereo to hear the test tapes'],
  [1, 'the chat opens when we go live. until then you can find me on my portfolio'],
].forEach(([ago, text]) => {
  const p = document.createElement('p');
  p.innerHTML = `<time>[${stamp(ago as number)}]</time> <b>thanh:</b> `;
  p.append(document.createTextNode(text as string));
  chat.append(p);
});

/* ---------- clock ---------- */
const clockEl = $('clock');
const tick = () => {
  const d = new Date();
  clockEl.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
tick();
setInterval(tick, 15000);

/* ---------- windows: drag, focus, minimise, taskbar tabs ---------- */
const desktop = $('desktop');
const wins = Array.from(document.querySelectorAll<HTMLElement>('.win'));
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
  if (wide()) clampWin(win);
  focus(win);
};

wins.forEach((win) => {
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.innerHTML = '<span></span>';
  (tab.firstElementChild as HTMLSpanElement).textContent = win.dataset.task ?? '';
  tab.addEventListener('click', () => {
    if (win.hidden) show(win);
    else if (win.classList.contains('is-front')) { win.hidden = true; tab.setAttribute('aria-pressed', 'false'); }
    else focus(win);
  });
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

// Starting layout: info and playlist on the left, chat and controls on the right, stereo in between.
const place = () => {
  if (!wide()) return;
  const [info, playlist, chatWin, recent, controls] = wins;
  const W = desktop.clientWidth;
  const H = desktop.clientHeight;
  const pad = 14;
  clampWin(info, pad, pad);
  clampWin(playlist, pad, H - playlist.offsetHeight - pad);
  clampWin(chatWin, W - chatWin.offsetWidth - pad, pad);
  clampWin(controls, W - controls.offsetWidth - pad, H - controls.offsetHeight - pad);
  // recently played sits between the chat and the controls when there's room, else above the controls
  const gapTop = chatWin.offsetTop + chatWin.offsetHeight + 12;
  const gapBottom = controls.offsetTop - 12;
  const y = gapBottom - gapTop >= recent.offsetHeight ? gapTop : gapBottom - recent.offsetHeight;
  clampWin(recent, W - recent.offsetWidth - pad, y);
};
place();
focus(wins[4]);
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
  .catch(() => { note.textContent = 'this browser could not show the 3D stereo. the buttons below still work.'; });
