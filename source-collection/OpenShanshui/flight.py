# The 3D middle of the film (film frames 124..660 of 720, 24 fps): painted peaks standing in real 3D space.
# Every mountain is a peak Nano Banana 3 painted (peaks/cut/, made by peaks.py), an upright card that turns about its
# vertical axis to face the lens; a billowy cloud-sea mesh; mist bands between the ranks; an empty silk sky.
# Nothing is lit: every surface is emission of the paint, washed toward pale blue and then the silk with distance.
# Styles ink -> blue-green -> splashed colour -> night bloom outward from the flight path at T1, T2, T3.
#   blender -b -P flight.py -- <peaks/cut dir> <out dir> <width> <samples> <frames: "157,229" or "124-660[:step]"> [CPU|OPTIX|CUDA|METAL]
# Writes <out dir>/NNNN.png (film frame numbers); frames already there are skipped, so a stopped render resumes.
# 1 unit = 1 m. Film frame f is at t = (f-1)/24 s. Everything is seeded: the same world every time.
import bpy, sys, os, math, glob, time, numpy as np
from mathutils import Matrix, Vector
argv = sys.argv[sys.argv.index('--') + 1:]
PK, OUT, WIDTH, SPP, SPEC = argv[0], argv[1], int(argv[2]), int(argv[3]), argv[4]; DEV = argv[5] if len(argv) > 5 else 'CPU'
HEIGHT = round(WIDTH * 1072 / 2560 / 2) * 2; FPS = 24; F0, F1 = 3, 578
VER = os.environ.get("VER", "A")   # the climax: A ink burst, B cloud blast, C a thousand peaks
T1, T2, T3 = 5.82, (18.25 if VER == "B" else 18.75), 19.9                      # the music's phrases: ink -> blue-green -> splashed colour -> night
NEAR0, NEAR1, DEEP, SATN, DEEP_ALL, WARM_SAT, NIGHT_LESS = 400.0, 5000.0, 2.0, 1.45, 1.15, 0.18, 0.8   # look fix: near peaks densest, paler with distance
STY = ('ink', 'qinglu', 'pocai', 'night'); CLOUD_TOP = 40.0; LENS = 28.0
VFOV = 2 * math.atan(18 / LENS * 1072 / 2560)
def lin(c): return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)
PAL = dict(                                        # display colours per style: ink, blue-green, splashed colour, night
    HOR=[(0.90, 0.86, 0.76), (0.90, 0.85, 0.74), (0.90, 0.86, 0.77), (0.30, 0.37, 0.43)],      # the silk at the horizon
    TOP=[(0.85, 0.79, 0.66), (0.85, 0.78, 0.64), (0.85, 0.80, 0.68), (0.13, 0.20, 0.27)],       # the silk overhead
    FAR=[(0.83, 0.83, 0.81), (0.80, 0.84, 0.85), (0.72, 0.84, 0.88), (0.24, 0.32, 0.39)],       # what distant peaks wash toward first
    CLOUD=[(0.94, 0.92, 0.87), (0.94, 0.92, 0.86), (0.93, 0.94, 0.91), (0.68, 0.73, 0.77)],
    CLSH=[(0.74, 0.73, 0.70), (0.76, 0.77, 0.76), (0.62, 0.76, 0.78), (0.25, 0.32, 0.39)])       # the hollows of the cloud
ss = lambda x: (lambda y: y * y * (3 - 2 * y))(np.clip(x, 0, 1))
def gsm(a, s):
    k = np.exp(-0.5 * (np.arange(-4 * s, 4 * s + 1) / s) ** 2); k /= k.sum(); return np.convolve(np.pad(a, 4 * s, mode='edge'), k, mode='valid')

# ---------------------------------------------------------------- flight path (story A, pass 2)
SUB = 8; tt = np.arange(0, int(25.2 * FPS * SUB)) / (FPS * SUB)
v = np.interp(tt, [0, 0.6, 2.9, 3.2, 4.4, 5.5, 6.3, 7.5, 9.8, 10.4, 11.9, 13.8, 15.5, 16.6, 17.19, 18.75, 20.0, 20.8, 21.4, 22.4, 23.2, 23.9, 25.2],
                  [600, 650, 720, 720, 700, 760, 600, 700, 760, 900, 950, 760, 620, 360, 130, 60, 70, 0, -900, -1100, -250, -40, -15])   # at the end the lens backs away low: the whole colossus fills the picture
v = gsm(v, SUB * 5); u = np.cumsum(v) / (FPS * SUB); u -= u[0]
CURVE = 420 * np.sin(u / 1900 + 0.3) + 140 * np.sin(u / 760 + 1.0)
SWERVE = -300 * np.sin(np.pi * np.clip((tt - 3.1) / 2.3, 0, 1)) ** 2                          # round the peak that erupts dead ahead at 3.1 s
px = CURVE + SWERVE + 650 * ss((tt - 18.6) / 5.5); py = u.copy()                             # after the climax the lens slides sideways round the colossus
pz = gsm(np.interp(tt, [0, 0.6, 3.0, 3.6, 5.5, 6.3, 7.0, 9.8, 10.4, 11.0, 11.9, 14.0, 16.5, 17.19, 19.0, 21.0, 23.2, 25.2],
                       [300, 290, 240, 200, 190, 620, 700, 520, 300, 220, 260, 420, 500, 480, 500, 520, 380, 370]), SUB * 6)
hd = gsm(np.unwrap(np.arctan2(np.gradient(px), np.gradient(py))), SUB * 4)                 # heading, positive to the right
climb = np.arctan2(np.gradient(pz), np.hypot(np.gradient(px), np.gradient(py)))
pitch = gsm(0.3 * climb - math.radians(5.5), SUB * 6)
roll = gsm(np.clip(1.25 * np.gradient(hd) * FPS * SUB, -0.35, 0.35), SUB * 7)               # hard banks into the turns
at = lambda arr, t: float(np.interp(t, tt, arr))
pos = lambda t: np.array([at(px, t), at(py, t), at(pz, t)])
cx_ = lambda t: at(CURVE, t)                                                                 # the path's line without the swerve and drift
YEND = at(py, 25.0); PXY = np.stack([px, py], 1)[::4]
GY = at(py, 17.19) + 3600.0; GX = float(np.interp(GY, py, CURVE))                             # the colossus, 3.6 km beyond where the lens hovers
GH = 4800.0; GHC = GH / 0.86; GTOP = np.array([GX, GY, CLOUD_TOP - 0.16 * GHC + GHC])
ZL = (lambda t: float(np.interp(t, [11.0, 12.6, 16.5, 17.15, 17.6, 18.6, 19.6, 20.6, 25.2], [900, 1100, 1300, 1450, 1600, 1900, 2050, 1950, 1950]))) if VER == 'C' else (lambda t: float(np.interp(t, [11.0, 12.6, 16.5, 17.15, 17.55, 17.95, 18.6, 19.6, 20.6, 25.2], [900, 1100, 1300, 1450, 1650, 2000, 2450, 2150, 1950, 1950])))
LT = (lambda t: float(np.interp(t, [0, 10.3, 10.8, 11.9, 12.6, 16.6, 17.05, 19.8, 20.6, 25.2], [28, 28, 20, 20, 26, 26, 14, 14, 18, 18]))) if VER == 'C' else (lambda t: float(np.interp(t, [0, 10.3, 10.8, 11.9, 12.6, 16.6, 17.1, 25.2], [28, 28, 20, 20, 26, 26, 18, 18])))   # wide for the gap and the climax
ORG = [np.array([at(px, T1 - 0.4), at(py, T1 - 0.4), 100.0]), GTOP, GTOP]   # splashed colour from the top of the frame on the colossus; night from its summit
NB = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'night_bloom.json')   # the night's radius per film frame, timed by night_cal.py so the picture darkens evenly (day to night is about 90 levels: under 1 a frame)
NBT = __import__('json').load(open(NB)) if os.path.exists(NB) and 'R3' not in os.environ else None
def bloomR(t, T):
    if T == T2 and VER == 'C': return 0.0 if t < T - 0.03 else 600 + 30000 * float(np.clip((t - T + 0.03) / 1.3, 0, 1)) ** 1.1   # a colour shockwave
    if T == T2: return 0.0 if t < T - 0.03 else 900 + 26000 * float(np.clip((t - T + 0.03) / 1.6, 0, 1)) ** 1.25   # bursts on the beat and bleeds outward
    if T == T3: return 0.0 if t < 19.45 else 40000 * float(np.clip((t - 19.45) / 4.8, 0, 1)) ** 1.5    # night pours down the colossus as the sky darkens with it
    if T == T3 and 'R3' in os.environ: return float(os.environ['R3'])
    if T == T3 and NBT: return float(np.interp(t * FPS + 1, NBT['frame'], NBT['R']))
    return 30000 * float(np.clip((t - T + 0.4) / 3.6, 0, 1)) ** 2
