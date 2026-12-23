/** The 6 Architectural Reference Worlds. Pure data, no three.js imports. */
export type WorldId = 'office' | 'hospital' | 'hotel' | 'mall' | 'transit' | 'cargo';
export type ProductKind = 'elevator' | 'escalator';
export type MachineKind = 'MRL' | 'MRA';

export interface ElevatorSpec {
  model: string; // e.g. M300
  capacityId: string;
  machine: MachineKind;
  copCode: 'COB050' | 'COB070';
  car: { w: number; d: number; h: number; doorW: number };
  finish: 'hairline' | 'darkTi' | 'walnut' | 'cargo';
  floors: number;
}

export interface EscalatorSpec {
  model: string; // FES-302 / FEH20
  riseM: number;
  stepWidthM: number;
  angleDeg: number;
  walk?: { model: string; lengthM: number; x: number }; // horizontal FEW alongside
}

export interface ActorSlot {
  /** lane endpoints (xz) the actor patrols; equal points = stationary */
  a: [number, number];
  b: [number, number];
  /** stationary actors face this point */
  face?: [number, number];
}

export interface WorldDef {
  id: WorldId;
  product: ProductKind;
  title: { en: string; id: string };
  tag: { en: string; id: string };
  elevator?: ElevatorSpec;
  escalator?: EscalatorSpec;
  /** interior room box (camera must stay inside) */
  room: { min: [number, number, number]; max: [number, number, number] };
  home: { pos: [number, number, number]; target: [number, number, number] };
  walkStart: [number, number, number];
  slots: ActorSlot[];
  exposure: number;
}

const lobbyRoom = (h: number) => ({ min: [-7, 0, 0.12] as [number, number, number], max: [7, h, 10.5] as [number, number, number] });

