import './style.css';
import { StereoController } from './radio-stereo/controller';
import type { Source } from './radio-stereo/layout';
import { pickPalette } from './palette';
import { tracks } from './tracks';

const palette = pickPalette();
document.documentElement.dataset.palette = palette.name;
const controller = new StereoController(tracks);

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = byId<HTMLDivElement>('stage');
const note = byId<HTMLParagraphElement>('note');
const nowTitle = byId<HTMLSpanElement>('now-title');
const nowMeta = byId<HTMLSpanElement>('now-meta');
const play = byId<HTMLButtonElement>('play');
const volume = byId<HTMLInputElement>('volume');
const error = byId<HTMLParagraphElement>('error');
const hover = byId<HTMLParagraphElement>('hover');

const clock = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

const render = () => {
  const s = controller.state;
  const track = controller.tracks[s.track];
  nowTitle.textContent = `${track.artist} — ${track.title}`;
  nowMeta.textContent = `${s.source} · ${clock(s.position)} / ${clock(s.duration)}${s.power ? '' : ' · standby'}`;
  play.textContent = s.playing ? '{pause}' : '{play}';
  play.setAttribute('aria-pressed', String(s.playing));
  document.querySelectorAll<HTMLButtonElement>('[data-source]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.source === s.source));
  });
  if (document.activeElement !== volume) volume.value = String(s.volume);
  error.textContent = s.error;
};
controller.subscribe(render);
render();

document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((button) => {
  const type = button.dataset.action as 'prev' | 'next' | 'toggle';
  button.addEventListener('click', () => controller.dispatch({ type }));
});
document.querySelectorAll<HTMLButtonElement>('[data-source]').forEach((button) => {
  button.addEventListener('click', () => controller.dispatch({ type: 'source', source: button.dataset.source as Source }));
});
volume.addEventListener('input', () => controller.dispatch({ type: 'volume', value: Number(volume.value) }));

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
import('./radio-stereo/scene')
  .then(({ createStereoScene }) => createStereoScene(stage, controller, {
    color: palette.highlight,
    reducedMotion,
    onHover: (name) => { hover.textContent = name ? `{${name}}` : ''; },
  }))
  .then(() => note.remove())
  .catch(() => { note.textContent = 'This browser could not show the 3D stereo. The controls still work.'; });
