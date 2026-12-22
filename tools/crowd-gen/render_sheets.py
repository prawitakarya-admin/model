# Contact sheets (Cycles CPU, 24 spp + OpenImageDenoise). Characters come from the per-character .blend files
# that chars.py writes next to each GLB; props from the uncompressed Sculta GLBs.
# Run: python3 render_sheets.py <char_dir> <prop_dir> <out_dir> [chars|props|both]
import bpy, sys, math, json, os
sys.path.insert(0, os.path.dirname(__file__))
from specs import CHARS, PROPS
CD, PD, OD = sys.argv[-4], sys.argv[-3], sys.argv[-2]; WHICH = sys.argv[-1]

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('w'); w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.86, 0.87, 0.89, 1); bg.inputs[1].default_value = 0.85; sc.world = w
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.0; sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(35)); sc.collection.objects.link(sun)
    bpy.ops.mesh.primitive_plane_add(size=200); fl = bpy.context.active_object
    m = bpy.data.materials.new('floor'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.80, 0.80, 0.81, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.6; fl.data.materials.append(m)
    return sc

def add_char(cid, act, frame, loc, rotz=-25):
    with bpy.data.libraries.load(f'{CD}/{cid}.blend') as (src, dst):
        dst.objects = list(src.objects); dst.actions = list(src.actions)
    arm = None; objs = [o for o in dst.objects if o]
    root = bpy.data.objects.new(cid + '_root', None); bpy.context.scene.collection.objects.link(root)
    for o in objs:
        bpy.context.scene.collection.objects.link(o)
        if o.type == 'ARMATURE': arm = o
    arm.parent = root; root.location = loc; root.rotation_euler = (0, 0, math.radians(rotz))
    a = [x for x in dst.actions if x.name.split('.')[0] == act][0]
    arm.animation_data_create(); arm.animation_data.action = a
    if a.slots: arm.animation_data.action_slot = a.slots[0]
    # bake this character's pose at its own frame into a shape (each one needs its own frame)
    bpy.context.scene.frame_set(frame); dg = bpy.context.evaluated_depsgraph_get()
    body = [o for o in objs if o.type == 'MESH'][0]
    me = bpy.data.meshes.new_from_object(body.evaluated_get(dg), depsgraph=dg)
    st = bpy.data.objects.new(cid + '_posed', me); bpy.context.scene.collection.objects.link(st)
    st.matrix_world = body.matrix_world.copy(); st.parent = root; st.matrix_parent_inverse = root.matrix_world.inverted()
    for o in objs: bpy.data.objects.remove(o)
    return root, st

def add_prop(name, loc, rotz=-25, parent=None):
    bpy.ops.import_scene.gltf(filepath=f'{PD}/{name}.glb')
    objs = list(bpy.context.selected_objects)
    root = bpy.data.objects.new(name + '_root', None); bpy.context.scene.collection.objects.link(root)
    for o in objs:
        if o.parent is None: o.parent = root
    root.location = loc; root.rotation_euler = (0, 0, math.radians(rotz))
    if parent: root.parent = parent
    return root

def label(text, loc, size=0.09):
    cu = bpy.data.curves.new(text, 'FONT'); cu.body = text; cu.size = size; cu.align_x = 'CENTER'
    o = bpy.data.objects.new(text, cu); bpy.context.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (math.radians(90), 0, 0)
    m = bpy.data.materials.new('lbl'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.08, 0.08, 0.1, 1); o.data.materials.append(m)

def camera(sc, cx, cz, w, h, scale):
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = scale
    cam.location = (cx, -20, cz + 20 * math.tan(math.radians(6))); cam.rotation_euler = (math.radians(84), 0, 0)
    sc.camera = cam; sc.render.resolution_x = w; sc.render.resolution_y = h

def info(cid): return json.load(open(f'{CD}/{cid}.json'))
def pose(cid):
    c = CHARS[cid]['clips']
    if 'Sitting_Idle' in c: return 'Sitting_Idle', 20
    if 'Pushing' in c: return 'Pushing', 6
    return 'Walking', 6

def seat_offset(cid):  # wheelchair origin relative to a seated character (Blender coords: glTF +Z = Blender -Y)
    return (0, -(-PROPS['prop_wheelchair']['seat_z']), 0)

from PIL import Image, ImageDraw, ImageFont
def strip(items, path, w=2400, h=640, spacing=1.25, scale=None):
    sc = reset(); n = len(items)
    for i, it in enumerate(items): it(i * spacing)
    cx = (n - 1) * spacing / 2
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = scale or n * spacing + 0.4
    cam.location = (cx, -12, 0.92 + 12 * math.tan(math.radians(8))); cam.rotation_euler = (math.radians(82), 0, 0)
    sc.camera = cam; sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
def stack(paths, labels, out, per):
    ims = [Image.open(p_).convert('RGB') for p_ in paths]; W = ims[0].width; H = sum(i.height + 40 for i in ims)
    sheet = Image.new('RGB', (W, H), (232, 233, 236)); d = ImageDraw.Draw(sheet); y0 = 0
    try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 22)
    except Exception: font = ImageFont.load_default()
    for k, im in enumerate(ims):
        sheet.paste(im, (0, y0)); row = labels[k]
        for i, t in enumerate(row):
            cxp = int((i + 0.5) * W / per[k]); d.text((cxp, y0 + im.height + 8), t, fill=(30, 30, 34), font=font, anchor='mt')
        y0 += im.height + 40
    sheet.save(out)
