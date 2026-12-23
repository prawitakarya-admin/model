# decision.md — mid-build decisions (feat/spatial-pitch-theater)

- 2026-12-23 · `node_modules/` (13,459 files, Windows binaries) and `dist/` were committed despite `.gitignore`. Untracked both (`git rm --cached`); deploys must run `npm ci && npm run build`. Linux/Cloudflare builds failed on the committed Windows binaries anyway.
- Old pass contracts/handoffs moved to `docs/history/`; `pass0-pass1-swarm/` and `verify/` (Pass 2.5/2.6 audits + screenshots) deleted — superseded by `tools/qa/` and `docs/previews/theater-*.png`. `src/scene/__verify2__/` did not exist.
- Routing is a 20-line spine (`src/router.ts`), no router library. Any of `?world=`, `?kiosk=1`, `?embed=1` or a `#hash` on `/` is rewritten to `/showroom…` with `history.replaceState`.
- `vite.config.ts` gained a `vendor-react` chunk: before, React landed inside `vendor-three`, which forced the 290 KB-gz three bundle onto `/`.
- "Prawita Karya Images" folder was not in the repo on any branch at build time → landing uses the generated world stills only.