def cam_matrix(t):
    h, p, r = at(hd, t), at(pitch, t), at(roll, t)
    f = Vector((math.sin(h) * math.cos(p), math.cos(h) * math.cos(p), math.sin(p)))
    w = float(ss((t - 11.0) / 1.6)); c = pos(t)
    if w > 0:
        gl = Vector((GX - c[0], GY - c[1], ZL(t) - c[2])).normalized(); f = (f * (1 - w) + gl * w).normalized(); r = r * (1 - 0.8 * w)
    A = (math.exp(-max(t - 17.19, 0) / 0.55) if 17.12 < t < 18.7 else 0.0) + (0.85 * math.exp(-max(t - 18.75, 0) / 0.45) if 18.72 < t < 19.7 else 0.0)   # both beats shake the lens
    if A > 0:
        f = (f + Vector((math.sin(71 * t), math.sin(53 * t + 1), math.sin(89 * t + 2))) * 0.009 * A).normalized(); c = c + np.array([math.sin(61 * t), math.sin(47 * t + 3), math.sin(83 * t + 5)]) * 9 * A
    rt = f.cross(Vector((0, 0, 1))).normalized(); up = rt.cross(f)
    rt2 = rt * math.cos(r) - up * math.sin(r); up2 = rt2.cross(f)
    M = Matrix((rt2, up2, -f)).transposed().to_4x4(); M.translation = Vector(c); return M

# ---------------------------------------------------------------- scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'
if DEV != 'CPU':
    pr_ = bpy.context.preferences.addons['cycles'].preferences; pr_.compute_device_type = DEV; pr_.get_devices()
    for d in pr_.devices: d.use = d.type != 'CPU'
    sc.cycles.device = 'GPU'
sc.render.resolution_x, sc.render.resolution_y = WIDTH, HEIGHT; sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
sc.cycles.samples = SPP; sc.cycles.use_adaptive_sampling = False; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0; sc.cycles.transparent_max_bounces = 256
sc.render.filter_size = 1.5; sc.render.use_persistent_data = True; sc.render.image_settings.file_format = 'PNG'
sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = 0.5; sc.render.motion_blur_position = 'CENTER'
sc.render.threads_mode = 'AUTO'

def node(t, typ, **kw):
    n = t.nodes.new(typ)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def link(t, a, b): t.links.new(a, b)
def mathn(t, op, a, b=None, clamp=False):
    n = node(t, 'ShaderNodeMath', operation=op, use_clamp=clamp)
    for i, v in enumerate((a, b)):
        if v is None: continue
        if hasattr(v, 'is_output'): link(t, v, n.inputs[i])
        else: n.inputs[i].default_value = v
    return n.outputs[0]
def mix(t, f, a, b):
    n = node(t, 'ShaderNodeMix', data_type='RGBA', blend_type='MIX')
    for i, v in ((0, f), (6, a), (7, b)):
        if hasattr(v, 'is_output'): link(t, v, n.inputs[i])
        else: n.inputs[i].default_value = v if i == 0 else (*v, 1.0)
    return n.outputs[2]
