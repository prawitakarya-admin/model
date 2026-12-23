import { useShowroom, type StoryId } from '../store';
import { WORLDS, WORLD_ORDER, type WorldId } from '../worlds';
import { cameraApi, shotFor } from './camera/CameraSystem';
import { elevatorSim, FLOOR_H } from './elevator/sim';
import { CAR_FRONT, copAnchor } from './elevator/Elevator';

/** Choreographed 1-tap story moments and the ?kiosk=1 expo loop. One runs at a time. */
let token = 0;
const sleep = (ms: number, t: number) => new Promise<void>((res, rej) => setTimeout(() => (t === token ? res() : rej(new Error('cancelled'))), ms));
const until = async (pred: () => boolean, t: number, timeout = 30000) => {
  const start = performance.now();
  while (!pred()) { if (t !== token) throw new Error('cancelled'); if (performance.now() - start > timeout) return; await new Promise((r) => setTimeout(r, 60)); }
};

export function cancelDirector() {
  token++;
  const s = useShowroom.getState();
  s.set({ story: null, blackout: false, quake: 0, pWave: false, cameraMode: s.kiosk ? 'tour' : s.cameraMode === 'tour' ? 'orbit' : s.cameraMode });
  elevatorSim.vMax = 1.75;
}

function ensureElevatorWorld(): WorldId {
  const s = useShowroom.getState();
  if (WORLDS[s.world].product === 'elevator') return s.world;
  s.setWorld('office');
  return 'office';
}

const settle = (ms = 900) => new Promise((r) => setTimeout(r, ms));

export async function runStory(id: StoryId) {
  const t = ++token;
  const st = useShowroom.getState();
  const worldId = ensureElevatorWorld();
  if (worldId !== st.world) await settle(1200);
  const world = WORLDS[worldId];
  const car = world.elevator!.car;
  const s = useShowroom.getState();
  s.set({ story: id, cameraMode: 'tour', blackout: false, quake: 0, pWave: false, xray: false, doorOpen: true });
  elevatorSim.reset(world.elevator!.floors, world.elevator!.model === 'A100' ? 0.5 : 1.75, elevatorSim.sheaveR);
  try {
    if (id === 'ride') {
      // glide in through the open doors and face the COP
      await cameraApi.lookAt({ pos: [0.15, 1.62, 1.6], target: [0, 1.3, CAR_FRONT - car.d] });
      const cop = copAnchor(world);
      const inside: [number, number, number] = [-car.w * 0.2, 1.62, CAR_FRONT - car.d * 0.72];
      await cameraApi.lookAt({ pos: inside, target: [cop.pos.x, cop.pos.y + 0.05, cop.pos.z] });
      await sleep(500, t);
      const floor = Math.min(8, world.elevator!.floors);
      window.dispatchEvent(new CustomEvent('sjec:cop-press', { detail: floor }));
      useShowroom.getState().set({ doorOpen: false });
      await until(() => elevatorSim.phase === 'IDLE_OPEN' && elevatorSim.floor === floor, t, 120000);
      await cameraApi.lookAt({ pos: inside, target: [0, 1.4, 3] });
      await sleep(1200, t);
      useShowroom.getState().set({ doorOpen: true });
    }
    if (id === 'ard') {
      useShowroom.getState().set({ xray: true });
      await cameraApi.lookAt(shotFor(world, 'xray'));
      // car stopped between floors, doors shut, then mains fail
      elevatorSim.doorProgress = 0; elevatorSim.doorTarget = 0; elevatorSim.phase = 'IDLE_CLOSED';
      elevatorSim.originM = 0;
      elevatorSim.place(1.35, true);
      useShowroom.getState().set({ doorOpen: false });
      await sleep(1400, t);
      useShowroom.getState().set({ blackout: true });
      await sleep(1800, t);
      // ARD on battery: slow leveling to the nearest floor, then doors open
      elevatorSim.vMax = 0.3;
      elevatorSim.call(1, { physical: true });
      await until(() => elevatorSim.phase === 'IDLE_OPEN', t, 90000);
      useShowroom.getState().set({ doorOpen: true });
      await sleep(2500, t);
      useShowroom.getState().set({ blackout: false });
    }
    if (id === 'seismic') {
      useShowroom.getState().set({ xray: true });
      await cameraApi.lookAt(shotFor(world, 'xray'));
      elevatorSim.originM = 0;
      elevatorSim.place(0, true);
      elevatorSim.call(3, { physical: true });
      useShowroom.getState().set({ doorOpen: false });
      await until(() => elevatorSim.positionM > 1.2, t, 60000);
      // P-wave detected: stop at the nearest floor ahead at reduced speed, open doors
      useShowroom.getState().set({ pWave: true });
      elevatorSim.vMax = 0.6;
      elevatorSim.targetFloor = Math.ceil(elevatorSim.positionM / FLOOR_H - 1e-3) + 1;
      await until(() => elevatorSim.phase === 'IDLE_OPEN', t, 90000);
      useShowroom.getState().set({ doorOpen: true });
      await sleep(600, t);
      // S-wave passes: building shakes, counterweight held in reinforced guides
      useShowroom.getState().set({ quake: 1 });
      await sleep(3200, t);
      useShowroom.getState().set({ quake: 0 });
      await sleep(1200, t);
      useShowroom.getState().set({ pWave: false });
    }
  } catch { return; }
  if (t !== token) return;
  elevatorSim.vMax = 1.75;
  useShowroom.getState().set({ story: null, cameraMode: 'orbit' });
}

export async function runKiosk() {
  const t = ++token;
  const s = useShowroom.getState();
  s.set({ kiosk: true, cameraMode: 'tour', hint: false });
  try {
    for (let i = 0; ; i++) {
      const id = WORLD_ORDER[i % WORLD_ORDER.length];
      useShowroom.getState().setWorld(id);
      useShowroom.getState().set({ cameraMode: 'tour', running: WORLDS[id].product === 'escalator' });
      await sleep(1400, t);
      const w = WORLDS[id];
      const h = w.home;
      const cx = h.target[0], cz = h.target[2];
      const r = Math.hypot(h.pos[0] - cx, h.pos[2] - cz);
      const a0 = Math.atan2(h.pos[0] - cx, h.pos[2] - cz);
      // slow cinematic arc around the reference concept
      for (let k = 0; k <= 10; k++) {
        const a = a0 - 0.55 + (1.1 * k) / 10;
        void cameraApi.lookAt({ pos: [cx + Math.sin(a) * r, h.pos[1], cz + Math.cos(a) * r], target: h.target });
        await sleep(1100, t);
      }
    }
  } catch { /* cancelled */ }
}

export function exitKiosk() {
  if (!useShowroom.getState().kiosk) return;
  token++;
  useShowroom.getState().set({ kiosk: false, cameraMode: 'orbit', hint: true });
  const url = new URL(window.location.href);
  url.searchParams.delete('kiosk');
  window.history.replaceState(null, '', url.toString());
}
