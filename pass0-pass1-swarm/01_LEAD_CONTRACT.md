# 01_LEAD_CONTRACT — Frozen Interfaces, Ownership & Phase-0/Phase-2 Rules

## 1. Zero-Overlap File Ownership Table

Every file belongs to **strictly one** role. Builders are forbidden from modifying `package.json`, `vite.config.ts`, `src/types/sjec.ts`, `src/store/useAppStore.ts`, or sibling folders.

| Agent | Owned Paths | Read Whitelist |
| :--- | :--- | :--- |
| **Lead** | `package.json`, `tsconfig*.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/types/sjec.ts`, `src/data/sjecCatalog.json`, `src/data/catalog.ts`, `src/store/useAppStore.ts`, `HANDOFF_PASS1.md` | `01_LEAD_CONTRACT.md`, `sjecCatalog.json`, `verify/CRITIQUE_REPORT.md` |
| **Builder 1 (Qwen 4 Max)** | `src/scene/**` | `B1_3D_QWEN.md`, `01_LEAD_CONTRACT.md`, `src/types/sjec.ts`, `src/data/catalog.ts`, `src/store/useAppStore.ts`, `src/scene/**` |
| **Builder 2 (DeepSeek High)** | `src/ui/**`, `src/i18n/**`, `src/index.css` | `B2_UI_DEEPSEEK.md`, `01_LEAD_CONTRACT.md`, `src/types/sjec.ts`, `src/data/catalog.ts`, `src/store/useAppStore.ts`, `src/ui/**`, `src/i18n/**` |
| **Verifier (DeepSeek High)** | `verify/**` | `VERIFIER_PLAYWRIGHT_GATE.md`, `src/types/sjec.ts` (read-only access to `src/`) |

---

## 2. Phase 0 Dependencies & Vite Config (Lead)

Install exact React 19 compatible versions (avoid `@react-three/fiber@alpha`/`beta` v10 and do NOT install `@react-three/postprocessing`):

```bash
npm create vite@latest . -- --template react-ts
npm install react@^19.0.0 react-dom@^19.0.0 three @types/three @react-three/fiber@^9.8.0 @react-three/drei zustand lucide-react
npm install -D tailwindcss@^4.0.0 @tailwindcss/vite playwright
```

`vite.config.ts` must enable `@tailwindcss/vite` and `@vitejs/plugin-react`, and split `three` into a `vendor-three` manualChunk so the app shell boots fast.

---

## 3. Frozen Contract: `src/types/sjec.ts`

Create this exact file in Phase 0 so B1 and B2 compile against identical types on turn 1:

```ts
export type Locale = 'en' | 'id';
export type StudioTheme = 'gallery-light' | 'boardroom-dark';
export type ModelId = 'sjec-m300' | 'sjec-m670';
export type HandrailPlacement = 'none' | 'rear' | 'sides' | 'three-sides';
export type CopCode = 'COB050' | 'COB070';
export type DisplayCode = 'segment-led' | 'dot-matrix' | 'lcd-10';
export type ButtonCode = 'BC001' | 'BS001';
export type DoorTypeCode = 'CO-NARROW' | 'CO-SPLAY' | 'SO-NARROW';
export type CameraPresetId =
  | 'hero-34'
  | 'interior-wide'
  | 'cop-closeup'
  | 'ceiling-detail'
  | 'door-lobby';

export interface CabinConfig {
  presetId: string | null;
  modelId: ModelId;
  capacityId: string;
  speedMs: number;
  sideWall: string;
  rearWall: string;
  frontReturn: string;
  doorFinish: string;
  ceiling: string;
  floor: string;
  handrail: string;
  handrailPlacement: HandrailPlacement;
  cop: CopCode;
  display: DisplayCode;
  button: ButtonCode;
  auxiliaryDisabilityCop: boolean; // CD-400 EN81-70
  doorType: DoorTypeCode;
}

export interface SceneMetrics {
  drawCalls: number;
  triangles: number;
  textures: number;
  geometries: number;
  dpr: number;
  carWidthM: number;
  carDepthM: number;
  carHeightM: number;
}

export interface SjecDebugBridge {
  getMetrics: () => SceneMetrics;
  setCameraPreset: (preset: CameraPresetId, instant?: boolean) => void;
  setDoorOpen: (open: boolean, instant?: boolean) => void;
  applyPreset: (presetId: string) => void;
  setLocale: (locale: Locale) => void;
  setStudioTheme: (theme: StudioTheme) => void;
  forceRender: () => void;
}

declare global {
  interface Window {
    __SJEC_DEBUG__?: SjecDebugBridge;
  }
}
```