def sstep(t, x, lo, hi):
    n = node(t, 'ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); link(t, x, n.inputs[0]); n.inputs[1].default_value = lo; n.inputs[2].default_value = hi; return n.outputs[0]
def chain(t, ms, cols):                            # the four styles' value, by how far each bloom has come here
    c = cols[0]
    for m, k in zip(ms, cols[1:]): c = mix(t, m, c, k)
    return c

# the bloom, shared by every material: where each style's front has reached (m1..m3), and the styles' colours there
G = bpy.data.node_groups.new('Bloom', 'ShaderNodeTree')
for nm, ty in (('m1', 'NodeSocketFloat'), ('m2', 'NodeSocketFloat'), ('m3', 'NodeSocketFloat'), ('edge', 'NodeSocketFloat'), ('FAR', 'NodeSocketColor'), ('HOR', 'NodeSocketColor'), ('CLOUD', 'NodeSocketColor'), ('CLSH', 'NodeSocketColor')):
    G.interface.new_socket(nm, in_out='OUTPUT', socket_type=ty)
go = node(G, 'NodeGroupOutput'); geo = node(G, 'ShaderNodeNewGeometry'); nz = node(G, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1 / 650; nz.inputs['Detail'].default_value = 3.0
link(G, geo.outputs['Position'], nz.inputs['Vector']); wob = mathn(G, 'SUBTRACT', nz.outputs[0], 0.5); MS = []; edge = None
for k in range(3):
    R = node(G, 'ShaderNodeValue', name=f'R{k+1}'); E = node(G, 'ShaderNodeValue', name=f'E{k+1}'); E.outputs[0].default_value = 100
    d = node(G, 'ShaderNodeVectorMath', operation='DISTANCE'); link(G, geo.outputs['Position'], d.inputs[0]); d.inputs[1].default_value = tuple(ORG[k])
    d2 = mathn(G, 'ADD', d.outputs['Value'], mathn(G, 'MULTIPLY', wob, mathn(G, 'MULTIPLY', E.outputs[0], 5.0)))
    m = sstep(G, mathn(G, 'DIVIDE', mathn(G, 'SUBTRACT', R.outputs[0], d2), E.outputs[0]), -1.0, 1.0); MS.append(m)
    e = mathn(G, 'MULTIPLY', mathn(G, 'MULTIPLY', m, mathn(G, 'SUBTRACT', 1.0, m)), 4.0); edge = e if edge is None else mathn(G, 'MAXIMUM', edge, e)
for i, m in enumerate(MS): link(G, m, go.inputs[i])
link(G, edge, go.inputs['edge'])
MH = [mathn(G, 'MAXIMUM', m, node(G, 'ShaderNodeValue', name=f'H{k+1}').outputs[0]) for k, m in enumerate(MS)]   # the washes and the cloud follow the sky too: what a bloom has not reached yet darkens with the sky (no pale day-lit peaks left on a night horizon)
for nm in ('FAR', 'HOR', 'CLOUD', 'CLSH'): link(G, chain(G, MH, [lin(c) for c in PAL[nm]]), go.inputs[nm])
def bloom(t): return node(t, 'ShaderNodeGroup', node_tree=G)
def wash(t, col, g, k1=0.72, d1=5500.0):          # aerial perspective: toward the pale far colour, then the silk
    cam = node(t, 'ShaderNodeCameraData')
    w1 = mathn(t, 'SUBTRACT', 1.0, mathn(t, 'EXPONENT', mathn(t, 'MULTIPLY', cam.outputs['View Distance'], -1 / d1)))
    w2 = mathn(t, 'SUBTRACT', 1.0, mathn(t, 'EXPONENT', mathn(t, 'MULTIPLY', cam.outputs['View Distance'], -1 / 15000)))
    col = mix(t, mathn(t, 'MULTIPLY', w1, k1), col, g.outputs['FAR']); return mix(t, mathn(t, 'MULTIPLY', w2, 0.7), col, g.outputs['HOR']), cam

NAMES = sorted(os.path.basename(p)[:-len('_qinglu_L1.png')] for p in glob.glob(PK + '/*_qinglu_L1.png') if not os.path.basename(p).startswith('zgiant'))
def load(name, style, L):
    p = f'{PK}/{name}_{style}_L{L}.png'
    if not os.path.exists(p): p = f'{PK}/{name}_qinglu_L{L}.png'
    return bpy.data.images.get(os.path.basename(p)) or bpy.data.images.load(p)
MATS = {}
def card_mat(name, L):
    if (name, L) in MATS: return MATS[name, L]
    m = bpy.data.materials.new(f'{name}_L{L}'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); g = bloom(t)
    out = node(t, 'ShaderNodeOutputMaterial'); tc = node(t, 'ShaderNodeTexCoord'); ims = []
    for s in STY:
        im = node(t, 'ShaderNodeTexImage', extension='CLIP'); im.image = load(name, s, L); link(t, tc.outputs['UV'], im.inputs[0]); ims.append(im)
    ms = [g.outputs[i] for i in range(3)]
    col = chain(t, ms, [i.outputs['Color'] for i in ims]); al = ims[0].outputs['Alpha']
    for mk, i in zip(ms, ims[1:]):
        n = node(t, 'ShaderNodeMix', data_type='FLOAT'); link(t, mk, n.inputs[0]); link(t, al, n.inputs[2]); link(t, i.outputs['Alpha'], n.inputs[3]); al = n.outputs[0]
    col = mix(t, mathn(t, 'MULTIPLY', g.outputs['edge'], 0.22), col, (0.02, 0.025, 0.03))          # a wet, darker rim on the front of the new pigment
    cn = node(t, 'ShaderNodeCameraData'); knear = mathn(t, 'SUBTRACT', 1.0, sstep(t, cn.outputs['View Distance'], NEAR0, NEAR1))
    # denser where near: darken by the paint's own luminance (keeps hue and saturation, so ochre stays ochre, not orange)
    bw = node(t, 'ShaderNodeRGBToBW'); link(t, col, bw.inputs[0]); lum = mathn(t, 'MAXIMUM', bw.outputs[0], 0.001)
    pw = mathn(t, 'MULTIPLY', ms[1], mathn(t, 'SUBTRACT', 1.0, ms[2]))          # how much of this is the splashed-colour stretch
    lessdeep = mathn(t, 'SUBTRACT', 1.0, mathn(t, 'ADD', mathn(t, 'MULTIPLY', pw, 0.7), mathn(t, 'MULTIPLY', ms[2], NIGHT_LESS)), clamp=True)   # splashed colour and night: less dense (vivid; night meets the ending painting's light)
    fac = mathn(t, 'POWER', lum, mathn(t, 'MULTIPLY', mathn(t, 'ADD', mathn(t, 'MULTIPLY', knear, (DEEP - 1) * 0.9), DEEP_ALL - 1), lessdeep))
    mm = node(t, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); mm.inputs[0].default_value = 1.0; link(t, col, mm.inputs[6])
    cf = node(t, 'ShaderNodeCombineColor'); [link(t, fac, cf.inputs[i]) for i in range(3)]; link(t, cf.outputs[0], mm.inputs[7]); col = mm.outputs[2]
    # fuller colour where near, for the cool pigments (azurite, malachite); warm hues only a little, so ochre never turns orange
    sep = node(t, 'ShaderNodeSeparateColor', mode='HSV'); link(t, col, sep.inputs[0])
    cool = mathn(t, 'MULTIPLY', sstep(t, sep.outputs[0], 0.25, 0.38), mathn(t, 'SUBTRACT', 1.0, sstep(t, sep.outputs[0], 0.72, 0.8)))
    hsn = node(t, 'ShaderNodeHueSaturation'); link(t, col, hsn.inputs['Color'])
    link(t, mathn(t, 'ADD', mathn(t, 'ADD', 1.0, mathn(t, 'MULTIPLY', knear, mathn(t, 'ADD', WARM_SAT, mathn(t, 'MULTIPLY', cool, SATN - 1 - WARM_SAT)))), mathn(t, 'MULTIPLY', pw, 0.0)), hsn.inputs['Saturation'])
    col = hsn.outputs[0]
    rb = node(t, 'ShaderNodeValue', name='RIMB'); rb.outputs[0].default_value = 0.0; col = mix(t, mathn(t, 'MULTIPLY', g.outputs['edge'], rb.outputs[0]), col, (0.62, 0.86, 0.74))
    col, cam = wash(t, col, g)
    if name == 'zgiant':                            # the hero keeps its colour (half the distance wash); a dark shadow until it rises whole
        col = mix(t, 0.55, col, chain(t, ms, [i.outputs['Color'] for i in ims]))
        gd = node(t, 'ShaderNodeValue', name='GDARK'); gd.outputs[0].default_value = 1.0; col = mix(t, mathn(t, 'SUBTRACT', 1.0, gd.outputs[0]), col, (0.20, 0.23, 0.27))
        gp = node(t, 'ShaderNodeSeparateXYZ'); link(t, node(t, 'ShaderNodeNewGeometry').outputs['Position'], gp.inputs[0]); hz = node(t, 'ShaderNodeValue', name='GHZ'); hz.outputs[0].default_value = 99999.0
        col = mix(t, sstep(t, mathn(t, 'SUBTRACT', gp.outputs['Z'], hz.outputs[0]), 0.0, 1700.0), col, g.outputs['HOR'])   # the top lost in the sky
    al = mathn(t, 'MULTIPLY', al, sstep(t, cam.outputs['View Distance'], 90.0, 210.0))
    gz = node(t, 'ShaderNodeSeparateXYZ'); link(t, node(t, 'ShaderNodeNewGeometry').outputs['Position'], gz.inputs[0]); fz = node(t, 'ShaderNodeTexNoise'); fz.inputs['Scale'].default_value = 1 / 260; fz.inputs['Detail'].default_value = 3.0; link(t, node(t, 'ShaderNodeNewGeometry').outputs['Position'], fz.inputs['Vector']); al = mathn(t, 'MULTIPLY', al, sstep(t, mathn(t, 'ADD', gz.outputs['Z'], mathn(t, 'MULTIPLY', mathn(t, 'SUBTRACT', fz.outputs[0], 0.5), 320.0)), 30.0, 210.0))   # every foot melts into a ragged mist: no cut line              # never a card in the lens
    em = node(t, 'ShaderNodeEmission'); link(t, col, em.inputs[0]); tr = node(t, 'ShaderNodeBsdfTransparent'); msh = node(t, 'ShaderNodeMixShader')
    link(t, al, msh.inputs[0]); link(t, tr.outputs[0], msh.inputs[1]); link(t, em.outputs[0], msh.inputs[2]); link(t, msh.outputs[0], out.inputs[0])
    MATS[name, L] = m; return m
SIZE = {n: tuple(load(n, 'qinglu', 1).size) for n in NAMES}

# ---------------------------------------------------------------- where the peaks stand
rng = np.random.default_rng(5); CARDS = []        # x, y, H (the painted peak's height above the cloud tops), peak, flip
def lat(x, y): return float(np.min(np.hypot(PXY[:, 0] - x, PXY[:, 1] - y)))
def clear(H): return max(1.28 * H, 235.0)          # never nearer the path than about the card's own height (the card is 1.16 H tall)
def place(x, y, H, k=None, need_clear=True):
    if need_clear and lat(x, y) < clear(H): return False
    for (x2, y2, H2, _, _) in CARDS:
        if math.hypot(x - x2, y - y2) < 0.6 * 0.5 * (H + H2): return False
    CARDS.append((x, y, H, int(rng.integers(0, len(NAMES))) if k is None else k, bool(rng.random() < 0.5))); return True
pxa = lambda y: float(np.interp(y, py, px))
for uh, H in ((2300, 700), (4700, 820)):     # big peaks the path heads for, then curves around
    i0 = int(np.searchsorted(u, uh - 1700)); d = np.array([np.gradient(px)[i0], np.gradient(py)[i0]]); d /= np.hypot(*d); q = np.array([px[i0], py[i0]]) + d * 1700
    n = 0
    while lat(*q) < clear(H) + 30 and n < 200: q = q + np.array([1.0 if q[0] > pxa(q[1]) else -1.0, 0.0]) * 20; n += 1
    place(q[0], q[1], H)
for s in range(520):                               # the ranks the path threads: tall peaks on both sides, low ones filling the lower frame
    y = rng.uniform(-600, YEND + 3000); low = rng.random() < 0.45; H = rng.uniform(105, 235) if low else rng.uniform(280, 640)
    x = pxa(y) + rng.choice([-1, 1]) * (clear(H) + rng.uniform(0, 1) ** 1.3 * (900 if low else 1700)); place(x, y, H)
for s in range(200):                               # the flanks: ranks to left and right, seen from far
    y = rng.uniform(-1500, YEND + 7000); place(pxa(y) + rng.choice([-1, 1]) * rng.uniform(1800, 9500), y, rng.uniform(380, 950))
for s in range(110):                               # far ranks: always on the horizon
    y = rng.uniform(YEND + 3500, YEND + 30000); place(rng.uniform(-1, 1) * (0.85 * (y - YEND) + 8000), y, rng.uniform(500, 1300), need_clear=False)
# special peaks: the colossus's ground cleared; the one dead ahead at 3.1 s; the ridge at 6 s; the gap and the drum peaks; a corridor; two flanks
y16 = at(py, 16.0)
CARDS[:] = [c for c in CARDS if not (y16 - 300 < c[1] < GY + 2500 and abs(c[0] - GX) < 2000)]
for k, tb in enumerate((12.4, 12.9, 13.4, 13.9, 14.4, 14.9, 15.4, 15.9)):   # tall peaks rushing past on the way to the colossus
    i0 = int(np.searchsorted(tt, tb)); d = np.array([np.gradient(px)[i0], np.gradient(py)[i0]]); d /= np.hypot(*d); n_ = np.array([d[1], -d[0]])
    H = rng.uniform(900, 1300); q = np.array([px[i0], py[i0]]) + d * 600 + n_ * (1 if k % 2 == 0 else -1) * (clear(H) + rng.uniform(80, 400)); place(q[0], q[1], H)
SPECIAL = {}
def special(x, y, H, rt, rd, flip=False):
    CARDS.append((x, y, H, int(rng.integers(0, len(NAMES))), flip)); SPECIAL[len(CARDS) - 1] = (rt, rd)
special(cx_(3.95) + 140, at(py, 3.95), 750.0, 3.02, 0.32)                                           # dead ahead at 3.1 s
for off in (-700, 0, 700): special(cx_(6.5) + off, at(py, 6.5), 400.0 + 40 * (off == 0), 5.25, 0.45)   # the ridge to pull up over
i11 = int(np.searchsorted(tt, 11.0)); d11 = np.array([np.gradient(px)[i11], np.gradient(py)[i11]]); d11 /= np.hypot(*d11); n11 = np.array([d11[1], -d11[0]])
for sgn, rt in ((-1, 10.15), (1, 10.7)): q = np.array([px[i11], py[i11]]) + n11 * sgn * (0.85 * 1100 + 60); special(q[0], q[1], 1100.0, rt, 0.4, sgn > 0)   # the gap
for k, tb in enumerate((10.87, 11.02, 11.22, 11.4, 11.56, 11.78)):                             # a peak erupting on every drum hit
    i0 = int(np.searchsorted(tt, tb + 0.55)); d = np.array([np.gradient(px)[i0], np.gradient(py)[i0]]); d /= np.hypot(*d); n_ = np.array([d[1], -d[0]])
    H = rng.uniform(650, 900); q = np.array([px[i0], py[i0]]) + n_ * (1 if k % 2 else -1) * (clear(H) + 60); special(q[0], q[1], H, tb, 0.25, k % 2 == 0)
for sgn, rt in ((-1, 13.84), (1, 14.74)): special(GX + sgn * 2600, GY - 400, 1500.0, rt, 0.45, sgn > 0)   # either side of the colossus
FC_ = pos(24.0); dG_ = np.array([GX - FC_[0], GY - FC_[1]]); dG_ /= np.hypot(*dG_); rG_ = np.array([dG_[1], -dG_[0]])
for (fw, lt, H_) in ((1400, -1900, 1100.0), (2300, 1750, 950.0), (1000, -700, 330.0), (1700, 900, 420.0)):   # dark peaks framing the final picture
    q = FC_[:2] + dG_ * fw + rG_ * lt; special(q[0], q[1], H_, 0.5, 0.6, lt > 0)
EXTRA = []
if VER == 'C':
    xr = np.random.default_rng(31); hv_ = pos(17.19); fwd = math.atan2(GY - hv_[1], GX - hv_[0]); dGc = math.hypot(GX - hv_[0], GY - hv_[1])
    for k in range(28):
        for _ in range(60):
            ang = fwd + xr.uniform(-0.95, 0.95); dd = xr.uniform(3500, 12000)
            if abs(ang - fwd) > 0.36 or dd > dGc + 2500: break
        x_, y_ = hv_[0] + math.cos(ang) * dd, hv_[1] + math.sin(ang) * dd
        special(x_, y_, 700 + 0.2 * dd + xr.uniform(0, 400), 17.17 + math.hypot(x_ - GX, y_ - GY) / 9000, 0.5, bool(xr.random() < 0.5)); EXTRA.append(len(CARDS) - 1)
NAMES.append('zgiant'); SIZE['zgiant'] = tuple(load('zgiant', 'qinglu', 1).size); GIANT = len(CARDS); CARDS.append((GX, GY, GH, len(NAMES) - 1, False))
OBS = []
for (x, y, H, k, fl) in CARDS:
    name = NAMES[k]; w, h = SIZE[name]; Hc = H / 0.86; Wc = Hc * w / h
    dmin = max(lat(x, y), 200.0); need = Hc / dmin / (2 * math.tan(VFOV / 2)) * HEIGHT * 1.2      # texture rows the card ever needs
    L = next((L for L in (8, 4, 2) if h / L >= need), 1)
    me = bpy.data.meshes.new('card'); me.from_pydata([(-Wc / 2, 0, 0), (Wc / 2, 0, 0), (Wc / 2, 0, Hc), (-Wc / 2, 0, Hc)], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new(name='UVMap')
    for li, (a, b) in zip(range(4), [(0, 0), (1, 0), (1, 1), (0, 1)]): uv.data[li].uv = (1 - a if fl else a, b)
    me.materials.append(card_mat(name, L)); ob = bpy.data.objects.new('card', me); sc.collection.objects.link(ob); ob.location = (x, y, CLOUD_TOP - 0.16 * Hc); OBS.append(ob)
CXY = np.array([(c[0], c[1]) for c in CARDS])
# when each peak rises out of the cloud, and how fast
HCs = np.array([c[2] / 0.86 for c in CARDS]); Z0 = CLOUD_TOP - 0.16 * HCs; c0 = pos(0.5); RT = np.zeros(len(CARDS)); RD = np.full(len(CARDS), 0.6)
for i, (x, y, H, k, fl) in enumerate(CARDS):
    d0 = math.hypot(x - c0[0], y - c0[1])
    if i in SPECIAL: RT[i], RD[i] = SPECIAL[i]
    elif i == GIANT: RT[i] = 11.88
    elif d0 < 4000: RT[i], RD[i] = 0.12 + d0 / 8000, 0.5
    elif y > YEND + 3000 or abs(x - pxa(y)) > 1800: RT[i], RD[i] = 0.5 + min(d0, 30000) / 30000 * 0.9, 0.6
    else: RT[i] = max(0.6, float(np.interp(y - 2600, py, tt)))
def risen(i, t):
    if i == GIANT:                                   # half out as a shadow at 11.9 s, creeping up, then the whole of it in under a second
        base = 0.70 * (1 - (1 - float(np.clip((t - 11.88) / 1.3, 0, 1))) ** 3) + 0.08 * float(np.clip((t - 13.2) / 3.6, 0, 1))
        e2 = 1 - (1 - float(np.clip((t - 17.15) / 0.8, 0, 1))) ** 3; return base + (1 - base) * e2
    return 1 - (1 - float(np.clip((t - RT[i]) / RD[i], 0, 1))) ** 3

# ---------------------------------------------------------------- cloud sea: a billowy mesh, white with grey-blue hollows
LAT = np.random.default_rng(11).random((256, 256))
def vnoise(x, y):
    xi = np.floor(x).astype(np.int64); yi = np.floor(y).astype(np.int64); fx = x - xi; fy = y - yi
    sx = fx * fx * (3 - 2 * fx); sy = fy * fy * (3 - 2 * fy)
    a = LAT[xi % 256, yi % 256]; b = LAT[(xi + 1) % 256, yi % 256]; c = LAT[xi % 256, (yi + 1) % 256]; d = LAT[(xi + 1) % 256, (yi + 1) % 256]
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
def fbm(x, y, o=4):
    s, a, f = 0.0, 0.5, 1.0
    for i in range(o): s = s + a * vnoise(x * f + 17.3 * i, y * f + 31.7 * i); a *= 0.5; f *= 2.03
    return s / (1 - 0.5 ** o)
def cloud_mesh(xs, ys, dz, name):
    GX, GY = np.meshgrid(xs, ys); puff = fbm(GX / 210 + 5, GY / 150, 5); puff2 = fbm(GX / 70, GY / 52 + 9, 3)
    GZ = 10 + 85 * np.clip(puff - 0.32, 0, None) ** 1.4 + 22 * puff2 * np.clip(puff - 0.25, 0, 1) + dz
    ny_, nx_ = GX.shape; V = np.stack([GX, GY, GZ], -1).reshape(-1, 3)
    i_ = np.arange(ny_ - 1)[:, None] * nx_; j_ = np.arange(nx_ - 1)[None, :]
    F = np.stack([i_ + j_, i_ + j_ + 1, i_ + nx_ + j_ + 1, i_ + nx_ + j_], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel())
    me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4)); me.polygons.foreach_set('loop_total', np.full(len(F), 4)); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
    me.update(calc_edges=True); me.materials.append(CM); ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
CM = bpy.data.materials.new('cloud'); CM.use_nodes = True; t = CM.node_tree; t.nodes.clear(); g = bloom(t)
out = node(t, 'ShaderNodeOutputMaterial'); em = node(t, 'ShaderNodeEmission'); geo = node(t, 'ShaderNodeNewGeometry')
dot = node(t, 'ShaderNodeVectorMath', operation='DOT_PRODUCT'); link(t, geo.outputs['Normal'], dot.inputs[0]); dot.inputs[1].default_value = (-0.55, -0.45, 0.70)
col = mix(t, mathn(t, 'MULTIPLY', sstep(t, dot.outputs['Value'], 0.86, 0.48), 0.9), g.outputs['CLOUD'], g.outputs['CLSH'])
cam = node(t, 'ShaderNodeCameraData'); w = mathn(t, 'SUBTRACT', 1.0, mathn(t, 'EXPONENT', mathn(t, 'MULTIPLY', cam.outputs['View Distance'], -1 / 9000)))
link(t, mix(t, mathn(t, 'MULTIPLY', w, 0.8), col, g.outputs['HOR']), em.inputs[0]); link(t, em.outputs[0], out.inputs[0])
XC = 0.5 * (px.min() + px.max()); GRID = float(os.environ.get('GRID', 18))
cloud_mesh(np.arange(XC - 4600, XC + 4600, GRID), np.arange(-1600, YEND + 6500, GRID), 0.0, 'cloud_near')
cloud_mesh(np.arange(XC - 42000, XC + 42000, 110.0), np.arange(-4000, YEND + 44000, 110.0), -7.0, 'cloud_far')

# ---------------------------------------------------------------- mist bands between the ranks: they travel with the lens, their texture stays in the world
BANDS = []
for (dist, hgt, al) in ((1150, 160, 0.2), (2900, 260, 0.3), (6500, 520, 0.42), (12000, 900, 0.45)):
    W_ = 2.6 * (600 + dist); me = bpy.data.meshes.new('mist'); me.from_pydata([(-W_ / 2, 0, 0), (W_ / 2, 0, 0), (W_ / 2, 0, hgt), (-W_ / 2, 0, hgt)], [], [(0, 1, 2, 3)]); me.uv_layers.new(name='UVMap')
    for li, (a, b) in zip(range(4), [(0, 0), (1, 0), (1, 1), (0, 1)]): me.uv_layers[0].data[li].uv = (a, b)
    m = bpy.data.materials.new('mist'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); g = bloom(t)
    out = node(t, 'ShaderNodeOutputMaterial'); tc = node(t, 'ShaderNodeTexCoord'); sep = node(t, 'ShaderNodeSeparateXYZ'); link(t, tc.outputs['UV'], sep.inputs[0])
    geo = node(t, 'ShaderNodeNewGeometry'); mp = node(t, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / (0.45 * dist), 1 / (5.0 * dist), 1 / (0.11 * dist)); link(t, geo.outputs['Position'], mp.inputs[0])
    nz = node(t, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.0; nz.inputs['Detail'].default_value = 3.0; link(t, mp.outputs[0], nz.inputs['Vector'])
    side = mathn(t, 'MULTIPLY', sstep(t, sep.outputs['X'], 0.0, 0.12), mathn(t, 'SUBTRACT', 1.0, sstep(t, sep.outputs['X'], 0.88, 1.0)))
    a = mathn(t, 'MULTIPLY', mathn(t, 'MULTIPLY', mathn(t, 'MULTIPLY', mathn(t, 'SUBTRACT', 1.0, sstep(t, sep.outputs['Y'], 0.0, 1.0)), sstep(t, nz.outputs[0], 0.35, 0.65)), al), side)
    em = node(t, 'ShaderNodeEmission'); link(t, g.outputs['CLOUD'], em.inputs[0]); tr = node(t, 'ShaderNodeBsdfTransparent'); msh = node(t, 'ShaderNodeMixShader')
    link(t, a, msh.inputs[0]); link(t, tr.outputs[0], msh.inputs[1]); link(t, em.outputs[0], msh.inputs[2]); link(t, msh.outputs[0], out.inputs[0])
    me.materials.append(m); ob = bpy.data.objects.new('mist', me); sc.collection.objects.link(ob); BANDS.append((ob, dist))

# ---------------------------------------------------------------- cloud billows bursting from the colossus's foot as it rises (Nano Banana 3 clouds)
CLD = sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'clouds', 'c*.png'))); BURST = []
def cloud_card(path, name):
    img = bpy.data.images.load(path); w_, h_ = img.size
    me = bpy.data.meshes.new(name); me.from_pydata([(-0.5 * w_ / h_, 0, 0), (0.5 * w_ / h_, 0, 0), (0.5 * w_ / h_, 0, 1), (-0.5 * w_ / h_, 0, 1)], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new(name='UVMap')
    for li, (a, b) in zip(range(4), [(0, 0), (1, 0), (1, 1), (0, 1)]): uv.data[li].uv = (a, b)
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); g = bloom(t)
    out = node(t, 'ShaderNodeOutputMaterial'); tc = node(t, 'ShaderNodeTexCoord'); im = node(t, 'ShaderNodeTexImage', extension='CLIP'); im.image = img; link(t, tc.outputs['UV'], im.inputs[0])
    ca = node(t, 'ShaderNodeValue', name='CA'); ca.outputs[0].default_value = 0.0
    col = mix(t, 0.25, im.outputs['Color'], g.outputs['CLOUD']); col, cam = wash(t, col, g, 0.5, 9000.0)
    em = node(t, 'ShaderNodeEmission'); link(t, col, em.inputs[0]); tr = node(t, 'ShaderNodeBsdfTransparent'); msh = node(t, 'ShaderNodeMixShader')
    link(t, mathn(t, 'MULTIPLY', mathn(t, 'MULTIPLY', im.outputs['Alpha'], ca.outputs[0]), sstep(t, cam.outputs['View Distance'], 150.0, 400.0)), msh.inputs[0]); link(t, tr.outputs[0], msh.inputs[1]); link(t, em.outputs[0], msh.inputs[2]); link(t, msh.outputs[0], out.inputs[0])
    me.materials.append(m); ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); return ob, m
