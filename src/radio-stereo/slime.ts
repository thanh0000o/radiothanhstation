// Slimy Y2K lettering, used on the stereo's displays (coming soon) and on the record label:
// tall condensed lime letters with thorny bumps along the edges, a fat black outline and a
// glossy bevel lit from the upper left.
import logoFontUrl from '@fontsource/antonio/files/antonio-latin-700-normal.woff2';

// COMING SOON over "radio thanh", in a slimy Y2K style: tall condensed lime letters with thorny
// bumps along the edges, a fat black outline and a glossy bevel, like an early-2000s web logo.
const LOGO_FONT = "'Antonio', 'Eurostile', sans-serif";
let ready = false;
/** Resolves once the tall font is loaded, so the lettering can be (re)drawn with it. */
export const slimeFontReady: Promise<void> = typeof document === 'undefined'
  ? Promise.resolve()
  : new FontFace('Antonio', `url(${logoFontUrl})`, { weight: '700' }).load()
    .then((loaded) => { document.fonts.add(loaded); })
    .catch(() => undefined)
    .then(() => { ready = true; });
export const slimeReady = () => ready;

const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const offscreen = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
};

/** Box blur of a single channel, a few passes look like a gaussian. */
const blur = (src: Float32Array, w: number, h: number, r: number, passes = 2): Float32Array => {
  let a: Float32Array = src;
  let b: Float32Array = new Float32Array(a.length);
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      let acc = 0;
      const row = y * w;
      for (let x = -r; x <= r; x++) acc += a[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        b[row + x] = acc / (2 * r + 1);
        acc += a[row + Math.min(w - 1, x + r + 1)] - a[row + Math.max(0, x - r)];
      }
    }
    [a, b] = [b, a];
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += a[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        b[y * w + x] = acc / (2 * r + 1);
        acc += a[Math.min(h - 1, y + r + 1) * w + x] - a[Math.max(0, y - r) * w + x];
      }
    }
    [a, b] = [b, a];
  }
  return a;
};

export type SlimeOptions = {
  lit?: boolean;
  rim?: boolean;
  seed?: number;
  /** lime: glossy green slime; chrome: polished silver; ink: outline-only print in one ink colour */
  palette?: 'lime' | 'chrome' | 'ink';
  ink?: [number, number, number];
  /** paper colour behind an ink print */
  paper?: string;
  /** size of the thorns, 1 = normal */
  thorns?: number;
};

/** Draws the lines as slimy lime lettering on a transparent canvas of W x H pixels. */
/**
 * One-colour print of the lettering, like a marker sketch on a white label: a crisp outline
 * of even width, a hatched 3D block down and to the right, and the paper showing inside.
 */