export const WORLDS: Record<WorldId, WorldDef> = {
  office: {
    id: 'office',
    product: 'elevator',
    title: { en: 'Grade-A Office Lobby', id: 'Lobi Kantor Grade-A' },
    tag: { en: 'M300 MRL · limestone & bronze', id: 'M300 MRL · batu kapur & perunggu' },
    elevator: { model: 'M300', capacityId: 'm300-1000', machine: 'MRL', copCode: 'COB070', car: { w: 1.6, d: 1.4, h: 2.3, doorW: 0.9 }, finish: 'hairline', floors: 24 },
    room: lobbyRoom(4.6),
    home: { pos: [5.4, 2.05, 8.9], target: [-0.9, 1.45, 1.2] },
    walkStart: [0.6, 1.68, 7.4],
    slots: [
      { a: [-5.2, 3.2], b: [-5.2, 8.4] },
      { a: [1.8, 5.6], b: [-2.2, 5.6] },
      { a: [-2.6, 2.1], b: [-2.6, 2.1], face: [0, 0] },
      { a: [2.4, 2.3], b: [2.4, 2.3], face: [0, 0] },
      { a: [-3.8, 6.6], b: [-3.8, 6.6], face: [0, 0] },
    ],
    exposure: 1.06,
  },
  hospital: {
    id: 'hospital',
    product: 'elevator',
    title: { en: 'Hospital Bed-Lift Wing', id: 'Sayap Lift Ranjang RS' },
    tag: { en: 'M670 Mini-MR · stretcher-ready', id: 'M670 Mini-MR · siap tandu' },
    elevator: { model: 'M670', capacityId: 'm670-1600-bed', machine: 'MRA', copCode: 'COB050', car: { w: 1.4, d: 2.4, h: 2.4, doorW: 1.1 }, finish: 'hairline', floors: 12 },
    room: lobbyRoom(4.2),
    home: { pos: [3.6, 1.7, 7.4], target: [0, 1.2, 0.6] },
    walkStart: [0.6, 1.68, 7.4],
    slots: [
      { a: [-4.6, 8.8], b: [-4.6, 3.6] },
      { a: [-2.6, 9.4], b: [-2.6, 4.6] },
      { a: [1.8, 2.6], b: [1.8, 2.6], face: [0, 0] },
      { a: [-1.9, 2.3], b: [-1.9, 2.3], face: [0, 0] },
      { a: [4.9, 3.0], b: [4.9, 8.6] },
    ],
    exposure: 1.04,
  },
  hotel: {
    id: 'hotel',
    product: 'elevator',
    title: { en: 'Boutique Hotel Foyer', id: 'Foyer Hotel Butik' },
    tag: { en: 'M670 · walnut & champagne bronze', id: 'M670 · walnut & perunggu sampanye' },
    elevator: { model: 'M670', capacityId: 'm670-1000', machine: 'MRA', copCode: 'COB070', car: { w: 1.6, d: 1.4, h: 2.35, doorW: 0.9 }, finish: 'walnut', floors: 18 },
    room: lobbyRoom(4.4),
    home: { pos: [-3.4, 1.7, 7.6], target: [0, 1.25, 0.6] },
    walkStart: [-0.6, 1.68, 7.4],
    slots: [
      { a: [4.8, 3.6], b: [4.8, 8.6] },
      { a: [-2.4, 2.3], b: [-2.4, 2.3], face: [0, 0] },
      { a: [2.5, 2.2], b: [2.5, 2.2], face: [0, 0] },
      { a: [-5.0, 8.8], b: [-5.0, 4.0] },
      { a: [3.2, 7.0], b: [3.2, 7.0], face: [0, 0] },
    ],
    exposure: 1.1,
  },
  mall: {
    id: 'mall',
    product: 'escalator',
    title: { en: 'Retail Atrium', id: 'Atrium Ritel' },
    tag: { en: 'FES-302 · 30° commercial escalator', id: 'FES-302 · eskalator komersial 30°' },
    escalator: { model: 'FES-302', riseM: 4.5, stepWidthM: 1.0, angleDeg: 30 },
    room: { min: [-12, 0, -16], max: [12, 11, 16] },
    home: { pos: [8.6, 4.4, 11.6], target: [0, 2.1, 0.5] },
    walkStart: [3.0, 1.68, 11.5],
    slots: [
      { a: [-3.6, 9.0], b: [-3.6, 2.0] },
      { a: [3.4, 2.5], b: [5.6, 8.5] },
      { a: [-6.0, 3.0], b: [-6.0, 9.5] },
      { a: [-1.4, 7.8], b: [-1.4, 7.8], face: [0, 0] },
      { a: [1.5, 8.1], b: [1.5, 8.1], face: [0, 0] },
    ],
    exposure: 1.08,
  },
  transit: {
    id: 'transit',
    product: 'escalator',
    title: { en: 'Metro Concourse', id: 'Konkurs Stasiun' },
    tag: { en: 'FEH20 heavy-duty · FEW moving walk', id: 'FEH20 heavy-duty · moving walk FEW' },
    escalator: { model: 'FEH20', riseM: 6, stepWidthM: 1.0, angleDeg: 30, walk: { model: 'FEW', lengthM: 18, x: -6.2 } },
    room: { min: [-12, 0, -16], max: [12, 12.5, 16] },
    home: { pos: [7.4, 4.2, 13.6], target: [-1.2, 2.4, 0.5] },
    walkStart: [3.0, 1.68, 12.0],
    slots: [
      { a: [3.6, 10.5], b: [3.6, 2.5] },
      { a: [-4.0, 11.0], b: [-4.0, 3.0] },
      { a: [6.5, 2.0], b: [6.5, 9.5] },
      { a: [-1.5, 9.4], b: [-1.5, 9.4], face: [0, 0] },
      { a: [1.6, 9.8], b: [1.6, 9.8], face: [0, 0] },
    ],
    exposure: 1.04,
  },
  cargo: {
    id: 'cargo',
    product: 'elevator',
    title: { en: 'Logistics Loading Bay', id: 'Area Bongkar Muat' },
    tag: { en: 'A100 · 5,000 kg freight', id: 'A100 · barang 5.000 kg' },
    elevator: { model: 'A100', capacityId: 'a100-5000', machine: 'MRA', copCode: 'COB050', car: { w: 2.3, d: 2.8, h: 2.6, doorW: 2.0 }, finish: 'cargo', floors: 6 },
    room: lobbyRoom(5.4),
    home: { pos: [4.6, 2.1, 8.6], target: [0, 1.3, 0.6] },
    walkStart: [0.8, 1.68, 8.0],
    slots: [
      { a: [-4.6, 8.6], b: [-4.6, 3.6] },
      { a: [3.8, 3.4], b: [3.8, 8.8] },
      { a: [-2.8, 2.6], b: [-2.8, 2.6], face: [0, 0] },
      { a: [5.2, 6.0], b: [5.2, 6.0], face: [0, 0] },
      { a: [-5.6, 2.2], b: [-5.6, 2.2], face: [0, 4] },
    ],
    exposure: 1.06,
  },
};

export const WORLD_ORDER: WorldId[] = ['office', 'hospital', 'hotel', 'mall', 'transit', 'cargo'];

export function isWorldId(v: string | null | undefined): v is WorldId {
  return !!v && (WORLD_ORDER as string[]).includes(v);
}