hov = pos(17.19); toc = np.arctan2(hov[1] - GY, hov[0] - GX); br = np.random.default_rng(21)
for k in range(0):                                  # mostly on the side facing the lens, some rolling straight at it
    th = toc + br.uniform(-1.9, 1.9) * (0.45 if k < 6 else 1.0); r0, r1 = br.uniform(500, 1000), (br.uniform(1500, 1950) if k < 6 else br.uniform(1300, 2600))
    ob, m = cloud_card(CLD[k % len(CLD)], f'burst{k}'); BURST.append((ob, m, th, r0, r1, br.uniform(160, 260), br.uniform(320, 750) * (1.2 if k < 6 else 1.0), 17.10 + br.uniform(0, 0.2), br.uniform(0.9, 1.25)))
# ---------------------------------------------------------------- the moon: the Nano Banana 3 ink-wash disc with a soft halo, rising behind the colossus at night, a cloud drifting across
MOONP = os.environ.get('MOON', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'moon.png'))
def flat(name, size, build):
    me = bpy.data.meshes.new(name); me.from_pydata([(-size, 0, -size), (size, 0, -size), (size, 0, size), (-size, 0, size)], [], [(0, 1, 2, 3)]); uvm = me.uv_layers.new(name='UVMap')
    for li, (a, b) in zip(range(4), [(0, 0), (1, 0), (1, 1), (0, 1)]): uvm.data[li].uv = (a, b)
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); build(t)
    me.materials.append(m); ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); return ob, m
