# The white scraps Nano Banana 3's cut-outs leave OUTSIDE a peak's ink outline (opaque, so defringe.py did not touch them)
# (director's notes: 24 s left rock, 22 s blurred foreground rock). Per texture (each style has its own alpha):
#   - a scrap = a pixel near the transparent area that is clearly lighter than the paint a little further in
#     (a pale far peak with no outline is as light inside as at its edge, so it is left alone)
#   - small opaque islands floating apart from the body are scraps too
#   - scraps become transparent (feathered by a pixel), and every transparent pixel takes the nearby inside colour,
#     so texture filtering never pulls the white back in
# Then the L2/L4/L8 levels are rebuilt from the fixed L1 (premultiplied area resize, as peaks.py made them).
# usage: python fix_remnants.py <in dir> <out dir> [report.json]
import sys, os, glob, json, cv2, numpy as np
src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True); rep = {}; FLECKS = [0]
def fill_from_inside(bgr, a):
    solid = (a > 0.9).astype(np.float32); h, w = a.shape; fill = np.zeros_like(bgr); have = np.zeros((h, w), bool)
    for sg in (2, 5, 12, 30, 80, 200):
        s = max(1.0, sg * max(h, w) / 2000)
        num = cv2.GaussianBlur(bgr * solid[..., None], (0, 0), s); den = cv2.GaussianBlur(solid, (0, 0), s)
        ok = (den > 0.02) & ~have; fill[ok] = num[ok] / den[ok][..., None]; have |= ok
    fill[~have] = bgr[solid > 0].mean(0) if solid.sum() else 0; return fill
def fix(im):
    bgr = im[..., :3].astype(np.float32); a = im[..., 3].astype(np.float32) / 255; h, w = a.shape
    lum = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    T = (a < 0.5).astype(np.uint8); dist = cv2.distanceTransform(1 - T, cv2.DIST_L2, 3)
    R = max(3.0, 0.004 * max(h, w)); Rmax = max(6.0, 0.015 * max(h, w))
    Mi = ((dist >= 2 * R) & (dist <= 8 * R) & (a > 0.9)).astype(np.float32)
    inner = cv2.GaussianBlur(lum * Mi, (0, 0), 3 * R) / np.maximum(cv2.GaussianBlur(Mi, (0, 0), 3 * R), 1e-4)
    top = (np.arange(h)[:, None] < 0.78 * h) * np.ones((1, w), bool)          # the misty foot (under the cloud sea) is left alone
    light = (a > 0.5) & (lum > np.maximum(0.55, inner + 0.15)) & top          # clearly lighter than the paint further in, and near white
    hard = cv2.distanceTransform((a >= 0.1).astype(np.uint8), cv2.DIST_L2, 3)   # how far to fully clear: a cut-out's hard edge, not mist fading out
    seed = light & (a > 0.9) & (dist <= 1.5) & (hard <= 3.0)                     # touching the transparent area along a hard cut
    grow = (light | ((lum > inner + 0.08) & top)) & (a > 0.85)                 # a scrap may fade a little toward the outline; soft mist never grows
    grow &= dist <= Rmax; scrap = seed.copy(); k3 = np.ones((3, 3), np.uint8)
    for _ in range(int(Rmax) + 2):                                             # grown from the outside in, stopped by the ink outline
        nxt = (cv2.dilate(scrap.astype(np.uint8), k3) > 0) & grow
        if (nxt == scrap).all(): break
        scrap = nxt
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 0.3).astype(np.uint8), 8)
    if n > 2:                                                                  # small LIGHT islands floating apart from the body (dark pine needles stay)
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        for i in range(1, n):
            if i != big and st[i, cv2.CC_STAT_AREA] < 0.0005 * h * w:
                m_ = lab == i
                if lum[m_].mean() > 0.55: scrap |= m_
    scrap = cv2.dilate(scrap.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    keep = cv2.GaussianBlur((~scrap).astype(np.float32), (0, 0), 0.8)
    a2 = np.where(scrap, 0.0, np.minimum(a, keep))
    # white flecks just INSIDE the outline (paper showing between the ink line and the paint): small, near white, far lighter
    # than the paint round them, close to the silhouette -> painted over with the paint round them (alpha kept)
    sat = (bgr.max(2) - bgr.min(2)) / np.maximum(bgr.max(2), 1.0)
    med = cv2.medianBlur(np.clip(lum * 255, 0, 255).astype(np.uint8), 15).astype(np.float32) / 255
    fl = (a2 > 0.5) & (lum > np.maximum(0.6, med + 0.22)) & (sat < 0.2) & (dist <= 4 * Rmax) & top
    n2, lab2, st2, _ = cv2.connectedComponentsWithStats(fl.astype(np.uint8), 8); fleck = np.zeros_like(fl)
    for i in range(1, n2):
        if st2[i, cv2.CC_STAT_AREA] <= max(6, 0.0002 * h * w): fleck |= lab2 == i
    if fleck.any():
        fk = cv2.dilate(fleck.astype(np.uint8), np.ones((3, 3), np.uint8))
        bgr = cv2.inpaint(np.clip(bgr, 0, 255).astype(np.uint8), fk, 3, cv2.INPAINT_TELEA).astype(np.float32)
    FLECKS[0] += int(fleck.sum())
    fill = fill_from_inside(bgr, a2); k = np.clip((1 - a2) * 1.6, 0, 1)[..., None]
    out = bgr * (1 - k) + fill * k; out[a2 < 0.004] = fill[a2 < 0.004]
    return np.dstack([np.clip(out, 0, 255), a2 * 255]).astype(np.uint8), int(scrap.sum())
for p in sorted(glob.glob(src + '/*_L1.png')):
    im = cv2.imread(p, cv2.IMREAD_UNCHANGED); f1, n = fix(im); base = os.path.basename(p)[:-len('_L1.png')]; rep[base] = n
    cv2.imwrite(f'{dst}/{base}_L1.png', f1)
    f = np.dstack([f1[..., :3].astype(np.float32) / 255 * (f1[..., 3:] / 255), f1[..., 3:] / 255]); h, w = f.shape[:2]
    for L in (2, 4, 8):
        g = cv2.resize(f, (max(1, w // L), max(1, h // L)), interpolation=cv2.INTER_AREA).copy(); g[..., :3] /= np.maximum(g[..., 3:], 1e-4)
        cv2.imwrite(f'{dst}/{base}_L{L}.png', (np.clip(g, 0, 1) * 255 + 0.5).astype(np.uint8))
if len(sys.argv) > 3: json.dump(rep, open(sys.argv[3], 'w'), indent=1)
print('done', len(rep), 'textures,', sum(rep.values()), 'scrap pixels,', FLECKS[0], 'fleck pixels')