---

## 4. Frozen Contract: `src/store/useAppStore.ts`

```ts
import { create } from 'zustand';
import {
  CabinConfig,
  CameraPresetId,
  Locale,
  ModelId,
  StudioTheme,
} from '../types/sjec';
import { getCapacitySpec, getDefaultPreset, getPresetById, sjecCatalog } from '../data/catalog';

interface AppState {
  locale: Locale;
  studioTheme: StudioTheme;
  presentationMode: boolean;
  embedMode: boolean;
  doorOpen: boolean;
  cameraPreset: CameraPresetId;
  cameraNonce: number; // increment to force re-focus even on same preset
  config: CabinConfig;

  setLocale: (locale: Locale) => void;
  setStudioTheme: (theme: StudioTheme) => void;
  togglePresentationMode: () => void;
  setPresentationMode: (v: boolean) => void;
  setDoorOpen: (open: boolean) => void;
  toggleDoorOpen: () => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  setModel: (modelId: ModelId) => void;
  setCapacity: (capacityId: string) => void;
  applyPreset: (presetId: string) => void;
  patchConfig: (partial: Partial<CabinConfig>) => void;
}
```

Rules for `useAppStore.ts`:
- Default `locale`: `'en'`
- Default `studioTheme`: `'gallery-light'`
- Default `doorOpen`: `true` (so executive immediately sees inside the luxury cabin on first load!)
- Default `cameraPreset`: `'hero-34'`
- Default `config`: seeded from official preset `'JC-002'`, `modelId: 'sjec-m300'`, `capacityId: 'm300-1000'` (1000 kg / 1600×1400×2300 mm), `speedMs: 1.75`, `auxiliaryDisabilityCop: false`.
- `embedMode`: initialized from `new URLSearchParams(window.location.search).get('embed') === '1'`.
- Calling `patchConfig` clears `presetId` to `null` (custom config) unless `presetId` is explicitly passed.
- Calling `setModel(modelId)` auto-selects the first capacity of that model and resets `speedMs` to `1.75` if supported.

---

## 5. Frozen Cross-Boundary Component Exports

- Builder 1 MUST export named `StudioCanvas` from `src/scene/StudioCanvas.tsx`:
  `export function StudioCanvas(): JSX.Element` (renders full-bleed `w-full h-full` Three.js `<Canvas>` with React ErrorBoundary + WebGL context-loss fallback UI).
- Builder 2 MUST export named `AppShell` from `src/ui/AppShell.tsx`:
  `export function AppShell({ children }: { children: React.ReactNode }): JSX.Element` (mounts full-viewport 3D container `children` underneath pointer-events-none floating HUD overlays with `pointer-events-auto` on interactive panels).

---

## 6. Phase 2 Wiring (`src/App.tsx`)

```tsx
import { useEffect } from 'react';
import { StudioCanvas } from './scene/StudioCanvas';
import { AppShell } from './ui/AppShell';
import { useAppStore } from './store/useAppStore';

export default function App() {
  const togglePresentationMode = useAppStore((s) => s.togglePresentationMode);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'h') togglePresentationMode();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePresentationMode]);

  return (
    <AppShell>
      <StudioCanvas />
    </AppShell>
  );
}
```

---

## 7. Explicit Cut & Defer List (STRICT — Do NOT Build in Pass 1)

- **DEFERRED to Pass 2:** Escalator 3D rig (`FES`/`FEH20`), Shaft X-Ray Cutaway mode, Permenaker 6/2017 clickable 3D hotspots, ARD Blackout & P/S-Wave Earthquake sequences.
- **DEFERRED to Pass 3:** PLN IDR TCO Calculator modal (`recharts`), Executive PDF export (`jsPDF`), Workbox offline PWA precaching.
- **PERMANENTLY CUT from `prawitakarya.app`:** Any Staff Login, Maintenance/Ops link, or technician routes (`prawitakarya.app` is 100% client-facing; staff ops lives on `ops.prawitakarya.app`).
- **BANNED:** `@react-three/postprocessing`, `N8AO`, `Bloom`, `MeshPhysicalMaterial.transmission`, external `.glb` fetches, external image URLs. All materials MUST be 100% procedural Canvas PBR.