def moon_build(t):
    out = node(t, 'ShaderNodeOutputMaterial'); tc = node(t, 'ShaderNodeTexCoord'); im = node(t, 'ShaderNodeTexImage', extension='CLIP'); im.image = bpy.data.images.load(MOONP); link(t, tc.outputs['UV'], im.inputs[0])
    bw = node(t, 'ShaderNodeRGBToBW'); link(t, im.outputs['Color'], bw.inputs[0]); ma = node(t, 'ShaderNodeValue', name='MA'); ma.outputs[0].default_value = 0.0
    em = node(t, 'ShaderNodeEmission'); link(t, mix(t, 0.25, im.outputs['Color'], (0.86, 0.90, 0.95)), em.inputs[0]); tr = node(t, 'ShaderNodeBsdfTransparent'); msh = node(t, 'ShaderNodeMixShader')
    link(t, mathn(t, 'MULTIPLY', sstep(t, bw.outputs[0], 0.04, 0.3), mathn(t, 'MULTIPLY', ma.outputs[0], 0.92)), msh.inputs[0]); link(t, tr.outputs[0], msh.inputs[1]); link(t, em.outputs[0], msh.inputs[2]); link(t, msh.outputs[0], out.inputs[0])
def halo_build(t):
    out = node(t, 'ShaderNodeOutputMaterial'); tc = node(t, 'ShaderNodeTexCoord'); vm = node(t, 'ShaderNodeVectorMath', operation='DISTANCE'); link(t, tc.outputs['UV'], vm.inputs[0]); vm.inputs[1].default_value = (0.5, 0.5, 0)
    ma = node(t, 'ShaderNodeValue', name='MA'); ma.outputs[0].default_value = 0.0
    a = mathn(t, 'MULTIPLY', mathn(t, 'POWER', mathn(t, 'SUBTRACT', 1.0, sstep(t, vm.outputs['Value'], 0.05, 0.5)), 2.2), mathn(t, 'MULTIPLY', ma.outputs[0], 0.34))
    em = node(t, 'ShaderNodeEmission'); em.inputs[0].default_value = (0.70, 0.78, 0.88, 1); tr = node(t, 'ShaderNodeBsdfTransparent'); msh = node(t, 'ShaderNodeMixShader')
    link(t, a, msh.inputs[0]); link(t, tr.outputs[0], msh.inputs[1]); link(t, em.outputs[0], msh.inputs[2]); link(t, msh.outputs[0], out.inputs[0])
