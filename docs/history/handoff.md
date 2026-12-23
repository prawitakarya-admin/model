PT PRAWITA KARYA x SJEC — PASS 2.6 LEAD HANDOFF (PLAIN TEXT)
=============================================================

BRANCH / PR
- Branch: pass-2.6-rebuild
- Commit contains Pass 2.6 clean rebuild + docs + contracts + generated GLBs + smoke script.
- Merge PR then `git pull` on your laptop.

WHAT IS ALREADY DONE (Lead)
- src/types/sjec.ts, src/data/sjecCatalog.json, src/data/catalog.ts, src/store/useAppStore.ts rebuilt.
- Full catalog data: 9 elevator/observation/cargo models, 20 cabin styles, 13 escalator/conveyor models, all finishes/hardware, 33 standard + optional elevator functions, 51-row EN 115 feature matrix, 6 use cases.
- docs/sjec_elevator_catalog_details.md and docs/sjec_escalator_catalog_details.md generated from authoritative catalog data.
- Q1–Q7 files implemented by Lead because all 7 initial bailian-cli/qwen4-max spawns failed with HTTP 401 InvalidApiKey from token-plan.ap-southeast-1.maas.aliyuncs.com. Verify your Alibaba key on laptop before launching; model ID bailian-cli/qwen4-max was confirmed via tools.opencode.models.
- 9 GLBs generated via sculta-3d in public/models/mech/ (~970 KB).
- Gates: `npx tsc --noEmit` PASS, `npm run build` PASS, `node verify/smoke-pass26.mjs` PASS (0 console errors, 0 pageerrors, contextLost=false, 6 cards, Escalator wizard shows System Type not Machine Type, Elevator wizard shows Machine Type). Smoke metrics: drawCalls 288, tris 10.6k–25.8k, textures 8–11, dpr 1. LS ~419 KB gz.
- Lead helper added: src/scene/utils/batch.ts (mergeBoxes / mergeGeometriesList / boxGeo) for draw-call batching.
- Known gap: drawCalls 288 is over the 65 budget. Do NOT rewrite from scratch; run the qwen4-max agents below for surgical optimization + visual audit, then rebuild and rerun smoke.

HOW TO LAUNCH ON LAPTOP
- Model string for EVERY builder: bailian-cli/qwen4-max (verify cached model list first; never fall back to DeepSeek for builder tasks).
- Whitelist for every prompt: PASS2_6_CONTRACT.md, src/types/sjec.ts, src/data/catalog.ts, src/store/useAppStore.ts, and owned files only. No repo scans, no peer file reads, no edits outside owned files.
- Spawn Q1–Q7 in parallel. Each agent should finish with a concise report and must NOT run Playwright visual critic loops (you will inspect on RTX 3060).
- After agents finish: Lead runs `npx tsc --noEmit && npm run build`, then `node verify/smoke-pass26.mjs`, checks drawCalls ≤65 and textures ≤24, then `npm run dev` -> http://127.0.0.1:5173.

