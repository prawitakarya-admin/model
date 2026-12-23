# decision.md — mid-build decisions (feat/spatial-pitch-theater)

- 2026-12-23 · `node_modules/` (13,459 files, Windows binaries) and `dist/` were committed despite `.gitignore`. Untracked both (`git rm --cached`); deploys must run `npm ci && npm run build`. Linux/Cloudflare builds failed on the committed Windows binaries anyway.
- Old pass contracts/handoffs moved to `docs/history/`; `pass0-pass1-swarm/` and `verify/` (Pass 2.5/2.6 audits + screenshots) deleted — superseded by `tools/qa/` and `docs/previews/theater-*.png`. `src/scene/__verify2__/` did not exist.
- Routing is a 20-line spine (`src/router.ts`), no router library. Any of `?world=`, `?kiosk=1`, `?embed=1` or a `#hash` on `/` is rewritten to `/showroom…` with `history.replaceState`.
- `vite.config.ts` gained a `vendor-react` chunk: before, React landed inside `vendor-three`, which forced the 290 KB-gz three bundle onto `/`.
- Josef pushed `prawita-karya-images/` + Pass 2.7 to main mid-build → merged (`ea0029a`). Pass 2.7 edits to the old `src/scene` were superseded by the full-quality addendum (old scene deleted, rewritten under `src/showroom/scene`). `feat-crowd-and-props-pack.bin` (4.6 MB, root) came with that push; left untouched.
- Prawita photos are resized to webp in `public/images/pk/` (`tools/optimize-pk-images.mjs`); only photos of listed references are used. The Digimap/logo files are not used (not in the verified reference list).
- three r187 removed `PCFSoftShadowMap` → `PCFShadowMap` + `shadow.radius 2.5` gives the same soft edge.
- drei `<Environment>` replaced by a one-time PMREM bake of a light-panel scene (same result as `resolution 256, frames 1`, but one texture instead of a cube + PMREM pair, which kept textures ≤ 24).
- Shadows: each built group casts through one invisible merged proxy on layer 1, so shadow pass = ~6 draws instead of one per part.
- Car doors omitted; landing doors carry the motion (the car's doors are hidden behind them at every camera position). Saves ~4 draws.
- Escalator truss and transit ribs/columns are walk-only colliders. As camera colliders they yanked the orbit camera into the wall on every azimuth.
- Elevator sim emits on `call/setDoor/place` so the demand frameloop wakes up; without it the ARD rescue sat frozen at 1.35 m.
- `VITE_SITE_URL` (absolute og:image) set to `https://prawitakarya.app` in `.env` as a placeholder. Change it to the real domain before deploy.
- HUD shipped in the Task 1 commit (stories need their buttons); Task 3 commit is the landing + HUD audit fixes.
- Orbit guard is skipped while X-ray is on: the X-ray target sits inside the shaft behind the translucent core, and the guard was pushing the camera into the wall (blank QA shot 08).
- `__SJEC_DEBUG__.setWalk / faceCop` place the walk camera directly: software GL in the QA rig walks ~0.1 m/s, so the wall-ram starts 0.5 m from the wall and the cabin shot teleports inside the car. Real-time walking is unchanged.
- Portrait FOV: 40° vertical at desktop, widening to 72° at 390×844 so phones see the whole lobby.
- Removed two spec numbers not on Josef's verified list from world tags ("30°" escalator angle, "5,000 kg" A100 load). The geometry still uses a 30° incline.
