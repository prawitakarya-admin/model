# SJEC Elevator Catalog — Authoritative Details

Source: SJEC-O-ELCP-20241101 (27 PDF pages / printed pp. 01–50).

## Manufacturer

```json
{
  "distributor": "PT Prawita Karya",
  "oem": "SJEC Corporation (Suzhou Jiangnan Jiajie Elevator Co., Ltd.)",
  "oem_founded": 1992,
  "authorized_since": 2006,
  "catalog_refs": [
    "SJEC-O-ELCP-20241101 (Elevator)",
    "SJEC-O-ELCP-20231121 (Escalator)"
  ],
  "address": "28 Weixin Road, Ecological Hub, 215122 Suzhou, P.R. China",
  "contact": {
    "email": "sjecinfo@sjec.com.cn",
    "tel": "86-512-62745790",
    "fax": "86-512-62810633",
    "web": "www.sjec.com.cn"
  },
  "oem_facts": {
    "land_area_m2": 200000,
    "manufacturing_area_m2": 140000,
    "test_tower_m": 140,
    "max_tested_speed_ms": 10,
    "annual_capacity_elevators": 20000,
    "annual_capacity_escalators": 10000,
    "countries_exported": 100,
    "manpower": 2700,
    "high_rise_escalator_rise_m": 33.5,
    "manufacturing_tech": [
      "6 sheet-metal lines",
      "SALVAGNINI Flexible Sheet-Metal Lines",
      "KUKA Welding Robots",
      "SMT Automatic Electronic Line"
    ],
    "certifications": [
      "ISO 9001:2015 (DNV)",
      "ISO 14001:2015 (DNV)",
      "ISO 45001:2018 (DNV)",
      "SA8000 (TUV)",
      "CE EN 81-20/50 (TUV)",
      "EMC EN 12015/12016",
      "EAC",
      "NETEC",
      "CNAS/ILAC Lab"
    ]
  },
  "indonesia_footprint": {
    "units_installed": "1,000+",
    "provinces": 22,
    "certifications": [
      "ISO 9001:2015",
      "ISO 37001:2016"
    ],
    "standby_cities": [
      "Jakarta",
      "Surabaya",
      "Medan",
      "Batam",
      "Pekanbaru",
      "Palembang",
      "Bandung",
      "Solo",
      "Denpasar",
      "Makassar",
      "Manado",
      "Semarang"
    ],
    "flagship_projects": [
      "KCIC Halim Station",
      "Apartment Bale Hinggil",
      "La Grande Tamansari",
      "Tamansari Hive",
      "Q Big BSD",
      "Mall Artha Gading",
      "Solo Paragon",
      "RS Mardi Rahayu Kudus"
    ]
  },
  "core_tech_highlights": [
    {
      "id": "pm-gearless",
      "title_en": "PM Synchronous Gearless Traction",
      "title_id": "Mesin Traksi Gearless PM Sinkron",
      "metric": "30–60% less power",
      "summary_en": "Oil-free permanent magnet direct drive cuts energy 30–60% vs geared systems with ultra-low noise and vibration.",
      "summary_id": "Penggerak langsung magnet permanen bebas oli hemat energi 30–60% dibanding sistem geared dengan kebisingan rendah."
    },
    {
      "id": "ecom-all-in-one",
      "title_en": "All-in-One VVVF + N-Curve Direct Landing",
      "title_id": "Kontrol All-In-One VVVF + Kurva-N",
      "metric": "Zero creeping",
      "summary_en": "Integrated motor drive and logic board computes optimal N-curve distance profiles for direct floor leveling without creeping.",
      "summary_id": "Inverter dan logika terintegrasi menghitung kurva-N optimal untuk pendaratan lantai langsung tanpa merayap."
    },
    {
      "id": "regen-hibernation",
      "title_en": "Regenerative Drive & 90% Standby Auto-Wakeup",
      "title_id": "Penggerak Regeneratif & Tidur Otomatis 90%",
      "metric": "20–40% regen / 90% standby",
      "summary_en": "Braking energy feeds back to the building supply while auto-hibernation cuts standby draw up to 90%.",
      "summary_id": "Energi pengereman dikembalikan ke jaringan gedung dan hibernasi otomatis menghemat hingga 90% daya siaga."
    },
    {
      "id": "safety-100",
      "title_en": "33 Standard Functions + EN 81/115 Safety",
      "title_id": "33 Fungsi Standar + Keselamatan EN 81/115",
      "metric": "EN 81-20/50 · EN 115",
      "summary_en": "Standard ARD blackout rescue (MRL), 2D/3D light curtain, anti-door-lock bridge, seismic, fireman Phase I/II and full escalator safety chain.",
      "summary_id": "ARD penyelamat mati lampu (MRL), tirai cahaya 2D/3D, anti-bridge kunci pintu, gempa, fireman Fase I/II dan rantai keselamatan eskalator lengkap."
    }
  ],
  "discrepancies": [
    "Regenerative savings: p. 14 states 20–40% vs p. 27 functions table states ~30% depending on lift type and capacity.",
    "Floor code naming: car pages cite DS-001…DS-011 and FL-103 while flooring catalog lists DP-001…DP-009 and D-001…D-004.",
    "Ceiling codes DA630, SC-202, SC-502, SC-503, SC-301, SC-303, SC-304, SC-504 are cited in car pages but not standalone on ceiling catalog pages 37–38.",
    "Etched stainless codes HQ-21 and GY-055 are not among swatch samples ES-002–ES-005 on p. 40.",
    "FEH20 layout table prints FEHxxx model codes and includes 27.3°/23.2° inclinations beyond the 30° specs page.",
    "R3 reaction formulas print L while R1/R2 use L2/L1 — confirm span definitions with SJEC structural engineering.",
    "FEB trolley conveyor is explicitly outside EN 115 compliance scope."
  ]
}
```

