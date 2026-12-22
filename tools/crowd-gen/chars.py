# Stage 2: build one architectural-viz character from base.blend (rig.py output).
# Run: python3 chars.py <base.blend> <out_dir> <character_id>
# Writes <out_dir>/<id>.glb (uncompressed), <out_dir>/<id>.blend (for contact sheets), <out_dir>/<id>.json (stats).
import bpy, bmesh, sys, json, math
import numpy as np
from mathutils import Vector, Matrix, Quaternion, Euler
sys.path.insert(0, __import__('os').path.dirname(__file__))
from specs import CHARS, PROPS

BASE, OUT, CID = sys.argv[-3], sys.argv[-2], sys.argv[-1]
S = CHARS[CID]
bpy.ops.wm.open_mainfile(filepath=BASE)
sc = bpy.context.scene
R = bpy.data.objects['Armature']; B = bpy.data.objects['Body']
P = 'mixamorig:'
FEM = S['sex'] == 'f'

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0]

# ------------------------------------------------------------------ body data
me = B.data; nV = len(me.vertices)
def getco(m):
    a = np.zeros(len(m.vertices) * 3); m.vertices.foreach_get('co', a); return a.reshape(-1, 3)
co = getco(me)
nrm = np.zeros(nV * 3); me.vertices.foreach_get('normal', nrm); nrm = nrm.reshape(-1, 3)
gname = {g.index: g.name.replace(P, '') for g in B.vertex_groups}
dom = []
for v in me.vertices:
    best = max(v.groups, key=lambda g: g.weight, default=None)
    dom.append(gname[best.group] if best else 'Hips')
dom = np.array(dom)
def region(n):
    if n.startswith('Head') or n == 'Neck': return 'head' if n != 'Neck' else 'neck'
    if 'Hand' in n: return 'hand'
    if 'ForeArm' in n: return 'farm'
    if n.endswith('Arm'): return 'uarm'
    if 'Shoulder' in n or n.startswith('Spine'): return 'torso'
    if n == 'Hips': return 'pelvis'
    if 'UpLeg' in n: return 'thigh'
    if n.endswith('Leg'): return 'shin'
    return 'foot'
reg = np.array([region(n) for n in dom])
x, y, z = co[:, 0], co[:, 1], co[:, 2]
ax = np.abs(x)

# ------------------------------------------------------------------ shape: sex + face
if FEM:
    tor = np.isin(reg, ['torso', 'pelvis', 'thigh']) & (ax < 0.26)
    w = np.exp(-((z - 1.15) / 0.08) ** 2) * 0.085
    co[tor, 0] *= (1 - w[tor]); co[tor, 1] = 0.02 + (co[tor, 1] - 0.02) * (1 - w[tor] * 0.6)
    w = np.exp(-((z - 0.93) / 0.07) ** 2) * 0.07
    co[tor, 0] *= (1 + w[tor])
    fr = tor & (y < 0) & (reg == 'torso')
    b = 0.028 * np.exp(-(((ax - 0.085) / 0.052) ** 2 + ((z - 1.335) / 0.055) ** 2))
    co[fr, 1] -= b[fr]; co[fr, 2] -= b[fr] * 0.35
    nk = (reg == 'neck') | ((reg == 'torso') & (z > 1.47))
    co[nk, 0] *= 0.9
    sh = (reg == 'torso') & (z > 1.36) & (ax > 0.10)
    co[sh, 2] -= 0.012 * np.clip((ax[sh] - 0.10) / 0.08, 0, 1)
hd = (reg == 'head')
fw = np.clip((-nrm[:, 1] - 0.25) / 0.5, 0, 1) * hd
hz = z - 1.70
na = 0.022 if FEM else 0.027
nose = na * np.clip((0.022 - hz) / 0.052, 0, 1) ** 1.6 * np.clip((hz + 0.047) / 0.009, 0, 1) * np.exp(-(x / (0.011 + 0.006 * np.clip((0.0 - hz) / 0.03, 0, 1))) ** 2)
disp = (nose
        + 0.009 * np.exp(-((hz - 0.030) / 0.012) ** 2) * np.exp(-(x / 0.05) ** 4)
        - 0.012 * np.exp(-(((ax - 0.033) / 0.016) ** 2 + ((hz - 0.010) / 0.013) ** 2))
        + 0.006 * np.exp(-(((ax - 0.052) / 0.02) ** 2 + ((hz + 0.012) / 0.02) ** 2))
        + (0.005 if FEM else 0.004) * np.exp(-((x / 0.022) ** 2 + ((hz + 0.058) / 0.006) ** 2))
        + (0.005 if FEM else 0.004) * np.exp(-((x / 0.020) ** 2 + ((hz + 0.073) / 0.006) ** 2))
        + 0.010 * np.exp(-((x / 0.03) ** 2 + ((hz + 0.104) / 0.016) ** 2)))
co[:, 1] -= disp * fw
# jaw: taper lower face sides
jw = hd & (hz < -0.04)
co[jw, 0] *= 1 - 0.18 * np.clip((-0.04 - hz[jw]) / 0.08, 0, 1)
me.vertices.foreach_set('co', co.ravel()); me.update()
x, y, z = co[:, 0], co[:, 1], co[:, 2]; ax = np.abs(x)
nrm = np.zeros(nV * 3); me.vertices.foreach_get('normal', nrm); nrm = nrm.reshape(-1, 3)

# ------------------------------------------------------------------ clean seams: cut edge loops along every garment boundary
T = S.get('top'); BOT = S.get('bottom'); D = S.get('dress')
WAIST = 1.045
sleeve = {'long': 0.725, '3q': 0.60, 'short': 0.34, 'none': 0.215}
cuts = [((0, 0, z_), (0, 0, 1), None) for z_ in (0.018, 0.115, WAIST - 0.03, WAIST, WAIST + 0.012, WAIST - 0.012, 1.53, 1.60)]
cuts += [((0, 0, 0.19), (0, 0, 1), None)] if S.get('boots') else []
if BOT and BOT.get('type') == 'shorts': cuts += [((0, 0, 0.56), (0, 0, 1), None)]
for t_ in (T, D):
    if t_:
        sx = sleeve[t_.get('sleeve', 'long')]
        cuts += [((sx, 0, 0), (1, 0, 0), 'arm'), ((-sx, 0, 0), (1, 0, 0), 'arm')]
if T and T.get('neck') in ('v', 'open', 'shirtv'):
    vb = T.get('vbot', 1.30); vw = 0.085 if T['neck'] == 'open' else 0.06
    for sg in (1, -1):
        n_ = Vector((1, 0, -sg * vw / (1.50 - vb))).normalized() if sg > 0 else Vector((1, 0, vw / (1.50 - vb))).normalized()
        cuts.append(((0, 0, vb), tuple(n_), 'front'))
        if T.get('lapel'):
            cuts.append(((sg * 0.04, 0, vb - 0.02), tuple(n_), 'front'))
