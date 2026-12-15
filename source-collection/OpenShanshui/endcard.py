# Flowith watermark + end card for 「墨落成山」 (watermark and a call-to-action at the end, official logo).
#   - watermark: the official logo (mark + wordmark, white) in the top-right corner, fading in at 20.5 s (after the climax,
#     no logo early in a film) and held to the last frame of the film
#   - end card (4 s after frame 623, silent: the score has died away): the last picture sinks into ink-dark silk, the logo comes
#     up in the middle, then the main line, the small line, and flowith.io with a small cinnabar mark like the film's seal
# usage: python endcard.py <frames dir 1..623> <out dir> <text.json>   (any width; laid out at 2560 and scaled)
import sys, os, json, cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
SRC, OUT, TXT = sys.argv[1:4]; HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(OUT, exist_ok=True)
FPS, N = 24, int(os.environ.get('N', 623)); NE = int(os.environ.get('NE', 96)); T = json.load(open(TXT))
H, W = cv2.imread(f'{SRC}/{N:04d}.png').shape[:2]; S = W / 2560                 # everything below is laid out at 2560 wide and scaled
FONT = os.environ.get('FONT', '/System/Library/AssetsV2/com_apple_MobileAsset_Font8/86ba2c91f017a3749571a82f2c6d890ac7ffb2fb.asset/AssetData/PingFang.ttc')   # macOS PingFang; any .ttc/.ttf (FONT_BOLD / FONT_REGULAR = face index)
ss = lambda x: (lambda y: y * y * (3 - 2 * y))(min(max(x, 0.0), 1.0))
logo = cv2.imread(os.environ.get('LOGO', f'{HERE}/brand/flowith-logo-white.png'), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
def scaled(img, h):
    w = round(img.shape[1] * h / img.shape[0]); return cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA)
def over(im, rgba, x, y, a=1.0):
    h, w = rgba.shape[:2]; x0, y0 = max(0, x), max(0, y); x1, y1 = min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0 or a <= 0: return im
    sub = rgba[y0 - y:y1 - y, x0 - x:x1 - x]; al = sub[..., 3:] * a
    im[y0:y1, x0:x1] = im[y0:y1, x0:x1] * (1 - al) + sub[..., :3] * al; return im
def shadowed(rgba, r=6, k=0.35):                      # the logo with a soft dark shadow under it, so it reads on any sky
    p = r * 3; big = np.zeros((rgba.shape[0] + 2 * p, rgba.shape[1] + 2 * p, 4), np.float32); big[p:-p, p:-p] = rgba
    sh = cv2.GaussianBlur(big[..., 3], (0, 0), r) * k; a = big[..., 3] + sh * (1 - big[..., 3])
    rgb = (big[..., :3] * big[..., 3:] + 0 * sh[..., None] * (1 - big[..., 3:])) / np.maximum(a[..., None], 1e-4)
    return np.dstack([rgb, a]), p
# ---- watermark
WM_H = max(8, round(30 * S)); wm, wp = shadowed(scaled(logo, WM_H), max(1, round(6 * S))); WM_X, WM_Y = W - round(64 * S) - (wm.shape[1] - 2 * wp), round(52 * S)
def watermark(im, t, k=1.0):
    return over(im, wm, WM_X - wp, WM_Y - wp, 0.58 * ss((t - 20.5) / 1.0) * k)
# ---- text layers (PingFang SC: index 11 semibold, 3 regular)
def text_layer(s, size, idx, color, spacing=0):
    f = ImageFont.truetype(FONT, size, index=int(os.environ.get('FONT_BOLD' if idx == 11 else 'FONT_REGULAR', idx))); d = ImageDraw.Draw(Image.new('L', (1, 1)))
    w = int(sum(d.textlength(ch, font=f) for ch in s) + spacing * max(0, len(s) - 1)) + 8; h = int(size * 1.5)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); dd = ImageDraw.Draw(im); x = 4
    for ch in s: dd.text((x, int(size * 0.18)), ch, font=f, fill=(*color, 255)); x += d.textlength(ch, font=f) + spacing
    a = np.asarray(im).astype(np.float32) / 255; return np.dstack([a[..., 2::-1], a[..., 3]])     # BGR + alpha
main = text_layer(T['main'], round(58 * S), 11, (236, 233, 226), 2 * S)
sub = text_layer(T['sub'], round(32 * S), 3, (190, 194, 200), 1 * S)
url = text_layer(T.get('url', 'flowith.io'), round(36 * S), 11, (236, 233, 226), 3 * S)
q_ = max(4, round(30 * S)); seal = np.zeros((q_, q_, 4), np.float32); seal[..., :3] = np.array([38, 44, 178], np.float32) / 255; seal[..., 3] = 1   # cinnabar (BGR)
big = scaled(logo, round(112 * S))
silk = cv2.imread(os.environ.get('SILK', f'{HERE}/assets/silk.png')).mean(2).astype(np.float32); silk = np.tile(silk, (H // silk.shape[0] + 1, W // silk.shape[1] + 1))[:H, :W]
silk = 1 + 0.10 * (silk / silk.mean() - 1)
rd = lambda f: cv2.imread(f'{SRC}/{f:04d}.png').astype(np.float32) / 255
last = rd(N)
gl_ = cv2.GaussianBlur(last, (0, 0), 18).mean(2, keepdims=True)                 # its light and dark only, so the red seal does not show through
ink = gl_ * np.array([0.22, 0.18, 0.15], np.float32) + np.array([0.035, 0.028, 0.022], np.float32)
ink = np.clip(ink * silk[..., None], 0, 1)                                       # the picture sunk into ink-dark silk
wr = lambda f, im: cv2.imwrite(f'{OUT}/{f:04d}.png', (np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8))
for f in range(1, N + 1):
    t = (f - 1) / FPS
    if t < 20.4:
        dst = f'{OUT}/{f:04d}.png'
        if not os.path.lexists(dst): os.symlink(os.path.realpath(f'{SRC}/{f:04d}.png'), dst)
        continue
    wr(f, watermark(rd(f), t))
for i in range(NE):
    te = i / FPS; k = ss(te / 1.1)
    im = last * (1 - k) + ink * k
    im = watermark(im, 99, 1 - ss(te / 0.6))
    a = ss((te - 0.45) / 0.8); sc = 1.035 - 0.035 * ss((te - 0.45) / 1.4)
    lg = scaled(big, round(112 * S * sc)); cy = int(H * 0.42)
    im = over(im, lg, (W - lg.shape[1]) // 2, cy - lg.shape[0] // 2, a)
    im = over(im, main, (W - main.shape[1]) // 2, cy + round(96 * S), ss((te - 1.0) / 0.6))
    im = over(im, sub, (W - sub.shape[1]) // 2, cy + round(96 * S) + main.shape[0] + round(6 * S), ss((te - 1.3) / 0.6))
    gap = round(16 * S); tw = seal.shape[1] + gap + url.shape[1]; ux = (W - tw) // 2; uy = cy + round(96 * S) + main.shape[0] + round(6 * S) + sub.shape[0] + round(70 * S)
    au = ss((te - 1.6) / 0.6)
    im = over(im, seal, ux, uy + (url.shape[0] - seal.shape[0]) // 2 + 2, au)
    im = over(im, url, ux + seal.shape[1] + gap, uy, au)
    wr(N + 1 + i, im)
print('done', N + NE, 'frames')
