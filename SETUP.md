# SETUP.md — PT Prawita Karya × SJEC Spatial Showroom

Vite 8 + React 19 + three r187 (react-three-fiber 9). Static SPA: `/` (zero-WebGL landing) and `/showroom` (lazy 3D theater).

## Local (VS Code terminal, repo root)

```bash
npm ci
npm run dev          # http://127.0.0.1:5173  (/ and /showroom)
npm run typecheck    # tsc --noEmit
npm run build        # → dist/ (includes dist/_redirects for SPA deep links)
npm run preview      # http://127.0.0.1:4173
```

`VITE_SITE_URL` (in `.env`, default `https://prawitakarya.app`) is baked into the absolute OpenGraph image URL.
Override per environment: `VITE_SITE_URL=https://<host> npm run build`.

## Regenerating assets

- World stills + OG card (Task 2): `npm run build && npx vite preview --port 4173`, then in a second terminal
  `node tools/capture-world-stills.mjs` → `public/images/worlds/{hero,office,hospital,hotel,mall,transit,cargo}.webp` + `og-card.jpg`.
  Uses Playwright's Chromium (`npx playwright install chromium` once) or `CHROMIUM_PATH=/path/to/chrome`.
- Landing photos from `prawita-karya-images/`: `node tools/optimize-pk-images.mjs` → `public/images/pk/*.webp`.
- QA suite (Task 4): `node tools/qa/theater-qa.mjs` against a running preview; writes `docs/previews/theater-*.png` + `docs/previews/qa-report.json`.

## Agentic deployment — Cloudflare Pages (primary)

The site is fully static. A deployment agent holding a Cloudflare API token (Pages:Edit) runs:

```bash
npm ci
VITE_SITE_URL=https://<production-host> npm run build
npx wrangler pages deploy dist --project-name prawita-sjec-showroom --branch main
```

- First deploy creates the project if it does not exist (`npx wrangler pages project create prawita-sjec-showroom --production-branch main`).
- `dist/_redirects` (`/* /index.html 200`) makes `/showroom?world=…`, `?kiosk=1` and `#hash` links work on refresh.
- Custom domain: Cloudflare dashboard → Pages project → Custom domains (or `wrangler pages` + DNS CNAME to `<project>.pages.dev`).
- Verify after deploy: `curl -s https://<host>/showroom?world=hospital | grep -o '<div id="root">'` and the OG tags on `/`.

## Agentic deployment — Firebase Hosting (alternative)

No Firebase services are used by the app; Hosting is only an alternative static host. A deployment agent with a
Firebase CI token / service account runs:

```bash
npm ci && VITE_SITE_URL=https://<production-host> npm run build
npx firebase-tools deploy --only hosting --project <firebase-project-id>
```

with this `firebase.json` at the repo root (create it if the project is moved to Firebase):

```json
{ "hosting": { "public": "dist", "ignore": ["**/.*"], "rewrites": [{ "source": "**", "destination": "/index.html" }],
  "headers": [{ "source": "/assets/**", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] }] } }
```

Firebase ignores `_redirects`; the `rewrites` rule above does the same job.

## Budgets enforced by QA

`/` initial JS < 200 KB gz (no three.js) · `/showroom` code-split · drawCalls ≤ 65 · live textures ≤ 24 ·
`frameloop="demand"` · no postprocessing/Bloom/N8AO/transmission · 0 console errors.
