import { useCallback } from 'react';
import { useAppStore } from '../store/useAppStore';
import type { Locale } from '../types/sjec';

const pairs: Record<string, [string, string]> = {
  'brand.name': ['PT Prawita Karya × SJEC', 'PT Prawita Karya × SJEC'],
  'shell.aria': ['Prawita Karya × SJEC Elevator & Escalator Showcase', 'Showroom Elevator & Eskalator Prawita Karya × SJEC'],
  'shell.canvasAria': ['Interactive 3D elevator, escalator and moving walk showroom', 'Showroom 3D interaktif elevator, eskalator dan moving walk'],
  'shell.embedAria': ['Embedded SJEC product showcase', 'Showroom produk SJEC tertanam'],
  'common.custom': ['Custom', 'Kustom'],
  'common.on': ['On', 'Aktif'],
  'common.off': ['Off', 'Nonaktif'],
  'dock.cabinBlocks': ['Cabin finishes', 'Finis kabin'],
  'brand.subtitle': ['Elevator, Escalator & Moving Walk Showcase', 'Showroom Elevator, Eskalator & Moving Walk'],
  'product.elevators': ['Elevators', 'Elevator'],
  'product.escalators': ['Escalators', 'Eskalator'],
  'product.walks': ['Moving Walks', 'Moving Walk'],
  'mode.guided': ['Guided', 'Panduan'],
  'mode.engineer': ['Engineer', 'Insinyur'],
  'mode.guidedAria': ['Guided experience', 'Pengalaman panduan'],
  'mode.engineerAria': ['Engineer mode', 'Mode insinyur'],
  'lang.label': ['Language', 'Bahasa'],
  'lang.en': ['EN', 'EN'],
  'lang.id': ['ID', 'ID'],
  'theme.gallery': ['Gallery Light', 'Galeri Terang'],
  'theme.boardroom': ['Boardroom Dark', 'Ruang Dewan Gelap'],
  'overlay.eyebrow': ['SJEC · Commercial Vertical Transport', 'SJEC · Transportasi Vertikal Komersial'],
  'overlay.title': ['Choose your building scenario', 'Pilih skenario bangunan Anda'],
  'overlay.subtitle': ['Explore complete SJEC systems configured for the way your building actually moves people.', 'Jelajahi sistem SJEC lengkap yang dikonfigurasi untuk cara bangunan Anda benar-benar melayani orang.'],
  'overlay.skip': ['Skip to Engineer Mode →', 'Langsung ke Mode Insinyur →'],
  'overlay.explore': ['Explore scenario', 'Lihat skenario'],
  'overlay.seeSpecs': ['View system', 'Lihat sistem'],
  'overlay.escToClose': ['Press Esc to close', 'Tekan Esc untuk menutup'],
  'cat.elevator': ['Elevators', 'Elevator'],
  'cat.observation': ['Observation', 'Observasi'],
  'cat.cargo': ['Cargo', 'Kargo'],
  'cat.escalator': ['Escalators', 'Eskalator'],
  'cat.conveyor': ['Conveyors', 'Konveyor'],
  'wizard.eyebrow': ['Guided configurator', 'Konfigurator panduan'],
  'wizard.elevator.step1': ['Machine Type', 'Tipe Mesin'],
  'wizard.elevator.step2': ['Cabin Feel', 'Karakter Kabin'],
  'wizard.elevator.step3': ['Buttons & Handrail', 'Tombol & Pegangan'],
  'wizard.elevator.step4': ['Safety & Tech X-Ray', 'Keselamatan & X-Ray Teknis'],
  'wizard.esc.step1': ['System Type', 'Tipe Sistem'],
  'wizard.esc.step2': ['Height & Width', 'Tinggi & Lebar'],
  'wizard.esc.step3': ['Balustrade & Lighting', 'Balustrade & Pencahayaan'],
  'wizard.esc.step4': ['Truss & Safety X-Ray', 'Truss & X-Ray Keselamatan'],
  'wizard.stepOf': ['Step {n} of 4', 'Langkah {n} dari 4'],
  'wizard.back': ['Back', 'Kembali'],
  'wizard.next': ['Next', 'Lanjut'],
  'wizard.finish': ['View X-Ray', 'Lihat X-Ray'],
  'wizard.machineHint': ['Choose the drive architecture matched to your shaft and duty.', 'Pilih arsitektur penggerak sesuai shaft dan beban.'],
  'wizard.cabinHint': ['Curated SJEC finishes and wall, ceiling, floor details.', 'Finis SJEC pilihan serta detail dinding, plafon, dan lantai.'],
  'wizard.touchHint': ['Press the local COP buttons and inspect the handrail.', 'Tekan tombol COP lokal dan periksa pegangan tangan.'],
  'wizard.techHint': ['Run the mechanism, blackout rescue, seismic mode or full X-Ray cutaway.', 'Jalankan mekanisme, penyelamatan mati lampu, mode gempa atau potongan X-Ray penuh.'],
  'wizard.esc.machineHint': ['Commercial, public-service, high-rise escalator or passenger conveyor.', 'Eskalator komersial, layanan publik, high-rise atau konveyor penumpang.'],
  'wizard.esc.sizeHint': ['Move the rise and width — truss length and reactions update live.', 'Geser tinggi dan lebar — panjang truss dan reaksi diperbarui langsung.'],
  'wizard.esc.styleHint': ['Glass or stainless balustrade, handrail colors and skirt/comb LEDs.', 'Balustrade kaca atau stainless, warna handrail dan LED skirt/sisir.'],
  'wizard.esc.techHint': ['Play the steps, inspect the Warren truss, drive, brake and EN 115 safety.', 'Putar anak tangga, periksa truss Warren, penggerak, rem dan keselamatan EN 115.'],
  'wizard.focusWalls': ['Walls', 'Dinding'],
  'wizard.focusCeiling': ['Ceiling', 'Plafon'],
  'wizard.focusFloor': ['Floor', 'Lantai'],
  'wizard.focusCop': ['View COP & Press Floor', 'Lihat COP & Tekan Lantai'],
  'wizard.focusButtons': ['Peek Buttons', 'Lihat Tombol'],
  'wizard.focusHandrail': ['Handrail', 'Pegangan'],
  'wizard.focusNewel': ['Newel & Comb', 'Newel & Sisir'],
  'wizard.focusHero': ['Hero View', 'Tampilan Utama'],
  'wizard.focusTruss': ['Truss View', 'Tampilan Truss'],
  'wizard.runMechanism': ['Run Mechanism', 'Jalankan Mekanisme'],
  'wizard.stopMechanism': ['Stop Mechanism', 'Hentikan Mekanisme'],
  'wizard.runArd': ['ARD Blackout Rescue', 'Penyelamatan ARD'],
  'wizard.runSeismic': ['Seismic EN 81-77', 'Gempa EN 81-77'],
  'wizard.xray': ['X-Ray Cutaway', 'Potongan X-Ray'],
  'wizard.play': ['Play Steps', 'Putar Tangga'],
  'wizard.pause': ['Pause Steps', 'Jeda Tangga'],
  'wizard.pressFloor': ['Press a floor', 'Tekan lantai'],
  'wizard.handrailPlacement': ['Handrail position', 'Posisi pegangan'],
  'wizard.placement.none': ['None', 'Tidak ada'],
  'wizard.placement.rear': ['Rear wall', 'Dinding belakang'],
  'wizard.placement.sides': ['Both sides', 'Kedua sisi'],
  'wizard.placement.three-sides': ['Three sides', 'Tiga sisi'],
  'wizard.auxCop': ['CD-400 disability COP', 'COP disabilitas CD-400'],
  'wizard.liveDisplay': ['Live display', 'Display langsung'],
  'wizard.width': ['Width', 'Lebar'],
  'wizard.rise': ['Rise', 'Tinggi'],
  'wizard.length': ['Truss length', 'Panjang truss'],
  'wizard.reactions': ['Reaction forces', 'Gaya reaksi'],
  'wizard.steps': ['Nominal steps', 'Perkiraan anak tangga'],
  'wizard.catalogNote': ['Catalog formulas reproduced verbatim — confirm structural spans with SJEC.', 'Rumus katalog ditampilkan apa adanya — konfirmasi bentang struktur dengan SJEC.'],
  'wizard.fewNote': ['FEW catalog length 20–120 m; showroom models the 20–30 m range inside the enclosed concourse.', 'Panjang katalog FEW 20–120 m; showroom memodelkan rentang 20–30 m di dalam ruang tertutup.'],
  'wizard.febNote': ['FEB trolley conveyor is outside EN 115 scope.', 'Konveyor troli FEB berada di luar lingkup EN 115.'],
  'wizard.systemSpecs': ['System data', 'Data sistem'],
  'wizard.standardFeatures': ['Standard features', 'Fitur standar'],
  'wizard.optionalFeatures': ['Optional features', 'Fitur opsional'],
  'wizard.standardCount': ['33 standard elevator functions', '33 fungsi elevator standar'],
  'wizard.matrix15': ['6 representative EN 115 rows', '6 baris EN 115 representatif'],
  'wizard.standardWord': ['Standard', 'Standar'],
  'wizard.optionalWord': ['Optional', 'Opsional'],
  'wizard.notAvailable': ['Not available', 'Tidak tersedia'],
  'wizard.copPress': ['Press floor {n}', 'Tekan lantai {n}'],
  'wizard.balustrade': ['Balustrade', 'Balustrade'],
  'wizard.balustrade.glass': ['10 mm slim tempered glass', 'Kaca tempered ramping 10 mm'],
  'wizard.balustrade.ss': ['Inclined stainless steel', 'Stainless steel miring'],
  'wizard.handrailColor': ['Handrail color', 'Warna handrail'],
  'wizard.skirtLed': ['Skirting LED', 'LED skirting'],
  'wizard.combLed': ['LED comb lighting', 'Pencahayaan sisir LED'],
  'wizard.speed': ['Speed', 'Kecepatan'],
  'wizard.inclination': ['Inclination', 'Kemiringan'],
  'wizard.riseRange': ['Rise range', 'Rentang tinggi'],
  'wizard.palletWidth': ['Pallet width', 'Lebar pallet'],
  'wizard.stepWidth': ['Step width', 'Lebar pijakan'],
  'wizard.operating': ['Operating', 'Beroperasi'],
  'wizard.paused': ['Paused', 'Berhenti'],
  'wizard.trafficLight': ['LED traffic light', 'Lampu lalu lintas LED'],
  'dock.title': ['Engineer Workbench', 'Meja Kerja Insinyur'],
  'dock.eyebrow': ['Engineer mode', 'Mode insinyur'],
  'dock.collapse': ['Collapse', 'Tutup'],
  'dock.expand': ['Open Engineer Workbench', 'Buka Meja Kerja Insinyur'],
  'dock.tabElevator': ['Elevator', 'Elevator'],
  'dock.tabEscalator': ['Escalator', 'Eskalator'],
  'dock.model': ['Model', 'Model'],
  'dock.capacity': ['Capacity', 'Kapasitas'],
  'dock.preset': ['Car style', 'Gaya kabin'],
  'dock.speed': ['Rated speed', 'Kecepatan'],
  'dock.wallFinish': ['Wall finish', 'Finis dinding'],
  'dock.rearWall': ['Rear wall', 'Dinding belakang'],
  'dock.ceilingFinish': ['Ceiling', 'Plafon'],
  'dock.floorFinish': ['Floor', 'Lantai'],
  'dock.handrail': ['Handrail', 'Pegangan'],
  'dock.handrailPlacement': ['Handrail position', 'Posisi pegangan'],
  'dock.cop': ['COP model', 'Model COP'],
  'dock.display': ['Display', 'Layar'],
  'dock.button': ['Button', 'Tombol'],
  'dock.doorType': ['Door type', 'Tipe pintu'],
  'dock.fob': ['FOB family', 'Keluarga FOB'],
  'dock.carStyles': ['All 20 SJEC car styles', 'Semua 20 gaya kabin SJEC'],
  'dock.functions': ['33 Standard + Optional Functions', '33 Fungsi Standar + Opsional'],
  'dock.functionsSummary': ['{std} standard · {grp} optional groups', '{std} standar · {grp} grup opsional'],
  'dock.escModels': ['Escalator & conveyor models', 'Model eskalator & konveyor'],
  'dock.geometry': ['Geometry & reactions', 'Geometri & reaksi'],
  'dock.featuresTitle': ['51-row EN 115 safety matrix', 'Matriks keselamatan EN 115 51 baris'],
  'dock.legend': ['● Standard  ○ Optional  X Not available', '● Standar  ○ Opsional  X Tidak tersedia'],
  'dock.outsideMatrix': ['FEB is not in the 51-row matrix and is outside EN 115 scope.', 'FEB tidak ada dalam matriks 51 baris dan di luar lingkup EN 115.'],
  'dock.openCodex': ['Full SJEC catalog data embedded', 'Data katalog SJEC lengkap tertanam'],
  'dock.discrepancy': ['Brochure discrepancies flagged in catalog data', 'Ketidaksesuaian brosur ditandai di data katalog'],
  'controls.aria': ['Viewport controls', 'Kontrol viewport'],
  'controls.useCase': ['Use Case', 'Skenario'],
  'controls.doorsOpen': ['Close Doors', 'Tutup Pintu'],
  'controls.doorsClosed': ['Open Doors', 'Buka Pintu'],
  'controls.play': ['Play', 'Putar'],
  'controls.pause': ['Pause', 'Jeda'],
  'controls.xray': ['X-Ray', 'X-Ray'],
  'controls.theme': ['Theme', 'Tema'],
  'controls.people': ['People', 'Orang'],
  'controls.peopleOn': ['Hide people', 'Sembunyikan orang'],
  'controls.peopleOff': ['Show people', 'Tampilkan orang'],
  'presentation.exit': ['Exit presentation', 'Keluar presentasi'],
  'presentation.hint': ['H to exit', 'H untuk keluar'],
  'canvas.fallbackTitle': ['3D stage unavailable', 'Panggung 3D tidak tersedia'],
  'canvas.fallbackBody': ['The showroom requires WebGL. Reload to retry.', 'Showroom membutuhkan WebGL. Muat ulang untuk mencoba lagi.'],
  'common.mm': ['mm', 'mm'],
  'common.m': ['m', 'm'],
  'common.kN': ['kN', 'kN'],
  'common.mps': ['m/s', 'm/s'],
  'common.kg': ['kg', 'kg'],
  'common.persons': ['persons', 'orang'],
  'common.noSupport': ['No intermediate support required', 'Tidak perlu penyangga antara'],
  'common.support': ['One intermediate support', 'Satu penyangga antara'],
  'common.standard': ['Standard', 'Standar'],
  'common.optional': ['Optional', 'Opsional'],
  'common.notAvailable': ['Not available', 'Tidak tersedia'],
  'common.cargo': ['Cargo', 'Kargo'],
  'common.observation': ['Observation', 'Observasi'],
  'common.choose': ['Choose', 'Pilih'],
  'common.active': ['Active', 'Aktif'],
  'common.live': ['Live', 'Langsung'],
  'common.catalog': ['SJEC Catalog', 'Katalog SJEC'],
  'useCase.office': ['Office Tower', 'Menara Kantor'],
  'useCase.mall': ['Shopping Mall', 'Pusat Perbelanjaan'],
  'useCase.hospital': ['Hospital', 'Rumah Sakit'],
  'useCase.hotel': ['5-Star Hotel', 'Hotel Bintang 5'],
  'useCase.transit': ['Airport & Transit', 'Bandara & Transit'],
  'useCase.cargo': ['Logistics & Cargo', 'Logistik & Kargo'],
  'dock.dim': ['Dimensions W×D×H', 'Dimensi W×D×H'],
  'dock.balustrade': ['Balustrade', 'Balustrade'],
  'dock.escConfig': ['Config', 'Konfigurasi'],
  'dock.elevCabin': ['Cabin & finishes', 'Kabin & finis'],
  'dock.escSafety': ['Safety & functions', 'Keselamatan & fungsi'],
  'wizard.live': ['Live', 'Langsung'],
  'wizard.style': ['Style', 'Gaya'],
  'wizard.details': ['Details', 'Detail'],
  'wizard.all': ['All', 'Semua'],
  'wizard.commercial': ['Commercial', 'Komersial'],
  'wizard.public': ['Public Service', 'Layanan Publik'],
  'wizard.highRise': ['High-Rise', 'High-Rise'],
  'wizard.conveyor': ['Passenger Conveyor', 'Konveyor Penumpang'],
  'wizard.movingWalk': ['Moving Walk', 'Moving Walk'],
  'wizard.trolley': ['Trolley Conveyor', 'Konveyor Troli'],
  'wizard.ardActive': ['ARD sequence running', 'Sekuens ARD berjalan'],
  'wizard.seismicActive': ['Seismic response running', 'Respons gempa berjalan'],
  'wizard.updated': ['Updated', 'Diperbarui'],
  'wizard.widths': ['Widths', 'Lebar'],
  'dock.modelCount': ['{n} models', '{n} model'],
  'dock.carPresetsCount': ['{n} car styles', '{n} gaya kabin'],
  'dock.finishCounts': ['{walls} walls · {ceilings} ceilings · {floors} floors', '{walls} dinding · {ceilings} plafon · {floors} lantai'],
  'wizard.escModelCount': ['{n} catalog models', '{n} model katalog'],
  'wizard.copSelect': ['COP', 'COP'],
  'wizard.displaySelect': ['Display', 'Layar'],
  'wizard.buttonSelect': ['Button', 'Tombol'],
  'wizard.selectModel': ['Select system', 'Pilih sistem'],
  'wizard.selectCabin': ['Select cabin style', 'Pilih gaya kabin'],
  'wizard.liveState': ['Live state', 'Status langsung'],
  'wizard.selectedFloor': ['Selected floor', 'Lantai terpilih'],
  'wizard.handrailColorLabel': ['Handrail color', 'Warna handrail'],
  'wizard.skirtLighting': ['Skirting lighting', 'Pencahayaan skirting'],
  'wizard.combLighting': ['Comb lighting', 'Pencahayaan sisir'],
  'product.navAria': ['Product category', 'Kategori produk'],
  'dock.series': ['Series', 'Seri'],
  'dock.ardDrive': ['ARD / Drive', 'ARD / Penggerak'],
  'dock.presetsCount': ['{n} presets', '{n} preset'],
  'dock.stdCount': ['{n} std', '{n} std'],
  'dock.optSuffix': ['opt', 'ops'],
  'dock.skuCount': ['{n} SKUs', '{n} SKU'],
  'dock.matrixFunction': ['Function', 'Fungsi'],
  'dock.widthOuter': ['Width / outer', 'Lebar / luar'],
  'dock.copPlacement.front-wall': ['front wall', 'dinding depan'],
  'dock.copPlacement.side-wall': ['side wall', 'dinding samping'],
  'dock.copPlacement.auxiliary': ['auxiliary', 'tambahan'],
  'wizard.standardCountN': ['{n} standard elevator functions', '{n} fungsi elevator standar'],
  'dock.functionsN': ['{n} Standard + Optional Functions', '{n} Fungsi Standar + Opsional'],
  'wizard.mechSub': ['PM gearless · rope & counterweight', 'PM gearless · tali & beban penyeimbang'],
  'wizard.ardSub': ['Auto-wakeup · nearest floor · doors open', 'Auto-wakeup · lantai terdekat · pintu terbuka'],
  'wizard.seismicSub': ['Earthquake sensor · nearest floor stop', 'Sensor gempa · berhenti di lantai terdekat'],
  'wizard.xraySub': ['Hoistway cutaway · guide rails · traction', 'Potongan hoistway · rel pemandu · traksi'],
  'wizard.escRunSub': ['Step chain · 400 mm pitch · 0.5 m/s', 'Rantai anak tangga · pitch 400 mm · 0,5 m/s'],
  'wizard.escXraySub': ['Warren truss · drive sprocket · main shaft brake', 'Truss Warren · sproket penggerak · rem poros utama'],
  'wizard.balustradeGlassSub': ['FES / FEH / FET / FEW', 'FES / FEH / FET / FEW'],
  'wizard.balustradeSsSub': ['Stainless steel cladding option', 'Opsi pelapis stainless steel'],
  'wizard.walkLength': ['L walk', 'L lintasan'],
  'wizard.palletPitch': ['400 mm pallet pitch', 'Pitch pallet 400 mm'],
};

