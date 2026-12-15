# The night cloud sea's texture, from one Nano Banana 3 top-down ink-wash cloud sea (canvas ca4ada59, card adc75c4e):
#   its own light and dark kept (the 勾云 strokes, the wet washes), the warm silk tops turned to moonlit silver-blue,
#   the indigo hollows deepened; then made seamless (half-offset copy cross-faded in at the edges) so it can repeat.
# usage: python cloudsea_tex.py nb3/cloudsea_raw.png nb3/cloudsea_night.png
import sys, cv2, numpy as np
src, dst = sys.argv[1:3]; im = cv2.imread(src).astype(np.float32) / 255; h, w = im.shape[:2]
lum = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); lo, hi = np.percentile(lum, 2), np.percentile(lum, 98); L = np.clip((lum - lo) / (hi - lo), 0, 1)
x = np.array([0.0, 0.3, 0.6, 0.85, 1.0], np.float32)
ramp = np.array([[0.17, 0.12, 0.08], [0.33, 0.26, 0.20], [0.50, 0.44, 0.38], [0.69, 0.65, 0.61], [0.83, 0.81, 0.78]], np.float32)   # BGR: deep indigo, slate, blue-grey, moonlit, silver
out = np.stack([np.interp(L, x, ramp[:, c]) for c in range(3)], -1)
gray = im.mean(2, keepdims=True); out = out + (im - gray) * np.array([0.6, 0.25, -0.2], np.float32) * 0.25   # a trace of the painting's own blue in the hollows, no warmth
J = np.roll(im[..., :1] * 0 + out, (h // 2, w // 2), (0, 1))
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); d = np.minimum(np.minimum(xx, w - 1 - xx) / w, np.minimum(yy, h - 1 - yy) / h)
k = np.clip(d / 0.16, 0, 1); k = (k * k * (3 - 2 * k))[..., None]
cv2.imwrite(dst, (np.clip(out * k + J * (1 - k), 0, 1) * 255 + 0.5).astype(np.uint8)); print('done', out.mean((0, 1))[::-1].round(3))
