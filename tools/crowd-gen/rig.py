# Stage 1: Y-Bot GLB -> clean Mixamo armature (65 bones, metres, no FBX helper nodes),
# baked Idle + Walking (in place), and a fused smooth base body skinned to it. Saves base.blend.
# Run: python3 rig.py <ybot.glb> <out.blend>
import bpy, sys, math
from mathutils import Vector, Matrix
src, out = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.parent is None: bpy.data.objects.remove(o)
A = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
sc = bpy.context.scene; sc.render.fps = 24
real = lambda n: '__fbx' not in n
def real_parent(b):
    p = b.parent
    while p and not real(p.name): p = p.parent
    return p
# ---- clean armature
ad = bpy.data.armatures.new('Armature'); R = bpy.data.objects.new('Armature', ad); sc.collection.objects.link(R)
bpy.context.view_layer.objects.active = R; bpy.ops.object.mode_set(mode='EDIT')
W = {}
for b in A.data.bones:
    if not real(b.name): continue
    M = A.matrix_world @ b.matrix_local
    W[b.name] = M
for b in A.data.bones:
    if not real(b.name): continue
    M = W[b.name]; head = M.to_translation(); rot = M.to_3x3().normalized()
    kids = [c for c in A.data.bones if real(c.name) and real_parent(c) == b]
    ln = 0.06
    if kids:
        d = (W[kids[0].name].to_translation() - head).length
        if d > 0.01: ln = d
    eb = ad.edit_bones.new(b.name); eb.head = head; eb.tail = head + rot.col[1] * ln; eb.align_roll(rot.col[2])
for b in A.data.bones:
    if not real(b.name): continue
    p = real_parent(b)
    if p: ad.edit_bones[b.name].parent = ad.edit_bones[p.name]
bpy.ops.object.mode_set(mode='OBJECT')
# ---- bake clips via world-space copy constraints
for pb in R.pose.bones:
    c = pb.constraints.new('COPY_ROTATION'); c.target = A; c.subtarget = pb.name
    if pb.name == 'mixamorig:Hips':
        c = pb.constraints.new('COPY_LOCATION'); c.target = A; c.subtarget = pb.name
srcacts = {a.name: a for a in bpy.data.actions}
for a in list(srcacts.values()): a.name = 'src_' + a.name
R.animation_data_create()
baked = {}
for name in ['Idle', 'Walking']:
    act = srcacts[name]; A.animation_data.action = act
    if hasattr(A.animation_data, 'action_slot') and act.slots: A.animation_data.action_slot = act.slots[0]
    f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
    R.animation_data.action = None
    bpy.ops.object.select_all(action='DESELECT'); R.select_set(True); bpy.context.view_layer.objects.active = R
    bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.select_all(action='SELECT')
    bpy.ops.nla.bake(frame_start=f0, frame_end=f1, only_selected=False, visual_keying=True, clear_constraints=False, use_current_action=False, bake_types={'POSE'})
    bpy.ops.object.mode_set(mode='OBJECT')
    a = R.animation_data.action; a.name = name; a.use_fake_user = True; baked[name] = (a, f0, f1)
    print('baked', name, f0, f1)
for pb in R.pose.bones:
    for c in list(pb.constraints): pb.constraints.remove(c)
R.animation_data.action = None
# ---- fused smooth body: surface + joints -> voxel remesh -> decimate -> weights from Y-Bot
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:
    sc.frame_set(0); A.animation_data.action = None
    for pb in A.pose.bones: pb.matrix_basis = Matrix()
dup = []
for o in meshes:
    d = o.copy(); d.data = o.data.copy(); sc.collection.objects.link(d)
    mw = o.matrix_world.copy(); d.parent = None; d.modifiers.clear(); d.data.transform(mw); d.matrix_world = Matrix(); dup.append(d)