if T and T.get('vest'): cuts += [((0, 0, z_), (0, 0, 1), None) for z_ in (1.154, 1.186, 1.274, 1.306, 1.49)] + [((s_, 0, 0), (1, 0, 0), 'front') for s_ in (0.061, 0.089, -0.061, -0.089, 0.19, -0.19)]
if T and T.get('stripes'): cuts += [((0, 0, z_), (0, 0, 1), None) for z_ in (1.186, 1.214, 1.286, 1.314)]
if T and T.get('bib'): cuts += [((0, 0, 1.33), (0, 0, 1), None)] + [((s_, 0, 0), (1, 0, 0), 'front') for s_ in (0.11, -0.11, 0.063, 0.107, -0.063, -0.107)]
bm = bmesh.new(); bm.from_mesh(me)
dl = bm.verts.layers.deform.verify()
for (pt, no, scope) in cuts:
    geom = []
    for f in bm.faces:
        c = f.calc_center_median()
        if scope == 'arm' and abs(c.x) < 0.15: continue
        if scope == 'front' and (abs(c.x) > 0.24 or c.z < 0.95 or c.z > 1.56): continue
        if scope is None and abs(c.x) > 0.62: continue
        geom.append(f)
    edges = list({e for f in geom for e in f.edges}); verts = list({v for f in geom for v in f.verts})
    bmesh.ops.bisect_plane(bm, geom=edges + geom + verts, dist=0.0015, plane_co=pt, plane_no=no)
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
bm.to_mesh(me); bm.free(); me.update()
nV = len(me.vertices); co = getco(me)
nrm = np.zeros(nV * 3); me.vertices.foreach_get('normal', nrm); nrm = nrm.reshape(-1, 3)
dom = []
for v in me.vertices:
    best = max(v.groups, key=lambda g: g.weight, default=None)
    dom.append(gname[best.group] if best else 'Hips')
reg = np.array([region(n) for n in dom])
nF = len(me.polygons)
fc_ = np.zeros(nF * 3); me.polygons.foreach_get('center', fc_); fc_ = fc_.reshape(-1, 3)
# face region = region of its vertex with the strongest single weight
freg = np.array([reg[max(p.vertices, key=lambda vi: max((g.weight for g in me.vertices[vi].groups), default=0))] for p in me.polygons])
x, y, z = fc_[:, 0], fc_[:, 1], fc_[:, 2]; ax = np.abs(x); reg_v = reg; reg = freg
hz = z - 1.70

# ------------------------------------------------------------------ clothing colours + thickness (per face)
SKIN = lin(S['skin'])
col = np.tile(SKIN, (nF, 1)); thick = np.zeros(nF); accent = np.zeros(nF, bool)
def paint(mask, c, t):
    col[mask] = lin(c) if isinstance(c, str) else c; thick[mask] = np.maximum(thick[mask], t) if t >= 0 else 0
# face: brows + soft socket shading + lips (subtle, no drawn eyes)
fhd = (reg == 'head') & (y < -0.06)
hc = lin(S['hair']['c']) if S.get('hair') and S['hair']['style'] != 'none' else lin('#2A2120')
mixc = lambda a_, b_, t_: [a_[i] * (1 - t_) + b_[i] * t_ for i in range(3)] + [1]
brow = fhd & (np.abs(hz - 0.031) < 0.0075) & (ax > 0.012) & (ax < 0.058)
col[brow] = mixc(SKIN, hc, 0.45)
sock = fhd & (((ax - 0.033) / 0.02) ** 2 + ((hz - 0.010) / 0.012) ** 2 < 1)
col[sock] = [c_ * 0.93 for c_ in SKIN[:3]] + [1]
lips = fhd & (ax < 0.024) & (np.abs(hz + 0.064) < 0.0075)
col[lips] = mixc(SKIN, lin('#9C4F4A'), 0.35)
legs = np.isin(reg, ['pelvis', 'thigh', 'shin'])
if BOT:
    hem = {'trousers': 0.115, 'shorts': 0.56, 'wide': 0.115}[BOT.get('type', 'trousers')]
    if S.get('boots') and hem < 0.19: hem = 0.19
    paint((legs | (reg == 'foot')) & (z < WAIST) & (z > hem), BOT['c'], 0.007 if BOT.get('type') != 'wide' else 0.012)
    if BOT.get('belt'): paint(legs & (z < WAIST + 0.012) & (z > WAIST - 0.012), BOT['belt'], 0.009)
torso = np.isin(reg, ['torso', 'pelvis']) & (ax < 0.30)
if D:
    c = D['c']; arms = np.isin(reg, ['uarm', 'farm', 'hand', 'torso'])
    paint(torso & (z > WAIST - 0.03), c, 0.005)
    paint(arms & (ax < sleeve[D.get('sleeve', 'short')]) & (ax > 0.15), c, 0.005)
    paint(legs & (z > D['hem'] + 0.02) & (z < WAIST), c, 0.004)   # thighs under the skirt read as fabric if a stride pokes through
