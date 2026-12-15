# Exports the whole world of the film as JSON, for a game engine or a web page (three.js, Godot, Unity, Unreal...):
#   - every painted peak: where it stands, how tall and wide its card is, which paintings it uses (one per style), when it rises
#     (out of the cloud: its card sits (1 - e) * (height + 60) m lower, e = 1 - (1 - clamp((t - rises_at_s) / rise_seconds))^3)
#   - the colossus, the cloud sea's height, the moon's path
#   - the camera for every film frame: position, rotation (quaternion, Blender's axes), lens
#   - when each style (ink, blue-green, splashed colour, night) starts, and for every frame how far it has spread through the world
# Units are metres, Z is up (Blender). Every peak card is a flat, upright quad that turns to face the camera (a billboard).
# usage:  VER=A blender -b -P tools/export_layout.py -- layout.json
import os, sys, json, math
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv and len(sys.argv) > sys.argv.index('--') + 1 else 'layout.json'
# run the scene script's set-up (everything before it renders), with the arguments it expects
sys.argv = [sys.argv[0], '--', os.path.join(HERE, 'peaks'), os.path.join(HERE, 'frames'), '960', '1', '1', 'CPU']
src = open(os.path.join(HERE, 'flight.py')).read()
cut = src.index("os.makedirs(OUT, exist_ok=True)\nfor f in frames:")
g = {'__file__': os.path.join(HERE, 'flight.py'), '__name__': '__flight__'}
exec(compile(src[:cut], os.path.join(HERE, 'flight.py'), 'exec'), g)

STY = g['STY']; CARDS = g['CARDS']; NAMES = g['NAMES']; SIZE = g['SIZE']; FPS = g['FPS']
peaks = []
for i, (x, y, H, k, flip) in enumerate(CARDS):
    name = NAMES[k]; w, h = SIZE[name]; Hc = H / 0.86
    peaks.append({
        'id': i, 'painting': name, 'colossus': i == g['GIANT'],
        'textures': {s: f'peaks/{name}_{s}_L1.png' if os.path.exists(os.path.join(HERE, 'peaks', f'{name}_{s}_L1.png')) else f'peaks/{name}_qinglu_L1.png' for s in STY},
        'base': [round(float(x), 2), round(float(y), 2), round(float(g['CLOUD_TOP'] - 0.16 * Hc), 2)],
        'height': round(float(Hc), 2), 'width': round(float(Hc * w / h), 2), 'mirrored': bool(flip),
        'rises_at_s': round(float(g['RT'][i]), 3), 'rise_seconds': round(float(g['RD'][i]), 3)})
cam = []
for f in range(1, int(os.environ.get('N', 623)) + 1):
    t = (f - 1) / FPS; tc = g['tcam'](t); M = g['cam_matrix'](tc); q = M.to_quaternion()
    raw = [g['bloomR'](t, T) for T in (g['T1'], g['T2'], g['T3'])]; fronts = [R - 400 * (R <= 0) for R in raw]   # as set_state() does
    edges = [50 + 0.10 * raw[0], min(250 + 0.3 * raw[1], 5000), min(600 + 0.05 * raw[2], 1400)]
    night = float(g['ss']((t - 19.35) / 2.5))                                                                 # how far the sky has turned to night
    cam.append({'frame': f, 't': round(t, 4), 'position': [round(v, 3) for v in M.translation], 'quaternion_wxyz': [round(v, 6) for v in q],
                'lens_mm': round(float(g['LT'](tc)), 3),
                # how far each style's front has spread from its origin (blue-green, splashed colour, night), and how soft its edge is:
                # a point at distance d from styles.spread_from[k] is in style k+1 by smoothstep(-1, 1, (front - d) / edge)
                'style_fronts_m': [round(float(fr), 1) for fr in fronts], 'style_edges_m': [round(float(e), 1) for e in edges], 'night_sky': round(night, 4),
                'colossus_risen': round(float(g['risen'](g['GIANT'], t)), 4)})   # the colossus rises on its own curve (risen() in flight.py)
layout = {
    'about': 'Ink, Then Mountains (OpenShanshui): the world of the film. Metres, Z up. Peak cards are upright quads, bottom-centre at "base", turned to face the camera.',
    'fps': FPS, 'sensor_width_mm': 36, 'aspect': [2560, 1072],
    'styles': {'order': list(STY), 'blue_green_from_s': g['T1'], 'splashed_colour_from_s': g['T2'], 'night_from_s': g['T3'],
               'spread_from': [[round(float(v), 2) for v in o] for o in g['ORG']]},
    'cloud_sea_top_m': g['CLOUD_TOP'],
    'moon_xy': [round(float(v), 2) for v in g['MXY']],
    'peaks': peaks, 'camera': cam}
json.dump(layout, open(out, 'w'), indent=1)
print('exported', len(peaks), 'peaks and', len(cam), 'camera frames to', out)