MOON, MM = flat('moon', 2600, moon_build); HALO, HM = flat('halo', 9000, halo_build); MCLOUD, MCM = cloud_card(CLD[3], 'mooncloud')
dm = np.array([GX - hov[0], GY - hov[1]]); dm /= np.hypot(*dm); cr_, sr_ = math.cos(-0.30), math.sin(-0.30); dm = np.array([dm[0] * cr_ - dm[1] * sr_, dm[0] * sr_ + dm[1] * cr_])
MXY = np.array([hov[0], hov[1]]) + dm * 38000
# ---- the night cloud sea (director's note: not one flat grey sheet): a painted ink-wash cloud sea (Nano Banana 3, top-down, made seamless:
#      cloudsea_tex.py) laid on the billows in the world so it recedes in layers and moves with them, a slower, turned copy for large light and
#      dark banks, the moon-facing sides of the billows lit, a band of moonlight on the far cloud under the moon; fades in with the night
t = CM.node_tree; emn = next(n for n in t.nodes if n.type == 'EMISSION'); old_c = emn.inputs[0].links[0].from_socket; gq = next(n for n in t.nodes if n.type == 'GROUP')
geo2 = node(t, 'ShaderNodeNewGeometry'); camd = node(t, 'ShaderNodeCameraData'); csimg = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nb3', 'cloudsea_night.png'))
def cstex(scale, rot, off, nm='cloudsea_night.png'):
    mp = node(t, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / scale, 1 / scale, 1); mp.inputs['Rotation'].default_value = (0, 0, rot); mp.inputs['Location'].default_value = (off, 0.7 * off, 0)
    link(t, geo2.outputs['Position'], mp.inputs[0]); tx = node(t, 'ShaderNodeTexImage', extension='REPEAT'); tx.image = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nb3', nm), check_existing=True); link(t, mp.outputs[0], tx.inputs[0]); return tx
CSS = float(os.environ.get('CSS', 7000.0))                 # one painted tile across this many metres: a billow reads as a whole bank of cloud at these grazing angles
txs = [cstex(CSS, 0.0, 0.0, nm) for nm in ('cloudsea_night.png', 'cloudsea_night_b6.png', 'cloudsea_night_b24.png')]   # sharp near, softened further out: no glitter
lod = mix(t, sstep(t, camd.outputs['View Distance'], 2500.0, 7000.0), mix(t, sstep(t, camd.outputs['View Distance'], 700.0, 2500.0), txs[0].outputs['Color'], txs[1].outputs['Color']), txs[2].outputs['Color'])
tx2 = cstex(3.1 * CSS, 0.7, 0.37, 'cloudsea_night_b24.png')
bw2 = node(t, 'ShaderNodeRGBToBW'); link(t, tx2.outputs['Color'], bw2.inputs[0]); modv = mathn(t, 'ADD', 0.80, mathn(t, 'MULTIPLY', sstep(t, bw2.outputs[0], 0.03, 0.45), 0.35))
md3 = np.array([dm[0], dm[1], 0.35]); md3 = md3 / np.linalg.norm(md3)
nd = node(t, 'ShaderNodeVectorMath', operation='DOT_PRODUCT'); link(t, geo2.outputs['Normal'], nd.inputs[0]); nd.inputs[1].default_value = tuple(float(x) for x in md3)
litv = mathn(t, 'ADD', 0.80, mathn(t, 'MULTIPLY', sstep(t, nd.outputs['Value'], -0.2, 0.7), 0.35))
vflat = node(t, 'ShaderNodeVectorMath', operation='MULTIPLY'); link(t, geo2.outputs['Incoming'], vflat.inputs[0]); vflat.inputs[1].default_value = (-1.0, -1.0, 0.0)
vn = node(t, 'ShaderNodeVectorMath', operation='NORMALIZE'); link(t, vflat.outputs[0], vn.inputs[0])
vd = node(t, 'ShaderNodeVectorMath', operation='DOT_PRODUCT'); link(t, vn.outputs[0], vd.inputs[0]); vd.inputs[1].default_value = (float(dm[0]), float(dm[1]), 0.0)
cpos = mathn(t, 'MAXIMUM', vd.outputs['Value'], 0.0)
glade = mathn(t, 'MULTIPLY', mathn(t, 'POWER', cpos, 5.0), 0.55)   # a broad glow of moonlight on the cloud under the moon (a narrow band read as water)
wd = mathn(t, 'SUBTRACT', 1.0, mathn(t, 'EXPONENT', mathn(t, 'MULTIPLY', camd.outputs['View Distance'], -1 / 6000)))
glow = mathn(t, 'ADD', 1.0, mathn(t, 'MULTIPLY', glade, mathn(t, 'ADD', 0.3, mathn(t, 'MULTIPLY', wd, 0.9))))
gain = node(t, 'ShaderNodeValue', name='SEAGAIN'); gain.outputs[0].default_value = float(os.environ.get('SEAGAIN', 1.0))
fac = mathn(t, 'MULTIPLY', mathn(t, 'MULTIPLY', litv, modv), mathn(t, 'MULTIPLY', glow, gain.outputs[0]))
bwl = node(t, 'ShaderNodeRGBToBW'); link(t, lod, bwl.inputs[0]); tn = sstep(t, bwl.outputs[0], 0.04, 0.42)   # the painting's light and dark, 0..1
tn = mathn(t, 'ADD', tn, mathn(t, 'MULTIPLY', mathn(t, 'SUBTRACT', 1.0, tn), mathn(t, 'ADD', 0.25, mathn(t, 'MULTIPLY', wd, 0.45))))   # the hollows lifted, more so far off (low over a cloud sea you see its tops)
pcol = mix(t, tn, gq.outputs['CLSH'], gq.outputs['CLOUD'])   # in the scene's own cloud colours
ncol = node(t, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); ncol.inputs[0].default_value = 1.0; link(t, pcol, ncol.inputs[6]); link(t, fac, ncol.inputs[7])
wf = mathn(t, 'MULTIPLY', mathn(t, 'SUBTRACT', 1.0, mathn(t, 'EXPONENT', mathn(t, 'MULTIPLY', camd.outputs['View Distance'], -1 / 9000))), 0.5)
nfog = mix(t, wf, ncol.outputs[2], gq.outputs['HOR'])
nsea = node(t, 'ShaderNodeValue', name='NSEA'); nsea.outputs[0].default_value = 0.0
fin = mix(t, mathn(t, 'MULTIPLY', gq.outputs['m3'], nsea.outputs[0]), old_c, nfog); link(t, fin, emn.inputs[0])