if T:
    c = T['c']; t = T.get('t', 0.008)
    paint(torso & (z > (WAIST - 0.03 if not T.get('tuck') else WAIST)), c, t)
    arms = np.isin(reg, ['uarm', 'farm', 'hand', 'torso'])
    paint(arms & (ax < sleeve[T.get('sleeve', 'long')]) & (ax > 0.15), c, t)
    if T.get('sleeve') == 'none' or (D and D.get('sleeve') == 'none'):
        paint((reg == 'torso') & (ax > 0.15) & (z > 1.40), SKIN, -1)
    if T.get('tails') and T.get('gap', 22) == 0:
        paint(legs & (z > T['tails'] + 0.02) & (z < WAIST), c, 0.004)
    nk = T.get('neck', 'crew')
    if nk in ('turtle', 'collar', 'hood'):
        paint((reg == 'neck') & (z < (1.60 if nk == 'turtle' else 1.53)), c if nk != 'collar' else T.get('inner', c), t * 0.7)
    if nk in ('v', 'open', 'shirtv'):
        vb = T.get('vbot', 1.30); vw = 0.085 if nk == 'open' else 0.06
        wv = np.clip((z - vb) / (1.50 - vb), 0, 1) * vw
        vm = (reg == 'torso') & (y < 0.0) & (ax < wv) & (z > vb)
        inner = T.get('inner')
        if inner: col[vm] = lin(inner); thick[vm] = 0.004
        else: col[vm] = SKIN; thick[vm] = 0
        if T.get('tie'):
            tm = vm & (ax < 0.016 + 0.008 * np.clip((1.47 - z) / 0.15, 0, 1)) & (z < 1.475)
            col[tm] = lin(T['tie']); thick[tm] = 0.007
        if T.get('lapel'):
            lm = (reg == 'torso') & (y < 0) & (ax >= wv) & (ax < wv + 0.04) & (z > vb - 0.02) & (z < 1.49)
            col[lm] = [v_ * 0.88 for v_ in lin(c)[:3]] + [1]; thick[lm] = t + 0.004
        if inner: paint((reg == 'neck') & (z < 1.53), inner, 0.004)
    if T.get('vest'):
        V = T['vest']; vm = np.isin(reg, ['torso', 'pelvis']) & (z > WAIST - 0.03) & (z < 1.49) & (ax < 0.19)
        paint(vm, V['c'], t + 0.004)
        st = vm & ((np.abs(z - 1.17) < 0.016) | (np.abs(z - 1.29) < 0.016) | ((z > 1.29) & (np.abs(ax - 0.075) < 0.014)))
        col[st] = lin('#C9CDD2'); accent[st] = True
    if T.get('bib'):
        bm_ = (reg == 'torso') & (y < 0) & (z < 1.33) & (ax < 0.11)
        sm = (reg == 'torso') & (z >= 1.33) & (np.abs(ax - 0.085) < 0.022)
        paint(bm_ | sm, BOT['c'], t + 0.004)
    if T.get('stripes'):
        st = (reg == 'torso') & ((np.abs(z - 1.20) < 0.014) | (np.abs(z - 1.30) < 0.014))
        col[st] = lin('#C9CDD2'); accent[st] = True
    if T.get('lanyard'):
        lx = 0.012 + (z - 1.30) / 0.18 * 0.055
        lm = (reg == 'torso') & (y < 0) & (z > 1.30) & (z < 1.49) & (np.abs(ax - lx) < 0.007)
        col[lm] = lin(T['lanyard'])
    if T.get('buttons'):
        bm_ = (reg == 'torso') & (y < 0) & (ax < 0.012) & (np.abs(((z - 1.08) % 0.075) - 0.0375) < 0.008) & (z < 1.36) & (z > 1.06)
        col[bm_] = lin(T['buttons']); accent[bm_] = True
SH = S.get('shoes', '#1C1C1E')
feet = (reg == 'foot') | ((reg == 'shin') & (z < 0.2))
top_ = 0.19 if S.get('boots') else 0.115
paint(feet & (z < top_), SH, 0.006)
paint(feet & (z < 0.018), '#141414' if SH != '#141414' else '#2A2A2A', 0.007)
accent[feet & (z < top_)] = True
# majority filter: a face whose colour differs from 2+ of its edge neighbours takes their colour (kills stray islands)
ek = {}
for p_ in me.polygons:
    for e_ in p_.edge_keys: ek.setdefault(e_, []).append(p_.index)
nb = [[] for _ in range(nF)]
for fs in ek.values():
    if len(fs) == 2: nb[fs[0]].append(fs[1]); nb[fs[1]].append(fs[0])
for _ in range(2):
    key = [tuple(np.round(c_, 4)) for c_ in col]
    for i in range(nF):
        ks = [key[j] for j in nb[i]]
        if len(ks) >= 3:
            for k_ in set(ks):
                if k_ != key[i] and ks.count(k_) >= 2:
                    j = nb[i][ks.index(k_)]; col[i] = col[j]; thick[i] = thick[j]; accent[i] = accent[j]; break
# inflate: vertex offset = max thickness of its faces
vth = np.zeros(nV)
for p in me.polygons:
    t_ = thick[p.index]
    for vi in p.vertices:
        if t_ > vth[vi]: vth[vi] = t_
co = co + nrm * vth[:, None]
me.vertices.foreach_set('co', co.ravel()); me.update()
reg = reg_v; x, y, z = co[:, 0], co[:, 1], co[:, 2]; ax = np.abs(x); hz = z - 1.70; hd = (reg == 'head')

# ------------------------------------------------------------------ geometry helpers
XF = None
def section(zz, regs=('torso', 'pelvis', 'thigh'), xmax=0.30, tol=0.012):
    m = (np.abs(co[:, 2] - zz) < tol) & np.isin(reg, regs) & (np.abs(co[:, 0]) < xmax)
    s = co[m]
    if len(s) < 6: return None
    mn, mx = s.min(0), s.max(0); return ((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mx[0] - mn[0]) / 2, (mx[1] - mn[1]) / 2)

parts = []  # (bmesh-built object, material index, colour)
def new_obj(name, verts, faces, color, weights, mat=0):
    if XF is not None: verts = [tuple(XF @ Vector(v_)) for v_ in verts]
    m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces); m.update()
    o = bpy.data.objects.new(name, m); sc.collection.objects.link(o)
    for bn in set(b for w in weights for b in w):
        o.vertex_groups.new(name=P + bn)
    for i, w in enumerate(weights):
        tot = sum(w.values())
        for bn, ww in w.items(): o.vertex_groups[P + bn].add([i], ww / tot, 'REPLACE')
    for p in m.polygons: p.use_smooth = True
    parts.append((o, mat, lin(color) if isinstance(color, str) else color)); return o

def loft(rings, segs, gap=0.0):
    """rings: list of (z, cx, cy, rx, ry). gap: front opening half-angle (rad) centred on -Y."""
    verts, faces = [], []
    a0 = -math.pi / 2 + gap; a1 = -math.pi / 2 + 2 * math.pi - gap
    closed = gap == 0
    n = segs if closed else segs + 1
    for (zz, cx, cy, rx, ry) in rings:
        for i in range(n):
            a = a0 + (a1 - a0) * i / segs
            verts.append((cx + rx * math.cos(a), cy + ry * math.sin(a), zz))
    for r in range(len(rings) - 1):
        for i in range(segs):
            j = (i + 1) % n if closed else i + 1
            faces.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
    return verts, faces

def tube_part(name, ztop, zbot, color, flare=0.02, gap=0.0, legw=0.6, top_bone='Hips', segs=36, nr=8, pad=0.010):
    rings = []; last = None
    for k in range(nr + 1):
        t = k / nr; zz = ztop + (zbot - ztop) * t
        s = section(zz) or last
        cx, cy, rx, ry = s
        if last: rx = max(rx, last[2]); ry = max(ry, last[3])
        last = (cx, cy, rx, ry)
        rings.append((zz, cx, cy + 0.006 * t, rx + pad + flare * t ** 1.3, ry + pad + flare * 0.7 * t ** 1.3))
    v, f = loft(rings, segs, gap)
    W = []
    for (vx, vy, vz) in v:
        t = (ztop - vz) / (ztop - zbot); lw = legw * t ** 0.6
        sl = min(1, max(0, 0.5 + vx / 0.07))
        W.append({top_bone: max(1 - lw, 1e-3), 'LeftUpLeg': lw * sl + 1e-4, 'RightUpLeg': lw * (1 - sl) + 1e-4})
    return new_obj(name, v, f, color, W)

