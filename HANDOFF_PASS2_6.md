# HANDOFF_PASS2_6 — Prawita Karya × SJEC Clean Rebuild

STATUS
- Branch: `main` (Pass 2.6 merged via PR #2, `347d010`) + Q1–Q7 optimization pass applied in the working tree.
- All 7 builder agents ran on `alibaba-token-plan/qwen4-max` (the previous `bailian-cli/qwen4-max` 401 issue is avoided).
- Gates: `npx tsc --noEmit` PASS; `npm run build` PASS (app ~449 kB, three vendor ~297.9 kB gz); `node verify/smoke-pass26.mjs` PASS (0 console errors, 0 pageerrors, contextLost false, 6 use-case cards, Escalator wizard shows System Type not Machine Type, Elevator wizard shows Machine Type).
- Clean steady-state metrics (after `forceRender`, shadow refresh flushed):
  - Initial elevator: 59 drawCalls, 7,670 tris, 8 textures
  - Escalator (mall): 30 drawCalls, 7,508 tris, 9 textures
  - Conveyor (Moving Walks): 34 drawCalls, 11,740 tris, 9 textures
  - Elevator guided: 61 drawCalls, 7,670 tris, 10 textures
  - Budgets: drawCalls ≤65 ✓ (max 61), tris ≤150k ✓, textures ≤24 ✓, dpr 1.
- Note: smoke's `readCleanMetrics` calls `__SJEC_DEBUG__.forceRender()` before reading so a shadow-map refresh frame does not inflate the snapshot.

Q1–Q7 PASS 2.6 OPTIMIZATION (agents completed)
- Q1: 9 GLBs validated (glTF 2.0, watertight, Y-up, meters); pm-traction-mrl/mra materials deduped; total 0.674 MiB (<2 MB); added `tools/sculta/validate-glb.mjs`; AssetLoader exports unchanged.
- Q2: `gl.shadowMap.autoUpdate=false`; shadow `needsUpdate` only on config/product/theme/theme changes + mount priming + door settle; targeted store invalidation; DebugBridge uses real `getMechSource` + hotspot count.
- Q3: EnclosedEnvironment + LobbyPortal batched per material with `mergeBoxes`/`mergeGeometriesList`; env+portal ~75+ → ≤17 draws (+Fob340 GLB); disposal fixed.
- Q4: COP buttons instanced (3 InstancedMeshes for 12 floors + instanceId clicks), selected ring, controls preserved; cabin+COP ~125 → ~26–28 draws; door statics batched (10–11); ceilings 5; observation 20–23; cargo 22.
- Q5: ShaftXRayRig ~116 → ~23 draws; MRL/MRA morph fixed with moving counterweight ropes/rails, no per-frame allocs, ARD/seismic materials module-lifetime, RiggedPeople auto-hides on interior/COP/ceiling/xray.
- Q6: escalator math verified 68/68 (lengths, exact incline, reactions, 23 steps at H=4.5m, FEW clamp 20–30 m, comb inward, brake caliper static, sprocket anim); escalator xray off ~94 → 19, on ~161 → 25.
- Q7: EN/ID parity (added `common.on/off`, 27 keys + dynamic function/reaction translation); dynamic function count (catalog has 35 standard, not 33); FOB list derived from catalog; Esc/H handlers idempotent; wizard tabs wrap (no truncation); 1366×768 / 1024×768 audit clean (≥70% viewport unobstructed); TopBar 4 groups.

CATALOG / TYPES
- `src/types/sjec.ts` + `src/data/sjecCatalog.json` + `src/data/catalog.ts`: 9 elevator/observation/cargo models, 20 cabin styles, 13 escalator/conveyor models, finishes/hardware, elevator functions, 51-row EN 115 feature matrix, 6 use cases.
- `docs/sjec_elevator_catalog_details.md` + `docs/sjec_escalator_catalog_details.md` generated.
- `src/store/useAppStore.ts`: productCategory, productMode, activeModel, escalatorConfig, conveyorConfig, guidedStep, experienceMode, focusPart, xrayMode, simMode, crowdEnabled, mechMotion, pressedFloor.

OPEN FOLLOW-UPS (Lead-owned / optional)
- Catalog has 35 standard functions vs “33” in marketing copy — reconcile catalog or copy.
- Hotspot `overspeed-governor` is tagged `product:'escalator'` in catalog — likely should be elevator.
- Presentation entry + Space-to-play binding not present in Q7 layer; confirm App/scene binds them (exit H/Esc are wired).
- Optional: drop `public/images/use-cases/<id>.webp` and `public/models/people/*.glb` — auto-detected by import.meta.glob (restart dev server after adding).
- Legacy unused GLBs/specs remain in `public/models/mech/` and `tools/sculta/`; purge after confirming no references.
- Elevator draws at 59–61 leave ~4 draws of headroom under 65.

RUN
  npm install
  npm run dev            # http://127.0.0.1:5173
  npm run build
  node verify/smoke-pass26.mjs   # uses vite preview :4174