if WHICH in ('chars', 'both'):
    ids = list(CHARS); rows = [ids[i:i + 6] for i in range(0, len(ids), 6)]; paths = []
    for r, row in enumerate(rows):
        def mk(cid):
            def f(x):
                act, fr = pose(cid); root, st = add_char(cid, act, fr, (x, 0, 0))
                if act == 'Sitting_Idle': add_prop('prop_wheelchair', seat_offset(cid), rotz=0, parent=root)
            return f
        p_ = f'{OD}/_row{r}.png'; strip([mk(c) for c in row], p_); paths.append(p_)
    stack(paths, rows, f'{OD}/contact_sheet_characters.png', [6] * len(rows))
if WHICH in ('props', 'both'):
    names = list(PROPS)
    def mkp(n):
        return lambda x: add_prop(n, (x, 0, 0), rotz=-35)
    strip([mkp(n) for n in names], f'{OD}/_props.png', w=2600, h=640, spacing=1.35)
    pairs = [('mall_trolley_pusher', 'prop_mall_trolley'), ('hosp_nurse_f', 'prop_hospital_stretcher'), ('hosp_orderly_m', 'prop_wheelchair'),
             ('hotel_bellhop_m', 'prop_luggage_cart'), ('cargo_operator_m', 'prop_pallet_jack'), ('cargo_mover_m', 'prop_hand_truck'), ('transit_traveler_f', 'prop_rolling_suitcase')]
    def mkpair(cid, pn):
        def f(x):
            root, st = add_char(cid, 'Pushing', 6, (x + 0.7, 0, 0), rotz=-70)
            off = info(cid)['grip_forward_m'] - PROPS[pn]['grip']['z']
            pr = add_prop(pn, (0, -off, 0), rotz=0, parent=root)
            if CHARS[cid].get('carries'):
                r2, st2 = add_char(CHARS[cid]['carries'], 'Sitting_Idle', 20, (0, 0, 0), rotz=0)
                r2.parent = pr; r2.location = (0, PROPS['prop_wheelchair']['seat_z'], 0)
        return f
    strip([mkpair(c, p) for c, p in pairs[:4]], f'{OD}/_pairs1.png', w=2600, h=820, spacing=2.6, scale=4 * 2.6)
    strip([mkpair(c, p) for c, p in pairs[4:]], f'{OD}/_pairs2.png', w=2600, h=820, spacing=2.6, scale=4 * 2.6)
    lab = [f'{c} + {p.replace("prop_", "")}' for c, p in pairs]
    stack([f'{OD}/_props.png', f'{OD}/_pairs1.png', f'{OD}/_pairs2.png'], [names, lab[:4], lab[4:]], f'{OD}/contact_sheet_props.png', [7, 4, 4])
print('SHEETS DONE')