## Elevator Models

### M300 — MRL · Machine Room-Less
Compact gearless MRL traction tucked inside the hoistway — no rooftop plant room.

Drive: PM synchronous gearless traction; Controller: All-in-one VVVF E-COM; ARD: standard; Speeds: 1, 1.5, 1.75, 2, 2.5 m/s.

| Capacity | kg | Persons | Car W×D×H (mm) | Door (mm) |
|---|---|---|---|---|
| m300-630 | 630 | 8 | 1100×1400×2300 | 800×2100 |
| m300-800 | 800 | 10 | 1350×1400×2300 | 800×2100 |
| m300-1000 | 1000 | 13 | 1600×1400×2300 | 900×2100 |
| m300-1600 | 1600 | 21 | 2000×1500×2400 | 1100×2100 |

### M670 — Mini-MR · Machine Room Above
Walk-in mini machine room over the shaft for high capacities and easy service.

Drive: PM synchronous gearless traction; Controller: All-in-one VVVF E-COM; ARD: standard; Speeds: 1, 1.5, 1.75, 2, 2.5 m/s.

| Capacity | kg | Persons | Car W×D×H (mm) | Door (mm) |
|---|---|---|---|---|
| m670-1000 | 1000 | 13 | 1600×1400×2350 | 900×2100 |
| m670-1350 | 1350 | 18 | 1800×1500×2400 | 1000×2100 |
| m670-1600-bed | 1600 | 21 | 1400×2400×2400 | 1100×2100 |
| m670-2000 | 2000 | 26 | 2000×1700×2450 | 1100×2100 |

### S810 — Mini-MRL · Gearless
Ultra-compact gearless MRL for tight shafts and modern low-rise cores.

Drive: PM synchronous gearless traction; Controller: All-in-one VVVF E-COM; ARD: standard; Speeds: 1, 1.5, 1.75, 2 m/s.

| Capacity | kg | Persons | Car W×D×H (mm) | Door (mm) |
|---|---|---|---|---|
| s810-630 | 630 | 8 | 1100×1300×2300 | 800×2100 |
| s810-800 | 800 | 10 | 1350×1350×2300 | 800×2100 |
| s810-1000 | 1000 | 13 | 1600×1400×2300 | 900×2100 |
| s810-1350 | 1350 | 18 | 1800×1500×2350 | 1000×2100 |

### A100 — Cargo Elevator · Up to 5,000 kg
Ribbed steel cargo platform, reinforced bumper rails and heavy-duty door operator.

Drive: Heavy-duty PM synchronous gearless traction; Controller: All-in-one VVVF E-COM heavy duty; ARD: standard; Speeds: 0.5, 1, 1.5, 1.75 m/s.