bpy.ops.object.select_all(action='DESELECT')
for d in dup: d.select_set(True)
bpy.context.view_layer.objects.active = dup[0]; bpy.ops.object.join()
body = bpy.context.active_object; body.name = 'Body'; body.vertex_groups.clear()
m = body.modifiers.new('rm', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = 0.0045; m.adaptivity = 0
bpy.ops.object.modifier_apply(modifier='rm')
m = body.modifiers.new('ls', 'LAPLACIANSMOOTH'); m.iterations = 6; m.lambda_factor = 1.2; m.use_volume_preserve = True
bpy.ops.object.modifier_apply(modifier='ls')
HW = float(__import__('os').environ.get('HW', '0.2'))
vg = body.vertex_groups.new(name='keep')
for v in body.data.vertices:
    w = HW if v.co.z > 1.56 and abs(v.co.x) < 0.16 else 0.3 if abs(v.co.x) > 0.70 else 0.0
    vg.add([v.index], w, 'REPLACE')
m = body.modifiers.new('dc', 'DECIMATE'); m.ratio = 10300 / (len(body.data.polygons) * 2 + 1); m.vertex_group = 'keep'; m.vertex_group_factor = 1.0; m.invert_vertex_group = True
bpy.ops.object.modifier_apply(modifier='dc')
# Taubin smoothing (no shrink) everywhere but the hands, to melt Y-Bot's armour seams
import numpy as np
me = body.data; n = len(me.vertices)
co = np.zeros(n*3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
ed = np.zeros(len(me.edges)*2, int); me.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
deg = np.bincount(ed.ravel(), minlength=n).astype(float)[:, None]
mask = (np.abs(co[:, 0]) < 0.64)[:, None]
for it in range(40):
    for lam in (0.55, -0.58):
        acc = np.zeros_like(co); np.add.at(acc, ed[:, 0], co[ed[:, 1]]); np.add.at(acc, ed[:, 1], co[ed[:, 0]])
        co = co + mask * lam * (acc / np.maximum(deg, 1) - co)
me.vertices.foreach_set('co', co.ravel()); me.update()
print('body tris', sum(len(p.vertices) - 2 for p in body.data.polygons))
# weights: Y-Bot meshes carry weights to real joints (helper nodes are unweighted)
srcm = [o for o in meshes if o.data.vertices and o.vertex_groups]
for s in srcm:
    for vg in s.vertex_groups:
        if vg.name not in body.vertex_groups: body.vertex_groups.new(name=vg.name)
for s in srcm:
    bpy.ops.object.select_all(action='DESELECT')
srcj = srcm[0]
if len(srcm) > 1:
    tmp = []
    for o in srcm:
        d = o.copy(); d.data = o.data.copy(); sc.collection.objects.link(d)
        mw = o.matrix_world.copy(); d.parent = None; d.modifiers.clear(); d.data.transform(mw); d.matrix_world = Matrix(); tmp.append(d)
    bpy.ops.object.select_all(action='DESELECT')
    for d in tmp: d.select_set(True)
    bpy.context.view_layer.objects.active = tmp[0]; bpy.ops.object.join(); srcj = bpy.context.active_object; srcj.name = 'WeightSrc'
dt = body.modifiers.new('dt', 'DATA_TRANSFER'); dt.object = srcj; dt.use_vert_data = True
dt.data_types_verts = {'VGROUP_WEIGHTS'}; dt.vert_mapping = 'POLYINTERP_NEAREST'
dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
bpy.context.view_layer.objects.active = body; bpy.ops.object.modifier_apply(modifier='dt')
# clean: limit 4, normalize
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True)
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
bpy.ops.object.mode_set(mode='OBJECT')
for vg in list(body.vertex_groups):
    if not real(vg.name): body.vertex_groups.remove(vg)
am = body.modifiers.new('Armature', 'ARMATURE'); am.object = R; body.parent = R
# drop source data
for o in list(bpy.data.objects):
    if o not in (R, body): bpy.data.objects.remove(o)
for a in list(bpy.data.actions):
    if a.name.startswith('src_'): bpy.data.actions.remove(a)
print('actions', [a.name for a in bpy.data.actions])
bpy.ops.object.shade_smooth() if False else None
for p in body.data.polygons: p.use_smooth = True
bpy.ops.wm.save_as_mainfile(filepath=out)
print('saved', out)
