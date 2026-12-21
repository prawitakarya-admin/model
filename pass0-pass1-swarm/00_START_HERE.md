# 00_START_HERE — Prawita Karya × SJEC 3D Showcase (Pass 0 + Pass 1 OpenCode Swarm)

## Swarm Topology & Model Allocation (OpenCode + Alibaba Qwen + DeepSeek + Google AI Plus)

This Pass 0 + Pass 1 build is scoped strictly to **Passenger Elevators (`M300` MRL & `M670` Mini-MR)** with 100% procedural Canvas PBR materials, zero external `.glb`/texture downloads, English default + Bahasa Indonesia toggle, and 100% client-facing `prawitakarya.app` UX.

| Role | Recommended Model | Scope | Owns |
| :--- | :--- | :--- | :--- |
| **Lead / Coordinator** | **Helium 4 High** (or **Qwen 4 Max**) | Phase 0 scaffold + Phase 2 `tsc` wiring + Loop fix triage | `package.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/types/sjec.ts`, `src/data/*`, `src/store/useAppStore.ts` |
| **Builder 1 (3D Engine)** | **Qwen 4 Max** | Procedural R3F cabin, doors, ceilings, handrails, 2D Canvas COP, Canvas PBR generator, Iris-Xe studio lighting | `src/scene/**` |
| **Builder 2 (Executive UI)** | **DeepSeek 1214 Flash (High)** | Corporate boardroom UI, preset gallery, swatches, EN/ID i18n, camera bar, `?embed=1`, `H` presentation mode | `src/ui/**`, `src/i18n/**`, `src/index.css` |
| **Verifier & Visual Critic** | **DeepSeek 1214 Flash (High)** | `tsc`, `vite build`, headless Chromium WebGL Playwright script, 6 screenshots, structured critique report | `verify/**` |

---

## Copy-Paste Kickoff Prompt for OpenCode (Fresh Session)

Paste this directly into your **Lead** session inside your empty project repository root (after dropping the `pass0-pass1-swarm/` folder into the repo root):

```text
You are the Lead Architect running a lean 4-phase swarm + iterative Playwright critique loop to build Pass 0 and Pass 1 of the PT Prawita Karya × SJEC B2B Passenger Elevator 3D Showcase (`prawitakarya.app`).

Read ONLY `pass0-pass1-swarm/01_LEAD_CONTRACT.md` and `pass0-pass1-swarm/sjecCatalog.json` right now. Do NOT read builder specs yet.

Execute strictly in this order:
1. PHASE 0 (Lead only): Scaffold Vite + React 19 + TypeScript + Tailwind v4 + Three.js + @react-three/fiber@^9.8 + @react-three/drei + zustand + lucide-react. Copy `pass0-pass1-swarm/sjecCatalog.json` to `src/data/sjecCatalog.json`. Write the frozen contract files listed in `01_LEAD_CONTRACT.md` (`src/types/sjec.ts`, `src/data/catalog.ts`, `src/store/useAppStore.ts`, placeholder `src/App.tsx`). Verify `npx tsc --noEmit` passes and `npm run dev` boots cleanly before fanning out.
2. PHASE 1 (Parallel Builders — ZERO file overlap):
   - Spawn Builder 1 (Qwen 4 Max): "Read ONLY `pass0-pass1-swarm/B1_3D_QWEN.md`, `pass0-pass1-swarm/01_LEAD_CONTRACT.md`, `src/types/sjec.ts`, `src/data/catalog.ts`, and `src/store/useAppStore.ts`. Implement all files under `src/scene/**`. Zero repo scans, zero peer spec reads, zero edits outside `src/scene/**`."
   - Spawn Builder 2 (DeepSeek 1214 Flash High): "Read ONLY `pass0-pass1-swarm/B2_UI_DEEPSEEK.md`, `pass0-pass1-swarm/01_LEAD_CONTRACT.md`, `src/types/sjec.ts`, `src/data/catalog.ts`, and `src/store/useAppStore.ts`. Implement all files under `src/ui/**`, `src/i18n/**`, and `src/index.css`. Zero repo scans, zero peer spec reads, zero edits outside your owned paths."
3. PHASE 2 (Lead Diagnostic-Driven Integration): Wire `src/App.tsx` to mount `StudioCanvas` and `AppShell`. Run `npx tsc --noEmit` and `npm run build`. Fix any cross-boundary type mismatch strictly from compiler errors without re-reading full builder files.
4. PHASE 3 (Iterative Playwright Critique & Polish Loop — MAX 3 CYCLES):
   - Spawn Verifier/Critic (DeepSeek 1214 Flash High): "Read ONLY `pass0-pass1-swarm/VERIFIER_PLAYWRIGHT_GATE.md` and `src/types/sjec.ts`. Build and run `verify/playwright-critic.mjs` against the live Vite dev server with `--enable-unsafe-swiftshader`, capture all 6 screenshots into `verify/screenshots/`, and emit `verify/CRITIQUE_REPORT.md` with PASS/FAIL grades and exact visual/DOM defect tickets."
   - Inspect `verify/CRITIQUE_REPORT.md` (and screenshots if vision is available). If ANY P0 or P1 defect exists (blank/dark render, z-fighting, misaligned COP/handrail, draw calls > 45, UI overlap at 1366x768 or 1024x768, console error, broken EN/ID toggle), dispatch ONLY the owning builder (B1 for `src/scene/**`, B2 for `src/ui/**`) with the exact defect list for a surgical fix pass, then re-run `verify/playwright-critic.mjs`.
   - Stop immediately once all P0/P1 gates are GREEN (or after Cycle 3).
5. FINAL HANDOFF: Emit a compact `< 2 KB` `HANDOFF_PASS1.md` listing exported hooks, `window.__SJEC_DEBUG__` API, verified metrics, and Pass 2 entry points, then print the exact `npm run dev` command for user review.
```
