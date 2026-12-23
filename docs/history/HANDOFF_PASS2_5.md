# HANDOFF_PASS2_5 — Prawita Karya × SJEC
**GATES:** `tsc` + build + smoke PASS; 0 console errors/pageerrors/context loss; overlay visible; Office→Engineer→X-Ray+Escalator verified.
**METRICS:** Office elevator drawCalls 59 · tris 82,547 · textures 18 · `sculta-glb`. Escalator X-Ray 48 draws · 51,976 tris · 9 textures. JS ~465 KB gz (≤750 KB). `frameloop="demand"`, Env 256/frames=1, no banned stack.
**GLBs** (`public/models/hero/`, 816,928 B total): Q1 pm-traction 139,988 · car-balustrade 84,332 · newel-cap 49,044 (7,604 tris, 0.26 MB). Q2 cop-bezel 36,352 · fob340 73,552 · button-round 67,824 · button-square 33,460 · corporate-figure 128,184 · stretcher 204,192 (18,654 tris, 0.52 MB). Sources: `tools/sculta/`.
**STORE:** `showUseCaseOverlay, useCase, experienceMode, guidedStep, focusTarget, focusNonce, crowdEnabled, mechMotion, pressedFloor` + actions `selectUseCase, skipToEngineer, dismissUseCasePicker, setExperienceMode, setGuidedStep, focusPart, setCrowdEnabled, setMechMotion, setPressedFloor`.
**CATALOG:** `USE_CASE_PRESETS, MACHINE_EXPLAINER, getUseCasePreset`.
**SCENE:** `CameraRig`, `PerformanceGuard`, `StudioStage/Canvas`, `UseCaseEnvironment`, `LobbyPortal`, `ArchitecturalCrowd`, `CabinAssembly`, `DoorAssembly`, `CopHardware3D`, `ShaftXRayRig`, `EscalatorRig`.
**LOADERS:** `MechAssetLoader` (`PmTractionAsset, CarBalustradeAsset, NewelCapAsset`); `PropAssetLoader` (`CopBezelAsset, Fob340Asset, ButtonRoundAsset, ButtonSquareAsset, StretcherAsset, useCorporateFigureGeometries`). GLBs merged to 1 draw call each + fallbacks.
**UI:** `UseCaseOverlay, GuidedWizard, TopBar, ConfigDock, CameraBar, AppShell`; EN/ID parity. `__SJEC_DEBUG__` adds `setUseCase, dismissUseCasePicker, setExperienceMode, setGuidedStep, focusPart, setCrowdEnabled, setMechMotion`.
**KEYS:** G mode · W crowd · M motion · X X-Ray · E elevator/escalator · Space play/pause · legacy H/1–5/T/D.
**RUN:** `npm run dev` → http://127.0.0.1:5173 (`?mode=pro` skips overlay, `?embed=1` embed).