def box_part(name, c, size, color, bone, mat=1, rot=None, bevel=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:] + bm.verts[:], offset=bevel, segments=2, affect='EDGES')
    if rot: bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(c))
    v = [tuple(vv.co) for vv in bm.verts]; f = [[vv.index for vv in ff.verts] for ff in bm.faces]; bm.free()
    W = bone if isinstance(bone, list) else [bone] * len(v)
    if isinstance(bone, dict): W = [bone] * len(v)
    elif isinstance(bone, str): W = [{bone: 1.0}] * len(v)
    return new_obj(name, v, f, color, W, mat)

def cyl_part(name, p0, p1, r, color, bone, mat=1, segs=16, r1=None):
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; L = d.length
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r1 or r, depth=L)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=q.to_matrix()); bmesh.ops.translate(bm, verts=bm.verts, vec=(p0 + p1) / 2)
    v = [tuple(vv.co) for vv in bm.verts]; f = [[vv.index for vv in ff.verts] for ff in bm.faces]; bm.free()
    return new_obj(name, v, f, color, [bone if isinstance(bone, dict) else {bone: 1}] * len(v), mat)

def sphere_part(name, c, r, color, bone, mat=0, scale=(1, 1, 1), seg=16, ring=10, zcut=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=r)
    if zcut is not None:
        bmesh.ops.delete(bm, geom=[vv for vv in bm.verts if vv.co.z < zcut * r - 1e-6], context='VERTS')
    for vv in bm.verts: vv.co = Vector((vv.co.x * scale[0], vv.co.y * scale[1], vv.co.z * scale[2])) + Vector(c)
    v = [tuple(vv.co) for vv in bm.verts]; f = [[vv.index for vv in ff.verts] for ff in bm.faces]; bm.free()
    return new_obj(name, v, f, color, [bone if isinstance(bone, dict) else {bone: 1}] * len(v), mat)

def tube_path(name, pts, r, color, bones, mat=1, segs=8):
    pts = [Vector(p) for p in pts]; verts, faces, W = [], [], []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        u = d.orthogonal().normalized(); w = d.cross(u)
        for k in range(segs):
            a = 2 * math.pi * k / segs; verts.append(tuple(p + (u * math.cos(a) + w * math.sin(a)) * r)); W.append(bones[i])
    for i in range(len(pts) - 1):
        for k in range(segs):
            faces.append((i * segs + k, i * segs + (k + 1) % segs, (i + 1) * segs + (k + 1) % segs, (i + 1) * segs + k))
    return new_obj(name, verts, faces, color, W, mat)

def front_y(zz):
    s = co[(np.abs(co[:, 2] - zz) < 0.01) & (reg == 'torso') & (np.abs(co[:, 0]) < 0.08)]
    return float(s[:, 1].min()) if len(s) else -0.12
def back_y(zz):
    s = co[(np.abs(co[:, 2] - zz) < 0.01) & (reg == 'torso') & (np.abs(co[:, 0]) < 0.08)]
    return float(s[:, 1].max()) if len(s) else 0.12

# ------------------------------------------------------------------ hair / headwear (shells over the scalp)
def scalp_shell(name, mask, inflate_fn, color, weights_fn, solid=0):
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    keep = set(i for i in np.nonzero(mask)[0])
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(v.index in keep for v in f.verts)], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.normal_update()
    for v in bm.verts: v.co = v.co + v.normal * inflate_fn(v.co)
    if solid:
        g = bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=solid)
    v = [tuple(vv.co) for vv in bm.verts]; f = [[vv.index for vv in ff.verts] for ff in bm.faces]; bm.free()
    W = [weights_fn(Vector(p)) for p in v]
    o = new_obj(name, v, f, color, W)
    sm = o.modifiers.new('s', 'SMOOTH'); sm.factor = 0.6; sm.iterations = 4
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s')
    return o

H = S.get('hair')
head_w = lambda p: {'Head': 1.0}
if H and H['style'] != 'none':
    st = H['style']
    front = (y < -0.04)
    if st in ('short', 'buzz', 'grey_short'):
        m = hd & (((front) & (hz > 0.062)) | ((~front) & (ax > 0.05) & (hz > 0.005)) | ((y > 0.02) & (hz > -0.07)) | ((~front) & (ax <= 0.05) & (hz > 0.02)))
        amt = 0.004 if st == 'buzz' else 0.009
        scalp_shell('hair', m, lambda p: amt + 0.012 * max(0, p.z - 1.74) / 0.07 * (st != 'buzz'), H['c'], head_w)
    else:
        m = hd & (((front) & (hz > 0.055)) | ((~front) & (hz > -0.05)) | ((y > 0.03) & (hz > -0.10)))
        def inf(p):
            base = 0.010 + 0.010 * max(0, p.z - 1.74) / 0.07
            if st in ('bob', 'long'): base += 0.012 * max(0, 1.66 - p.z) / 0.08
            return base
        def hw(p):
            if p.z > 1.62: return {'Head': 1}
            t = min(1, (1.62 - p.z) / 0.06); return {'Head': 1 - 0.5 * t, 'Neck': 0.5 * t}
        scalp_shell('hair', m, inf, H['c'], hw)
        if st == 'bun': sphere_part('bun', (0, 0.105, 1.755), 0.045, H['c'], 'Head', scale=(1, 0.9, 0.95))
        if st == 'long':
            by = back_y(1.42)
            rings = [(1.62, 0, 0.055, 0.085, 0.05), (1.55, 0, by - 0.02, 0.10, 0.03), (1.46, 0, by + 0.005, 0.12, 0.022), (1.36, 0, by + 0.006, 0.115, 0.018)]
            verts, faces = [], []; n = 13
            for (zz, cx, cy, rx, ry) in rings:
                for i in range(n):
                    a = math.pi * i / (n - 1); verts.append((rx * -math.cos(a), cy + ry * math.sin(a) * 0.6, zz))
            for r in range(len(rings) - 1):
                for i in range(n - 1): faces.append((r * n + i, r * n + i + 1, (r + 1) * n + i + 1, (r + 1) * n + i))
            W = [({'Head': 1} if v[2] > 1.58 else {'Neck': 0.6, 'Head': 0.4} if v[2] > 1.50 else {'Spine2': 0.7, 'Neck': 0.3}) for v in verts]
            o = new_obj('hairlong', verts, faces, H['c'], W)
            sol = o.modifiers.new('so', 'SOLIDIFY'); sol.thickness = 0.02; sol.offset = 0
            bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='so')
