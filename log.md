# log.md — progress (feat/spatial-pitch-theater)

## Task 0 — route spine ✅
- Cloned, audited (Pass 2.6 scene: 286 draw calls, diagonal shadow striping, crowd loader pointed at old `person_*.glb` names so no people rendered).
- `src/main.tsx` → `/` Landing (eager, zero three) | `/showroom` lazy `src/showroom/Showroom.tsx`.
- `public/_redirects` = `/* /index.html 200`.
- Build: `/` JS = index 1.8 KB gz + vendor-react 67.9 KB gz; three is lazy only.