export type TranslationKey = string;

export function translate(key: string, locale: Locale): string {
  const row = pairs[key];
  if (!row) return key;
  return locale === 'id' ? row[1] : row[0];
}

export function useT() {
  const locale = useAppStore((s) => s.locale);
  return useCallback(
    (key: string, vars?: Record<string, string | number>): string => {
      let out = translate(key, locale);
      if (vars) {
        for (const [k, v] of Object.entries(vars)) out = out.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      }
      return out;
    },
    [locale],
  );
}

export function localized(text: { en: string; id: string } | undefined | null, locale: Locale): string {
  if (!text) return '';
  return locale === 'id' ? text.id : text.en;
}

export function pickLabel(obj: { label_en?: string; label_id?: string; en?: string; id?: string } | undefined | null, locale: Locale): string {
  if (!obj) return '';
  if (locale === 'id') return obj.label_id ?? obj.id ?? obj.label_en ?? obj.en ?? '';
  return obj.label_en ?? obj.en ?? obj.label_id ?? obj.id ?? '';
}

/* ── Catalog display strings ─────────────────────────────────────────────
 * The frozen SJEC catalog stores elevator function groups/items in English
 * only. This display-only layer provides Indonesian parity without touching
 * catalog data; unknown strings fall back to the original text. */