HW = S.get('headwear')
if HW == 'hijab':
    face = (y < -0.03) & ((x / 0.062) ** 2 + ((hz + 0.025) / 0.082) ** 2 < 1)
    m = (hd | (reg == 'neck') | ((reg == 'torso') & (z > 1.47) & (ax < 0.15))) & ~face
    def hwt(p):
        if p.z > 1.60: return {'Head': 1}
        if p.z > 1.52: return {'Head': 0.4, 'Neck': 0.6}
        return {'Neck': 0.4, 'Spine2': 0.6}
    scalp_shell('hijab', m, lambda p: 0.013 + 0.01 * max(0, p.z - 1.74) / 0.07, S['hijab'], hwt, solid=0)
    s = section(1.47, regs=('torso',), xmax=0.2) or (0, 0.02, 0.14, 0.10)
    rings = [(1.50, s[0], s[1], s[2] * 0.75, s[3] * 0.95), (1.44, s[0], s[1] + 0.005, s[2] * 1.05 + 0.02, s[3] + 0.03), (1.38, s[0], s[1] + 0.01, s[2] * 1.1 + 0.035, s[3] + 0.04)]
    v, f = loft(rings, 32)
    new_obj('hijabdrape', v, f, S['hijab'], [{'Spine2': 0.8, 'Neck': 0.2}] * len(v))
if HW == 'hardhat':
    sphere_part('hat', (0, -0.005, 1.725), 0.128, S.get('hatc', '#F2C200'), 'Head', mat=1, scale=(0.98, 1.08, 0.88), seg=24, ring=12, zcut=0.0)
    rings = [(1.728, 0, -0.012, 0.135, 0.150), (1.722, 0, -0.025, 0.155, 0.19)]
    v, f = loft(rings, 32); new_obj('brim', v, f, S.get('hatc', '#F2C200'), [{'Head': 1}] * len(v), 1)

# ------------------------------------------------------------------ tubes: skirts, coat tails, collars
if D:
    tube_part('skirt', WAIST - 0.02, D['hem'], D['c'], flare=D.get('flare', 0.05) + 0.02, legw=0.88, pad=0.018)
if T and T.get('tails'):
    tube_part('tails', WAIST + 0.04, T['tails'], T['c'], flare=0.012 if T['tails'] > 0.7 else 0.05, gap=math.radians(T.get('gap', 22)), legw=0.88 if T['tails'] < 0.7 else 0.3, pad=0.018 if T['tails'] < 0.7 else 0.011)
if T and T.get('collar'):
    s = section(1.505, regs=('neck', 'torso'), xmax=0.09, tol=0.01) or (0, 0.03, 0.055, 0.055)
    rings = [(1.49, s[0], s[1], s[2] + 0.012, s[3] + 0.012), (1.535, s[0], s[1] + 0.004, s[2] + 0.006, s[3] + 0.006)]
    v, f = loft(rings, 28, gap=math.radians(14))
    new_obj('collar', v, f, T['collar'], [{'Neck': 0.5, 'Spine2': 0.5}] * len(v))
if T and T.get('neck') == 'hood':
    by = back_y(1.47)
    sphere_part('hood', (0, by + 0.02, 1.49), 0.06, T['c'], {'Spine2': 0.7, 'Neck': 0.3}, scale=(2.2, 1.0, 0.9))
if S.get('scarf'):
    s = section(1.51, regs=('neck', 'torso'), xmax=0.09, tol=0.01) or (0, 0.03, 0.055, 0.055)
    bm = bmesh.new(); bmesh.ops.create_circle(bm, segments=24, radius=1.0)
    pts = [Vector((s[0] + (s[2] + 0.025) * math.cos(2 * math.pi * k / 20), s[1] + (s[3] + 0.025) * math.sin(2 * math.pi * k / 20), 1.50)) for k in range(21)]
    bm.free()
    tube_path('scarf', pts, 0.024, S['scarf'], [{'Neck': 0.5, 'Spine2': 0.5}] * 21, mat=0, segs=10)
    fy = front_y(1.36)
    box_part('scarftail', (0.035, fy - 0.022, 1.34), (0.07, 0.016, 0.24), S['scarf'], {'Spine2': 1.0}, mat=0, bevel=0.006)

# ------------------------------------------------------------------ accessories
XF = None  # rest-from-posed transform for items authored in the Idle pose (bags hang straight down)
def held(side, kind):
    global XF
    sd = 'Left' if side == 'L' else 'Right'
    idle = bpy.data.actions['Idle']; R.animation_data.action = idle
    if hasattr(R.animation_data, 'action_slot') and idle.slots: R.animation_data.action_slot = idle.slots[0]
    sc.frame_set(0); bpy.context.view_layer.update()
    fa, hb = R.pose.bones[P + sd + 'ForeArm'], R.pose.bones[P + sd + 'Hand']
    Mpose = fa.matrix @ (fa.bone.matrix_local.inverted() @ hb.bone.matrix_local)   # hand pose with wrist locked to forearm
    XF = hb.bone.matrix_local @ Mpose.inverted()
    g = Mpose @ Vector((0, 0.09, 0))  # grip point in the palm, posed space
    dn = lambda d: g + Vector((0, 0, -d)); B_ = sd + 'Hand'
    if kind == 'briefcase':
        box_part('brief', dn(0.18), (0.09, 0.42, 0.30), '#3B2A20', B_, bevel=0.012); box_part('briefh', dn(0.015), (0.02, 0.12, 0.03), '#2A1E17', B_)
    elif kind == 'tote':
        box_part('tote', dn(0.22), (0.12, 0.36, 0.30), '#B98A55', B_, bevel=0.015)
        cyl_part('toteh1', g, dn(0.07) + Vector((0, -0.09, 0)), 0.007, '#8C6238', B_); cyl_part('toteh2', g, dn(0.07) + Vector((0, 0.09, 0)), 0.007, '#8C6238', B_)
    elif kind == 'bags':
        box_part('bag1', dn(0.22) + Vector((0.0, -0.07, 0)), (0.11, 0.26, 0.34), '#F1EEE8', B_, bevel=0.006)
        box_part('bag2', dn(0.20) + Vector((0.01, 0.11, 0)), (0.10, 0.22, 0.30), '#B58B5C', B_, bevel=0.006)
        cyl_part('bagh', dn(0.0) + Vector((0, -0.05, 0)), dn(0.0) + Vector((0, 0.06, 0)), 0.006, '#2A2A2A', B_)
    elif kind == 'handbag':
        box_part('hbag', dn(0.14), (0.10, 0.28, 0.20), '#1E1B1B', B_, bevel=0.02); cyl_part('hbagh', dn(0.0) + Vector((0, -0.06, 0)), dn(0.0) + Vector((0, 0.06, 0)), 0.007, '#1E1B1B', B_)
    elif kind == 'clipboard':
        box_part('clip', dn(0.10) + Vector((0, -0.02, 0)), (0.012, 0.23, 0.32), '#5A3E2B', B_)
        box_part('paper', dn(0.10) + Vector((0.008, -0.02, 0)), (0.004, 0.21, 0.29), '#F4F4F2', B_)
    elif kind == 'toolbox':
        box_part('tbox', dn(0.15), (0.18, 0.42, 0.24), '#B3261E', B_, bevel=0.01); box_part('tboxh', dn(0.015), (0.025, 0.18, 0.03), '#1E1E1E', B_)
    elif kind == 'clutch':
        box_part('clutch', dn(0.03), (0.045, 0.22, 0.10), '#B48B4E', B_, bevel=0.01)
    XF = None
    R.animation_data.action = None
