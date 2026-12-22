import { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import type { Locale } from '../types/sjec';

/**
 * Client-facing copy for the Prawita Karya × SJEC Passenger Elevator Showcase.
 * English is the default locale; Bahasa Indonesia mirrors every visible string.
 */
const en = {
  // Shell & brand
  'shell.aria': 'Prawita Karya × SJEC Elevator & Escalator Showcase',
  'shell.canvasAria': 'Interactive 3D elevator & escalator showroom',
  'brand.subtitle': 'Commercial Elevator & Escalator Showcase',

  // Top bar
  'topbar.controlsAria': 'Showcase controls',
  'model.label': 'Elevator model',
  'model.m300': 'M300 MRL',
  'model.m670': 'M670 Mini-MR',
  'capacity.label': 'Car capacity',
  'capacity.selectAria': 'Select car capacity',
  'capacity.persons': '{n} persons',
  'capacity.carDims': 'Car W × D',
  'capacity.optionShort': '{kg} kg · {w}×{d} mm',
  'door.labelOpen': 'Doors Open',
  'door.labelClosed': 'Doors Closed',
  'door.actionOpen': 'Close doors',
  'door.actionClose': 'Open doors',
  'theme.gallery': 'Gallery Light',
  'theme.boardroom': 'Boardroom Dark',
  'theme.switchToBoardroom': 'Switch to Boardroom Dark',
  'theme.switchToGallery': 'Switch to Gallery Light',
  'locale.label': 'Language',
  'presentation.enter': 'Presentation mode',
  'presentation.hintShort': 'Presentation mode (H)',
  'presentation.exitHint': 'Tap or press H to exit',

  // Dock chrome
  'dock.collapse': 'Collapse configurator',
  'dock.expand': 'Open configurator',
  'dock.title': 'Cabin Configurator',
  'dock.short': 'Configure',
  'dock.tabsAria': 'Configurator sections',
  'dock.custom': 'Custom',
  'dock.embedAria': 'Embedded elevator & escalator configurator',
  'dock.revert': 'Revert to {id}',
  'dock.hotspotTitle': 'Engineering Hotspot',

  // Tabs
  'tab.presets': 'Presets',
  'tab.walls': 'Walls',
  'tab.ceilingFloor': 'Ceiling & Floor',
  'tab.fixtures': 'Panels & Doors',
  'tab.specs': 'Specs',

  // Presets
  'presets.eyebrow': '01 · Curated Interiors',
  'presets.title': 'Signature Cabin Presets',
  'presets.desc':
    'Seven SJEC interiors curated for Indonesian commercial towers. Apply with one click.',
  'presets.applyAria': 'Apply preset {id}: {name}',
  'presets.customNotice':
    'Custom configuration. Select a preset to restore an official SJEC interior.',

  // Walls
  'walls.eyebrow': '02 · Surface Library',
  'walls.title': 'Walls, Return & Doors',
  'walls.desc': 'Eleven official SJEC architectural finishes, applied per cabin surface.',
  'walls.surface.side': 'Side Wall',
  'walls.surface.rear': 'Rear Wall',
  'walls.surface.frontReturn': 'Front Return',
  'walls.surface.doors': 'Doors',
  'walls.currentFinish': 'Selected finish',
  'walls.sync': 'Sync Front & Doors',
  'walls.syncDone': 'Front & doors match side wall',
  'walls.mismatch': 'Front {front} → {target} · Doors {doors} → {target}',
  'walls.finishAria': '{surface}: {code} {name}',

  // Ceiling & floor
  'ceiling.eyebrow': '03 · Overhead & Ground',
  'ceiling.title': 'Ceiling Architecture',
  'ceiling.desc': 'Six SJEC ceiling systems with integrated architectural lighting.',
  'ceiling.height': '{mm} mm',
  'ceiling.cardAria': 'Ceiling {code}: {name}',
  'floor.title': 'Cabin Flooring',
  'floor.desc': 'Seven durable decorative floor finishes for high-traffic towers.',
  'floor.cardAria': 'Floor {code}: {name}',

  // Panels & doors
  'fixtures.eyebrow': '04 · Interfaces & Hardware',
  'fixtures.title': 'Panels & Door System',
  'fixtures.desc':
    'Handrails, car operating panel, signalling and door motion for the active cabin.',
  'fixtures.handrail': 'Handrail',
  'fixtures.handrailAria': 'Handrail finish {code}: {name}',
  'fixtures.placement': 'Handrail Placement',
  'placement.none': 'None',
  'placement.rear': 'Rear',
  'placement.sides': 'Sides',
  'placement.threeSides': '3 Sides',
  'fixtures.cop': 'Car Operating Panel',
  'fixtures.copLocation': 'COP Location',
  'cop.front': 'Front',
  'cop.side': 'Side',
  'fixtures.display': 'Display Type',
  'display.segment': 'Segment LED',
  'display.dot': 'Dot-Matrix LED',
  'display.lcd': '10″ TFT LCD',
  'fixtures.button': 'Button Style',
  'fixtures.buttonAria': 'Button style {code}: {name}',
  'fixtures.cd400Badge': 'CD-400',
  'fixtures.cd400Title': 'EN 81-70 Disability COP',
  'fixtures.cd400Desc': 'Auxiliary CD-400 panel for accessible car operation.',
  'fixtures.doorType': 'Door Type',
  'fixtures.doorClear': 'Clear opening {w} × {h} mm',
  'fixtures.doorAria': 'Door type {code}: {name}',

  // Specs
  'specs.eyebrow': '05 · Live Specification',
  'specs.title': 'Technical Specification',
  'specs.desc':
    'Live architectural envelope for the selected model, capacity and finishes.',
  'specs.model': 'Model',
  'specs.series': 'Series',
  'specs.drive': 'Drive',
  'specs.controller': 'Controller',
  'specs.speed': 'Rated Speed',
  'specs.speedUnit': 'm/s',
  'specs.capacity': 'Rated Load / Persons',
  'specs.carInterior': 'Car Interior · W × D × H',
  'specs.doorOpening': 'Door Clear Opening · W × H',
  'specs.shaft': 'Shaft Envelope · W × D',
  'specs.pit': 'Minimum Pit',
  'specs.overhead': 'Minimum Overhead',
  'specs.maxTravel': 'Maximum Travel',
  'specs.certifications': 'Certifications',
  'specs.standardArd': 'Standard ARD',
  'specs.included': 'Included',
  'specs.optional': 'Optional',
  'specs.envelopeTitle': 'Architectural Envelope',
  'specs.finishTitle': 'Finish Schedule',
  'specs.schedule.sideWall': 'Side Wall',
  'specs.schedule.rearWall': 'Rear Wall',
  'specs.schedule.frontReturn': 'Front Return',
  'specs.schedule.doorFinish': 'Door Finish',
  'specs.schedule.ceiling': 'Ceiling',
  'specs.schedule.floor': 'Floor',
  'specs.schedule.handrail': 'Handrail',
  'specs.schedule.cop': 'COP',
  'specs.schedule.display': 'Display',
  'specs.schedule.button': 'Buttons',
  'specs.schedule.doorType': 'Door Type',
  'specs.schedule.cd400': 'Disability COP',
  'specs.techTitle': 'SJEC Core Technology',
  'specs.tech.gearless.title': 'PM Gearless',
  'specs.tech.gearless.desc':
    'Permanent-magnet synchronous machine for a smooth, quiet ride.',
  'specs.tech.ncurve.title': 'N-Curve',
  'specs.tech.ncurve.desc':
    'SJEC motion profile for precise levelling and ride comfort.',
  'specs.tech.regen.title': 'Regenerative + 90% Standby Savings',
  'specs.tech.regen.desc':
    'Recovers braking energy and minimises standby power draw.',
  'specs.tech.safety.title': '100+ Protections',
  'specs.tech.safety.desc':
    'Comprehensive safety chain with continuous system diagnostics.',
  'specs.credTitle': 'PT Prawita Karya · Indonesia',
  'specs.credUnitsValue': '1,000+',
  'specs.credUnitsLabel': 'Units Installed',
  'specs.credProvincesValue': '22',
  'specs.credProvincesLabel': 'Provinces Served',
  'specs.credCitiesValue': '12',
  'specs.credCitiesLabel': 'Standby Cities',
  'specs.credProjectValue': 'KCIC Halim Station',
  'specs.credProjectLabel': 'High-Speed Rail Reference',

  // Camera bar
  'cam.aria': 'Camera bookmarks',
  'cam.hero-34': '3/4 View',
  'cam.interior-wide': 'Interior',
  'cam.cop-closeup': 'COP Panel',
  'cam.ceiling-detail': 'Ceiling',
  'cam.door-lobby': 'Lobby Doors',
  'cam.xray-full': 'X-Ray Full',
  'cam.esc-hero': 'Escalator Hero',
  'cam.esc-truss': 'Truss X-Ray',
  'cam.esc-comb': 'Comb & Deck',
  'cam.badgeAria': 'Active configuration summary',

  // ── Pass 2: product mode, X-Ray, simulations, hotspots, escalator ──
  'mode.label': 'Product',
  'mode.elevator': 'Elevator',
  'mode.escalator': 'Escalator',
  'mode.groupAria': 'Product mode',
  'xray.toggle': 'X-Ray',
  'xray.aria': 'Toggle X-Ray mechanical view',
  'sim.label': 'Safety simulation',
  'sim.ard': 'ARD Blackout',
  'sim.seismic': 'Seismic EN 81-77',
  'sim.stop': 'Stop',
  'sim.phase': 'Phase',
  'sim.toolbarAria': 'X-Ray and safety simulation controls',
  'esc.motion.play': 'Run',
  'esc.motion.pause': 'Pause',
  'esc.motion.aria': 'Start or pause step motion',
  'hotspot.standard': 'Standard reference',
  'hotspot.oemEdge': 'SJEC OEM advantage',
  'hotspot.prev': 'Previous hotspot',
  'hotspot.next': 'Next hotspot',
  'hotspot.close': 'Close hotspot',
  'hotspot.counter': '{i} / {n}',
  'hotspot.eyebrow': 'Engineering Hotspot',
  'hotspot.aria': 'Engineering hotspot details',
  'esc.tabTitle': 'Escalator Configurator',
  'esc.model.label': 'Escalator model',
  'esc.model.fes302': 'FES-302',
  'esc.model.fes352': 'FES-352',
  'esc.model.feh302': 'FEH302',
  'esc.rise.label': 'Rise H',
  'esc.stepWidth.label': 'Step width',
  'esc.balustrade.label': 'Balustrade',
  'esc.balustrade.slimGlass': 'Slim Glass',
  'esc.balustrade.inclinedSs': 'Inclined SS',
  'esc.led.skirt': 'Skirt LED',
  'esc.led.comb': 'Comb LED',
  'esc.readout.length': 'Truss length L',
  'esc.readout.outerWidth': 'Outer width',
  'esc.readout.angle': 'Incline angle',
  'esc.readout.steps': 'Step count',
  'esc.motion.label': 'Step motion',
  'esc.motion.running': 'Running',
  'esc.motion.paused': 'Paused',
  'esc.note.default': 'Paused on load — press Run to animate.',
  'esc.duty.fes302': 'Medium-duty commercial · 30° incline',
  'esc.duty.fes352': 'Medium-duty commercial · 35° incline',
  'esc.duty.feh302': 'Heavy-duty public transport · 30° incline',
  'esc.formula': 'L = {a} + {f} × H + {b} (mm)',

  // Pass 2.5 — Use case overlay & guided wizard
  'overlay.eyebrow': 'Architectural Vertical Transport',
  'overlay.title': 'What kind of building are we equipping?',
  'overlay.subtitle':
    'Pick a building type and the showroom glides straight into a curated SJEC configuration.',
  'overlay.skipEngineer': 'Skip to Engineer Mode →',
  'overlay.cardAria': 'Explore {title}',
  'overlay.hint': 'Choose a use case to glide into the live 3D scene.',
  'overlay.elevatorTag': 'Elevator',
  'overlay.escalatorTag': 'Escalator',
  'wizard.aria': 'Guided configuration wizard',
  'wizard.eyebrow': 'Guided Setup',
  'wizard.stepCount': 'Step {n} of 4',
  'wizard.back': 'Back',
  'wizard.next': 'Next',
  'wizard.finish': 'Finish',
  'wizard.step.machine': 'Machine Tech',
  'wizard.step.cabin': 'Cabin Atmosphere',
  'wizard.step.touch': 'Buttons & Touch',
  'wizard.step.tech': 'Live Tech & Safety',
  'wizard.step.machine.heading': 'Choose the machine behind the ride',
  'wizard.step.machine.sub':
    'Two proven SJEC traction systems — select one to compare it in 3D.',
  'wizard.model.selected': 'Selected',
  'wizard.model.aria': 'Select {model}: {title}',
  'wizard.machine.escalatorNote':
    'The showroom is in escalator mode. Machine Tech compares SJEC elevator traction systems.',
  'wizard.machine.switchElevator': 'Switch to elevator',
  'wizard.step.cabin.heading': 'Set the cabin atmosphere',
  'wizard.step.cabin.sub':
    'Curated mood finishes for the interior. Tap a surface to frame it up close.',
  'wizard.mood.applyAria': 'Apply {name} cabin mood',
  'wizard.mood.walnut': 'Architectural Walnut',
  'wizard.mood.titanium': 'Dark Titanium Executive',
  'wizard.mood.silver': 'Modern Brushed Silver',
  'wizard.mood.steel': 'Classic Hairline Steel',
  'wizard.focus.walls': 'Walls',
  'wizard.focus.ceiling': 'Ceiling',
  'wizard.focus.floor': 'Floor',
  'wizard.focus.aria': 'Focus camera on {surface}',
  'wizard.step.touch.heading': 'Buttons, screen & accessibility',
  'wizard.step.touch.sub':
    'Shape the tactile controls, display and EN 81-70 accessibility.',
  'wizard.touch.buttons': 'Button style',
  'wizard.touch.round': 'Round',
  'wizard.touch.square': 'Square',
  'wizard.touch.buttonAria': 'Use {style} buttons',
  'wizard.touch.display': 'Display screen',
  'wizard.touch.handrail': 'Handrail placement',
  'wizard.touch.handrailFinish': 'Handrail finish',
  'wizard.touch.disability': 'EN 81-70 disability panel (CD-400)',
  'wizard.touch.disabilityHint':
    'Adds an auxiliary accessible car operating panel.',
  'wizard.touch.floorTitle': 'Press a floor button',
  'wizard.touch.floorSub': 'Watch the car operating panel respond live.',
  'wizard.touch.floorAria': 'Press floor {n}',
  'wizard.touch.floorPressed': 'Floor {n} pressed',
  'wizard.step.tech.heading': 'See live technology & safety',
  'wizard.step.tech.sub':
    'X-Ray is on. Run the mechanism and trigger safety systems live.',
  'wizard.tech.xrayDesc': 'Reveal the traction machine, ropes and safety gear.',
  'wizard.tech.mechMotion': 'Run Mechanism',
  'wizard.tech.mechMotionDesc':
    'Animate the traction machine and ropes in X-Ray.',
  'wizard.tech.ardDesc':
    'Automatic Rescue Device levels the car and opens doors during a power cut.',
  'wizard.tech.seismicDesc':
    'Trigger the seismic sensor and observe the car safe response.',
  'wizard.tech.escalatorNote':
    'The showroom is showing an escalator. Live safety demos run on elevator cabins.',
  'wizard.tech.switchElevator': 'Switch to elevator',
  'topbar.people': 'People',
  'topbar.peopleAria': 'Toggle architectural crowd',
  'topbar.useCase': 'Use Case',
  'topbar.useCaseAria': 'Re-open use case picker',
  'experience.label': 'Experience mode',
  'mode.guided': 'Guided',
  'mode.engineer': 'Engineer',
  'experience.guidedAria': 'Switch to Guided Mode',
  'experience.engineerAria': 'Switch to Engineer Mode',
  'dock.useCase': 'Use Case / Environment',
  'dock.studio': 'Studio',
  'dock.envAria': 'Environment and use case',

  // Shared
  'common.on': 'On',
  'common.off': 'Off',
} as const;

export type TranslationKey = keyof typeof en;

const id: Record<TranslationKey, string> = {
  // Shell & brand
  'shell.aria': 'Showcase Lift & Eskalator Prawita Karya × SJEC',
  'shell.canvasAria': 'Showroom 3D lift & eskalator interaktif',
  'brand.subtitle': 'Showcase Lift & Eskalator Komersial',

  // Top bar
  'topbar.controlsAria': 'Kontrol showcase',
  'model.label': 'Model lift',
  'model.m300': 'M300 MRL',
  'model.m670': 'M670 Mini-MR',
  'capacity.label': 'Kapasitas kabin',
  'capacity.selectAria': 'Pilih kapasitas kabin',
  'capacity.persons': '{n} orang',
  'capacity.carDims': 'Kabin L × D',
  'capacity.optionShort': '{kg} kg · {w}×{d} mm',
  'door.labelOpen': 'Pintu Terbuka',
  'door.labelClosed': 'Pintu Tertutup',
  'door.actionOpen': 'Tutup pintu',
  'door.actionClose': 'Buka pintu',
  'theme.gallery': 'Galeri Terang',
  'theme.boardroom': 'Ruang Rapat Gelap',
  'theme.switchToBoardroom': 'Beralih ke Ruang Rapat Gelap',
  'theme.switchToGallery': 'Beralih ke Galeri Terang',
  'locale.label': 'Bahasa',
  'presentation.enter': 'Mode presentasi',
  'presentation.hintShort': 'Mode presentasi (H)',
  'presentation.exitHint': 'Ketuk atau tekan H untuk keluar',

  // Dock chrome
  'dock.collapse': 'Tutup konfigurator',
  'dock.expand': 'Buka konfigurator',
  'dock.title': 'Konfigurator Kabin',
  'dock.short': 'Atur Kabin',
  'dock.tabsAria': 'Bagian konfigurator',
  'dock.custom': 'Kustom',
  'dock.embedAria': 'Konfigurator lift & eskalator tersemat',
  'dock.revert': 'Kembalikan ke {id}',
  'dock.hotspotTitle': 'Titik Rekayasa',

  // Tabs
  'tab.presets': 'Preset',
  'tab.walls': 'Dinding',
  'tab.ceilingFloor': 'Plafon & Lantai',
  'tab.fixtures': 'Panel & Pintu',
  'tab.specs': 'Spesifikasi',

  // Presets
  'presets.eyebrow': '01 · Interior Pilihan',
  'presets.title': 'Preset Kabin Unggulan',
  'presets.desc':
    'Tujuh interior SJEC yang dikurasi untuk menara komersial Indonesia. Terapkan dengan sekali klik.',
  'presets.applyAria': 'Terapkan preset {id}: {name}',
  'presets.customNotice':
    'Konfigurasi kustom. Pilih preset untuk memakai interior resmi SJEC.',

  // Walls
  'walls.eyebrow': '02 · Pustaka Permukaan',
  'walls.title': 'Dinding, Return & Pintu',
  'walls.desc':
    'Sebelas finishing arsitektural resmi SJEC, diterapkan per permukaan kabin.',
  'walls.surface.side': 'Dinding Samping',
  'walls.surface.rear': 'Dinding Belakang',
  'walls.surface.frontReturn': 'Return Depan',
  'walls.surface.doors': 'Pintu',
  'walls.currentFinish': 'Finishing terpilih',
  'walls.sync': 'Samakan Depan & Pintu',
  'walls.syncDone': 'Depan & pintu sama dengan dinding samping',
  'walls.mismatch': 'Depan {front} → {target} · Pintu {doors} → {target}',
  'walls.finishAria': '{surface}: {code} {name}',

  // Ceiling & floor
  'ceiling.eyebrow': '03 · Plafon & Lantai',
  'ceiling.title': 'Arsitektur Plafon',
  'ceiling.desc': 'Enam sistem plafon SJEC dengan pencahayaan arsitektural terintegrasi.',
  'ceiling.height': '{mm} mm',
  'ceiling.cardAria': 'Plafon {code}: {name}',
  'floor.title': 'Lantai Kabin',
  'floor.desc': 'Tujuh finishing lantai dekoratif yang tahan lama untuk menara ramai.',
  'floor.cardAria': 'Lantai {code}: {name}',

  // Panels & doors
  'fixtures.eyebrow': '04 · Antarmuka & Perangkat',
  'fixtures.title': 'Panel & Sistem Pintu',
  'fixtures.desc':
    'Pegangan tangan, panel operasi kabin, penanda, dan gerak pintu untuk kabin aktif.',
  'fixtures.handrail': 'Pegangan Tangan',
  'fixtures.handrailAria': 'Finishing pegangan {code}: {name}',
  'fixtures.placement': 'Penempatan Pegangan',
  'placement.none': 'Tanpa',
  'placement.rear': 'Belakang',
  'placement.sides': 'Samping',
  'placement.threeSides': '3 Sisi',
  'fixtures.cop': 'Panel Operasi Kabin',
  'fixtures.copLocation': 'Posisi COP',
  'cop.front': 'Depan',
  'cop.side': 'Samping',
  'fixtures.display': 'Jenis Layar',
  'display.segment': 'LED Segmen',
  'display.dot': 'LED Dot-Matrix',
  'display.lcd': 'LCD TFT 10″',
  'fixtures.button': 'Gaya Tombol',
  'fixtures.buttonAria': 'Gaya tombol {code}: {name}',
  'fixtures.cd400Badge': 'CD-400',
  'fixtures.cd400Title': 'COP Disabilitas EN 81-70',
  'fixtures.cd400Desc': 'Panel tambahan CD-400 untuk operasi kabin yang aksesibel.',
  'fixtures.doorType': 'Jenis Pintu',
  'fixtures.doorClear': 'Bukaan bersih {w} × {h} mm',
  'fixtures.doorAria': 'Jenis pintu {code}: {name}',

  // Specs
  'specs.eyebrow': '05 · Spesifikasi Langsung',
  'specs.title': 'Spesifikasi Teknis',
  'specs.desc':
    'Selubung arsitektur langsung untuk model, kapasitas, dan finishing yang dipilih.',
  'specs.model': 'Model',
  'specs.series': 'Seri',
  'specs.drive': 'Penggerak',
  'specs.controller': 'Kontroler',
  'specs.speed': 'Kecepatan',
  'specs.speedUnit': 'm/s',
  'specs.capacity': 'Beban / Kapasitas Orang',
  'specs.carInterior': 'Interior Kabin · L × D × T',
  'specs.doorOpening': 'Bukaan Pintu · L × T',
  'specs.shaft': 'Selubung Ruang Luncur (Shaft) · L × D',
  'specs.pit': 'Pit Minimum',
  'specs.overhead': 'Ruang Atas Minimum',
  'specs.maxTravel': 'Jarak Tempuh Maksimum',
  'specs.certifications': 'Sertifikasi',
  'specs.standardArd': 'ARD Standar',
  'specs.included': 'Termasuk',
  'specs.optional': 'Opsional',
  'specs.envelopeTitle': 'Selubung Arsitektur',
  'specs.finishTitle': 'Daftar Finishing',
  'specs.schedule.sideWall': 'Dinding Samping',
  'specs.schedule.rearWall': 'Dinding Belakang',
  'specs.schedule.frontReturn': 'Return Depan',
  'specs.schedule.doorFinish': 'Finishing Pintu',
  'specs.schedule.ceiling': 'Plafon',
  'specs.schedule.floor': 'Lantai',
  'specs.schedule.handrail': 'Pegangan',
  'specs.schedule.cop': 'COP',
  'specs.schedule.display': 'Layar',
  'specs.schedule.button': 'Tombol',
  'specs.schedule.doorType': 'Jenis Pintu',
  'specs.schedule.cd400': 'COP Disabilitas',
  'specs.techTitle': 'Teknologi Inti SJEC',
  'specs.tech.gearless.title': 'PM Gearless',
  'specs.tech.gearless.desc':
    'Mesin sinkron magnet permanen untuk perjalanan yang halus dan senyap.',
  'specs.tech.ncurve.title': 'Kurva-N',
  'specs.tech.ncurve.desc':
    'Profil gerak SJEC untuk perataan presisi dan kenyamanan berkendara.',
  'specs.tech.regen.title': 'Regeneratif + Penghematan Siaga 90%',
  'specs.tech.regen.desc':
    'Memulihkan energi pengereman dan menekan daya siaga.',
  'specs.tech.safety.title': '100+ Perlindungan',
  'specs.tech.safety.desc':
    'Rantai keselamatan menyeluruh dengan diagnostik sistem berkelanjutan.',
  'specs.credTitle': 'PT Prawita Karya · Indonesia',
  'specs.credUnitsValue': '1.000+',
  'specs.credUnitsLabel': 'Unit Terpasang',
  'specs.credProvincesValue': '22',
  'specs.credProvincesLabel': 'Provinsi Terlayani',
  'specs.credCitiesValue': '12',
  'specs.credCitiesLabel': 'Kota Siaga',
  'specs.credProjectValue': 'Stasiun KCIC Halim',
  'specs.credProjectLabel': 'Proyek Rujukan',

  // Camera bar
  'cam.aria': 'Penanda kamera',
  'cam.hero-34': 'Tampak 3/4',
  'cam.interior-wide': 'Interior',
  'cam.cop-closeup': 'Panel COP',
  'cam.ceiling-detail': 'Plafon',
  'cam.door-lobby': 'Pintu Lobi',
  'cam.xray-full': 'X-Ray Penuh',
  'cam.esc-hero': 'Hero Eskalator',
  'cam.esc-truss': 'Truss X-Ray',
  'cam.esc-comb': 'Sisir & Dek',
  'cam.badgeAria': 'Ringkasan konfigurasi aktif',

  // ── Pass 2: mode produk, X-Ray, simulasi, hotspot, eskalator ──
  'mode.label': 'Produk',
  'mode.elevator': 'Lift',
  'mode.escalator': 'Eskalator',
  'mode.groupAria': 'Mode produk',
  'xray.toggle': 'X-Ray',
  'xray.aria': 'Aktifkan tampilan mekanis X-Ray',
  'sim.label': 'Simulasi keselamatan',
  'sim.ard': 'Listrik Padam ARD',
  'sim.seismic': 'Seismik EN 81-77',
  'sim.stop': 'Hentikan',
  'sim.phase': 'Fase',
  'sim.toolbarAria': 'Kontrol X-Ray dan simulasi keselamatan',
  'esc.motion.play': 'Jalankan',
  'esc.motion.pause': 'Jeda',
  'esc.motion.aria': 'Mulai atau jeda gerak anak tangga',
  'hotspot.standard': 'Rujukan standar',
  'hotspot.oemEdge': 'Keunggulan OEM SJEC',
  'hotspot.prev': 'Titik sebelumnya',
  'hotspot.next': 'Titik berikutnya',
  'hotspot.close': 'Tutup titik',
  'hotspot.counter': '{i} / {n}',
  'hotspot.eyebrow': 'Titik Rekayasa',
  'hotspot.aria': 'Detail titik rekayasa',
  'esc.tabTitle': 'Konfigurator Eskalator',
  'esc.model.label': 'Model eskalator',
  'esc.model.fes302': 'FES-302',
  'esc.model.fes352': 'FES-352',
  'esc.model.feh302': 'FEH302',
  'esc.rise.label': 'Ketinggian H',
  'esc.stepWidth.label': 'Lebar anak tangga',
  'esc.balustrade.label': 'Balustrade',
  'esc.balustrade.slimGlass': 'Kaca Ramping',
  'esc.balustrade.inclinedSs': 'SS Miring',
  'esc.led.skirt': 'LED Skirt',
  'esc.led.comb': 'LED Sisir',
  'esc.readout.length': 'Panjang truss L',
  'esc.readout.outerWidth': 'Lebar luar',
  'esc.readout.angle': 'Sudut kemiringan',
  'esc.readout.steps': 'Jumlah anak tangga',
  'esc.motion.label': 'Gerak anak tangga',
  'esc.motion.running': 'Berjalan',
  'esc.motion.paused': 'Berhenti',
  'esc.note.default': 'Berhenti saat dimuat — tekan Jalankan untuk animasi.',
  'esc.duty.fes302': 'Komersial tugas menengah · kemiringan 30°',
  'esc.duty.fes352': 'Komersial tugas menengah · kemiringan 35°',
  'esc.duty.feh302': 'Tugas berat transportasi publik · kemiringan 30°',
  'esc.formula': 'L = {a} + {f} × H + {b} (mm)',

  // Pass 2.5 — overlay studi kasus & panduan terbimbing
  'overlay.eyebrow': 'Transportasi Vertikal Arsitektural',
  'overlay.title': 'Gedung seperti apa yang sedang kita lengkapi?',
  'overlay.subtitle':
    'Pilih jenis gedung dan showroom akan meluncur ke konfigurasi SJEC yang telah dikurasi.',
  'overlay.skipEngineer': 'Langsung ke Mode Engineer →',
  'overlay.cardAria': 'Jelajahi {title}',
  'overlay.hint': 'Pilih studi kasus untuk meluncur ke scene 3D langsung.',
  'overlay.elevatorTag': 'Lift',
  'overlay.escalatorTag': 'Eskalator',
  'wizard.aria': 'Panduan konfigurasi terbimbing',
  'wizard.eyebrow': 'Pengaturan Terbimbing',
  'wizard.stepCount': 'Langkah {n} dari 4',
  'wizard.back': 'Kembali',
  'wizard.next': 'Lanjut',
  'wizard.finish': 'Selesai',
  'wizard.step.machine': 'Teknologi Mesin',
  'wizard.step.cabin': 'Atmosfer Kabin',
  'wizard.step.touch': 'Tombol & Sentuhan',
  'wizard.step.tech': 'Teknologi & Keselamatan',
  'wizard.step.machine.heading': 'Pilih mesin di balik perjalanan',
  'wizard.step.machine.sub':
    'Dua sistem traksi SJEC terbukti — pilih satu untuk dibandingkan dalam 3D.',
  'wizard.model.selected': 'Dipilih',
  'wizard.model.aria': 'Pilih {model}: {title}',
  'wizard.machine.escalatorNote':
    'Showroom sedang dalam mode eskalator. Teknologi Mesin membandingkan sistem traksi lift SJEC.',
  'wizard.machine.switchElevator': 'Beralih ke lift',
  'wizard.step.cabin.heading': 'Atur atmosfer kabin',
  'wizard.step.cabin.sub':
    'Finishing suasana pilihan untuk interior. Ketuk permukaan untuk melihatnya dari dekat.',
  'wizard.mood.applyAria': 'Terapkan suasana kabin {name}',
  'wizard.mood.walnut': 'Walnut Arsitektural',
  'wizard.mood.titanium': 'Titanium Gelap Eksekutif',
  'wizard.mood.silver': 'Perak Sikat Modern',
  'wizard.mood.steel': 'Baja Garis Klasik',
  'wizard.focus.walls': 'Dinding',
  'wizard.focus.ceiling': 'Plafon',
  'wizard.focus.floor': 'Lantai',
  'wizard.focus.aria': 'Fokus kamera ke {surface}',
  'wizard.step.touch.heading': 'Tombol, layar & aksesibilitas',
  'wizard.step.touch.sub':
    'Atur kontrol taktil, layar, dan aksesibilitas EN 81-70.',
  'wizard.touch.buttons': 'Gaya tombol',
  'wizard.touch.round': 'Bulat',
  'wizard.touch.square': 'Kotak',
  'wizard.touch.buttonAria': 'Gunakan tombol {style}',
  'wizard.touch.display': 'Layar tampilan',
  'wizard.touch.handrail': 'Penempatan pegangan',
  'wizard.touch.handrailFinish': 'Finishing pegangan',
  'wizard.touch.disability': 'Panel disabilitas EN 81-70 (CD-400)',
  'wizard.touch.disabilityHint':
    'Menambahkan panel operasi kabin aksesibel tambahan.',
  'wizard.touch.floorTitle': 'Tekan tombol lantai',
  'wizard.touch.floorSub': 'Lihat panel operasi kabin merespons langsung.',
  'wizard.touch.floorAria': 'Tekan lantai {n}',
  'wizard.touch.floorPressed': 'Lantai {n} ditekan',
  'wizard.step.tech.heading': 'Lihat teknologi & keselamatan langsung',
  'wizard.step.tech.sub':
    'X-Ray aktif. Jalankan mekanisme dan picu sistem keselamatan langsung.',
  'wizard.tech.xrayDesc':
    'Tampilkan mesin traksi, tali, dan perangkat keselamatan.',
  'wizard.tech.mechMotion': 'Jalankan Mekanisme',
  'wizard.tech.mechMotionDesc':
    'Animasikan mesin traksi dan tali dalam X-Ray.',
  'wizard.tech.ardDesc':
    'Automatic Rescue Device meratakan kabin dan membuka pintu saat listrik padam.',
  'wizard.tech.seismicDesc':
    'Picu sensor seismik dan amati respons aman kabin.',
  'wizard.tech.escalatorNote':
    'Showroom sedang menampilkan eskalator. Demo keselamatan langsung berjalan pada kabin lift.',
  'wizard.tech.switchElevator': 'Beralih ke lift',
  'topbar.people': 'Pengunjung',
  'topbar.peopleAria': 'Aktifkan atau matikan pengunjung arsitektural',
  'topbar.useCase': 'Studi Kasus',
  'topbar.useCaseAria': 'Buka kembali pemilih studi kasus',
  'experience.label': 'Mode pengalaman',
  'mode.guided': 'Terbimbing',
  'mode.engineer': 'Engineer',
  'experience.guidedAria': 'Beralih ke Mode Terbimbing',
  'experience.engineerAria': 'Beralih ke Mode Engineer',
  'dock.useCase': 'Studi Kasus / Lingkungan',
  'dock.studio': 'Studio',
  'dock.envAria': 'Lingkungan dan studi kasus',

  // Shared
  'common.on': 'Aktif',
  'common.off': 'Nonaktif',
};

export type TranslationVars = Record<string, string | number>;

export const translations: Record<Locale, Record<TranslationKey, string>> = {
  en,
  id,
};

export function translate(
  locale: Locale,
  key: TranslationKey,
  vars?: TranslationVars,
): string {
  let message = translations[locale][key] ?? translations.en[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      message = message.replaceAll(`{${name}}`, String(value));
    }
  }
  return message;
}