const functionNameId: Record<string, string> = {
  // groups
  'Drive & Leveling': 'Penggerak & Perataan',
  'Usage & Fault Logging': 'Penggunaan & Pencatatan Gangguan',
  'Electrical & Mechanical Protection': 'Proteksi Elektrikal & Mekanikal',
  'Operation & Safety Logic': 'Logika Operasi & Keselamatan',
  'Car Comfort, Emergency & Control': 'Kenyamanan Kabin, Darurat & Kontrol',
  'Attendant & Service Modes': 'Mode Pramudi & Layanan',
  'Call & Door Handling': 'Penanganan Panggilan & Pintu',
  'Fire, Rescue & Structural Options': 'Opsi Kebakaran, Penyelamatan & Struktur',
  'Accessibility & Communications': 'Aksesibilitas & Komunikasi',
  'Interphone System': 'Sistem Interpon',
  'Remote Monitoring': 'Pemantauan Jarak Jauh',
  // standard items
  'Direct travel leveling': 'Perataan perjalanan langsung',
  'Optimum speed curve generation': 'Pembuatan kurva kecepatan optimum',
  'Motor auto-tuning (loaded / unloaded)': 'Auto-tuning motor (berbeban / tanpa beban)',
  'Shaft learning': 'Pembelajaran shaft',
  'Automatic re-running after power restore': 'Operasi ulang otomatis setelah listrik pulih',
  'Floor position auto-correction': 'Koreksi otomatis posisi lantai',
  'Terminal-floor position adjustment': 'Penyesuaian posisi lantai terminal',
  'Automatic startup torque compensation': 'Kompensasi torsi start otomatis',
  'Running count recording': 'Pencatatan jumlah operasi',
  'Cumulative running hours recording': 'Pencatatan jam operasi kumulatif',
  'Fault data recording — last 11 faults with code, time, floor + last-fault detail': 'Pencatatan data gangguan — 11 gangguan terakhir dengan kode, waktu, lantai + detail gangguan terakhir',
  'Over-voltage protection (>120%)': 'Proteksi tegangan lebih (>120%)',
  'Phase trip / reversal protection': 'Proteksi trip / pembalikan fasa',
  'Over-current protection': 'Proteksi arus lebih',
  'Motor overheat protection': 'Proteksi panas berlebih motor',
  'Encoder trip protection': 'Proteksi trip encoder',
  'Contactor stuck protection': 'Proteksi kontaktor macet',
  'Bidirectional overspeed protection': 'Proteksi kecepatan lebih dua arah',
  'Running-direction reversal protection': 'Proteksi pembalikan arah operasi',
  'Travel overtime protection': 'Proteksi waktu perjalanan berlebih',
  'Final terminal protection': 'Proteksi terminal akhir',
  'Car overload protection (door held open, buzzer + lamp)': 'Proteksi beban lebih kabin (pintu ditahan terbuka, buzzer + lampu)',
  'Anti-door-lock-bridge check': 'Pemeriksaan anti-jembatan kunci pintu',
  'Automatic cancellation of opposite-direction car calls at reversal / terminal': 'Pembatalan otomatis panggilan kabin arah berlawanan saat pembalikan / terminal',
  'Full-load non-stop bypass (>80% load)': 'Bypass tanpa berhenti saat beban penuh (>80% beban)',
  'Low-speed re-leveling to nearest floor after certain faults': 'Perataan ulang kecepatan rendah ke lantai terdekat setelah gangguan tertentu',
  'Next-floor retry on door-open fault': 'Coba ulang ke lantai berikutnya saat gangguan pintu terbuka',
  'Out-of-door-zone stop warning': 'Peringatan berhenti di luar zona pintu',
  'Emergency car lighting on COP': 'Lampu darurat kabin pada COP',
  'Passenger emergency alarm': 'Alarm darurat penumpang',
  'Automatic car fan & lighting shutoff after idle timeout': 'Pemutus otomatis kipas & lampu kabin setelah batas waktu siaga',
  'Fire return feedback signal': 'Sinyal umpan balik kembali saat kebakaran',
  'Settable floor labels (0–9, A–Z, excluding I/O on some displays)': 'Label lantai yang dapat diatur (0–9, A–Z, kecuali I/O pada beberapa display)',
  'Automatic return to parking floor': 'Kembali otomatis ke lantai parkir',
  'Manual car fan key switch on COP': 'Saklar kunci kipas kabin manual pada COP',
  // optional items
  'Manual car lighting control': 'Kontrol lampu kabin manual',
  'Attendant Operation': 'Operasi pramudi',
  'Attendant Non-stop': 'Tanpa berhenti pramudi',
  'Door-open hold button in attendant window (max 1,000 s)': 'Tombol tahan pintu terbuka di jendela pramudi (maks 1.000 dtk)',
  'Independent running (IND)': 'Operasi independen (IND)',
  'VIP service': 'Layanan VIP',
  'Peak service': 'Layanan jam sibuk',
  'Time-scheduled landing service': 'Layanan landing terjadwal',
  'Security floor (night stop)': 'Lantai keamanan (hentian malam)',
  'Car call anti-nuisance (>3 + weighed passenger count)': 'Anti-gangguan panggilan kabin (>3 + hitungan penumpang tertimbang)',
  'Car call cancelable (double-press)': 'Panggilan kabin dapat dibatalkan (tekan ganda)',
  'Settable door-open time': 'Waktu buka pintu yang dapat diatur',
  'Auto-bypass of mechanically jammed hall buttons': 'Bypass otomatis tombol hall yang macet mekanis',
  'Selective collective (DOWN collective option)': 'Kolektif selektif (opsi kolektif TURUN)',
  'Pre-opening door': 'Pintu pra-buka',
  'Automatic re-leveling with open door': 'Perataan ulang otomatis dengan pintu terbuka',
  'Door safety device — 3D light curtain': 'Perangkat keselamatan pintu — tirai cahaya 3D',
  'Door safety device — 2D + safety edges': 'Perangkat keselamatan pintu — 2D + tepi pengaman',
  'Door safety device — 3D + safety edges': 'Perangkat keselamatan pintu — 3D + tepi pengaman',
  'Fire return by building fire system': 'Kembali saat kebakaran oleh sistem kebakaran gedung',
  'Fire return switch (Phase I)': 'Saklar kembali saat kebakaran (Fase I)',
  'Fireman service (EN 81-72, Phase II)': 'Layanan pemadam kebakaran (EN 81-72, Fase II)',
  'Earthquake protection': 'Proteksi gempa',
  'ARD for MRL (standard for MRL)': 'ARD untuk MRL (standar untuk MRL)',
  'Remote manual brake release (MRL)': 'Rilis rem manual jarak jauh (MRL)',
  'UCMP (unintended car movement protection)': 'UCMP (proteksi gerakan kabin tak terduga)',
  'Shaft lighting': 'Penerangan shaft',
  'Shaft cable trunk (plastic or metal)': 'Saluran kabel shaft (plastik atau logam)',
  'Separate landing door lock / vice-contact check': 'Kunci pintu landing terpisah / pemeriksaan kontak balik',
  'Door-lock-bridge check before exiting inspection': 'Pemeriksaan jembatan kunci pintu sebelum keluar dari inspeksi',
  'Power-saving regenerative drive (~30% typical savings)': 'Penggerak regeneratif hemat energi (hemat tipikal ~30%)',
  'Video cable (co-axial or CAT5) & audio cable in traveling cable': 'Kabel video (koaksial atau CAT5) & kabel audio dalam kabel traveling',
  'Parking key switch': 'Saklar kunci parkir',
  'Remote shutdown dry-contact interface': 'Antarmuka kontak kering shutdown jarak jauh',
  'Tactile / Braille / sound buttons (EN 81-70)': 'Tombol taktil / Braille / suara (EN 81-70)',
  'Disability COP (EN 81-70)': 'COP disabilitas (EN 81-70)',
  'Disability FOB (EN 81-70, separate indicator 1.8–2.5 m)': 'FOB disabilitas (EN 81-70, indikator terpisah 1,8–2,5 m)',
  'Handrail HC-104 (EN 81-70)': 'Pegangan HC-104 (EN 81-70)',
  'Half-height rear mirror': 'Cermin belakang setengah tinggi',
  'Voice announcer (English standard; custom MP3 supported)': 'Pengumuman suara (standar Inggris; mendukung MP3 kustom)',
  'Arrival gong on car (proposed) & on landing (customized)': 'Gong kedatangan di kabin (diusulkan) & di landing (dikustomisasi)',
  'Access control (IC card)': 'Kontrol akses (kartu IC)',
  'Standard 5-terminal (monitoring room, machine room, car top, car, pit)': 'Standar 5 terminal (ruang pemantauan, ruang mesin, atas kabin, kabin, pit)',
  'Option 3-terminal (machine room, car, main floor)': 'Opsi 3 terminal (ruang mesin, kabin, lantai utama)',
  '4+ lifts use center management phone; 4–22 lifts wire individually; 23–254 lifts via BUS': '4+ lift memakai telepon manajemen pusat; 4–22 lift dikabel individual; 23–254 lift via BUS',
  '4 dry-contact interface: AUTO, INSPECTION, FAULT, PARKING': 'Antarmuka 4 kontak kering: AUTO, INSPEKSI, GANGGUAN, PARKIR',
  'RS485 / Intranet interface: full lift status, car floor/direction, door status, door zone, fault info': 'Antarmuka RS485 / Intranet: status lift lengkap, lantai/arah kabin, status pintu, zona pintu, info gangguan',
  'PC monitoring system (SJEC hardware + software; field cabling and PC by customer)': 'Sistem pemantauan PC (perangkat keras + lunak SJEC; kabel lapangan dan PC oleh pelanggan)',
};