| Capacity | kg | Persons | Car W×D×H (mm) | Door (mm) |
|---|---|---|---|---|
| a100-2000 | 2000 | 26 | 2000×2600×2400 | 1400×2200 |
| a100-3000 | 3000 | 40 | 2200×3000×2500 | 1600×2200 |
| a100-4000 | 4000 | 53 | 2400×3300×2500 | 1700×2200 |
| a100-5000 | 5000 | 66 | 2600×3600×2600 | 1800×2200 |

### S100 — MRL Cargo Elevator
Machine-room-less cargo solution for logistics hubs and back-of-house service.

Drive: Heavy-duty PM synchronous gearless traction; Controller: All-in-one VVVF E-COM; ARD: standard; Speeds: 0.5, 1, 1.5 m/s.

| Capacity | kg | Persons | Car W×D×H (mm) | Door (mm) |
|---|---|---|---|---|
| s100-1600 | 1600 | 21 | 1800×2400×2400 | 1300×2200 |
| s100-2500 | 2500 | 33 | 2100×2800×2450 | 1500×2200 |
| s100-4000 | 4000 | 53 | 2400×3200×2500 | 1700×2200 |

### HC-101 — Observation Lift · Square
Full-height laminated glass square panoramic cabin with hairline stainless frame.

Drive: PM synchronous gearless traction; Controller: All-in-one VVVF E-COM; ARD: standard; Speeds: 1, 1.5, 1.75 m/s.

| Capacity | kg | Persons | Car W×D×H (mm) | Door (mm) |
|---|---|---|---|---|
| hc101-800 | 800 | 10 | 1400×1400×2300 | 800×2100 |
| hc101-1000 | 1000 | 13 | 1500×1500×2300 | 900×2100 |

### HC-007 — Observation Lift · Semi-Circle
Semi-circular glass viewing capsule with illuminated upper and lower covers.

Drive: PM synchronous gearless traction; Controller: All-in-one VVVF E-COM; ARD: standard; Speeds: 1, 1.5, 1.75 m/s.

| Capacity | kg | Persons | Car W×D×H (mm) | Door (mm) |
|---|---|---|---|---|
| hc007-800 | 800 | 10 | 1500×1600×2300 | 800×2100 |
| hc007-1000 | 1000 | 13 | 1600×1700×2350 | 900×2100 |

### HC-012 — Observation Lift · Hexagon
Faceted hexagonal glass panorama with mirror and etched stainless mullions.

Drive: PM synchronous gearless traction; Controller: All-in-one VVVF E-COM; ARD: standard; Speeds: 1, 1.5, 1.75 m/s.

| Capacity | kg | Persons | Car W×D×H (mm) | Door (mm) |
|---|---|---|---|---|
| hc012-1000 | 1000 | 13 | 1800×1800×2350 | 900×2100 |
| hc012-1350 | 1350 | 18 | 1900×1900×2400 | 1000×2100 |

### HC-010 — Observation Lift · Semi-Circle
Quarter-circular illuminated acrylic crown over a semi-circular glass cabin.

Drive: PM synchronous gearless traction; Controller: All-in-one VVVF E-COM; ARD: standard; Speeds: 1, 1.5, 1.75 m/s.

| Capacity | kg | Persons | Car W×D×H (mm) | Door (mm) |
|---|---|---|---|---|
| hc010-800 | 800 | 10 | 1400×1600×2300 | 800×2100 |
| hc010-1000 | 1000 | 13 | 1500×1700×2350 | 900×2100 |

## 20 Car Styles

