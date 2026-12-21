# HANDOFF_PASS1 — Prawita Karya × SJEC Showcase (Pass 0 + Pass 1)

## Status
- Lead gate: `npx tsc --noEmit` PASS · `npm run build` PASS (377 KB gz JS) · `npm run dev` PASS (HTTP 200, ready <1 s).
- Cycle 2 Playwright: 49/50 PASS — P0 0 · P1 1 · P2 1 · P3 3. Cycle 3 formal run PENDING.
- Cycle 2 fixes landed: B1 reports texture-churn peak 19 (was 29), Braille + TI-GOLD fixed; VT-1 ceiling partial (square LEDs + hotspot fixed, final camera pitch nudge not re-screenshotted). B2 VT-3 fixed + 189-check regression. Design audit Cycle 1 = C+ (22 tickets, B2 fixed, re-grade pending).
- Full critique + ticket ledger: `critique.md`. Reports: `verify/CRITIQUE_REPORT.md`, `verify/DESIGN_AUDIT_CYCLE1.md`, `verify/screenshots/`. B1 scratch kept in `src/scene/__verify2__/`. All dev servers stopped; ports clear.

## Exports
- `StudioCanvas` — `src/scene/StudioCanvas.tsx` (full-bleed Canvas + ErrorBoundary/context-loss fallback).
- `AppShell({ children })` — `src/ui/AppShell.tsx` (frozen HUD shell).
- `useAppStore` — `src/store/useAppStore.ts` (locale, studioTheme, presentationMode, embedMode, doorOpen, cameraPreset, cameraNonce, config; actions setLocale/setStudioTheme/togglePresentationMode/setPresentationMode/setDoorOpen/toggleDoorOpen/setCameraPreset/setModel/setCapacity/applyPreset/patchConfig).
- `src/data/catalog.ts` — catalog + helpers (`getCapacitySpec`, `getModelById`, `getDefaultPreset`, `getPresetById`, `getDefaultConfig`, `presetToConfig`, `CAMERA_PRESETS`, finish getters).
- `src/i18n/translations.ts` — `useT`, `translate`, `pickLabel`, `localized`.

## `window.__SJEC_DEBUG__`
`getMetrics()` · `setCameraPreset(preset, instant?)` · `setDoorOpen(open, instant?)` · `applyPreset(id)` · `setLocale(locale)` · `setStudioTheme(theme)` · `forceRender()`.

## Metrics (Cycle 2 / B1 final)
drawCalls 24 (≤45) · tris 1248 peak 3872 · textures 19 default, preset-cycle peak 19, churn B1-measured peak 19 · dpr 1 · M300 default 1.6×1.4×2.3 m · 1366/1024 EN+ID zero overflow/overlap · Inter Variable + JetBrains Mono loaded · 0 console errors.

## Keys / Modes
`H` presentation · `1–5` cameras · `T` theme · `D` door · `?embed=1` TopBar stripped + EmbedControls. EN default / ID toggle.

## Pass 2 Entry Points
Escalators (`FES`/`FEH20`, formulas in catalog JSON), Shaft X-Ray, Permenaker hotspots, ARD/seismic. Pass 3: TCO calculator, PDF export, PWA. Cut: staff/ops routes.

## Run
```powershell
npm run dev        # http://127.0.0.1:5173 (or --port 5174)
node verify/playwright-critic.mjs   # 50 checks + 6 screenshots + report
```
