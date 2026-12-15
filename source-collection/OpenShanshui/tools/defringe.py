# Removes the white fringe Nano Banana 3 cut-outs carry at their edges (semi-transparent pixels painted light, and white
# hidden in the fully transparent area, which texture filtering bleeds into the silhouette):
#   - every pixel that is not fully opaque takes the colour of the solid paint just inside it, the more so the more
#     transparent it is (the mist at a peak's foot keeps its fade, but in the mountain's own colour, not white)
#   - the fully transparent area is filled with that inside colour too, so filtering never pulls white in
#   - the outermost faint rim of alpha is choked a little
# usage: python defringe.py <in dir or file> <out dir>
import sys, os, glob, cv2, numpy as np
src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True)
files = [src] if os.path.isfile(src) else sorted(glob.glob(src + '/*.png'))
def fix(im):
    bgr = im[..., :3].astype(np.float32); a = im[..., 3].astype(np.float32) / 255
    solid = (a > 0.96).astype(np.float32)
    if solid.sum() < 50: solid = (a > 0.6).astype(np.float32)
    h, w = a.shape; fill = np.zeros_like(bgr); have = np.zeros((h, w), bool)
    for sg in (2, 5, 12, 30, 80, 200):                 # the solid paint's colour, spread outward ring by ring
        s = max(1.0, sg * max(h, w) / 2000)
        num = cv2.GaussianBlur(bgr * solid[..., None], (0, 0), s); den = cv2.GaussianBlur(solid, (0, 0), s)
        ok = (den > 0.02) & ~have; fill[ok] = (num[ok] / den[ok][..., None]); have |= ok
    fill[~have] = bgr[solid > 0].mean(0) if solid.sum() else 0
    k = np.clip((1 - a) * 1.6, 0, 1)[..., None]         # how much of the edge colour to replace
    out = bgr * (1 - k) + fill * k
    out[a < 0.004] = fill[a < 0.004]
    a2 = np.clip((a - 0.06) / 0.94, 0, 1)                # choke the faintest rim
    return np.dstack([np.clip(out, 0, 255), a2 * 255]).astype(np.uint8)
for p in files:
    im = cv2.imread(p, cv2.IMREAD_UNCHANGED)
    if im is None or im.shape[2] != 4: continue
    cv2.imwrite(os.path.join(dst, os.path.basename(p)), fix(im))
print('done', len(files))
