# DESIGN.md — Gallery Light × SJEC Crimson (landing `/` + showroom HUD)

**Palette** — canvas alabaster `#F8F7F4`, paper `#FFFFFF`, ink `#141518`, ink-2 `#4A4D55`, ink-3 `#7B7E86`,
hairline `rgba(20,21,24,.14)` (1px Swiss drafting rules everywhere), SJEC crimson `#C8102E` (proof ribbon,
primary CTA, active accents only), crimson-ink `#9E0C24` (hover). No gradients on chrome, no purple/blue.

**Type pairing** — Archivo Variable at `wdth 112–125, wght 620–700`, tight tracking (−0.02em) for display;
Archivo `wdth 100, wght 400–500` for body (16/1.6); JetBrains Mono tabular numerals for every figure, kicker and
floor readout. Never Inter/Roboto.

**Grid** — 12 columns, max 1320px, 24px gutters, 64px section rhythm (112px desktop). Square corners (2px max).
Cards are hairline frames, no drop shadows; images framed with a 1px rule and a mono caption.

**Motion** — transform/opacity/colour only, 180–240ms `cubic-bezier(.2,.7,.1,1)`; no `transition: all`.
Lift-shaft floor rail eases with weighted `cubic-bezier(.65,0,.35,1)` 600ms between G→L4. Respect
`prefers-reduced-motion` (rail jumps, reveals off). 3D motion lives only in `/showroom`.

**Section map** (`/`, zero WebGL)
- Sticky header: lockup + `Spatial Showroom` badge · 01–04 jump links · EN|ID · Main Site ↗ · crimson CTA
- Hero: editorial headline, 1-sentence pitch, framed `hero.webp`, 2 CTAs → Crimson Proof Ribbon (5 figures)
- 01 Worlds: 3×2 still cards → `/showroom?world=<id>` (hover prefetches the 3D chunk)
- 02 Custom Craft: 4-step horizontal timeline (Jakarta CAD → Suzhou DOC → Robotic build/140 m tower → Riksa Uji)
- 03 Core Tech: 6 hairline cards, each deep-links to its live demo
- 04 Global Proof: Indonesia tier + Global SJEC transit tier, cert strip
- Footer: Kelapa Gading HQ, WhatsApp/Tel/Fax, prawitakarya.com ↗, Expo Kiosk, reference disclaimer
- Right-edge lift-shaft rail G·L1·L2·L3·L4 tracks the five sections

**Showroom HUD** — top bar (← Overview + lockup · Elevators|Escalators|Moving Walks · Walk|Orbit · EN|ID · Theme),
≤330px right panel (worlds, 3 stories, product-aware explorer, process modal, snapshot, WhatsApp), dismissible
hint. Panel becomes a bottom sheet under 768px. ≥72% of the viewport stays clear 3D.