for side, kind in S.get('hold', []): held(side, kind)
A = S.get('acc', [])
if 'backpack' in A:
    by = back_y(1.30)
    box_part('pack', (0, by + 0.075, 1.27), (0.30, 0.15, 0.42), S.get('packc', '#2B2D31'), {'Spine2': 0.6, 'Spine1': 0.4}, bevel=0.035)
def strap(side_x, zs, bones):
    pts = [(side_x, front_y(z_) - 0.006, z_) for z_ in zs] + [(side_x * 0.9, 0.04, 1.50)] + [(side_x, back_y(z_) + 0.006, z_) for z_ in reversed(zs)]
    tube_path('strap%s' % side_x, pts, 0.008, '#1E1F22', [{'Spine2': 1}] * len(pts), mat=1, segs=6)
if 'backpack' in A or 'tube' in A:
    for sx in ((0.085, -0.085) if 'backpack' in A else (0.085,)): strap(sx, [1.24, 1.32, 1.42, 1.47], None)
if 'tube' in A:
    by = back_y(1.30)
    cyl_part('tube', (-0.20, by + 0.05, 1.02), (0.22, by + 0.05, 1.56), 0.045, '#1E1F22', {'Spine2': 0.6, 'Spine1': 0.4}, segs=18)
if 'card' in A:
    fy = front_y(1.29)
    box_part('card', (0, fy - 0.008, 1.285), (0.055, 0.006, 0.085), '#F2F2F2', {'Spine2': 0.5, 'Spine1': 0.5})
if 'crossbag' in A:
    pts = [(0.16, front_y(1.06) - 0.03, 1.08), (0.08, front_y(1.20) - 0.008, 1.20), (-0.02, front_y(1.32) - 0.008, 1.32), (-0.085, front_y(1.44) - 0.004, 1.46), (-0.09, 0.04, 1.50), (-0.08, back_y(1.42) + 0.006, 1.42), (0.02, back_y(1.30) + 0.006, 1.30), (0.12, back_y(1.15) + 0.008, 1.15), (0.17, 0.02, 1.07)]
    tube_path('xstrap', pts, 0.007, S.get('bagc', '#8C6238'), [{'Spine2': 0.6, 'Spine1': 0.4}] * 4 + [{'Spine2': 1}] * 3 + [{'Spine1': 0.5, 'Hips': 0.5}] * 2, mat=1, segs=6)
    s = section(1.02) ; box_part('xbag', (0.17, -0.02, 1.02), (0.06, 0.20, 0.15), S.get('bagc', '#B98A55'), {'Hips': 1.0}, bevel=0.012)
if 'stetho' in A:
    fy = front_y(1.34); fy2 = front_y(1.44)
    pts = [(-0.07, fy - 0.01, 1.30), (-0.075, fy2 - 0.01, 1.44), (-0.06, 0.0, 1.515), (0, 0.065, 1.53), (0.06, 0.0, 1.515), (0.075, fy2 - 0.01, 1.44), (0.06, fy - 0.01, 1.32)]
    tube_path('steth', pts, 0.0055, '#26292D', [{'Spine2': 1}, {'Spine2': 1}, {'Neck': 0.4, 'Spine2': 0.6}, {'Neck': 0.5, 'Spine2': 0.5}, {'Neck': 0.4, 'Spine2': 0.6}, {'Spine2': 1}, {'Spine2': 1}])
    cyl_part('stethd', (0.06, fy - 0.006, 1.31), (0.06, fy - 0.02, 1.31), 0.018, '#B8BCC2', {'Spine2': 1}, segs=16)

# ------------------------------------------------------------------ join + materials
def set_corner_colors(o, rgba_per_vertex):
    m = o.data
    if 'Col' not in m.color_attributes: m.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    ca = m.color_attributes['Col']; li = np.zeros(len(m.loops), int); m.loops.foreach_get('vertex_index', li)
    ca.data.foreach_set('color', np.asarray(rgba_per_vertex)[li].ravel())