const inkPrint = (mask: HTMLCanvasElement, W: number, H: number, lineH: number, opts: SlimeOptions) => {
  const [r, g, b] = opts.ink ?? [28, 120, 30];
  const inkColor = `rgb(${r}, ${g}, ${b})`;
  const tint = (color: string) => {
    const [c, x] = offscreen(W, H);
    x.drawImage(mask, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, W, H);
    return c;
  };
  const inked = tint(inkColor);
  const paper = tint(opts.paper ?? '#eef2e4');
  const line = lineH * 0.05;
  const drop = lineH * 0.075;
  const dilate = (ctx: CanvasRenderingContext2D, dx: number, dy: number) => {
    // enough directions that the outline stays round, also at poster size
    const n = Math.max(20, Math.min(72, Math.round(line * 1.5)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      ctx.drawImage(inked, dx + Math.cos(a) * line, dy + Math.sin(a) * line);
    }
  };
  const [out, o] = offscreen(W, H);
  // hatched block
  const [blockC, bctx] = offscreen(W, H);
  for (let k = 1; k <= 3; k++) dilate(bctx, (drop * k) / 3, (drop * k) / 3);
  bctx.globalCompositeOperation = 'destination-in';
  bctx.strokeStyle = '#000';
  bctx.lineWidth = Math.max(1.5, lineH * 0.018);
  for (let x = -H; x < W + H; x += Math.max(4, lineH * 0.045)) {
    bctx.beginPath(); bctx.moveTo(x, 0); bctx.lineTo(x + H, H); bctx.stroke();
  }
  o.drawImage(blockC, 0, 0);
  // outline, then the paper inside with a faint tint of the ink
  dilate(o, 0, 0);
  o.drawImage(paper, 0, 0);
  o.globalAlpha = 0.14;
  o.drawImage(inked, 0, 0);
  o.globalAlpha = 1;
  return out;
};

export const slimeText = (lines: string[], W: number, H: number, opts: SlimeOptions = {}) => {
  const lit = opts.lit ?? true;
  const rand = seeded(opts.seed ?? W * 31 + H * 7);

  // 1. the letters as a white mask, tall and condensed, each line stretched to the same width
  const [, m] = offscreen(W, H);
  m.fillStyle = '#fff';
  m.textAlign = 'center';
  m.textBaseline = 'middle';
  const padX = W * 0.07;
  const padY = H * 0.1;
  const lineH = (H - padY * 2) / lines.length;
  lines.forEach((line, i) => {
    const size = lineH * 0.88;
    m.font = `700 ${size}px ${LOGO_FONT}`;
    (m as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${Math.round(size * (opts.palette === 'ink' ? 0.2 : 0.07))}px`;
    const natural = m.measureText(line).width;
    const target = W - padX * 2;
    m.save();
    m.translate(W / 2, padY + lineH * (i + 0.5) + lineH * 0.04);
    m.scale(Math.min(1.12, target / natural), 1);
    m.fillText(line, 0, 0);
    m.restore();
  });

  // 2. thorny bumps: little spikes and blobs growing out of the edges
  const base = m.getImageData(0, 0, W, H).data;
  const alpha = new Float32Array(W * H);
  for (let i = 0; i < alpha.length; i++) alpha[i] = base[i * 4 + 3] / 255;
  const soft = blur(alpha, W, H, Math.max(1, Math.round(H * 0.012)));
  const unit = lineH * 0.04 * (opts.thorns ?? 1);
  const step = Math.max(2, Math.round(unit * 0.5));
  for (let y = step; y < H - step; y += step) {
    for (let x = step; x < W - step; x += step) {
      const i = y * W + x;
      if (alpha[i] < 0.5) continue;
      const edge = alpha[i - step] < 0.5 || alpha[i + step] < 0.5 || alpha[i - step * W] < 0.5 || alpha[i + step * W] < 0.5;
      if (!edge || rand() > 0.5) continue;
      let nx = soft[i - 1] - soft[i + 1];
      let ny = soft[i - W] - soft[i + W];
      const len = Math.hypot(nx, ny) || 1;
      nx /= len; ny /= len;
      // only grow outward into open space, never into the holes of a, d, o and so on
      const open = (k: number) => {
        const px = Math.round(x + nx * unit * k);
        const py = Math.round(y + ny * unit * k);
        return px < 0 || py < 0 || px >= W || py >= H || alpha[py * W + px] < 0.5;
      };
      if (!open(2.5) || !open(5) || !open(8)) continue;
      if (rand() < 0.72) {
        // a thorn pointing outward, a bit sideways
        const l = unit * (0.9 + rand() * 1.8);
        const wd = unit * (0.45 + rand() * 0.45);
        const tx = nx * 0.85 + (rand() - 0.5) * 0.6;
        const ty = ny * 0.85 + (rand() - 0.5) * 0.6;
        m.beginPath();
        m.moveTo(x - ny * wd, y + nx * wd);
        m.lineTo(x + tx * l, y + ty * l);
        m.lineTo(x + ny * wd, y - nx * wd);
        m.closePath();
        m.fill();
      } else {
        m.beginPath();
        m.arc(x + nx * unit * 0.5, y + ny * unit * 0.5, unit * (0.4 + rand() * 0.45), 0, Math.PI * 2);
        m.fill();
      }
    }
  }
  if (opts.palette === 'ink') return inkPrint(m.canvas, W, H, lineH, opts);
  const grown = m.getImageData(0, 0, W, H).data;
  const shape = new Float32Array(W * H);
  for (let i = 0; i < shape.length; i++) shape[i] = grown[i * 4 + 3] / 255;

  // 3. outline: the shape grown by a few pixels (fat black edge) and a little more (dim neon rim)
  const ring = (r: number) => {
    const g = blur(shape, W, H, Math.max(1, Math.round(r)), 1);
    for (let i = 0; i < g.length; i++) g[i] = g[i] > 0.12 ? Math.min(1, g[i] * 3) : 0;
    return g;
  };
  const outline = ring(unit * 0.45);
  const rim = ring(unit * 0.8);

  // 4. glossy bevel: a height map from the blurred shape, lit from the upper left
  const height = blur(shape, W, H, Math.max(1, Math.round(unit * 0.45)), 2);
  const [out, o] = offscreen(W, H);
  const img = o.createImageData(W, H);
  const d = img.data;
  const lime = [70, 255, 40];
  const dim = lit ? 1 : 0.1;
  const palette = opts.palette ?? 'lime';
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const k = i * 4;
      const s = shape[i];
      if (s > 0.02) {
        const gx = height[i + 1] - height[i - 1];
        const gy = height[i + W] - height[i - W];
        const light = Math.max(-1, Math.min(1, (-gx - gy) * 9));
        let r: number;
        let g: number;
        let b: number;
        if (palette === 'chrome') {
          // polished silver: bright sky on top, a dark horizon band, light floor, hard specular
          const t = ((y - padY) % lineH) / lineH;
          const sky = t < 0.5 ? 0.92 - t * 0.5 : 0.4 + (t - 0.5) * 1.1;
          const band = Math.exp(-Math.pow((t - 0.52) / 0.07, 2)) * 0.55;
          const v = Math.max(0.12, Math.min(1, sky - band + light * 0.3 - (1 - height[i]) * 0.25));
          const spec = Math.pow(Math.max(0, light), 7) * 1.6;
          r = Math.min(255, 245 * v + 255 * spec);
          g = Math.min(255, 247 * v + 255 * spec);
          b = Math.min(255, 252 * v + 255 * spec);
        } else {
          const spec = Math.pow(Math.max(0, light), 5) * 1.3;
          const shade = 0.78 + light * 0.34 - (1 - height[i]) * 0.4;
          r = Math.min(255, lime[0] * shade + 255 * spec);
          g = Math.min(255, lime[1] * shade + 255 * spec);
          b = Math.min(255, lime[2] * shade + 255 * spec);
        }
        // fill over a black outline
        d[k] = r * s;
        d[k + 1] = g * s;
        d[k + 2] = b * s;
        d[k + 3] = 255 * Math.max(s, outline[i]) * dim;
      } else if (outline[i] > 0) {
        d[k] = 6; d[k + 1] = 8; d[k + 2] = 10;
        d[k + 3] = 255 * outline[i] * dim;
      } else if (opts.rim !== false && rim[i] > 0) {
        // dim neon halo so the black outline stands out on the dark display
        d[k] = 60; d[k + 1] = 190; d[k + 2] = 40;
        d[k + 3] = 190 * rim[i] * dim;
      }
    }
  }
  o.putImageData(img, 0, 0);
  return out;
};

