/**
 * Single elevator kinematic state machine. Every visual subsystem (doors, COP/FOB/lantern digits,
 * sheave ω = v / r, rope scroll, counterweight, regen pulse, standby dimming) reads THIS object.
 *
 * IDLE_OPEN → DOOR_CLOSING → ACCEL → CRUISE → DECEL → LEVELING → DOOR_OPENING → IDLE_OPEN
 */
export type Phase = 'IDLE_OPEN' | 'IDLE_CLOSED' | 'DOOR_CLOSING' | 'ACCEL' | 'CRUISE' | 'DECEL' | 'LEVELING' | 'DOOR_OPENING';

export const FLOOR_H = 3.5;

class ElevatorSim {
  phase: Phase = 'IDLE_OPEN';
  positionM = 0; // absolute height of car floor, floor 1 = 0
  velocityMps = 0;
  targetFloor = 1;
  doorProgress = 1; // 0 closed … 1 open
  doorTarget = 1;
  vMax = 1.75;
  accel = 0.9;
  regen = 0; // 0…1 green pulse while decelerating
  standby = 0; // 0 awake … 1 hibernating
  idleTime = 0;
  /** when true the car geometry moves physically (X-ray rescue/seismic); otherwise indicators only */
  physical = false;
  originM = 0;
  sheaveAngle = 0;
  ropeScroll = 0;
  sheaveR = 0.2;
  floors = 24;
  pendingOpen = false;
  listeners = new Set<() => void>();
  private lastFloor = 1;
  private lastDir = 0;

  reset(floors: number, vMax: number, sheaveR: number) {
    Object.assign(this, { phase: 'IDLE_OPEN', positionM: 0, velocityMps: 0, targetFloor: 1, doorProgress: 1, doorTarget: 1, regen: 0, standby: 0, idleTime: 0, physical: false, originM: 0, floors, vMax, sheaveR, pendingOpen: false });
    this.emit();
  }

  get floor() { return Math.max(1, Math.min(this.floors, Math.round(this.positionM / FLOOR_H) + 1)); }
  get direction(): -1 | 0 | 1 { return this.velocityMps > 0.02 ? 1 : this.velocityMps < -0.02 ? -1 : 0; }
  get moving() { return this.phase !== 'IDLE_OPEN' && this.phase !== 'IDLE_CLOSED'; }
  get active() { return this.moving || Math.abs(this.doorProgress - this.doorTarget) > 0.001 || this.regen > 0.01 || (this.standby > 0 && this.standby < 1); }

  subscribe(fn: () => void) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private emit() { this.listeners.forEach((f) => f()); }

  setDoor(open: boolean) {
    if (this.moving && this.phase !== 'DOOR_OPENING' && this.phase !== 'DOOR_CLOSING') return;
    this.doorTarget = open ? 1 : 0;
    this.phase = open ? 'DOOR_OPENING' : 'DOOR_CLOSING';
    this.wake();
    this.emit();
  }

  /** Hall/car call: close doors, travel with a jerk-limited N-curve, level, open. */
  call(floor: number, opts: { physical?: boolean } = {}) {
    this.targetFloor = Math.max(1, Math.min(this.floors, floor));
    this.physical = !!opts.physical;
    this.pendingOpen = true;
    this.wake();
    if (this.doorProgress > 0.001) { this.doorTarget = 0; this.phase = 'DOOR_CLOSING'; }
    else this.phase = 'ACCEL';
    this.emit();
  }

  /** Teleport car (e.g. stuck between floors for the ARD story). */
  place(positionM: number, physical: boolean) {
    this.positionM = positionM;
    this.velocityMps = 0;
    this.physical = physical;
    this.emit();
  }

  wake() { this.standby = 0; this.idleTime = 0; }

  /** QA rigs with software GL render ~2 fps; they raise this to keep stories near real time. */
  timeScale = 1;

  tick(dtIn: number) {
    let left = Math.min(dtIn, 0.05) * this.timeScale;
    while (left > 1e-6) { const step = Math.min(left, 0.05); left -= step; this.step(step); }
  }

  private step(dt: number) {
    // doors (1.1 s stroke, eased)
    if (Math.abs(this.doorProgress - this.doorTarget) > 0.0005) {
      const dir = Math.sign(this.doorTarget - this.doorProgress);
      this.doorProgress = Math.max(0, Math.min(1, this.doorProgress + dir * dt / 1.1));
    } else this.doorProgress = this.doorTarget;

    const targetM = (this.targetFloor - 1) * FLOOR_H;
    switch (this.phase) {
      case 'DOOR_CLOSING':
        if (this.doorProgress <= 0.0005) this.phase = this.pendingOpen && Math.abs(targetM - this.positionM) > 0.005 ? 'ACCEL' : 'IDLE_CLOSED';
        break;
      case 'DOOR_OPENING':
        if (this.doorProgress >= 0.9995) this.phase = 'IDLE_OPEN';
        break;
      case 'ACCEL':
      case 'CRUISE':
      case 'DECEL':
      case 'LEVELING': {
        const dist = targetM - this.positionM;
        const sgn = Math.sign(dist) || 1;
        // N-curve: commanded speed is the min of v_max and the stopping curve sqrt(2·a·d)
        const vStop = Math.sqrt(2 * this.accel * 0.85 * Math.abs(dist));
        const vCmd = sgn * Math.min(this.vMax, vStop, Math.abs(dist) < 0.12 ? Math.max(0.05, Math.abs(dist) * 1.4) : Infinity);
        const dv = vCmd - this.velocityMps;
        const maxDv = this.accel * dt;
        this.velocityMps += Math.max(-maxDv, Math.min(maxDv, dv));
        this.positionM += this.velocityMps * dt;
        const speed = Math.abs(this.velocityMps);
        if (Math.abs(dist) < 0.12) this.phase = 'LEVELING';
        else if (speed >= this.vMax - 0.01) this.phase = 'CRUISE';
        else if (Math.abs(vCmd) < speed - 0.001 || vStop < this.vMax) this.phase = this.phase === 'ACCEL' && speed < 0.3 ? 'ACCEL' : 'DECEL';
        else this.phase = 'ACCEL';
        this.regen = this.phase === 'DECEL' || this.phase === 'LEVELING' ? Math.min(1, this.regen + dt * 3) : Math.max(0, this.regen - dt * 2);
        if (Math.abs(dist) < 0.002) {
          this.positionM = targetM;
          this.velocityMps = 0;
          if (this.pendingOpen) { this.pendingOpen = false; this.doorTarget = 1; this.phase = 'DOOR_OPENING'; }
          else this.phase = 'IDLE_CLOSED';
        }
        break;
      }
      default: {
        this.regen = Math.max(0, this.regen - dt * 2);
        this.idleTime += dt;
        // auto-wakeup hibernation: dim cabin after a quiet spell with doors closed
        const sleepy = this.phase === 'IDLE_CLOSED' && this.idleTime > 12;
        this.standby = sleepy ? Math.min(1, this.standby + dt * 0.5) : Math.max(0, this.standby - dt * 2);
      }
    }
    // 2:1 roping: rope speed at the sheave is 2·v, ω = 2v / r
    this.sheaveAngle += (2 * this.velocityMps / this.sheaveR) * dt;
    this.ropeScroll += 2 * this.velocityMps * dt;
    const d = this.direction;
    if (this.floor !== this.lastFloor || d !== this.lastDir) { this.lastFloor = this.floor; this.lastDir = d; this.emit(); }
  }

  /** Visual car offset in metres (only when physical). */
  get carY() { return this.physical ? this.positionM - this.originM : 0; }
}

export const elevatorSim = new ElevatorSim();
