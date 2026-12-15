# The colossus's splashed-colour and night versions made from its own blue-green painting, so it stays the same mountain:
#   pocai: the ochre turns to azurite and malachite, big poured pools of the two over the strokes, the ink kept
#   night: the same strokes in moonlit indigo, silver catching the ridges on the moon's side, the ink kept
# Writes zgiant_{pocai,night}_L{1,2,4,8}.png beside zgiant_qinglu_L1.png (same alpha, premultiplied resizing as peaks.py).
# usage: python giant_styles.py <cut dir>
import sys, cv2, numpy as np
D = sys.argv[1]; q = cv2.imread(f'{D}/zgiant_qinglu_L1.png', cv2.IMREAD_UNCHANGED); h, w = q.shape[:2]
bgr = q[..., :3].astype(np.float32) / 255; a = q[..., 3].astype(np.float32) / 255
hsv = cv2.cvtColor(q[..., :3], cv2.COLOR_BGR2HSV).astype(np.float32); H, S, V = hsv[..., 0], hsv[..., 1] / 255, hsv[..., 2] / 255
lum = cv2.cvtColor(q[..., :3], cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
r = np.random.default_rng(11)
def pools(cells, seed):
    g = np.random.default_rng(seed).random((cells, max(2, cells * w // h)), dtype=np.float32); return cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC)
ink = np.clip((0.30 - lum) / 0.22, 0, 1)[..., None]                       # the ink strokes stay ink
# ---- splashed colour
AZ = np.array([0.60, 0.48, 0.27], np.float32); MA = np.array([0.40, 0.53, 0.30], np.float32)   # BGR azurite, malachite: the mineral colours of the blue-green cards (7-11 s), not electric
def organic(cells, seed, warp=0.08):                                       # soft, wandering pools (a domain-warped blur of noise)
    n = pools(cells, seed); wx = (pools(4, seed + 7) - 0.5) * warp * w; wy = (pools(4, seed + 9) - 0.5) * warp * h
    X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    n = cv2.remap(n, X + wx, Y + wy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); return cv2.GaussianBlur(n, (0, 0), w / 60)
n1, n2, n3 = organic(11, 1), organic(9, 2), pools(23, 3)
which = np.clip((n1 - 0.38) / 0.26, 0, 1); which = (which * which * (3 - 2 * which))[..., None]; pig = AZ * which + MA * (1 - which)
cloud = np.clip((lum - 0.68) / 0.12, 0, 1) * np.clip((0.22 - S) / 0.12, 0, 1)    # the white cloud band stays white
cover = (np.clip(0.62 + 1.0 * (n2 - 0.42) + 0.2 * (n3 - 0.5), 0, 1) * (1 - cloud))[..., None]   # most of the rock carries pigment, in pools
shade = np.clip(lum / 0.62, 0.25, 1.25)[..., None]
po = bgr * (1 - cover) * np.array([0.82, 0.86, 0.84], np.float32) + np.clip(pig * shade * 1.05, 0, 1) * cover        # what pigment misses goes cool grey, not ochre
wet = np.clip(np.abs(cv2.Laplacian(cover[..., 0], cv2.CV_32F, ksize=5)) * 6, 0, 1)[..., None]  # darker wet edges where the pools meet
po = po * (1 - 0.35 * wet); po = po * (1 - ink) + bgr * 0.55 * ink
# ---- night
NI = np.array([0.62, 0.46, 0.30], np.float32)                               # BGR indigo
ni = (lum[..., None] ** 1.25) * NI * 0.95
gy = cv2.Sobel(cv2.GaussianBlur(a, (0, 0), 6), cv2.CV_32F, 0, 1, ksize=5); gx = cv2.Sobel(cv2.GaussianBlur(a, (0, 0), 6), cv2.CV_32F, 1, 0, ksize=5)
rim = np.clip((gy * 0.6 - gx * 0.8), 0, None); rim = cv2.GaussianBlur(rim / (rim.max() + 1e-6), (0, 0), 3)[..., None]   # the moon's side (upper right)
ni = ni + rim * np.array([0.95, 0.92, 0.86], np.float32) * 0.55 * np.clip(lum[..., None] * 1.4, 0, 1)
ni = ni * (1 - ink) + bgr * 0.25 * ink
for name, rgb in (('pocai', po), ('night', ni)):
    f = np.dstack([np.clip(rgb, 0, 1) * a[..., None], a])
    for L in (1, 2, 4, 8):
        g = f if L == 1 else cv2.resize(f, (max(1, w // L), max(1, h // L)), interpolation=cv2.INTER_AREA); g = g.copy()
        g[..., :3] /= np.maximum(g[..., 3:], 1e-4); cv2.imwrite(f'{D}/zgiant_{name}_L{L}.png', (np.clip(g, 0, 1) * 255 + 0.5).astype(np.uint8))
print('done')
