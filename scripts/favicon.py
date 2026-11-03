import numpy as np
from PIL import Image, ImageFilter, ImageDraw
S = 1024                      # draw big, scale down for smooth edges
cx, cy, r = 0.46 * S, 0.45 * S, 0.30 * S   # diameter 60% of the canvas, a bit left of centre
yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) + 0.5

# soft grey drop shadow, down and to the right
shadow = Image.new('L', (S, S), 0)
ImageDraw.Draw(shadow).ellipse([cx - r * 0.92 + 0.07 * S, cy - r * 0.86 + 0.09 * S, cx + r * 0.92 + 0.07 * S, cy + r * 0.86 + 0.09 * S], fill=110)
shadow = np.asarray(shadow.filter(ImageFilter.GaussianBlur(0.045 * S)), dtype=np.float32) / 255

# body: bright green near the light (upper left), deeper green towards the edge
d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / r
lx, ly = cx - 0.28 * r, cy - 0.32 * r
dl = np.clip(np.sqrt((xx - lx) ** 2 + (yy - ly) ** 2) / (1.32 * r), 0, 1)
mid, edge = np.array([0x2f, 0xe0, 0x4a], np.float32), np.array([0x1a, 0x8f, 0x2c], np.float32)
t = dl ** 1.6
body = mid * (1 - t[..., None]) + edge * t[..., None]
# a little reflected light along the lower right rim, like glass
rim = np.clip((d - 0.78) / 0.2, 0, 1) * np.clip(((xx - cx) + (yy - cy)) / (r * 1.2), 0, 1)
body = body + rim[..., None] * np.array([40, 70, 40], np.float32)
inside = np.clip((1 - d) * r / 1.5, 0, 1)   # anti-aliased disc

# soft white highlight, upper left
hl = Image.new('L', (S, S), 0)
hx, hy = cx - 0.36 * r, cy - 0.42 * r
ImageDraw.Draw(hl).ellipse([hx - 0.30 * r, hy - 0.22 * r, hx + 0.30 * r, hy + 0.22 * r], fill=255)
hl = np.asarray(hl.filter(ImageFilter.GaussianBlur(0.09 * r)), dtype=np.float32) / 255 * 0.92
body = body * (1 - hl[..., None]) + 255 * hl[..., None]

# thin dark green outline
ring = np.clip(1 - np.abs(d - 0.985) * r / (0.012 * S), 0, 1) * inside.clip(0, 1)
ring = np.clip(1 - np.abs(d - 0.985) * r / (0.011 * S), 0, 1)
outline = np.array([0x1f, 0x5e, 0x24], np.float32)
body = body * (1 - ring[..., None]) + outline * ring[..., None]
alpha_ball = np.maximum(inside, ring)

# composite: shadow (grey) under the ball
rgb = np.zeros((S, S, 3), np.float32) + np.array([90, 90, 95], np.float32)
a = shadow * (1 - alpha_ball)
rgb = rgb * (1 - alpha_ball[..., None]) + np.clip(body, 0, 255) * alpha_ball[..., None]
alpha = alpha_ball + a
img = Image.fromarray(np.dstack([rgb, alpha * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
big = img.resize((256, 256), Image.LANCZOS)
big.save('favicon.png', optimize=True)
big.save('favicon.ico', sizes=[(16, 16), (32, 32), (48, 48), (256, 256)])
# preview on white and on dark
for name, bg in [('prev-light.png', (255, 255, 255, 255)), ('prev-dark.png', (30, 30, 30, 255))]:
    base = Image.new('RGBA', (256 * 2 + 48 + 32 + 16 + 40, 256), bg)
    base.alpha_composite(big, (0, 0))
    x = 270
    for s in (48, 32, 16):
        base.alpha_composite(big.resize((s, s), Image.LANCZOS), (x, 20)); x += s + 12
    base.save(name)
