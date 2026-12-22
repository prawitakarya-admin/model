# Crowd & commercial prop pack — integration

24 rigged characters (`public/models/people/`), 7 props (`public/models/props/`), `crowdManifest.json`.
Previews: `docs/previews/contact_sheet_characters.png`, `docs/previews/contact_sheet_props.png`. Rebuild: `tools/crowd-gen/` (see its decision.md).

## Codec
All GLBs use **EXT_meshopt_compression** (gltf-transform `meshopt --level medium`: quantized attributes + meshopt filters; animation resampled at 0.1 mm tolerance).
No textures (vertex colours), so no WebP step was needed. `useGLTF` from drei decodes Meshopt out of the box (its default `useMeshopt=true`);
with a bare `GLTFLoader` call `loader.setMeshoptDecoder(MeshoptDecoder)` from `three/examples/jsm/libs/meshopt_decoder.module.js`. No Draco decoder required.

## Conventions
Metres, Y-up, characters face **+Z**, feet on **y = 0**, origin under the pelvis. Skeleton = your Mixamo Y-Bot (65 `mixamorig:*` joints, helper nodes removed).
Each character: 1 skinned mesh, **2 materials / 2 draw calls** (`Cloth` matte, `Accent` glossier), vertex colours, double-sided.
Props: Sculta strict-manifold, wheels on y = 0, push handles toward **-Z** so a +Z-facing pusher stands behind them.

## Clip names (exact)
`Idle` (8.33 s, in place, no root drift) · `Walking` (1.0 s loop, in place) · `Pushing` (Walking legs + IK arms on the prop's grip) · `Sitting_Idle` (Idle upper body, hips at 0.48 m seat, hands on armrests).
Each file carries only its own clips (see `clips` in the manifest). Move the actor at `walkSpeedMps` (measured from the planted foot) to avoid foot sliding.

## Manifest
`scenes.<UseCaseId>` = 5 actors: `id, glbPath, role, clips, heightM (standing), bboxTopM, walkSpeedMps, attachedProp?`.
`attachedProp.offset` is the prop origin in the actor's local frame (parent the prop to the actor group). `seatedCharacter.offset` is relative to the prop.
Seated actors (`office_wheelchair_guest`, `hosp_patient_seated`) have `walkSpeedMps: 0` and sit in their own wheelchair; the orderly pushes a second patient instance.
Note: today's `RiggedPeople.tsx` rescales every model to a 1.7 m bbox and only knows the old `person_*.glb` names; no `src/**` was changed in this PR.

## Bounding-box `min.y` check
`tools/crowd-gen/three-check.mjs` loads every file with three's GLTFLoader + MeshoptDecoder, plays each clip at 13 samples and runs `Box3.setFromObject(scene, true)` (skinned).
Standing clips: min.y within ±0.0002 m of 0. Seated: min.y = +0.054 m (shoes rest on the wheelchair footplate). Props: ±0.0000 m.

## Size table (three.js triangle count, draw calls, bytes on disk)
| file | tris | draws | KB | min.y |
|---|---|---|---|---|
| cargo_mover_m | 13056 | 2 | 217 | -0.0001 |
| cargo_operator_m | 12460 | 2 | 217 | -0.0001 |
| cargo_supervisor_f | 13858 | 2 | 225 | -0.0001 |
| cargo_tech_m | 11670 | 2 | 208 | -0.0001 |
| hosp_doctor_m | 13432 | 2 | 220 | -0.0001 |
| hosp_nurse_f | 12696 | 2 | 211 | -0.0001 |
| hosp_orderly_m | 12178 | 2 | 208 | -0.0001 |
| hosp_patient_seated | 13174 | 2 | 169 | +0.0539 |
| hosp_visitor_f | 14137 | 2 | 221 | -0.0001 |
| hotel_bellhop_m | 12640 | 2 | 212 | -0.0001 |
| hotel_guest_f | 13284 | 2 | 216 | -0.0001 |
| hotel_guest_m | 13304 | 2 | 219 | -0.0001 |
| mall_parent_f | 13338 | 2 | 217 | -0.0001 |
| mall_shopper_f1 | 12792 | 2 | 212 | -0.0001 |
| mall_shopper_m1 | 12888 | 2 | 215 | -0.0001 |
| mall_teen_m | 12548 | 2 | 211 | -0.0001 |
| mall_trolley_pusher | 12542 | 2 | 210 | -0.0001 |
| office_architect_m | 13274 | 2 | 218 | -0.0001 |
| office_exec_f | 13682 | 2 | 219 | -0.0001 |
| office_exec_m | 13350 | 2 | 218 | -0.0002 |
| office_staff_f | 13130 | 2 | 215 | -0.0001 |
| office_wheelchair_guest | 12064 | 2 | 161 | +0.0535 |
| transit_traveler_f | 14154 | 2 | 266 | -0.0001 |
| transit_traveler_m | 12316 | 2 | 210 | -0.0001 |
| prop_hand_truck | 6948 | 5 | 65 | +0.0000 |
| prop_hospital_stretcher | 3160 | 3 | 39 | -0.0000 |
| prop_luggage_cart | 4512 | 5 | 47 | +0.0000 |
| prop_mall_trolley | 5314 | 3 | 57 | +0.0000 |
| prop_pallet_jack | 4028 | 5 | 48 | -0.0000 |
| prop_rolling_suitcase | 3224 | 3 | 25 | +0.0000 |
| prop_wheelchair | 6276 | 4 | 61 | -0.0000 |

Total added binary: **5.33 MB** (+ manifest 10 KB), under the 10 MB budget. Every character is under 500 KB and 16k tris; every prop under 200 KB.