| ID | Series | Name | Ceiling | Side wall | Rear wall | Front return | Door | Floor | Handrail | COP / Display / Button |
|---|---|---|---|---|---|---|---|---|---|---|
| STD-WIDE | Standard | Standard Wide Car | SC-101 | RAL7035 | RAL7035 | RAL7035 | RAL7035 | BN2031 | HC-001 (rear) | COB050 / segment-led / BC001 |
| STD-DEEP | Standard | Standard Deep Car | SC-103 | RAL7035 | RAL7035 | RAL7035 | RAL7035 | BN2038 | HC-001 (rear) | COB050 / segment-led / BC001 |
| JR-001 | Classical | JR-001 Wide Car | SC-101 | HS-001 | HS-001 | HS-001 | HS-001 | BN2031 | HC-001 (rear) | COB050 / segment-led / BC001 |
| JR-004 | Classical | JR-004 Deep Car | SC-104 | HS-001 | HS-001 | HS-001 | HS-001 | BN2038 | HC-001 (rear) | COB050 / segment-led / BC001 |
| JR-101B | JR Series | JR-101B Mirror & HQ-21 | SC-112 | HS-002 | HQ-21 | HS-002 | HS-002 | DS-005 | HC-003 (rear) | COB050 / segment-led / BC001 |
| JR-102B | JR Series | JR-102B ES-003 & Hairline | SC-101 | ES-003 | HS-001 | HS-001 | HS-001 | DS-001 | HC-003 (rear) | COB050 / segment-led / BC001 |
| JR-103 | JR Series | JR-103 DA630 & GY-055 | DA630 | GY-055 | HS-002 | HS-002 | HS-002 | DS-006 | HC-003 (rear) | COB050 / segment-led / BC001 |
| JR-104 | JR Series | JR-104 Golden-Ti ES-002 | SC-104 | TI-GOLD | TI-GOLD-ET | TI-GOLD | TI-GOLD | FL-103 | HC-003 (rear) | COB050 / segment-led / BC001 |
| JC-002 | JC Series | JC-002 Dark-Ti & Mirror | SC-202 | HS-002 | TI-DARK | HS-002 | HS-002 | DS-007 | HC-002 (rear) | COB070 / lcd-10 / BC001 |
| JC-003B | JC Series | JC-003B Hairline & Etched | SC-203 | HS-001 | ES-003 | HS-001 | HS-001 | DS-008 | HC-002 (sides) | COB070 / lcd-10 / BC001 |
| JC-102 | JC Series | JC-102 Bronze-Ti & FM102 | SC-502 | TI-BRONZE | FM102 | TI-BRONZE | TI-BRONZE | DS-009 | HC-003 (sides) | COB050 / segment-led / BC001 |
| JC-103 | JC Series | JC-103 Dark-Ti & Etched | SC-503 | TI-DARK | ES-003 | TI-DARK | TI-DARK | DS-010 | HC-003 (rear) | COB050 / segment-led / BC001 |
| JH-001 | JH Series | JH-001 Walnut & Mirror | SC-301 | WOOD-WALNUT | WOOD-WALNUT | HS-002 | HS-002 | DS-001 | HC-003 (rear) | COB050 / segment-led / BC001 |
| JH-003 | JH Series | JH-003 Golden-Ti Classic | SC-303 | TI-GOLD | TI-GOLD-ET | TI-GOLD | TI-GOLD | DS-002 | HC-003 (three-sides) | COB050 / segment-led / BC001 |
| JH-004B | JH Series | JH-004B Golden-Ti & Marble | SC-304 | TI-GOLD-ET | MARBLE-WALL | TI-GOLD-M | TI-GOLD-M | DS-003 | HC-104 (sides) | COB050 / segment-led / BC001 |
| JH-101B | JH Series | JH-101B Brass Marble | SC-504 | MARBLE-WALL | TI-GOLD-M | TI-GOLD-M | TI-GOLD-M | DS-011 | HC-003 (rear) | COB050 / segment-led / BC001 |
| VC-003 | VC Series | VC-003 Golden-Ti Etched | SC-113 | TI-GOLD-ET | HS-001 | HS-001 | HS-001 | BN2031 | HC-102 (rear) | COB050 / segment-led / BC001 |
| VC-005 | VC Series | VC-005 Mirror & Wood | SC-108 | HS-002 | HS-002 | HS-001 | HS-001 | D-001 | HC-601 (rear) | COB050 / segment-led / BC001 |
| VC-007 | VC Series | VC-007 Golden-Ti Loft | SC-113 | TI-GOLD-M | TI-GOLD-ET | TI-GOLD-M | TI-GOLD-M | D-002 | HC-102 (rear) | COB050 / segment-led / BC001 |
| VC-008A | VC Series | VC-008A Champagne-Ti | DA630 | TI-CHAMP | TI-CHAMP | TI-CHAMP | TI-CHAMP | D-003 | HC-003 (rear) | COB050 / segment-led / BC001 |