ca_ = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
lp = np.zeros(nF, int); me.polygons.foreach_get('loop_total', lp)
ca_.data.foreach_set('color', np.repeat(np.asarray(col), lp, axis=0).ravel())
# body material index per face: accent if all verts accent
B.data.materials.clear()
def mk_mat(name, rough, metal):
    mt = bpy.data.materials.new(name); mt.use_nodes = True; nt = mt.node_tree
    bsdf = nt.nodes['Principled BSDF']; ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'
    nt.links.new(ca.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rough; bsdf.inputs['Metallic'].default_value = metal
    mt.use_backface_culling = False; return mt
M0 = mk_mat('Cloth', 0.72, 0.0); M1 = mk_mat('Accent', 0.38, 0.05)
for o in [B] + [p[0] for p in parts]:
    o.data.materials.clear(); o.data.materials.append(M0); o.data.materials.append(M1)
fi = np.zeros(len(me.polygons) * 0, int)
me.polygons.foreach_set('material_index', accent.astype(int))
for o, mi, c in parts:
    set_corner_colors(o, [c] * len(o.data.vertices))
    o.data.polygons.foreach_set('material_index', np.full(len(o.data.polygons), mi))
    o.parent = R; am = o.modifiers.new('Armature', 'ARMATURE'); am.object = R
bpy.ops.object.select_all(action='DESELECT')
for o, _, _ in parts: o.select_set(True)
B.select_set(True); bpy.context.view_layer.objects.active = B
if parts: bpy.ops.object.join()
B.name = CID
tris = sum(len(p.vertices) - 2 for p in B.data.polygons)

# ------------------------------------------------------------------ clips
CL = S['clips']; L = lambda n: R.pose.bones[P + n]
def lean_spine(act, deg):
    q = Quaternion((1, 0, 0), math.radians(deg))
    for bn, k in (('Spine2', 0.6), ('Spine1', 0.4)):
        fc = [f for f in fcurves(act) if f.data_path == f'pose.bones["{P}{bn}"].rotation_quaternion']
        fc.sort(key=lambda f: f.array_index)
        qq = Quaternion((1, 0, 0), math.radians(deg * k))
        for i in range(len(fc[0].keyframe_points)):
            cur = Quaternion([fc[j].keyframe_points[i].co[1] for j in range(4)]); new = cur @ qq
            for j in range(4): fc[j].keyframe_points[i].co[1] = new[j]
def fcurves(act):
    if hasattr(act, 'fcurves') and len(act.fcurves): return list(act.fcurves)
    out = []
    for layer in act.layers:
        for strip in layer.strips:
            for cb in strip.channelbags: out += list(cb.fcurves)
    return out
def assign(act):
    R.animation_data.action = act
    if hasattr(R.animation_data, 'action_slot') and act.slots: R.animation_data.action_slot = act.slots[0]
def empty(name, loc, rot=None):
    e = bpy.data.objects.new(name, None); sc.collection.objects.link(e); e.location = loc
    if rot is not None: e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = rot
    return e
def bake(act, bones, f0, f1):
    bpy.ops.object.select_all(action='DESELECT'); R.select_set(True); bpy.context.view_layer.objects.active = R
    bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.select_all(action='DESELECT')
    for bn in bones:
        pb = R.pose.bones[P + bn]
        if hasattr(pb, 'select'): pb.select = True
        else: R.data.bones[P + bn].select = True
    bpy.ops.nla.bake(frame_start=f0, frame_end=f1, only_selected=True, visual_keying=True, clear_constraints=True, use_current_action=True, bake_types={'POSE'})
    bpy.ops.object.mode_set(mode='OBJECT')
def curl(sides, ang=55):
    """constant finger curl added on top of the current action keys"""
    for sd in sides:
        for fn in ('Index', 'Middle', 'Ring', 'Pinky'):
            for k in (1, 2, 3):
                pb = L(f'{sd}Hand{fn}{k}'); pb.rotation_mode = 'QUATERNION'
                q = Quaternion((1, 0, 0), math.radians(ang * (0.8 if k == 1 else 1)))
                act = R.animation_data.action
                fc = sorted([f for f in fcurves(act) if f.data_path == f'pose.bones["{pb.name}"].rotation_quaternion'], key=lambda f: f.array_index)
                if not fc: continue
                for i in range(len(fc[0].keyframe_points)):
                    cur = Quaternion([fc[j].keyframe_points[i].co[1] for j in range(4)]); new = cur @ q
                    for j in range(4): fc[j].keyframe_points[i].co[1] = new[j]
                for f in fc: f.update()
def pick_pole(ik, mid, want):
    want = Vector(want).normalized(); best = None
    for ang in range(-180, 180, 30):
        ik.pole_angle = math.radians(ang); bpy.context.view_layer.update()
        pb = L(mid); j = R.matrix_world @ pb.head; a = R.matrix_world @ pb.parent.head; t = R.matrix_world @ pb.tail
        for c in pb.children: t = R.matrix_world @ c.head
        line = (t - a); u = (j - a) - line.normalized() * (j - a).dot(line.normalized())
        sc_ = u.normalized().dot(want) if u.length > 1e-4 else -2
        if best is None or sc_ > best[0]: best = (sc_, ang)
    ik.pole_angle = math.radians(best[1]); bpy.context.view_layer.update()
SCL = S['h'] / 1.80
ARM_BONES = ['LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand']
def make_push(prop):
    g = PROPS[prop]['grip']; hx, hy, hz_ = g['x'] / SCL, g['y'] / SCL, None
    act = bpy.data.actions['Walking'].copy(); act.name = 'Pushing'; assign(act)
    lean_spine(act, 9)
    sh = R.data.bones[P + 'LeftArm'].head_local; arm_len = (R.data.bones[P + 'LeftForeArm'].head_local - sh).length + (R.data.bones[P + 'LeftHand'].head_local - R.data.bones[P + 'LeftForeArm'].head_local).length
    shz = sh.z - 0.03; shy = sh.y - 0.07
    reach = 0.90 * arm_len
    dz = shz - (hy + 0.03); dx = abs(sh.x - hx)
    fwd = math.sqrt(max(reach ** 2 - dz ** 2 - dx ** 2, 0.04)) - shy
    fwd = max(fwd, 0.26)
    for sd, sg in (('Left', 1), ('Right', -1)):
        rest = R.data.bones[P + sd + 'Hand'].matrix_local.to_3x3()
        q = (Matrix.Rotation(math.radians(12), 3, 'X') @ Matrix.Rotation(math.radians(-90 * sg), 3, 'Z') @ rest).to_quaternion()
        tgt = empty(sd + 'tgt', (sg * hx, -(fwd - 0.06), hy + 0.035), q)
        pole = empty(sd + 'pole', (sg * (hx + 0.35), 0.45, 1.05))
        ik = L(sd + 'ForeArm').constraints.new('IK'); ik.target = tgt; ik.pole_target = pole; ik.chain_count = 2
        sc.frame_set(0); pick_pole(ik, sd + 'ForeArm', (sg * 0.6, 1.0, -0.5))
        cr = L(sd + 'Hand').constraints.new('COPY_ROTATION'); cr.target = tgt
    bake(act, ARM_BONES, 0, 24)
    curl(['Left', 'Right'], 62)
    return fwd * SCL  # grip distance in front of the pelvis, metres (scaled)
def make_sit():
    act = bpy.data.actions['Idle'].copy(); act.name = 'Sitting_Idle'; assign(act)
    seat = PROPS['prop_wheelchair']['seat'] / SCL; arm_h = PROPS['prop_wheelchair']['armrest'] / SCL
    up = R.data.bones[P + 'LeftUpLeg'].head_local; hips = R.data.bones[P + 'Hips'].head_local
    target_hips_z = seat + 0.085 + (hips.z - up.z)
    fc = sorted([f for f in fcurves(act) if f.data_path == f'pose.bones["{P}Hips"].location'], key=lambda f: f.array_index)
    rest = R.data.bones[P + 'Hips'].matrix_local.to_3x3()
    for i in range(len(fc[0].keyframe_points)):
        loc = Vector([fc[j].keyframe_points[i].co[1] for j in range(3)])
        arm_space = rest @ loc
        arm_space.x *= 0.3; arm_space.y = 0; arm_space.z = target_hips_z - hips.z
        nl = rest.inverted() @ arm_space
        for j in range(3): fc[j].keyframe_points[i].co[1] = nl[j]
    for f in fc: f.update()
    hip_j = seat + 0.085
    for sd, sg in (('Left', 1), ('Right', -1)):
        ft = empty(sd + 'ft', (sg * 0.11, -0.42, 0.062 / SCL + 0.10))
        fp = empty(sd + 'fp', (sg * 0.12, -1.0, hip_j + 0.1))
        ik = L(sd + 'Leg').constraints.new('IK'); ik.target = ft; ik.pole_target = fp; ik.chain_count = 2
        sc.frame_set(0); pick_pole(ik, sd + 'Leg', (0, -1.0, 0.25))
        rest = R.data.bones[P + sd + 'Hand'].matrix_local.to_3x3()
        q = (Matrix.Rotation(math.radians(8), 3, 'X') @ Matrix.Rotation(math.radians(-90 * sg), 3, 'Z') @ rest).to_quaternion()
        ht = empty(sd + 'ht', (sg * 0.235 / SCL, -0.10, arm_h + 0.035), q)
        hp = empty(sd + 'hp', (sg * 0.6, 0.5, 1.0))
        ik = L(sd + 'ForeArm').constraints.new('IK'); ik.target = ht; ik.pole_target = hp; ik.chain_count = 2
        sc.frame_set(0); pick_pole(ik, sd + 'ForeArm', (sg * 0.5, 1.0, -0.3))
        cr = L(sd + 'Hand').constraints.new('COPY_ROTATION'); cr.target = ht
    f1 = int(act.frame_range[1])
    bake(act, ARM_BONES + ['LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg'], 0, f1)
    curl(['Left', 'Right'], 25)
meta = {}
if 'Pushing' in CL: meta['grip_forward_m'] = make_push(S['prop'])
if 'Sitting_Idle' in CL: make_sit()
for e in [o for o in bpy.data.objects if o.type == 'EMPTY']: bpy.data.objects.remove(e)
for nm in ('Idle', 'Walking'):
    if nm not in CL: bpy.data.actions.remove(bpy.data.actions[nm])
for nm in ('Idle',):
    pass
# held-item hands: wrist follows the forearm (bag hangs instead of flicking), fingers curl, on every clip
sides = [('Left' if s_ == 'L' else 'Right') for s_, _ in S.get('hold', [])]
for a in list(bpy.data.actions):
    assign(a)
    for sd in sides:
        for fc_ in fcurves(a):
            if fc_.data_path == f'pose.bones["{P}{sd}Hand"].rotation_quaternion':
                for kp in fc_.keyframe_points: kp.co[1] = 1.0 if fc_.array_index == 0 else 0.0
                fc_.update()
    if sides: curl(sides, 50)

# ------------------------------------------------------------------ in-place + per-frame grounding
def ground(act, per_frame=True):
    assign(act); f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
    fc = sorted([f for f in fcurves(act) if f.data_path == f'pose.bones["{P}Hips"].location'], key=lambda f: f.array_index)
    rest = R.data.bones[P + 'Hips'].matrix_local.to_3x3(); inv = rest.inverted()
    keys = {int(round(fc[0].keyframe_points[i].co[0])): i for i in range(len(fc[0].keyframe_points))}
    # horizontal drift: remove mean / travel
    hs = np.array([list(rest @ Vector([fc[j].keyframe_points[i].co[1] for j in range(3)])) for i in range(len(fc[0].keyframe_points))])
    mean = hs.mean(0)
    dg = bpy.context.evaluated_depsgraph_get(); mins = []
    for f in range(f0, f1 + 1):
        sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
        ev = B.evaluated_get(dg); m = ev.to_mesh(); a = getco(m); ev.to_mesh_clear(); mins.append(a[:, 2].min())
    mins = np.array(mins)
    for i in range(len(fc[0].keyframe_points)):
        fr = int(round(fc[0].keyframe_points[i].co[0])); v = Vector(hs[i])
        v.x -= mean[0]; v.y -= mean[1]
        if per_frame: v.z -= mins[fr - f0] if 0 <= fr - f0 < len(mins) else mins.min()
        nl = inv @ v
        for j in range(3): fc[j].keyframe_points[i].co[1] = nl[j]
    for f in fc: f.update()
    return float(mins.min()), float(mins.max())
gr = {}
for a in list(bpy.data.actions):
    if a.name == 'Sitting_Idle': continue
    gr[a.name] = ground(a)
# verify
def foot_min(act):
    assign(act); out = []
    for f in range(int(act.frame_range[0]), int(act.frame_range[1]) + 1, 2):
        sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); ev = B.evaluated_get(dg); m = ev.to_mesh(); out.append(getco(m)[:, 2].min()); ev.to_mesh_clear()
    return float(min(out)), float(max(out))
