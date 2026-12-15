# 「墨落成山」 Ink, Then Mountains: the compositor. 623 frames, 25.95 s, the score with its quiet gaps cut.
#   0.00 s  first frame: one heavy drop of ink hanging over blank silk (Nano Banana 3 drop)
#   0.08 s  first beat: it hits; the ink bursts outward (Nano Banana 3 splash) and inside the ink is the world, peaks
#           erupting from the cloud sea; by 0.6 s the world fills the frame
#   23.10 s the world gives way to the night painting, edge to edge; 23.95 s (last guqin note) a cinnabar seal stamps down
# Then silk weave, slow exposure levelling (never beyond ±5 %), score.
#   SCORE=<wav> python3 comp_a.py <assets dir> <flight frames dir> <out dir> <width> [title]
import sys, os, json, subprocess, math, numpy as np, cv2
A, FR, OUT, W = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]); H = round(W * 1072 / 2560 / 2) * 2; FPS = 24
N = int(os.environ.get('N', 623)); SCORE = os.environ['SCORE']; TE, TS = 23.1, 23.95; HERE = os.path.dirname(os.path.abspath(__file__))
TEST = [int(x) for x in os.environ.get('TEST', '').split(',') if x]
os.makedirs(OUT + '/raw', exist_ok=True); os.makedirs(OUT + '/final', exist_ok=True)
ss = lambda x: (lambda y: y * y * (3 - 2 * y))(np.clip(x, 0, 1))
rd = lambda p, fl=cv2.IMREAD_COLOR: cv2.imread(p, fl).astype(np.float32) / 255
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); rad = np.hypot((xx - W / 2) / W, (yy - H / 2) / W)
rng = np.random.default_rng(3)
def cloudy(scale):
    n = sum(cv2.resize(rng.random((max(2, H // s), max(2, W // s))).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC) * a for s, a in ((scale, 1), (scale // 3, 0.5), (scale // 9, 0.25)))
    return (n - n.min()) / (n.max() - n.min())
nz2 = cloudy(W // 5)
def cover(im, s=1.0, c=(0.5, 0.5)):
    h, w = im.shape[:2]; k = max(W / w, H / h) * s
    M = np.float32([[k, 0, W / 2 - c[0] * w * k], [0, k, H / 2 - c[1] * h * k]]); M[0, 2] = np.clip(M[0, 2], W - w * k, 0); M[1, 2] = np.clip(M[1, 2], H - h * k, 0)
    return cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
def place(rgba, cx, cy, hgt):                       # an RGBA picture scaled to hgt pixels tall, centred at (cx, cy): premultiplied colour and alpha, frame-sized
    h, w = rgba.shape[:2]; k = hgt / h
    M = np.float32([[k, 0, cx - w * k / 2], [0, k, cy - h * k / 2]])
    a = cv2.warpAffine(rgba[..., 3], M, (W, H), flags=cv2.INTER_LINEAR, borderValue=0)
    c = cv2.warpAffine(rgba[..., :3] * rgba[..., 3:], M, (W, H), flags=cv2.INTER_LINEAR, borderValue=0); return c, a
drop = rd(HERE + '/drop.png', cv2.IMREAD_UNCHANGED); splash = rd(HERE + '/splash.png', cv2.IMREAD_UNCHANGED); seal = rd(HERE + '/nb3/seal.png', cv2.IMREAD_UNCHANGED); pine = rd(HERE + '/' + os.environ.get('PINE', 'nb3/pine.png'), cv2.IMREAD_UNCHANGED); pigment = rd(HERE + '/nb3/pigment.png', cv2.IMREAD_UNCHANGED); VER = os.environ.get('VER', 'A')
pine[..., :3] = pine[..., :3] * np.array([1.0, 0.9, 0.8], np.float32) * 0.5   # the foreground pine, in the moonlight
silkw = rd(A + '/silk.png').mean(2); silkw = np.tile(silkw, (H // silkw.shape[0] + 1, W // silkw.shape[1] + 1))[:H, :W]; silkw = 1 + 0.18 * (silkw / silkw.mean() - 1)
SILK = np.array([0.80, 0.86, 0.90], np.float32)[None, None, :] * np.ones((H, W, 1), np.float32)   # warm silk (BGR)
def frame3d(f):
    im = rd(f'{FR}/{f:04d}.png'); return im if im.shape[1] == W else cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA)
def opening(t, f):
    if t < 0.08:                                     # the drop, hanging, just starting to fall
        c, a = place(drop, W * 0.5, H * (0.30 + 1.2 * t), H * 1.05); return SILK * (1 - a[..., None]) + c
    x = (t - 0.083) / 0.5; e = 1 - (1 - min(max(x, 0), 1)) ** 3
    s = H * (0.45 + 3.3 * e)                          # the splash grows past the frame
    c, a = place(splash, W * 0.5, H * 0.52, s)
    _, aw = place(splash, W * 0.5, H * 0.52, s * 0.78); aw = cv2.GaussianBlur(aw, (0, 0), 3 + 10 * e)
    aw = np.maximum(np.clip(aw * 1.6, 0, 1), float(ss((t - 0.22) / 0.22)) * np.clip(1.2 - rad * 1.5 + (float(ss((t - 0.22) / 0.22)) - 0.5) * 2.5, 0, 1))
    ink = SILK * (1 - a[..., None]) + c              # the ink on the silk
    im = ink * (1 - aw[..., None]) + frame3d(max(f, 3)) * aw[..., None]   # inside the ink, the world
    rim = np.clip(a - aw, 0, 1)[..., None] * (1 - float(ss((t - 0.28) / 0.16))); im = im * (1 - 0.85 * rim)
    k = 1.06 - 0.06 * float(ss((t - 0.083) / 0.16)); M = cv2.getRotationMatrix2D((W / 2, H / 2), 0, k)   # the impact punches in
    return cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def pine_in(im, t):                                  # as the lens backs away, an old pine slides in from the top-left corner: the nearest layer of the picture
    k = 1 - (1 - float(np.clip((t - 21.3) / 1.9, 0, 1))) ** 3
    if k <= 0: return im
    hgt = H * 0.62 * (1.12 - 0.12 * k); wid = hgt * pine.shape[1] / pine.shape[0]
    x0 = -0.03 * W - 0.30 * W * (1 - k); y0 = -0.05 * H - 0.22 * H * (1 - k)
    c, a = place(pine, x0 + wid / 2, y0 + hgt / 2, hgt); return im * (1 - a[..., None]) + c
def ending(t, f):
    im = frame3d(min(f, int(os.environ.get('LAST3D', 578))))                       # the lens has pulled back: the whole colossus under the moon, held as a picture
    im = pine_in(im, t)
    if t >= TS - 0.001:                              # the seal comes down on the last note
        k = float(np.clip((t - TS) / 0.12, 0, 1)); sc = 1.45 - 0.45 * (1 - (1 - k) ** 3)
        c, a = place(seal, W * 0.86, H * 0.72, H * 0.26 * sc); a = a * min(1.0, 0.35 + k * 1.3); c = c * min(1.0, 0.35 + k * 1.3)
        im = im * (1 - a[..., None]) + c * 0.92 + im * c * 0.0
        if 0 < t - TS < 0.09:                        # a two-frame jolt (edge rows repeated: np.roll wrapped the bright cloud sea onto the top edge)
            s_ = 2 if int((t - TS) * FPS) % 2 == 0 else -2
            im = np.concatenate([np.repeat(im[:1], s_, 0), im[:-s_]], 0) if s_ > 0 else np.concatenate([im[-s_:], np.repeat(im[-1:], -s_, 0)], 0)
    return im
nzA, nzB = cloudy(W // 4), cloudy(W // 11)
ang = np.arctan2(yy - H * 0.05, xx - W * 0.5); rayn = cloudy(W // 3)
def zoomed(n, k):
    M = cv2.getRotationMatrix2D((W / 2, H * 0.45), 0, k); return cv2.warpAffine(n, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
def punch(im, t):                                    # both beats punch the picture in
    k = 1.0
    for tb in (17.19, 18.75):
        if tb - 0.02 <= t < tb + 0.25: k = max(k, 1.045 - 0.045 * float(ss((t - tb) / 0.22)))
    if k == 1.0: return im
    return cv2.warpAffine(im, cv2.getRotationMatrix2D((W / 2, H / 2), 0, k), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def climax(im, t):
    if VER == 'A':                                   # ink: a burst of ink from the summit covers the picture and soaks away; then a burst of pigment
        if 17.17 <= t < 18.2:
            e = 1 - (1 - min(max((t - 17.17) / 0.22, 0), 1)) ** 3; k = 1 - float(ss((t - 17.32) / 0.42))
            c, a0 = place(splash, W * 0.5, H * 0.16, H * (0.35 + 5.5 * e)); af = np.clip(a0 * np.clip(k * 1.8 - 0.8 * nzA, 0, 1), 0, 1)   # it soaks away unevenly
            ink_ = (c / np.maximum(a0[..., None], 1e-4)).mean(2, keepdims=True); ink_ = 0.04 + 0.10 * np.clip(ink_, 0, 0.5) / 0.5   # flat deep ink: no glossy highlights from the drop
            im = im * (1 - af[..., None]) + ink_ * np.array([1.0, 0.98, 0.95], np.float32) * af[..., None]
        if 18.73 <= t < 20.0:
            e = 1 - (1 - min(max((t - 18.73) / 0.3, 0), 1)) ** 3; k = 1 - float(ss((t - 18.98) / 0.7))
            c, a = place(pigment, W * 0.5, H * 0.22, H * (0.3 + 3.0 * e)); w = np.clip(a * np.clip(k * 1.6 - 0.6 * nzB, 0, 1) * 0.9, 0, 1)[..., None]
            im = im * (1 - w) + (c / np.maximum(a[..., None], 1e-4)) * w
    elif VER == 'B':                                 # cloud: the blown-out cloud sea rolls over the lens, then bursts open from the centre; light breaks behind the summit
        if 17.2 <= t < 19.3:
            aw = float(ss((t - 17.22) / 0.16))
            if t >= 18.75: aw = aw * np.clip(1 - ss((float(ss((t - 18.75) / 0.42)) * 1.6 - rad * 1.7 + 0.35 * (nzA - 0.5)) / 0.22), 0, 1)
            f1 = (t * 1.3) % 1.0; f2 = (f1 + 0.5) % 1.0; w1, w2 = math.sin(math.pi * f1) ** 2, math.sin(math.pi * f2) ** 2
            n = (zoomed(nzA, 1 + 2.0 * f1) * w1 + zoomed(nzB, 1 + 2.0 * f2) * w2) / (w1 + w2)   # cloud rushing past the lens
            sh = np.clip((n - 0.5) * 1.8 + 0.5 + 0.25 * (nzB - 0.5), 0, 1)[..., None]                   # billows: bright crowns, blue-grey hollows
            cl = np.array([0.78, 0.77, 0.74], np.float32)[None, None, :] * (1 - sh) + np.array([0.90, 0.94, 0.96], np.float32)[None, None, :] * sh
            if not np.isscalar(aw): aw = aw[..., None]
            im = im * (1 - aw) + cl * aw
        if 18.75 <= t < 20.0:
            f_ = float(ss((t - 18.75) / 0.12)) * (1 - float(ss((t - 19.15) / 0.8)))
            rays = np.clip((np.cos(ang * 14 + rayn * 1.2) * 0.5 + 0.5) ** 3, 0, 1) * np.exp(-np.hypot((xx - W * 0.5) / W, (yy - H * 0.05) / H) * 2.2)
            rays = cv2.GaussianBlur(rays.astype(np.float32), (0, 0), 3)
            im = np.clip(im + (rays * f_ * 0.28)[..., None] * np.array([0.92, 0.95, 0.97], np.float32), 0, 1)
    return im
def night_grade(im, t):                               # the ending as a painting at night: deeper ink, the corners sinking, the silk showing
    k = float(ss((t - 20.4) / 1.8))
    if k <= 0: return im
    c = np.clip(im, 0, 1); c = c + k * 0.18 * (c - c * c) * (2 * c - 1) * 2      # a gentle S-curve
    vig = 1 - k * 0.12 * np.clip((rad / 0.62) ** 2, 0, 1)[..., None]
    return np.clip(c * vig * (1 + k * 0.10 * (silkw[..., None] - 1) / 0.18), 0, 1)
START = int(os.environ.get('START', 1))
lum = []
for f in range(START, N + 1):
    t = (f - 1) / FPS
    if TEST and f not in TEST: continue
    if t < 0.46: im = opening(t, f)
    elif t < TE: im = pine_in(frame3d(f), t) if t >= 21.3 else frame3d(f)
    else: im = ending(t, f)
    if 17.0 <= t < 20.1: im = punch(climax(im, t), t)
    im = np.clip(im * silkw[..., None], 0, 1); im = night_grade(im, t); cv2.imwrite(f'{OUT}/raw/{f:04d}.png', (im * 255 + 0.5).astype(np.uint8))
    lum.append(float(cv2.cvtColor((im * 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).mean()))
if TEST: sys.exit()
# slow exposure levelling (as in the preview's comp.py): never more than 5 % either way
L = np.array(lum); GL, GH = 0.953, 1.042
def tube(s):
    lo, hi = [GL * L[0]], [GH * L[0]]
    for x in L[1:]:
        lo.append(max(GL * x, lo[-1] - s)); hi.append(min(GH * x, hi[-1] + s))
        if lo[-1] > hi[-1]: return None
    return np.array(lo), np.array(hi)
a_, b_ = 0.0, 80.0
for _ in range(40):
    m_ = 0.5 * (a_ + b_); a_, b_ = (a_, m_) if tube(m_) is not None else (m_, b_)
lo, hi = tube(b_ * 1.02 + 1e-3); T = np.zeros(len(L)); T[-1] = np.clip(L[-1], lo[-1], hi[-1])
for i in range(len(L) - 2, -1, -1): T[i] = np.clip(T[i + 1], lo[i], hi[i])
for _ in range(300): T = np.clip(np.convolve(np.pad(T, 1, mode='edge'), [0.25, 0.5, 0.25], mode='valid'), GL * L, GH * L)
g = np.clip(T / L, 0.95, 1.05)
if 'G0' in os.environ:                              # a part: per-frame gains of the delivered film at the start (G0 = comma list, its level / our raw, measured), then hand over to our levelling over 2 s
    gl = [float(x) for x in os.environ['G0'].split(',')]; K = len(gl); base = np.array(gl + [gl[-1]] * (len(g) - K))
    w_ = ss((np.arange(len(g)) - (K - 1)) / 48.0); g = base * (1 - w_) + g * w_
DITH = np.random.default_rng(8).random((H, W, 1)).astype(np.float32)
for f in range(START, N + 1):
    im = np.clip(cv2.imread(f'{OUT}/raw/{f:04d}.png').astype(np.float32) * g[f - START] + DITH, 0, 255).astype(np.uint8); cv2.imwrite(f'{OUT}/final/{f:04d}.png', im)
if START > 1: print('done part', START, N, dict(gain_min=float(g.min()), gain_max=float(g.max()))); sys.exit()
title = sys.argv[5] if len(sys.argv) > 5 else 'film'
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', SCORE, '-af', f'apad=whole_dur={N / FPS:.4f}', '-t', f'{N / FPS:.4f}', '-c:a', 'aac', '-b:a', '256k', OUT + '/score.m4a'], check=True)
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', '24', '-start_number', '1', '-i', OUT + '/final/%04d.png', '-i', OUT + '/score.m4a', '-c:v', 'libx264', '-crf', '15', '-preset', 'slow',
                '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', f'{OUT}/{title}.mp4'], check=True)
ts = [0.0, 0.2, 0.5, 1.2, 3.3, 7.0, 12.5, 15.5, 17.8, 19.0, 21.5, 24.5]; cw = 640; ch = round(cw * H / W); sheet = np.zeros((ch * 3, cw * 4, 3), np.uint8)
for i, t in enumerate(ts):
    im = cv2.resize(cv2.imread(f'{OUT}/final/{int(t * FPS) + 1:04d}.png'), (cw, ch), interpolation=cv2.INTER_AREA); cv2.putText(im, f'{t:.1f}s', (8, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
    sheet[(i // 4) * ch:(i // 4 + 1) * ch, (i % 4) * cw:(i % 4 + 1) * cw] = im
cv2.imwrite(f'{OUT}/contact.jpg', sheet, [cv2.IMWRITE_JPEG_QUALITY, 88]); print('done', dict(gain_min=float(g.min()), gain_max=float(g.max())))