export interface TFunction {
  (key: TranslationKey, vars?: TranslationVars): string;
  locale: Locale;
}

/** Hook returning a locale-bound translator (`t.locale` is also exposed). */
export function useT(): TFunction {
  const locale = useAppStore((s) => s.locale);
  return useMemo(() => {
    const fn = ((key: TranslationKey, vars?: TranslationVars) =>
      translate(locale, key, vars)) as TFunction;
    fn.locale = locale;
    return fn;
  }, [locale]);
}

export function localized(
  locale: Locale,
  enText: string,
  idText?: string | null,
): string {
  if (locale === 'id') return idText?.trim() ? idText : enText;
  return enText;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Remove a leading code prefix (`HC-001 …`) and/or trailing `(HC-001)` */
export function stripFinishCode(label: string, code?: string): string {
  const trimmed = label.trim();
  if (!trimmed || !code) return trimmed;
  const escaped = escapeRegExp(code.trim());
  if (!escaped) return trimmed;
  let out = trimmed.replace(
    new RegExp(`^${escaped}(?:\\s*[·:–—-]\\s*|\\s+)`, 'i'),
    '',
  );
  out = out.replace(new RegExp(`\\s*\\(${escaped}\\)\\s*$`, 'i'), '').trim();
  return out || trimmed;
}

export function pickLabel(
  item: { code?: string; label_en: string; label_id?: string | null },
  locale: Locale,
  fallback?: string,
): string {
  const fallbackText = fallback?.trim() ?? '';
  const enText = item.label_en?.trim() || fallbackText;
  let text = localized(locale, enText, item.label_id).trim() || fallbackText;
  text = stripFinishCode(text, item.code ?? fallbackText);
  return text;
}

const SERIES_ID: Record<string, string> = {
  'Commercial Architectural': 'Arsitektur Komersial',
  'Classical Standard': 'Standar Klasik',
  'Boutique Hospitality': 'Perhotelan Butik',
  'Hospitality Luxury': 'Perhotelan Mewah',
};

export function localizeSeries(series: string, locale: Locale): string {
  if (locale !== 'id') return series;
  return SERIES_ID[series] ?? series;
}

const DRIVE_ID: Record<string, string> = {
  'Gearless PM Synchronous (2:1 roping, VVVF)':
    'PM Gearless Sinkron (roping 2:1, VVVF)',
  'Gearless PM Synchronous (1:1 or 2:1 roping, VVVF)':
    'PM Gearless Sinkron (roping 1:1 atau 2:1, VVVF)',
};

const CONTROLLER_ID: Record<string, string> = {
  'E-COM All-In-One Integrated': 'E-COM All-In-One Terintegrasi',
};

export function localizeDrive(drive: string, locale: Locale): string {
  if (locale !== 'id') return drive;
  return DRIVE_ID[drive] ?? drive;
}

export function localizeController(
  controller: string,
  locale: Locale,
): string {
  if (locale !== 'id') return controller;
  return CONTROLLER_ID[controller] ?? controller;
}

export { en as enTranslations, id as idTranslations };