## Ceilings & Roofs

| Code | Height | Materials | Ventilation / Options |
|---|---|---|---|
| SC-101 | 100 mm | Silver gray painted steel + acrylic panel | Direct ventilation |
| SC-103 | 100 mm | Silver gray painted steel + acrylic panel | Direct ventilation |
| SC-104 | 100 mm | Hairline / mirror SS + acrylic board + LED lamps | Direct ventilation; emergency exit |
| SC-108 | 70 mm | Hairline / mirror SS + LED lamps | Direct ventilation |
| SC-111 | 100 mm | Hairline / mirror SS + acrylic board + LED lamps | Direct ventilation; emergency exit |
| SC-112 | 100 mm | Hairline SS + acrylic board + LED lighting & lamps | Direct ventilation; emergency exit |
| SC-113 | 100 mm | Hairline / mirror SS + acrylic board + LED lamps | Direct ventilation; emergency exit |
| SC-114 | 100 mm | Hairline / mirror SS + acrylic board + LED lamps | Direct ventilation; emergency exit |
| SC-202 | 150 mm | Dark-Ti hairline SS + acrylic board (splits over 1600 mm) |  |
| SC-203 | 150 mm | Hairline / mirror SS + LED lamps |  |
| SC-301 | 150 mm | Mirror SS + etched mirror SS + LED |  |
| SC-303 | 150 mm | Mirror SS + acrylic board + LED lamps |  |
| SC-304 | 150 mm | Golden-Ti etched mirror SS + suspended lighting + LED |  |
| SC-502 | 150 mm | Mirror SS + LED lamps (excluding lighting height) |  |
| SC-503 | 150 mm | Mirror SS + LED lamps + acrylic board |  |
| SC-504 | 150 mm | Sandblasted SS + mirror SS + LED lamps |  |
| DA602 | — mm | Painted steel RAL7036 + LED light (no suspended ceiling) | Direct ventilation; car roof |
| DA603 | — mm | Painted steel RAL7036 + LED light (≤ 1,150 kg) | Direct ventilation; car roof |
| DA630 | 150 mm | Mirror SS + acrylic board + LED lighting & lamps |  |

## Walls / Etched SS / Laminates

- **RAL7035** — Painted Steel · Light Grey
- **RAL7036** — Painted Steel · Platinum Grey
- **RAL9006** — Painted Steel · White Aluminium
- **RAL9004** — Painted Steel · Signal Black
- **RAL9010** — Painted Steel · Pure White
- **RAL1015** — Painted Steel · Light Ivory
- **RAL6019** — Painted Steel · Pastel Green
- **RAL6027** — Painted Steel · Light Green
- **HS-001** — Hairline Stainless Steel
- **HS-002** — Mirror Stainless Steel
- **ES-002** — Etched Mirror SS · Grid Motif
- **ES-003** — Etched Mirror SS · Horizontal Band
- **ES-004** — Etched Mirror SS · Geometric Weave
- **ES-005** — Etched Mirror SS · Stippled Pebble
- **HQ-21** — Etched Mirror SS HQ-21
- **GY-055** — Etched Mirror SS GY-055
- **TI-DARK** — Dark-Ti Hairline Stainless Steel
- **TI-BRONZE** — Bronze-Ti Mirror Stainless Steel
- **TI-GOLD** — Golden-Ti Hairline Stainless Steel
- **TI-GOLD-M** — Golden-Ti Mirror Stainless Steel
- **TI-GOLD-ET** — Golden-Ti Etched Mirror Stainless Steel
- **TI-CHAMP** — Champagne-Ti Sandblasted Stainless Steel
- **FM088** — 3D Laminated · Wood Runway
- **FM089** — 3D Laminated · Walnut Grain
- **FM101** — 3D Laminated · Oak Line
- **FM102** — 3D Laminated · Bronze Wave
- **FM090** — 3D Surface · Slate Relief
- **FM091** — 3D Surface · Sand Ripple
- **FM103** — 3D Surface · Linear Flute
- **FM104** — 3D Surface · Terra Fold
- **WOOD-WALNUT** — Fluted Walnut Veneer
- **MARBLE-WALL** — Book-matched Marble Wall
- **BRASS-STRIP** — Brass Inlay Strip
- **SILVER-STRIP** — Stainless Inlay Strip
- **GLASS-MIRROR** — Framed Glass Mirror

