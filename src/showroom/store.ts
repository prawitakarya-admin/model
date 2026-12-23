import { create } from 'zustand';
import { WORLDS, isWorldId, type WorldId } from './worlds';

export type CameraMode = 'orbit' | 'walk' | 'tour';
export type StoryId = 'ride' | 'ard' | 'seismic';
export type Locale = 'en' | 'id';
export type Theme = 'light' | 'dark';
export type MachineView = 'MRL' | 'MRA';
export type Focus = 'home' | 'cop' | 'xray' | 'comb' | 'walkway' | 'interior';

interface ShowroomState {
  world: WorldId;
  locale: Locale;
  theme: Theme;
  cameraMode: CameraMode;
  focus: Focus;
  focusNonce: number;
  xray: boolean;
  machine: MachineView;
  doorOpen: boolean;
  running: boolean; // escalator / walk
  story: StoryId | null;
  kiosk: boolean;
  embed: boolean;
  blackout: boolean;
  quake: number; // 0..1 shake intensity
  pWave: boolean;
  modal: 'process' | null;
  hint: boolean;
  setWorld: (w: WorldId) => void;
  setLocale: (l: Locale) => void;
  setTheme: (t: Theme) => void;
  setCameraMode: (m: CameraMode) => void;
  setFocus: (f: Focus) => void;
  setXray: (on: boolean) => void;
  setMachine: (m: MachineView) => void;
  setDoorOpen: (open: boolean) => void;
  setRunning: (on: boolean) => void;
  set: (p: Partial<ShowroomState>) => void;
}

const q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
const hashWorld = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '';
const initialWorld: WorldId = isWorldId(q.get('world')) ? (q.get('world') as WorldId) : isWorldId(hashWorld) ? (hashWorld as WorldId) : 'office';
const initialLocale: Locale = q.get('lang') === 'id' || (typeof localStorage !== 'undefined' && localStorage.getItem('pk-lang') === 'id') ? 'id' : 'en';

export const useShowroom = create<ShowroomState>((set) => ({
  world: initialWorld,
  locale: initialLocale,
  theme: 'light',
  cameraMode: q.get('kiosk') === '1' ? 'tour' : 'orbit',
  focus: 'home',
  focusNonce: 0,
  xray: false,
  machine: WORLDS[initialWorld].elevator?.machine ?? 'MRL',
  doorOpen: true,
  running: false,
  story: null,
  kiosk: q.get('kiosk') === '1',
  embed: q.get('embed') === '1',
  blackout: false,
  quake: 0,
  pWave: false,
  modal: null,
  hint: true,
  setWorld: (world) =>
    set((s) => ({
      world,
      machine: WORLDS[world].elevator?.machine ?? s.machine,
      xray: false,
      doorOpen: true,
      running: false,
      story: null,
      blackout: false,
      quake: 0,
      pWave: false,
      focus: 'home',
      focusNonce: s.focusNonce + 1,
      cameraMode: s.cameraMode === 'tour' ? 'tour' : 'orbit',
    })),
  setLocale: (locale) => {
    try { localStorage.setItem('pk-lang', locale); } catch { /* private mode */ }
    set({ locale });
  },
  setTheme: (theme) => set({ theme }),
  setCameraMode: (cameraMode) => set({ cameraMode }),
  setFocus: (focus) => set((s) => ({ focus, focusNonce: s.focusNonce + 1, cameraMode: s.cameraMode === 'walk' ? 'orbit' : s.cameraMode })),
  setXray: (xray) => set((s) => ({ xray, focus: xray ? 'xray' : s.focus === 'xray' ? 'home' : s.focus, focusNonce: s.focusNonce + 1 })),
  setMachine: (machine) => set({ machine }),
  setDoorOpen: (doorOpen) => set({ doorOpen }),
  setRunning: (running) => set({ running }),
  set: (p) => set(p),
}));
