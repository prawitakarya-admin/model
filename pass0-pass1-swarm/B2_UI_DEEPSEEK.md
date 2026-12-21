# B2_UI_DEEPSEEK — Corporate Executive UI, i18n & Configurator Dock

**Reading Whitelist:** Read ONLY `pass0-pass1-swarm/B2_UI_DEEPSEEK.md`, `pass0-pass1-swarm/01_LEAD_CONTRACT.md`, `src/types/sjec.ts`, `src/data/catalog.ts`, `src/store/useAppStore.ts`, and your owned files under `src/ui/**`, `src/i18n/**`, and `src/index.css`. Start editing immediately. Zero repo scans, zero peer spec reads, zero edits outside your owned paths.

## Aesthetic Direction (Boardroom Architectural Precision)

Design a razor-sharp, restrained **corporate engineering showcase UI** worthy of a C-suite boardroom pitch in Jakarta (think Porsche/Bang & Olufsen/KONE Studio architectural minimalism — clean slate/obsidian glass panels, fine 1px hairline borders, crisp monospace technical codes like `SC-202`, `COB050`, `1600×1400 mm`, subtle SJEC crimson `#C8102E` accent sparingly used ONLY for active indicator ticks and brand badge).
- **100% Client-Facing:** ZERO staff login, ZERO ops/maintenance links.
- **Zero Default Scrollbars:** Hide or style thin custom scrollbars (`scrollbar-width: none` or 4px subtle translucent rail) inside the config dock so Windows/Linux never show ugly chunky browser scrollbars.
- **No Overlapping 3D Hero:** The 3D elevator cabin is the star. Keep `TopBar` slim (`52px`), right-hand `ConfigDock` compact (`340px` max width on desktop, collapsible via toggle button so salesmen can maximize the 3D viewport), and bottom `CameraBar` floating and minimal.

## Owned Files to Create

1. `src/index.css` — Tailwind v4 import (`@import "tailwindcss";`), clean Inter/system-ui + monospace font stack, custom slim/hidden scrollbar rules, smooth theme transitions.
2. `src/i18n/translations.ts` — Complete, natural **English (`en`, default)** and **Bahasa Indonesia (`id`)** dictionary + `useT()` hook reading `locale` from `useAppStore`. Every visible label, tab, tooltip, preset tag, and technical spec caption must translate cleanly with zero hardcoded stray strings.
3. `src/ui/AppShell.tsx` — Named export `AppShell({ children })`. Full-viewport `h-screen w-screen overflow-hidden relative select-none` layout adapting cleanly to `gallery-light` and `boardroom-dark` themes. Respects `presentationMode` (hides TopBar & ConfigDock, shows tiny translucent corner pill `"Press H to exit"` / `"Tekan H untuk keluar"`) and `embedMode` (`?embed=1` strips top brand header and keeps only compact configurator + camera bar for iframe embedding on `prawitakarya.com`).
4. `src/ui/TopBar.tsx` — Slim floating executive header:
   - Left: **PT Prawita Karya × SJEC** crisp typographic brand lockup + `"Commercial Passenger Showcase"` subtitle.
   - Center: Model switcher pills (`M300 MRL` | `M670 Mini-MR`) + quick Capacity dropdown (`630 kg`, `800 kg`, `1000 kg`, `1600 kg`, etc., showing live `W×D mm` & persons).
   - Right: Door Open/Close toggle button, Studio Theme toggle (Light Gallery / Dark Boardroom), `EN | ID` pill switch, Presentation Mode (`H`) icon button, and Dock collapse/expand button.
5. `src/ui/ConfigDock.tsx` — Collapsible right-side executive drawer (`w-[340px]` desktop, `w-[300px]` at `1024px` iPad) with 5 clean icon+label tabs:
   - **Tab 1: `Presets` (`Preset`)** — 7 official SJEC cabin preset cards (`JC-002`, `JC-103`, `JR-001`, `JC-003B`, `JC-102`, `JH-001`, `JR-104`) showing series badge, color-chip preview strip (wall + ceiling + floor), and 1-click apply.
   - **Tab 2: `Walls` (`Dinding`)** — Individual swatch selectors for **Side Walls**, **Rear Wall**, **Front Return**, and **Door Finish** using the 11 official SJEC finishes (`HS-001`, `HS-002`, `ES-002`, `ES-003`, `TI-DARK`, `TI-BRONZE`, `TI-GOLD`, `TI-GOLD-ET`, `FM088`, `FM102`, `RAL7035`) + quick `"Sync Front & Doors"` convenience button.
   - **Tab 3: `Ceiling & Floor` (`Plafon & Lantai`)** — Selector cards for all 6 official ceilings (`SC-101`, `SC-104`, `SC-112`, `SC-202`, `SC-203`, `SC-503` showing height `100mm`/`150mm`) and 7 floors (`BN2031`, `BN2038`, `DP-001`, `DP-004`, `DS-007`, `DS-010`, `FL-103`).
   - **Tab 4: `Fixtures` (`Panel & Pintu`)** — Handrail model (`HC-001`, `HC-002`, `HC-003`, `HC-102`, `HC-104`) + Placement segmented control (`None` / `Rear` / `Sides` / `3 Sides`), COP location (`COB050` Front / `COB070` Side), Display type (`Segment LED` / `Dot-Matrix` / `10" TFT LCD`), Button style (`BC001` / `BS001`), **EN 81-70 Disability COP (`CD-400`)** toggle switch, and Door Type (`CO-NARROW` / `CO-SPLAY` / `SO-NARROW`).
   - **Tab 5: `Specs` (`Spesifikasi`)** — Clean architectural specification summary sheet of the active configuration: Model, Drive, Controller, Car Interior (`CW × CD × CH mm`), Door Clear Opening (`W × H mm`), Shaft Envelope (`SW × SD mm`), Min Pit / Overhead, active SJEC finish code summary table, SJEC core tech cards (`PM Gearless`, `N-Curve`, `Regen + 90% Standby`, `100+ Protections`), and PT Prawita Karya Indonesia credentials (`1,000+ units`, `22 provinces`, `12 standby cities`, `KCIC Halim Station`).
6. `src/ui/CameraBar.tsx` — Bottom-left/center floating pill bar with 5 instant camera bookmarks (`3/4 View`, `Interior`, `COP Panel`, `Ceiling`, `Lobby Doors`) with active state highlight + live compact spec badge (`M300 · 1000 kg · 1600×1400 mm · JC-002`).

## Strict Responsive & Verification Data Attributes
Add stable `data-testid` attributes so Playwright can drive non-vacuous checks cleanly:
- `data-testid="locale-toggle"`
- `data-testid="theme-toggle"`
- `data-testid="door-toggle"`
- `data-testid="presentation-toggle"`
- `data-testid="model-sjec-m300"`, `data-testid="model-sjec-m670"`
- `data-testid="tab-presets"`, `data-testid="tab-walls"`, `data-testid="tab-ceiling-floor"`, `data-testid="tab-fixtures"`, `data-testid="tab-specs"`
- `data-testid="preset-JC-002"`, `data-testid="preset-JR-104"`, `data-testid="preset-JH-001"` (pattern `preset-${id}`)
- `data-testid="toggle-cd400"`
- `data-testid="cam-hero-34"`, `data-testid="cam-interior-wide"`, `data-testid="cam-cop-closeup"`, `data-testid="cam-ceiling-detail"`, `data-testid="cam-door-lobby"`

Ensure zero horizontal scrollbars or overlapping elements at both **`1366×768`** (Axioo Hype G12 laptop) and **`1024×768`** (iPad landscape).