## Handrails

- **HC-001** — Single Slim Horizontal Bar (round-slim)
- **HC-002** — Double Parallel Bar with End Brackets (double-bar)
- **HC-003** — Wide Flat Brushed Bar (flat-wide)
- **HC-102** — Horizontal Bar with Red Center Accent (accent-red)
- **HC-104** — Curved-End Tubular Bar (EN 81-70) (curved-accessible)
- **HC-601** — Rectangular Flat Bar (rect-flat)

## Floors

- **BN2031** — PVC Tile BN2031
- **BN2038** — PVC Tile BN2038
- **WY9003** — PVC Tile WY9003
- **B-308** — Carpet-style PVC B-308
- **B-358** — Carpet-style PVC B-358
- **S7704** — Marble-like PVC S7704
- **S7708** — Marble-like PVC S7708
- **DP-001** — Marble-like PVC DP-001
- **DP-002** — Marble-like PVC DP-002
- **DP-003** — Marble-like PVC DP-003
- **DP-004** — Marble-like PVC DP-004
- **DP-005** — Marble-like PVC DP-005
- **DP-006** — Marble-like PVC DP-006
- **DP-007** — Marble-like PVC DP-007
- **DP-008** — Marble-like PVC DP-008
- **DP-009** — Marble-like PVC DP-009
- **ES-2** — Embossed Stone PVC ES-2
- **Rubber-Black** — Rubber Floor · Black
- **Rubber-Gray** — Rubber Floor · Gray
- **Checked-Aluminum** — Checked Metal Floor · Aluminum
- **Checked-ST** — Checked Metal Floor · Painted Steel
- **D-001** — Marble Floor D-001
- **D-002** — Marble Floor D-002
- **D-003** — Marble Floor D-003
- **D-004** — Marble Floor D-004
- **DS-001** — Car Marble DS-001
- **DS-002** — Car Marble DS-002
- **DS-003** — Car Marble DS-003
- **DS-005** — Car Marble DS-005
- **DS-006** — Car Marble DS-006
- **DS-007** — Car Marble DS-007
- **DS-008** — Car Marble DS-008
- **DS-009** — Car Marble DS-009
- **DS-0010** — Car Marble DS-0010
- **DS-0011** — Car Marble DS-0011
- **FL-103** — Car Marble FL-103

## COP / FOB / Buttons / Lanterns

- **COB050** — COB 050 · Full-height front wall; segment std, dot opt, LCD opt, EN81-70 false
- **COB070** — COB 070 · Full-height side wall; segment std, dot opt, LCD opt, EN81-70 opt
- **COB310** — COB 310 · Flat type; segment std, dot opt, LCD opt, EN81-70 opt
- **COB650** — COB 650 · Flat type; segment std, dot opt, LCD none, EN81-70 opt
- **CD-400** — CD-400 · Disability auxiliary COP; segment none, dot none, LCD none, EN81-70 std

- **FOB340** — FOB 340 · Wall-mounted; Mounted on wall; LCD false; custom false
- **FOB310** — FOB 310 · Inserted in wall; Inserted in wall; LCD true; custom true
- **FOB310-SEP** — FOB 310 Separated · Inserted in jamb; Inserted in jamb; LCD true; custom true
- **FOB650** — FOB 650 · Inserted in wall; Inserted in wall; LCD true; custom false
- **FOB700** — FOB 700 · Wall-mounted; Mounted on wall; LCD true; custom true

- **BC001** — BC001 · Round brushed stainless steel
- **BS001** — BS001 · Square brushed stainless steel

- **DZD-1** — 100 × 260 mm
- **DZD-2** — 100 × 260 mm
- **DZD-3** — 90 × 340 mm

## Elevator Functions — 33 Standard

### Drive & Leveling
- Direct travel leveling
- Optimum speed curve generation
- Motor auto-tuning (loaded / unloaded)
- Shaft learning
- Automatic re-running after power restore
- Floor position auto-correction
- Terminal-floor position adjustment
- Automatic startup torque compensation

### Usage & Fault Logging
- Running count recording
- Cumulative running hours recording
- Fault data recording — last 11 faults with code, time, floor + last-fault detail

