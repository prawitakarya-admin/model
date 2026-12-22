# Log
- 2026-12-22 05:05 UTC: repo inspected (UseCaseId office/mall/hospital/hotel/transit/cargo, drei useGLTF loader). Toolchain: bpy 5.3.1, sculta 0.4.7, gltf-transform 4.
- 05:10: Y-Bot GLB received (Idle 8.33 s, Walking 1 s, 20k tris). Props built in Sculta (strict).
- 05:25–05:55: rig + clip bake, character generator, IK Pushing/Sitting, per-frame grounding.
- 06:00–06:35: 4 contact-sheet critique rounds. Fixed: hands holding bags (now hang straight), crisp garment seams (bisect), stray colour islands (majority filter), skirt poke-through, ankle gaps, strap seams, head resolution for faces, layout of sheets.
- three.js check: every clip min.y within ±0.2 mm (standing), 2 draw calls per character, total 5.33 MB.