Q1 — sculta-3d mechanical GLBs + AssetLoader
Own ONLY: tools/sculta/**, public/models/mech/**, src/scene/assets/AssetLoader.tsx.
Prompt: You are Q1 for PASS 2.6 on the existing pass-2.6-rebuild branch. Read ONLY PASS2_6_CONTRACT.md, src/types/sjec.ts, src/data/catalog.ts, src/store/useAppStore.ts and your owned files. The current implementation already builds; do not rewrite from scratch. Run `npx sculta-3d spec` once. Audit the 9 GLBs (pm-traction-mrl/mra, overspeed-governor, car-balustrade, cop-frame, fob340, button-bc001/bs001, esc-newel): ensure each is valid watertight Y-up meter GLB, total under 2.0 MB, clean material count; improve geometry/materials if needed, keep imports/exports in AssetLoader exact per contract, merge duplicate material groups where possible while preserving procedural fallback, and verify via node GLB parse or sculta check. No other files. Report sizes/tris/materials.

Q2 — Bounded camera, stage, canvas, performance, debug bridge
Own ONLY: src/scene/CameraRig.tsx, StudioStage.tsx, StudioCanvas.tsx, PerformanceGuard.tsx, DebugBridge.tsx.
Prompt: You are Q2 for PASS 2.6 on existing branch. Read PASS2_6_CONTRACT.md, types, catalog, store, owned files. Current code builds/passes smoke but drawCalls 288 (includes shadow passes). Do surgical optimization: set gl.shadowMap.autoUpdate=false, trigger shadowMap.needsUpdate only on major config/product/theme changes (not every animation), audit demand invalidation (call invalidate only on motion/settled transitions), keep Environment 256 frames=1, keep CameraControls boundary/zoom clamps and all focus shots; verify DebugBridge exposes all SjecDebugBridge methods; keep exports frozen. Do not edit other files. Report expected draw-call impact.

Q3 — Enclosed environments + lobby portal batching
Own ONLY: src/scene/env/EnclosedEnvironment.tsx, src/scene/env/LobbyPortal.tsx.
Prompt: You are Q3 for PASS 2.6 on existing branch. Read contract/types/catalog/store/owned files. Current rooms exist and pass smoke; drawCalls too high. Batch static box geometry per material with src/scene/utils/batch.ts (mergeBoxes/boxGeo) in EnclosedEnvironment and LobbyPortal, reduce repeated grooves/trims into merged meshes, keep full enclosed rooms (no white void), keep escalator pit opening + upper slab, keep all 6 themes, keep Fob340Asset. Target environment+portal contribution under ~20 draw calls. Verify no hook rule violations. Report before/after mesh count.

Q4 — COP instancing + cabin/ceiling/doors/observation optimization
Own ONLY: src/scene/elevator/CopAssembly3D.tsx, CabinAssembly.tsx, ObservationCabin.tsx, CeilingAssembly.tsx, DoorAssembly.tsx, src/scene/materials/pbrLibrary.ts.
Prompt: You are Q4 for PASS 2.6 on existing branch. Read contract/types/catalog/store/owned files. Current COP has ~50 meshes; convert 12 floor buttons to InstancedMesh (bodies, LED backplates, embossed dots) with instanceId pointer handling mapping to floors 1–12, keep all buttons strictly inside local bezel bounds, selected highlight mesh, display texture update, emergency/key/door controls. Batch static wall/ceiling trim boxes per material with src/scene/utils/batch.ts, preserve 6mm reveals, rails, observation glass shapes, cargo ribs/bumpers, local COP mounts, door animation. Target cabin+COP under ~30 draw calls. Report counts.

Q5 — Hoistway xray mechanics + sim + rigged people
Own ONLY: src/scene/xray/ShaftXRayRig.tsx, src/scene/xray/MechAssemblies.tsx, src/scene/sim/SimController.tsx, src/scene/sim/ArdSequence.tsx, src/scene/sim/SeismicSequence.tsx, src/scene/crowd/RiggedPeople.tsx.
Prompt: You are Q5 for PASS 2.6 on existing branch. Read contract/types/catalog/store/owned files. Audit MRL vs MRA morph (M300/S810/S100 vs M670/A100), guide rails/counterweight/ropes/buffers/governor/balustrade/mechanism animations, ARD/seismic sequences, no per-frame allocations. Reduce draw calls where feasible (instance repeated crosses/ropes/guide brackets, merge static pieces per material). Keep RiggedPeople optional: import.meta.glob public/models/people/*.glb, null when absent, real Mixamo GLB animation when present, safe lobby bounds and auto-hide on interior/COP zoom. Report metrics/risks.

Q6 — Escalator/conveyor rig math + batching
Own ONLY: src/scene/escalator/escalatorMath.ts, EscalatorRig.tsx, EscalatorSteps.tsx, EscalatorBalustrade.tsx, EscalatorTruss.tsx.
Prompt: You are Q6 for PASS 2.6 on existing branch. Read contract/types/catalog/store/owned files. Audit exact formulas/tables for FES-302/352/303, FEH302/303/352, FEH20, FET10/12, FEF10/12, FEW (FEW interactive clamp 20–30 m due enclosed room), FEB-302; exact R1/R2/R3/R4 and step counts (~23 inclined steps at H=4.5m); verify steps start paused, esc steps horizontal / conveyor pallets slope, comb at outer landings, newel assets, handrail colors, xray truss + drive + brake + sprocket animation. Reduce draw calls by merging balustrade segment prisms per material and batching truss struts/teeth where practical (use src/scene/utils/batch.ts or instancing). Report formulas verified and counts.

Q7 — Anti-CAD UI / i18n / responsive polish
Own ONLY: src/ui/UseCaseOverlay.tsx, GuidedWizard.tsx, TopBar.tsx, ConfigDock.tsx, ViewportControls.tsx, AppShell.tsx, src/i18n/translations.ts, src/index.css.
Prompt: You are Q7 for PASS 2.6 on existing branch. Read contract/types/catalog/store/owned files. Current UI builds/passes smoke. Audit 1366x768 and 1024x768 for overlaps/truncation, verify TopBar strictly 4 groups, 6-card overlay with gradient fallback, product-aware wizard never mixes Escalator/Conveyor with Elevator steps, ConfigDock exposes 20 styles/COP/FOB/33 functions/51 matrix, ViewportControls slim, presentation/embed behavior, EN/ID parity for all visible strings (add missing keys), calm executive anti-CAD styling, no dead controls. Fix only owned files; report findings.

FINAL LEAD GATE AFTER AGENTS
1. `npx tsc --noEmit && npm run build`
2. `node verify/smoke-pass26.mjs` — require consoleErrorCount 0, contextLost false, pass true; record drawCalls/textures.
3. If drawCalls >65, dispatch one surgical follow-up to the owning agent(s) with the measured number and biggest component source.
4. `HANDOFF_PASS2_6.md` update metrics and final `npm run dev` URL.
5. Optional drop-in assets: public/images/use-cases/<id>.webp and public/models/people/person_office|casual|medical.glb are auto-detected by import.meta.glob; no code edits needed, restart dev server after adding files.

RUN
  npm install
  npm run dev            # http://127.0.0.1:5173
  npm run build
  node verify/smoke-pass26.mjs   # uses vite preview :4174