check = {a.name: foot_min(a) for a in bpy.data.actions}
# walk speed from planted-foot slide in the Walking clip (before scale)
speed = None
if 'Walking' in [a.name for a in bpy.data.actions] or 'Pushing' in [a.name for a in bpy.data.actions]:
    a = bpy.data.actions.get('Walking') or bpy.data.actions['Pushing']; assign(a)
    ys = []
    for f in range(0, 25):
        sc.frame_set(f); ys.append([(R.matrix_world @ R.pose.bones[P + s + 'Foot'].head).copy() for s in ('Left', 'Right')])
    v = []
    for f in range(24):
        for s in range(2):
            if ys[f][s].z < 0.13: v.append(abs(ys[f + 1][s].y - ys[f][s].y) * 24)
    speed = round(float(np.median(v)) * SCL, 2) if v else 1.2
# rest-pose bbox at scale
assign(bpy.data.actions[CL[0]]); sc.frame_set(0)
R.scale = (SCL, SCL, SCL)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get(); ev = B.evaluated_get(dg); m = ev.to_mesh(); a = getco(m) * SCL; ev.to_mesh_clear()
for a_ in bpy.data.actions: a_.use_fake_user = True
R.animation_data.action = None
bpy.ops.object.select_all(action='DESELECT'); R.select_set(True); B.select_set(True); bpy.context.view_layer.objects.active = R
bpy.ops.export_scene.gltf(filepath=f'{OUT}/{CID}.glb', export_format='GLB', use_selection=True, export_yup=True,
    export_animations=True, export_animation_mode='ACTIONS', export_skins=True, export_morph=False, export_apply=False,
    export_vertex_color='MATERIAL', export_all_influences=False, export_def_bones=True, export_optimize_animation_size=True,
    export_force_sampling=True, export_frame_step=1, export_materials='EXPORT', export_extras=False)
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{CID}.blend')
json.dump(dict(id=CID, tris=tris, clips=[a.name for a in bpy.data.actions], grounding=check, walk_speed=speed,
               height=float(a[:, 2].max() - 0), min_z=float(a[:, 2].min()), scale=SCL, **meta), open(f'{OUT}/{CID}.json', 'w'), indent=1)
print('DONE', CID, tris)