# ---------------------------------------------------------------- the cloud sea itself heaves and tears open round the colossus's foot
CN = bpy.data.objects['cloud_near'].data; CP0 = np.zeros(len(CN.vertices) * 3, np.float32); CN.vertices.foreach_get('co', CP0); CP0 = CP0.reshape(-1, 3)
CRr = np.hypot(CP0[:, 0] - GX, CP0[:, 1] - GY); CI = np.nonzero(CRr < 7500)[0]; CRI = CRr[CI]; CUX = (CP0[CI, 0] - GX) / np.maximum(CRI, 1); CUY = (CP0[CI, 1] - GY) / np.maximum(CRI, 1); CST = [False]
# ---------------------------------------------------------------- the final picture: cloud wrapping the colossus's waist, dark peaks framing it, close to where the lens ends
FC = pos(24.0); dG = np.array([GX - FC[0], GY - FC[1]]); DG = float(np.hypot(*dG)); dG /= DG; rG = np.array([dG[1], -dG[0]]); WAIST = []
for (zc, W_, hgt, al) in ((850, 6000, 760, 0.55), (1650, 4600, 620, 0.48), (2400, 3800, 500, 0.4)):
    me = bpy.data.meshes.new('waist'); me.from_pydata([(-W_ / 2, 0, -hgt / 2), (W_ / 2, 0, -hgt / 2), (W_ / 2, 0, hgt / 2), (-W_ / 2, 0, hgt / 2)], [], [(0, 1, 2, 3)]); me.uv_layers.new(name='UVMap')
    for li, (a, b) in zip(range(4), [(0, 0), (1, 0), (1, 1), (0, 1)]): me.uv_layers[0].data[li].uv = (a, b)
    m = bpy.data.materials.new('waist'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); g = bloom(t)
    out = node(t, 'ShaderNodeOutputMaterial'); tc = node(t, 'ShaderNodeTexCoord'); sep = node(t, 'ShaderNodeSeparateXYZ'); link(t, tc.outputs['UV'], sep.inputs[0])
    geo = node(t, 'ShaderNodeNewGeometry'); mp = node(t, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / 650, 1 / 650, 1 / 300); link(t, geo.outputs['Position'], mp.inputs[0])
    nz = node(t, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.0; nz.inputs['Detail'].default_value = 4.0; link(t, mp.outputs[0], nz.inputs['Vector'])
    vy = mathn(t, 'SUBTRACT', 1.0, mathn(t, 'ABSOLUTE', mathn(t, 'MULTIPLY', mathn(t, 'SUBTRACT', sep.outputs['Y'], 0.5), 2.0)))
    side = mathn(t, 'MULTIPLY', sstep(t, sep.outputs['X'], 0.0, 0.25), mathn(t, 'SUBTRACT', 1.0, sstep(t, sep.outputs['X'], 0.75, 1.0)))
    wa = node(t, 'ShaderNodeValue', name='WA'); wa.outputs[0].default_value = 0.0
    a = mathn(t, 'MULTIPLY', mathn(t, 'MULTIPLY', mathn(t, 'MULTIPLY', sstep(t, vy, 0.0, 1.0), sstep(t, nz.outputs[0], 0.40, 0.72)), side), mathn(t, 'MULTIPLY', wa.outputs[0], al))
    em = node(t, 'ShaderNodeEmission'); link(t, g.outputs['CLOUD'], em.inputs[0]); tr = node(t, 'ShaderNodeBsdfTransparent'); msh = node(t, 'ShaderNodeMixShader')
    link(t, a, msh.inputs[0]); link(t, tr.outputs[0], msh.inputs[1]); link(t, em.outputs[0], msh.inputs[2]); link(t, msh.outputs[0], out.inputs[0])
    me.materials.append(m); ob = bpy.data.objects.new('waist', me); sc.collection.objects.link(ob); ob.location = (GX - dG[0] * 700, GY - dG[1] * 700, zc); WAIST.append((ob, m))
DRAG = []; hv = pos(17.19); dH = np.array([GX - hv[0], GY - hv[1]]); dH /= np.hypot(*dH); rH = np.array([dH[1], -dH[0]])
for (lt, w_, al, dl) in ((-1250, 900, 0.62, 0.0), (-1750, 1200, 0.5, 0.12), (1300, 950, 0.62, 0.05), (1800, 1150, 0.5, 0.15), (-650, 700, 0.35, 0.2), (700, 700, 0.35, 0.22)):
    me = bpy.data.meshes.new('drag'); me.from_pydata([(-w_ / 2, 0, 0), (w_ / 2, 0, 0), (w_ / 2, 0, 1), (-w_ / 2, 0, 1)], [], [(0, 1, 2, 3)]); me.uv_layers.new(name='UVMap')
    for li, (a, b) in zip(range(4), [(0, 0), (1, 0), (1, 1), (0, 1)]): me.uv_layers[0].data[li].uv = (a, b)
    m = bpy.data.materials.new('drag'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); g = bloom(t)
    out = node(t, 'ShaderNodeOutputMaterial'); tc = node(t, 'ShaderNodeTexCoord'); sep = node(t, 'ShaderNodeSeparateXYZ'); link(t, tc.outputs['UV'], sep.inputs[0])
    geo = node(t, 'ShaderNodeNewGeometry'); mp = node(t, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / 260, 1 / 260, 1 / 1300); link(t, geo.outputs['Position'], mp.inputs[0])
    nz = node(t, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.0; nz.inputs['Detail'].default_value = 4.0; link(t, mp.outputs[0], nz.inputs['Vector'])
    side = mathn(t, 'MULTIPLY', sstep(t, sep.outputs['X'], 0.0, 0.35), mathn(t, 'SUBTRACT', 1.0, sstep(t, sep.outputs['X'], 0.65, 1.0)))
    vert = mathn(t, 'MULTIPLY', sstep(t, sep.outputs['Y'], 0.0, 0.15), mathn(t, 'SUBTRACT', 1.0, sstep(t, sep.outputs['Y'], 0.45, 1.0)))
    da = node(t, 'ShaderNodeValue', name='DA'); da.outputs[0].default_value = 0.0
    a = mathn(t, 'MULTIPLY', mathn(t, 'MULTIPLY', mathn(t, 'MULTIPLY', side, vert), sstep(t, nz.outputs[0], 0.38, 0.66)), mathn(t, 'MULTIPLY', da.outputs[0], al))
    em = node(t, 'ShaderNodeEmission'); link(t, g.outputs['CLOUD'], em.inputs[0]); tr = node(t, 'ShaderNodeBsdfTransparent'); msh = node(t, 'ShaderNodeMixShader')
    link(t, a, msh.inputs[0]); link(t, tr.outputs[0], msh.inputs[1]); link(t, em.outputs[0], msh.inputs[2]); link(t, msh.outputs[0], out.inputs[0])
    me.materials.append(m); ob = bpy.data.objects.new('drag', me); sc.collection.objects.link(ob); q = np.array([GX, GY]) - dH * 350 + rH * lt; ob.location = (q[0], q[1], 0); DRAG.append((ob, m, dl))

# ---------------------------------------------------------------- the silk sky; each style rises into it once its bloom is far out
w_ = bpy.data.worlds.new('silk'); sc.world = w_; w_.use_nodes = True; WT = t = w_.node_tree; t.nodes.clear()
out = node(t, 'ShaderNodeOutputWorld'); bg = node(t, 'ShaderNodeBackground'); tc = node(t, 'ShaderNodeTexCoord'); sep = node(t, 'ShaderNodeSeparateXYZ'); link(t, tc.outputs['Generated'], sep.inputs[0])
grad = sstep(t, sep.outputs['Z'], 0.0, 0.35); nz = node(t, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.1; nz.inputs['Detail'].default_value = 1.0; link(t, tc.outputs['Generated'], nz.inputs['Vector'])
skies = [mix(t, grad, lin(a), lin(b)) for a, b in zip(PAL['HOR'], PAL['TOP'])]; wm = []
pn = node(t, 'ShaderNodeTexNoise'); pn.inputs['Scale'].default_value = 2.6; pn.inputs['Detail'].default_value = 5.0; pn.inputs['Roughness'].default_value = 0.62; link(t, tc.outputs['Generated'], pn.inputs['Vector'])
pn2 = node(t, 'ShaderNodeTexNoise'); pn2.inputs['Scale'].default_value = 1.3; pn2.inputs['Detail'].default_value = 2.0; link(t, tc.outputs['Generated'], pn2.inputs['Vector'])
pig = mix(t, sstep(t, pn2.outputs[0], 0.42, 0.58), lin((0.62, 0.84, 0.76)), lin((0.58, 0.74, 0.90)))
skies[2] = mix(t, mathn(t, 'MULTIPLY', sstep(t, pn.outputs[0], 0.50, 0.66), 0.45), skies[2], pig)
nsm = node(t, 'ShaderNodeMapping'); nsm.inputs['Location'].default_value = (0.03, 0.03, 0); nsm.inputs['Scale'].default_value = (0.94, 0.94, 1); link(t, tc.outputs['Window'], nsm.inputs[0])
nsk = node(t, 'ShaderNodeTexImage', extension='EXTEND'); nsk.image = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nb3', 'nightsky2.png')); link(t, nsm.outputs[0], nsk.inputs[0])
skies[3] = mix(t, 0.9, skies[3], nsk.outputs['Color'])   # the night: an ink-wash night sky on silk
for k in range(3):
    S = node(t, 'ShaderNodeValue', name=f'S{k+1}')
    val = mathn(t, 'SUBTRACT', mathn(t, 'SUBTRACT', mathn(t, 'MULTIPLY', S.outputs[0], 1.75), mathn(t, 'MULTIPLY', sep.outputs['Z'], 1.2)), mathn(t, 'MULTIPLY', nz.outputs[0], 0.7))
    wm.append(sstep(t, val, 0.0, 0.35) if k < 2 else S.outputs[0])   # night: the whole sky at once
skyc = chain(t, wm, skies); bw = node(t, 'ShaderNodeRGBToBW'); link(t, skyc, bw.inputs[0])   # the sky goes through a cool slate dusk into night, not a muddy brown:
slate = node(t, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); slate.inputs[0].default_value = 1.0; link(t, bw.outputs[0], slate.inputs[6]); slate.inputs[7].default_value = (0.58, 0.70, 0.93, 1.0)   # its own lightness, in slate blue (pigment pools become light and dark, not blue blots)
dusk = node(t, 'ShaderNodeMix', data_type='RGBA', blend_type='MIX'); link(t, mathn(t, 'MINIMUM', mathn(t, 'MULTIPLY', mathn(t, 'MULTIPLY', wm[2], mathn(t, 'SUBTRACT', 1.0, wm[2])), 3.6), 0.9), dusk.inputs[0])
link(t, skyc, dusk.inputs[6]); link(t, slate.outputs[2], dusk.inputs[7])
link(t, dusk.outputs[2], bg.inputs[0]); link(t, bg.outputs[0], out.inputs[0])

# ---------------------------------------------------------------- camera: keyed on every film frame, so Cycles blurs its motion
cd = bpy.data.cameras.new('cam'); cd.lens = LENS; cd.sensor_width = 36; cd.sensor_fit = 'HORIZONTAL'; cd.clip_end = 120000; cd.clip_start = 1
co = bpy.data.objects.new('cam', cd); sc.collection.objects.link(co); sc.camera = co; co.rotation_mode = 'QUATERNION'
if '-' in SPEC:
    r, _, st = SPEC.partition(':'); lo, hi = map(int, r.split('-')); frames = list(range(lo, hi + 1, int(st or 1)))
else: frames = [int(x) for x in SPEC.split(',')]
frames = [f for f in frames if not os.path.exists(f'{OUT}/{f:04d}.png')]
TH = 577 / FPS                                     # frame 578: from here the lens no longer freezes, it drifts on and comes to rest on the last frame
tcam = lambda t: t if t <= TH else TH + 0.96 * (1 - (1 - min((t - TH) / 1.92, 1.0)) ** 2)   # same speed at 578, zero at 25.96 s; the path itself is untouched
qprev = None
for f in sorted({g_ for f in frames for g_ in (f - 1, f, f + 1)}):
    M = cam_matrix(tcam((f - 1) / FPS)); q = M.to_quaternion()
    if qprev is not None and q.dot(qprev) < 0: q.negate()
    qprev = q; co.location = M.translation; co.rotation_quaternion = q; co.keyframe_insert('location', frame=f); co.keyframe_insert('rotation_quaternion', frame=f)
def set_state(t):                                  # everything that is not the camera, as it is at this frame
    c = pos(tcam(t)); h = at(hd, tcam(t))
    for k, T in enumerate((T1, T2, T3)):
        R = bloomR(t, T); G.nodes[f'R{k+1}'].outputs[0].default_value = R - 400 * (R <= 0); G.nodes[f'E{k+1}'].outputs[0].default_value = (50 + 0.10 * R, (min(250 + 0.3 * R, 5000) if VER != 'C' else 140 + 0.01 * R), min(600 + 0.05 * R, 1400))[k]   # splashed colour bleeds, night settles
        S = (float(ss((R - 3000) / 20000)), float(ss((R - 500) / 9000)), float(ss((t - 19.35) / 2.5)))[k]; WT.nodes[f'S{k+1}'].outputs[0].default_value = S; G.nodes[f'H{k+1}'].outputs[0].default_value = float(ss((1.75 * S - 0.2) / 0.5))
    rz = np.arctan2(-(CXY[:, 0] - c[0]), (CXY[:, 1] - c[1]))
    for ob, a in zip(OBS, rz): ob.rotation_euler = (0, 0, float(a))
    for ob, dist in BANDS: ob.location = (c[0] + math.sin(h) * dist, c[1] + math.cos(h) * dist, CLOUD_TOP - 20); ob.rotation_euler = (0, 0, -h)
    face = lambda x, y: (0, 0, float(np.arctan2(-(x - c[0]), (y - c[1]))))
    for i, ob in enumerate(OBS): ob.location.z = float(Z0[i] - (1 - risen(i, t)) * (HCs[i] + 60))     # out of the cloud
    for i in EXTRA: OBS[i].location.z -= float(ss((t - 20.0) / 1.1)) * (HCs[i] + 60)               # C: the ring sinks back as night falls
    for m_ in MATS.values():
        n_ = m_.node_tree.nodes.get('RIMB')
        if n_: n_.outputs[0].default_value = 0.9 * float(ss((t - 18.7) / 0.1)) * (1 - float(ss((t - 19.5) / 0.6))) if VER == 'C' else 0.0
    gm = OBS[GIANT].active_material.node_tree.nodes.get('GDARK')
    if gm: gm.outputs[0].default_value = 0.12 + 0.88 * float(ss((t - 16.9) / 1.1))
    for (ob, m, th, r0, r1, h0, h1, t0, du) in BURST:                   # billows thrown out and up, rolling at us, then thinning away
        e = 1 - (1 - float(np.clip((t - t0) / du, 0, 1))) ** 3; r = r0 + (r1 - r0) * e; hgt = h0 + (h1 - h0) * e
        x, y = GX + math.cos(th) * r, GY + math.sin(th) * r; ob.location = (x, y, CLOUD_TOP - 0.18 * hgt + 80 * e); ob.scale = (hgt, hgt, hgt); ob.rotation_euler = face(x, y)
        m.node_tree.nodes['CA'].outputs[0].default_value = float(ss((t - t0) / 0.12)) * (1 - float(ss((t - 18.15) / 0.55)))
    em_ = float(ss((t - 20.4) / 3.6)); mz = 1500 + 10500 * em_; ma_ = float(ss((t - 21.0) / 1.4))
    for ob, m in ((MOON, MM), (HALO, HM)): ob.location = (MXY[0], MXY[1] + (6 if ob is HALO else 0), mz); ob.rotation_euler = face(MXY[0], MXY[1]); m.node_tree.nodes['MA'].outputs[0].default_value = ma_
    dx = -9000 + 9000 * float(np.clip((t - 21.0) / 4.0, 0, 1)); MCLOUD.location = (MXY[0] - 600 + dx, MXY[1] - 800, mz - 2200); MCLOUD.scale = (5200, 5200, 5200); MCLOUD.rotation_euler = face(MXY[0], MXY[1]); MCM.node_tree.nodes['CA'].outputs[0].default_value = 0.0
    hz_ = OBS[GIANT].active_material.node_tree.nodes.get('GHZ')
    if hz_: hz_.outputs[0].default_value = 2600 + 4400 * float(ss((t - 17.3) / 0.8))
    for ob, m, dl in DRAG:
        e_ = 1 - (1 - float(np.clip((t - 17.15 - dl) / 1.1, 0, 1))) ** 2; ob.location.z = CLOUD_TOP - 60 + 1300 * e_; ob.scale = (1, 1, 300 + 2900 * e_); ob.rotation_euler = face(ob.location.x, ob.location.y)
        m.node_tree.nodes['DA'].outputs[0].default_value = 0.0
    for ob, m in WAIST: ob.rotation_euler = face(ob.location.x, ob.location.y); m.node_tree.nodes['WA'].outputs[0].default_value = 0.0
    e = 1 - (1 - float(np.clip((t - 17.12) / 1.5, 0, 1))) ** 3; on = float(ss((t - 17.12) / 0.2))
    if on > 0:                                      # a ring of cloud heaved up and shoved outward, the cloud inside it pushed down: the sea torn open
        Rw = 700 + 4200 * e; A = 320 * on * (1 - float(ss((t - 18.2) / 1.8))); g_ = np.exp(-((CRI - Rw) / 450) ** 2)
        if VER == 'B': eb = 1 - (1 - float(np.clip((t - 17.12) / 0.75, 0, 1))) ** 2; Rw = 700 + 5200 * eb; A = 950 * on * (1 - float(ss((t - 18.6) / 1.0))); g_ = np.exp(-((CRI - Rw) / 700) ** 2)
        crater = -180 * on * np.clip((Rw - 250 - CRI) / 400, 0, 1) * (1 - 0.6 * float(ss((t - 19.5) / 2.0))); push = 220 * on * g_ * (1 - float(ss((t - 18.6) / 1.5)))
        P = CP0.copy(); P[CI, 2] += A * g_ + crater; P[CI, 0] += CUX * push; P[CI, 1] += CUY * push; CN.vertices.foreach_set('co', P.ravel()); CN.update(); CST[0] = True
    elif CST[0]: CN.vertices.foreach_set('co', CP0.ravel()); CN.update(); CST[0] = False
    CM.node_tree.nodes['NSEA'].outputs[0].default_value = float(ss((t - 20.0) / 1.5))   # the painted night cloud sea comes in with the night
    cd.lens = LT(tcam(t)); sc.render.motion_blur_shutter = 0.5 - 0.28 * float(ss((t - 2.9) / 0.3)) * (1 - float(ss((t - 4.4) / 0.4)))   # less smear in the hard bank
print(f'BUILT cards={len(CARDS)} yend={YEND:.0f} mats={len(MATS)} frames={len(frames)}', flush=True)
os.makedirs(OUT, exist_ok=True)
for f in frames:
    t0 = time.time(); sc.frame_set(f); set_state((f - 1) / FPS)
    sc.render.filepath = f'{OUT}/tmp_{f:04d}.png'; bpy.ops.render.render(write_still=True); os.replace(f'{OUT}/tmp_{f:04d}.png', f'{OUT}/{f:04d}.png'); print(f'FRAME {f} {time.time() - t0:.2f}s', flush=True)