### Electrical & Mechanical Protection
- Over-voltage protection (>120%)
- Phase trip / reversal protection
- Over-current protection
- Motor overheat protection
- Encoder trip protection
- Contactor stuck protection
- Bidirectional overspeed protection
- Running-direction reversal protection
- Travel overtime protection
- Final terminal protection
- Car overload protection (door held open, buzzer + lamp)
- Anti-door-lock-bridge check

### Operation & Safety Logic
- Automatic cancellation of opposite-direction car calls at reversal / terminal
- Full-load non-stop bypass (>80% load)
- Low-speed re-leveling to nearest floor after certain faults
- Next-floor retry on door-open fault
- Out-of-door-zone stop warning

### Car Comfort, Emergency & Control
- Emergency car lighting on COP
- Passenger emergency alarm
- Automatic car fan & lighting shutoff after idle timeout
- Fire return feedback signal
- Settable floor labels (0–9, A–Z, excluding I/O on some displays)
- Automatic return to parking floor
- Manual car fan key switch on COP

## Alternative & Optional Functions

### Attendant & Service Modes
- Manual car lighting control
- Attendant Operation
- Attendant Non-stop
- Door-open hold button in attendant window (max 1,000 s)
- Independent running (IND)
- VIP service
- Peak service
- Time-scheduled landing service
- Security floor (night stop)

### Call & Door Handling
- Car call anti-nuisance (>3 + weighed passenger count)
- Car call cancelable (double-press)
- Settable door-open time
- Auto-bypass of mechanically jammed hall buttons
- Selective collective (DOWN collective option)
- Pre-opening door
- Automatic re-leveling with open door
- Door safety device — 3D light curtain
- Door safety device — 2D + safety edges
- Door safety device — 3D + safety edges

### Fire, Rescue & Structural Options
- Fire return by building fire system
- Fire return switch (Phase I)
- Fireman service (EN 81-72, Phase II)
- Earthquake protection
- ARD for MRL (standard for MRL)
- Remote manual brake release (MRL)
- UCMP (unintended car movement protection)
- Shaft lighting
- Shaft cable trunk (plastic or metal)
- Separate landing door lock / vice-contact check
- Door-lock-bridge check before exiting inspection
- Power-saving regenerative drive (~30% typical savings)
- Video cable (co-axial or CAT5) & audio cable in traveling cable
- Parking key switch
- Remote shutdown dry-contact interface

### Accessibility & Communications
- Tactile / Braille / sound buttons (EN 81-70)
- Disability COP (EN 81-70)
- Disability FOB (EN 81-70, separate indicator 1.8–2.5 m)
- Handrail HC-104 (EN 81-70)
- Half-height rear mirror
- Voice announcer (English standard; custom MP3 supported)
- Arrival gong on car (proposed) & on landing (customized)
- Access control (IC card)

### Interphone System
- Standard 5-terminal (monitoring room, machine room, car top, car, pit)
- Option 3-terminal (machine room, car, main floor)
- 4+ lifts use center management phone; 4–22 lifts wire individually; 23–254 lifts via BUS

### Remote Monitoring
- 4 dry-contact interface: AUTO, INSPECTION, FAULT, PARKING
- RS485 / Intranet interface: full lift status, car floor/direction, door status, door zone, fault info
- PC monitoring system (SJEC hardware + software; field cabling and PC by customer)

## Double-Check Notes

- Regenerative savings: p. 14 states 20–40% vs p. 27 functions table states ~30% depending on lift type and capacity.
- Floor code naming: car pages cite DS-001…DS-011 and FL-103 while flooring catalog lists DP-001…DP-009 and D-001…D-004.
- Ceiling codes DA630, SC-202, SC-502, SC-503, SC-301, SC-303, SC-304, SC-504 are cited in car pages but not standalone on ceiling catalog pages 37–38.
- Etched stainless codes HQ-21 and GY-055 are not among swatch samples ES-002–ES-005 on p. 40.
- FEH20 layout table prints FEHxxx model codes and includes 27.3°/23.2° inclinations beyond the 30° specs page.
- R3 reaction formulas print L while R1/R2 use L2/L1 — confirm span definitions with SJEC structural engineering.
- FEB trolley conveyor is explicitly outside EN 115 compliance scope.