export function translateFunctionName(name: string, locale: Locale): string {
  if (locale !== 'id') return name;
  return functionNameId[name] ?? name;
}

/* Reaction notes are generated in English by the frozen escalator math module.
 * Translate the prose around the formulas; numbers/formulas stay verbatim. */
export function translateReactionNote(note: string, locale: Locale): string {
  if (locale !== 'id' || !note) return note;
  let feb = false;
  let text = note;
  const febSuffix = ' FEB is outside EN 115 scope.';
  if (text.endsWith(febSuffix)) {
    feb = true;
    text = text.slice(0, -febSuffix.length);
  }
  let out = text;
  let m = text.match(/^(\S+) no-support formula \(L ≤ 15 m\) with L=([\d.]+) m: (.*)\. R3 applies only when an intermediate support is present\.$/);
  if (m) {
    out = `Rumus tanpa penyangga ${m[1]} (L ≤ 15 m) dengan L=${m[2]} m: ${m[3]}. R3 hanya berlaku bila ada penyangga antara.`;
  } else if ((m = text.match(/^(\S+) one-support formula \(L > 15 m\) with L=([\d.]+) m, assumed L1=L2=([\d.]+) m\. (.*)\.$/))) {
    out = `Rumus satu penyangga ${m[1]} (L > 15 m) dengan L=${m[2]} m, diasumsikan L1=L2=${m[3]} m. ${m[4]}.`;
  } else if ((m = text.match(/^(\S+) one-support \(L > 15 m\) with L=([\d.]+) m, assumed L1=L2=([\d.]+) m: (.*)\.$/))) {
    out = `Satu penyangga ${m[1]} (L > 15 m) dengan L=${m[2]} m, diasumsikan L1=L2=${m[3]} m: ${m[4]}.`;
  } else if ((m = text.match(/^FEH20 one-support \(1000 mm\) with L=([\d.]+) m, assumed L1=L2=([\d.]+) m: (.*)\. Support spacing must be < 15 m\.$/))) {
    out = `Satu penyangga FEH20 (1000 mm) dengan L=${m[1]} m, diasumsikan L1=L2=${m[2]} m: ${m[3]}. Jarak antar penyangga harus < 15 m.`;
  } else if ((m = text.match(/^(\S+) one-support formula with L=([\d.]+) m, assumed L1=L2=([\d.]+) m \(L1\/L2 ≤ 10 m limit\)\. (.*)\.$/))) {
    out = `Rumus satu penyangga ${m[1]} dengan L=${m[2]} m, diasumsikan L1=L2=${m[3]} m (batas L1/L2 ≤ 10 m). ${m[4]}.`;
  } else if ((m = text.match(/^FEW static reactions for (\d+) mm pallet: (.*) \(SJEC p\. 17\)\.$/))) {
    out = `Reaksi statis FEW untuk pallet ${m[1]} mm: ${m[2]} (SJEC hal. 17).`;
  } else if ((m = text.match(/^FEH with one intermediate support reference \(L=([\d.]+) m\): (.*)\.$/))) {
    out = `Referensi FEH dengan satu penyangga antara (L=${m[1]} m): ${m[2]}.`;
  }
  if (feb) out += ' FEB berada di luar lingkup EN 115.';
  return out;
}
