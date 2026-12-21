import { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import type { Locale } from '../types/sjec';

/**
 * Client-facing copy for the Prawita Karya × SJEC Passenger Elevator Showcase.
 * English is the default locale; Bahasa Indonesia mirrors every visible string.
 */
const en = {
  // Shell & brand
  'shell.aria': 'Prawita Karya × SJEC Passenger Elevator Showcase',
  'shell.canvasAria': 'Interactive 3D elevator cabin',
  'brand.subtitle': 'Commercial Passenger Elevator Showcase',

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
  'dock.embedAria': 'Embedded elevator configurator',
  'dock.revert': 'Revert to {id}',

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
  'cam.badgeAria': 'Active configuration summary',

  // Shared
  'common.on': 'On',
  'common.off': 'Off',
} as const;

export type TranslationKey = keyof typeof en;

const id: Record<TranslationKey, string> = {
  // Shell & brand
  'shell.aria': 'Showcase Lift Penumpang Prawita Karya × SJEC',
  'shell.canvasAria': 'Kabin lift 3D interaktif',
  'brand.subtitle': 'Showcase Lift Penumpang Komersial',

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
  'dock.embedAria': 'Konfigurator lift tersemat',
  'dock.revert': 'Kembalikan ke {id}',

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
  'cam.badgeAria': 'Ringkasan konfigurasi aktif',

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
