# The colossus by moonlight, from its own (defringed) blue-green painting so it stays the same mountain, with material:
# the strokes' light and dark kept, mapped ink -> indigo -> moonlit silver-blue, a trace of the mineral colours left in,
# moonlight catching the upper surfaces (from the painting's own light, not a rim at the cut-out edge).
# usage: python giant_night2.py <cut dir>
import sys, os, cv2, numpy as np
D = sys.argv[1]; q = cv2.imread(f'{D}/zgiant_qinglu_L1.png', cv2.IMREAD_UNCHANGED); h, w = q.shape[:2]
bgr = q[..., :3].astype(np.float32) / 255; a = q[..., 3].astype(np.float32) / 255
lum = cv2.cvtColor(q[..., :3], cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
lo, hi = np.percentile(lum[a > 0.9], 3), np.percentile(lum[a > 0.9], 97); L = np.clip((lum - lo) / (hi - lo), 0, 1)
L = L ** 1.3                                                     # deeper darks
ramp_x = np.array([0.0, 0.25, 0.55, 0.8, 1.0], np.float32)
ramp = np.array([[0.06, 0.04, 0.03], [0.25, 0.15, 0.09], [0.42, 0.30, 0.21], [0.57, 0.47, 0.39], [0.70, 0.66, 0.62]], np.float32)   # BGR: ink, indigo, slate blue, moonlit, silver
ni = np.stack([np.interp(L, ramp_x, ramp[:, c]) for c in range(3)], -1)
gray = bgr.mean(2, keepdims=True); chroma = bgr - gray; ni = ni + chroma * 0.35 * (0.4 + 0.6 * L[..., None])   # a trace of the mineral colours
lit = cv2.GaussianBlur(L, (0, 0), w / 90); top = np.clip(1 - np.linspace(0, 1, h)[:, None] * 1.2, 0, 1)
ni = ni * (0.9 + 0.18 * lit[..., None] * (0.5 + 0.5 * top[..., None]))   # moonlight on the upper, lighter surfaces
# the band of cloud across the upper rock (director's note: it looked like an airbrushed white puff with a round end, pasted on): the rock under it
# filled in from around it, then thin, long strands of pale ink drawn over it, the rock showing between them; past the rock's edge the
# puff becomes strands thinning out; silk grain in them; darker than before
hsv = cv2.cvtColor(q[..., :3], cv2.COLOR_BGR2HSV).astype(np.float32); S = hsv[..., 1] / 255
cl0 = np.clip((lum - 0.62) / 0.14, 0, 1) * np.clip((0.26 - S) / 0.14, 0, 1) * (a > 0.05)
n_, lab_, st_, _ = cv2.connectedComponentsWithStats((cl0 > 0.4).astype(np.uint8), 8)
band = np.zeros((h, w), bool)
for i_ in range(1, n_):
    x_, y_, bw_, bh_, ar_ = st_[i_]
    if ar_ > 0.004 * h * w and y_ < 0.45 * h: band |= lab_ == i_
band = cv2.dilate(band.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
ys_ = np.where(band.any(1))[0]; y0_, y1_ = int(ys_.min()), int(ys_.max())
edge_x = lambda y: max(np.where(a[y] > 0.9)[0]) if (a[y] > 0.9).any() else w
e0, e1 = edge_x(max(0, y0_ - 20)), edge_x(min(h - 1, y1_ + 20))
yy_, xx_ = np.mgrid[0:h, 0:w].astype(np.float32); edge = e0 + (e1 - e0) * np.clip((yy_ - y0_) / max(1, y1_ - y0_), 0, 1)
inside = xx_ <= edge
reg = (cv2.GaussianBlur(band.astype(np.float32), (0, 0), 4) > 0.05) & (yy_ >= y0_ - 30) & (yy_ <= y1_ + 30)
def noise(sig, seed, sy=None):
    n = np.random.default_rng(seed).random((h, w)).astype(np.float32); n = cv2.GaussianBlur(n, (0, 0), sigmaX=sig, sigmaY=sy or sig)
    return (n - n.mean()) / (n.std() + 1e-6)
gran = 1 + 0.07 * noise(2, 3) + 0.06 * noise(7, 4) + 0.05 * noise(22, 5)          # a watercolour wash's granulation
silk = cv2.imread(sys.argv[2] if len(sys.argv) > 2 else 'assets/silk.png', cv2.IMREAD_GRAYSCALE).astype(np.float32)
silk = np.tile(silk, (h // silk.shape[0] + 1, w // silk.shape[1] + 1))[:h, :w]; silk = 1 + 0.12 * (silk / silk.mean() - 1)
tex = (gran * silk)[..., None]
# REMOVED (director's note: if it can't be made a painted wisp, take it out): every column of the cloud is filled with the cliff just above it
# mirrored down and the cliff just below mirrored up, cross-faded in the middle (the cliff's strokes run up and down, so they carry on);
# the pine over the cloud stays, the light left between its needles goes; the puff past the rock's edge is cut back to the rock
fillm = band & (lum > 0.45) & (a > 0.05)                                           # the cloud and the light round the pine's needles
fillm = cv2.dilate(fillm.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
fillm &= ~((lum < 0.30) & (a > 0.9))                                               # the pine's dark needles stay
src = ~fillm & (a > 0.9); fill = ni.copy(); done = np.zeros((h, w), bool); SH = int(os.environ.get('GSHIFT', 160)); BL = 30
for x in range(w):
    ys = np.where(fillm[:, x])[0]
    if not len(ys): continue
    for r in np.split(ys, np.where(np.diff(ys) > 1)[0] + 1):
        t0, t1 = int(r[0]), int(r[-1])
        for y in r:
            ya = y - SH                                                            # the cliff above, moved down (its strokes carry on, no mirror)
            ca = ni[ya, x] if ya >= 0 and src[ya, x] else None
            yb = t1 + 1 + (t1 - y); cb = ni[yb, x] if yb < h and src[yb, x] else None
            tb = np.clip((y - (t1 - BL)) / BL, 0, 1) if cb is not None else 0.0      # meets the cliff below over the last few rows
            if ca is None and cb is None: continue
            ym = t0 - 1 - (y - t0); cm_ = ni[ym, x] if ym >= 0 and src[ym, x] else None   # right at the top, the cliff just above mirrored, so there is no seam
            if ca is not None and cm_ is not None: tt = np.clip((y - t0) / 24.0, 0, 1); ca = cm_ * (1 - tt) + ca * tt
            fill[y, x] = cb if ca is None else (ca if cb is None else ca * (1 - tb) + cb * tb); done[y, x] = True
k_ = cv2.GaussianBlur(done.astype(np.float32), (0, 0), 1.2)[..., None]
fill = cv2.GaussianBlur(fill, (0, 0), 0.6)
ni = ni * (1 - k_) + fill * k_
out_ = ~inside & (yy_ >= y0_ - 30) & (yy_ <= y1_ + 30)
a = np.where(out_, 0.0, np.where(fillm & inside, np.maximum(a, done.astype(np.float32)), a))
ni = np.clip(ni, 0, 1)
f = np.dstack([ni * a[..., None], a])
for Lv in (1, 2, 4, 8):
    g = f if Lv == 1 else cv2.resize(f, (max(1, w // Lv), max(1, h // Lv)), interpolation=cv2.INTER_AREA); g = g.copy()
    g[..., :3] /= np.maximum(g[..., 3:], 1e-4); cv2.imwrite(f'{D}/zgiant_night_L{Lv}.png', (np.clip(g, 0, 1) * 255 + 0.5).astype(np.uint8))
print('done')
