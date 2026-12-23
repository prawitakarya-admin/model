# HANDOFF_PASS2_6 — Prawita Karya × SJEC Clean Rebuild

STATUS
- Branch: pass-2.6-rebuild. Lead implemented all Pass 2.6 files after 7 bailian-cli/qwen4-max spawns failed with InvalidApiKey.
- Gates: npx tsc --noEmit PASS; npm run build PASS (JS ~419 KB gz); Playwright smoke PASS (0 console/page errors, contextLost false, 6 use-case cards, Escalator mode shows System Type not Machine Type, Elevator mode shows Machine Type).
- Smoke metrics: drawCalls 288 (over 65 budget — batch/instance optimization pending), tris 10.6k–25.8k, textures 8–11 (≤24), dpr 1.

CATALOG / TYPES
- src/types/sjec.ts + src/data/sjecCatalog.json + src/data/catalog.ts: product categories elevator/observation/cargo/escalator/conveyor; models M300/M670/S810/A100/S100/HC-101/HC-007/HC-012/HC-010; FES-302/352/303, FEH302/303/352, FEH20, FET10/12, FEF10/12, FEW, FEB-302; 20 cabin presets; ceilings, walls, floors, handrails, COP/FOB/buttons/lanterns; 33 elevator functions; 51-row EN 115 matrix.
- docs/sjec_elevator_catalog_details.md + docs/sjec_escalator_catalog_details.md generated.
- src/store/useAppStore.ts: productCategory, productMode, activeModel, escalatorConfig, conveyorConfig, guidedStep, experienceMode, focusPart, xrayMode, simMode, crowdEnabled, mechMotion, pressedFloor.

SCENE / UI
- Q1 AssetLoader + 9 GLBs in public/models/mech/ (≈970 KB).
- Q2 StudioCanvas/Stage/CameraRig/PerformanceGuard/DebugBridge; bounded rooms x±6/z−5..9 elevator, x±12/z±16 escalator.
- Q3 EnclosedEnvironment + LobbyPortal; Q4 Cabin/Cop/Doors/Ceiling/Observation + pbrLibrary; Q5 ShaftXRayRig/mech/sim/RiggedPeople; Q6 Escalator rig/math/steps/balustrade/truss; Q7 UI/i18n/CSS.
- App shortcuts: G, X, M, Space, H, T, D, W, E, 1–6.

NEXT (qwen4-max on laptop)
- Use handoff.md launch prompts. Priority: reduce drawCalls ≤65 (merge static geometry, instance COP buttons, shadow autoUpdate false), visual pass on RTX, optional Mixamo GLBs in public/models/people/.

RUN
npm run dev -> http://127.0.0.1:5173
node verify/smoke-pass26.mjs (uses vite preview :4174)
