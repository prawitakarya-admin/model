# Decisions — crowd & prop pack

- **Skeleton + clips**: built only from Josef's Y-Bot GLB (Idle + Walking). rig.py drops the FBX `__fbx_scaleCompensation` helper nodes and rebakes both clips onto a clean 65-joint `mixamorig:*` armature in metres. No hand-keyed leg cycles.
- **Pushing** = Walking legs untouched; Spine1/Spine2 lean 9°, arms solved with 2-bone IK onto each prop's grip (height, hand spacing), wrists locked palm-down, fingers curled. The grip distance is solved per character from arm length, so the manifest offset differs per pusher.
- **Sitting_Idle** = Idle upper body; hips placed so the hip joints sit 85 mm above a 0.48 m seat; legs and hands by IK (feet on the footplate, hands on 0.70 m armrests).
- **Grounding**: per frame, the lowest skinned vertex is moved to y = 0 by shifting the Hips; horizontal root drift removed (in place).
- **Body**: Y-Bot surface + joint meshes fused (voxel remesh → Taubin smooth → decimate, head kept denser), weights transferred from Y-Bot. Faces are sculpted procedurally (nose, brow, sockets, lips, chin) with no drawn eyes.
- **Clothes**: garment edges are real edge loops (bisect), colour per face, inflated along normals; skirts/coats are lofted tubes whose hems follow the thighs. Under dresses the thighs are painted dress colour so a long stride never shows skin through fabric.
- **Budget**: ≤ 16k tris (three.js count 11.7k–14.2k), 2 materials (Cloth, Accent) with vertex colours, Meshopt. Josef's cap is 20k; the spec's 16k is honoured.
- **Count**: the spec says "18 unique" but its file list names 24 files (incl. `cargo_tech_m`, which is only listed as a reuse). All 24 are built so every manifest path resolves.
- **Seated patient**: the orderly carries `hosp_patient_seated` as `seatedCharacter`; the patient's own hospital slot also sits in a parked wheelchair (two instances in that scene).
- **Codec**: Meshopt (drei decodes it by default, compresses animation too). Draco skipped: no animation compression and needs a CDN decoder.
- **Not done**: no `src/**` edits (RiggedPeople still loads the old `person_*.glb` names). Open coats (doctor, trench) can show a small trouser patch at full stride.

## Rebuild (from repo root, Linux, Python 3.13 with `pip install bpy` = Blender 5.3, `npm i -g @gltf-transform/cli sculta-3d`)
1. `bash tools/crowd-gen/build-props.sh`
2. `WORK=/tmp/crowd-gen bash tools/crowd-gen/build-chars.sh path/to/Y-Bot-animations.glb`
3. `node tools/crowd-gen/three-check.mjs public/models/people/*.glb public/models/props/*.glb > /tmp/check.json`
4. `python3 tools/crowd-gen/manifest.py /tmp/crowd-gen/out /tmp/check.json`
5. Contact sheets: `python3 tools/crowd-gen/render_sheets.py /tmp/crowd-gen/out <uncompressed prop dir> docs/previews both`
