/**
 * Q5 crowd path math — pure waypoint / timeline evaluation for ArchitecturalCrowd.
 * No allocations are required by the evaluators: every function writes into a caller-owned CrowdPose.
 */

export interface CrowdPose {
  x: number;
  y: number;
  z: number;
  /** Rotation about +Y. 0 faces +Z (towards the elevator doors from inside the cabin). */
  yaw: number;
  /** 0 = standing still, 1 = full walking stride (drives limb swing + bob). */
  stride: number;
}

export type CrowdPoint2D = readonly [number, number];

export interface CrowdPath2D {
  xs: Float32Array;
  zs: Float32Array;
  yaws: Float32Array;
}

function wrapAngle(a: number): number {
  let v = a;
  while (v > Math.PI) v -= Math.PI * 2;
  while (v < -Math.PI) v += Math.PI * 2;
  return v;
}

function lerpAngle(a: number, b: number, t: number): number {
  return a + wrapAngle(b - a) * t;
}

function smooth01(t: number): number {
  const c = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

function smoother01(t: number): number {
  const c = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return c * c * c * (c * (c * 6 - 15) + 10);
}

function walkStride(u: number): number {
  const ramp = Math.min(1, Math.min(u, 1 - u) * 9);
  return ramp * ramp * (3 - 2 * ramp);
}

const PATH_SAMPLES = 46;

/** Uniform Catmull-Rom spline through control points, with tangent-derived yaw. */
function buildSmoothPath(points: readonly CrowdPoint2D[]): CrowdPath2D {
  const n = points.length;
  const count = PATH_SAMPLES + 1;
  const xs = new Float32Array(count);
  const zs = new Float32Array(count);
  const yaws = new Float32Array(count);
  const segs = Math.max(1, n - 1);

  for (let s = 0; s < count; s++) {
    const t = (s / PATH_SAMPLES) * segs;
    let seg = Math.floor(t);
    if (seg >= segs) seg = segs - 1;
    const u = t - seg;
    const p0 = points[Math.max(0, seg - 1)];
    const p1 = points[Math.min(n - 1, seg)];
    const p2 = points[Math.min(n - 1, seg + 1)];
    const p3 = points[Math.min(n - 1, seg + 2)];
    const u2 = u * u;
    const u3 = u2 * u;

    xs[s] =
      0.5 *
      (2 * p1[0] +
        (-p0[0] + p2[0]) * u +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u3);
    zs[s] =
      0.5 *
      (2 * p1[1] +
        (-p0[1] + p2[1]) * u +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3);
  }

  for (let s = 0; s < count; s++) {
    const a = Math.max(0, s - 1);
    const b = Math.min(count - 1, s + 1);
    const dx = xs[b] - xs[a];
    const dz = zs[b] - zs[a];
    if (dx * dx + dz * dz > 1e-10) {
      yaws[s] = Math.atan2(dx, dz);
    } else {
      yaws[s] = s === 0 ? 0 : yaws[s - 1];
    }
  }

  return { xs, zs, yaws };
}

function samplePath(path: CrowdPath2D, u: number, out: CrowdPose): void {
  const last = path.xs.length - 1;
  const c = u <= 0 ? 0 : u >= 1 ? 1 : u;
  const f = c * last;
  let i0 = Math.floor(f);
  if (i0 >= last) i0 = last - 1;
  const t = f - i0;
  const i1 = i0 + 1;
  out.x = path.xs[i0] + (path.xs[i1] - path.xs[i0]) * t;
  out.z = path.zs[i0] + (path.zs[i1] - path.zs[i0]) * t;
  out.yaw = lerpAngle(path.yaws[i0], path.yaws[i1], t);
}

/* ───────────────────────── Elevator commuters ───────────────────────── */

/** Doors sit at cabin z = +1.15 on the cabin centreline. */
export const ELEVATOR_DOOR_Z = 1.15;
export const ELEVATOR_CROWD_PERIOD = 28;

const T_EXIT_START = 0.8;
const T_EXIT_END = 7.0;
const T_LOBBY_TURN_END = 8.0;
const T_LOBBY_WAIT_END = 15.0;
const T_ENTER_END = 21.0;
const T_INSIDE_TURN_END = 22.8;

export interface ElevatorActorPlan {
  period: number;
  phaseOffset: number;
  insideX: number;
  insideZ: number;
  lobbyX: number;
  lobbyZ: number;
  lobbyYaw: number;
  exitPath: CrowdPath2D;
  enterPath: CrowdPath2D;
}

/** Four interior standing spots kept clear of the COP (right-front interior). */
const ELEVATOR_INSIDE_SPOTS: readonly CrowdPoint2D[] = [
  [-0.4, -0.58],
  [0.4, -0.58],
  [-0.4, -0.1],
  [0.32, -0.12],
];

/** Four lobby waiting spots politely aside of the door centreline. */
const ELEVATOR_LOBBY_SPOTS: readonly CrowdPoint2D[] = [
  [-1.28, 2.62],
  [1.28, 2.62],
  [-0.62, 3.02],
  [0.62, 3.02],
];

/** Staggered so door crossings on the two lanes stay separated in time. */
const ELEVATOR_PHASE_OFFSETS = [0, 7, 14, 21];

export function createElevatorActorPlans(count = 4): ElevatorActorPlan[] {
  const plans: ElevatorActorPlan[] = [];
  const n = Math.max(1, Math.min(count, ELEVATOR_INSIDE_SPOTS.length));
  for (let i = 0; i < n; i++) {
    const inside = ELEVATOR_INSIDE_SPOTS[i];
    const lobby = ELEVATOR_LOBBY_SPOTS[i];
    const lobbyYaw = Math.atan2(-lobby[0], ELEVATOR_DOOR_Z - lobby[1]);
    const side = lobby[0] >= 0 ? 1 : -1;

    // Inside → through the doors → arc politely aside in the lobby.
    const exitPoints: readonly CrowdPoint2D[] = [
      [inside[0], inside[1]],
      [inside[0] * 0.62, 0.52],
      [side * 0.04, 1.16],
      [lobby[0] * 0.36, 1.82],
      [lobby[0] * 0.86, lobby[1] - 0.38],
      [lobby[0], lobby[1]],
    ];

    // Lobby waiting spot → through the doors → take an inside spot.
    const enterPoints: readonly CrowdPoint2D[] = [
      [lobby[0], lobby[1]],
      [lobby[0] * 0.84, lobby[1] - 0.34],
      [lobby[0] * 0.38, 1.85],
      [side * 0.04, 1.15],
      [inside[0] * 0.66, 0.48],
      [inside[0], inside[1]],
    ];

    plans.push({
      period: ELEVATOR_CROWD_PERIOD,
      phaseOffset: ELEVATOR_PHASE_OFFSETS[i] ?? i * 7,
      insideX: inside[0],
      insideZ: inside[1],
      lobbyX: lobby[0],
      lobbyZ: lobby[1],
      lobbyYaw,
      exitPath: buildSmoothPath(exitPoints),
      enterPath: buildSmoothPath(enterPoints),
    });
  }
  return plans;
}

export function evaluateElevatorActor(
  plan: ElevatorActorPlan,
  elapsed: number,
  out: CrowdPose,
): void {
  const period = plan.period;
  let t = (elapsed + plan.phaseOffset) % period;
  if (t < 0) t += period;

  out.y = 0;
  out.stride = 0;

  if (t < T_EXIT_START) {
    out.x = plan.insideX;
    out.z = plan.insideZ;
    out.yaw = 0;
    return;
  }

  if (t < T_EXIT_END) {
    const u = (t - T_EXIT_START) / (T_EXIT_END - T_EXIT_START);
    samplePath(plan.exitPath, u, out);
    out.stride = walkStride(u);
    return;
  }

  if (t < T_LOBBY_TURN_END) {
    const u = (t - T_EXIT_END) / (T_LOBBY_TURN_END - T_EXIT_END);
    out.x = plan.lobbyX;
    out.z = plan.lobbyZ;
    const endYaw = plan.exitPath.yaws[plan.exitPath.yaws.length - 1];
    out.yaw = lerpAngle(endYaw, plan.lobbyYaw, smooth01(u));
    return;
  }

  if (t < T_LOBBY_WAIT_END) {
    out.x = plan.lobbyX;
    out.z = plan.lobbyZ;
    out.yaw = plan.lobbyYaw;
    return;
  }

  if (t < T_ENTER_END) {
    const u = (t - T_LOBBY_WAIT_END) / (T_ENTER_END - T_LOBBY_WAIT_END);
    samplePath(plan.enterPath, u, out);
    out.stride = walkStride(u);
    return;
  }

  if (t < T_INSIDE_TURN_END) {
    const u = (t - T_ENTER_END) / (T_INSIDE_TURN_END - T_ENTER_END);
    out.x = plan.insideX;
    out.z = plan.insideZ;
    const endYaw = plan.enterPath.yaws[plan.enterPath.yaws.length - 1];
    out.yaw = lerpAngle(endYaw, 0, smooth01(u));
    return;
  }

  // Standing inside, turned to face the doors.
  out.x = plan.insideX;
  out.z = plan.insideZ;
  out.yaw = 0;
}

/* ───────────────────────── Hospital stretcher + crew ───────────────────────── */

export interface HospitalStretcherPlan {
  period: number;
  startZ: number;
  endZ: number;
  enterStart: number;
  enterEnd: number;
  exitStart: number;
  exitEnd: number;
}

/**
 * M670 1600 kg bed car: stretcher enters straight along Z through the door centreline,
 * pauses fully inside the cabin, then wheels back out to the lobby.
 */
export function createHospitalStretcherPlan(): HospitalStretcherPlan {
  return {
    period: 26,
    startZ: 2.85,
    endZ: -0.05,
    enterStart: 2.5,
    enterEnd: 8.5,
    exitStart: 16.0,
    exitEnd: 22.0,
  };
}

export function evaluateHospitalStretcher(
  plan: HospitalStretcherPlan,
  elapsed: number,
  out: CrowdPose,
): void {
  const period = plan.period;
  let t = elapsed % period;
  if (t < 0) t += period;

  out.x = 0;
  out.y = 0;
  out.yaw = Math.PI; // long axis Z, moving towards -Z into the cabin
  out.stride = 0;

  if (t < plan.enterStart) {
    out.z = plan.startZ;
    return;
  }
  if (t < plan.enterEnd) {
    const u = (t - plan.enterStart) / (plan.enterEnd - plan.enterStart);
    out.z = plan.startZ + (plan.endZ - plan.startZ) * smoother01(u);
    out.stride = walkStride(u);
    return;
  }
  if (t < plan.exitStart) {
    out.z = plan.endZ;
    return;
  }
  if (t < plan.exitEnd) {
    const u = (t - plan.exitStart) / (plan.exitEnd - plan.exitStart);
    out.z = plan.endZ + (plan.startZ - plan.endZ) * smoother01(u);
    out.stride = walkStride(u);
    return;
  }
  out.z = plan.startZ;
}

/** Two teal-scrub medics wheel the stretcher from behind, staying outside the door jamb. */
export function evaluateHospitalMedic(
  stretcher: CrowdPose,
  index: number,
  out: CrowdPose,
): void {
  out.x = index === 0 ? -0.42 : 0.42;
  out.y = 0;
  out.z = stretcher.z + 1.12;
  out.yaw = Math.PI;
  out.stride = stretcher.stride;
}

export interface HospitalWaiterPose {
  x: number;
  z: number;
  yaw: number;
}

export const HOSPITAL_WAITER_POSES: readonly HospitalWaiterPose[] = [
  { x: -1.28, z: 2.62, yaw: Math.atan2(1.28, ELEVATOR_DOOR_Z - 2.62) },
  { x: 1.28, z: 2.62, yaw: Math.atan2(-1.28, ELEVATOR_DOOR_Z - 2.62) },
];

export function evaluateHospitalWaiter(index: number, out: CrowdPose): void {
  const p = HOSPITAL_WAITER_POSES[index <= 0 ? 0 : HOSPITAL_WAITER_POSES.length - 1];
  out.x = p.x;
  out.y = 0;
  out.z = p.z;
  out.yaw = p.yaw;
  out.stride = 0;
}

/* ───────────────────────── Escalator riders ───────────────────────── */

export interface EscalatorLayoutLike {
  L: number;
  H: number;
  W: number;
  inclineBottomZ: number;
  inclineTopZ: number;
}

export interface EscalatorRiderPlan {
  count: number;
  period: number;
  laneX: Float32Array;
  H: number;
  bottomZ: number;
  topZ: number;
  approachZ: number;
  exitZ: number;
  inclineBottomZ: number;
  inclineTopZ: number;
  bottomDeck: number;
  inclineLen: number;
  topDeck: number;
  rideLen: number;
  approachTime: number;
  rideTime: number;
  exitTime: number;
  rideSpeed: number;
}

/**
 * Lane path in world meters from computeEscalatorLayout:
 * bottom landing +Z (y=0) → incline → top landing -Z (y=H).
 */
export function createEscalatorRiderPlan(
  layout: EscalatorLayoutLike,
  count = 3,
): EscalatorRiderPlan {
  const n = Math.max(1, Math.min(3, Math.floor(count)));
  const L = layout.L;
  const H = layout.H;
  const bottomZ = L / 2;
  const topZ = -L / 2;
  const inclineBottomZ = Math.min(bottomZ, layout.inclineBottomZ);
  const inclineTopZ = Math.max(topZ, layout.inclineTopZ);
  const bottomDeck = Math.max(0, bottomZ - inclineBottomZ);
  const topDeck = Math.max(0, inclineTopZ - topZ);
  const run = Math.max(0.001, inclineBottomZ - inclineTopZ);
  const inclineLen = Math.hypot(run, H);
  const rideLen = bottomDeck + inclineLen + topDeck;

  const approachLen = 1.9;
  const exitLen = 1.9;
  const approachSpeed = 0.9;
  const rideSpeed = 0.48;
  const exitSpeed = 0.9;

  const approachTime = approachLen / approachSpeed;
  const rideTime = rideLen / rideSpeed;
  const exitTime = exitLen / exitSpeed;
  const period = approachTime + rideTime + exitTime + 0.5;

  const width = Math.max(0.5, Math.min(1.2, layout.W || 1));
  const laneX = new Float32Array(n);
  if (n === 1) {
    laneX[0] = 0;
  } else if (n === 2) {
    laneX[0] = -0.2 * width;
    laneX[1] = 0.2 * width;
  } else {
    laneX[0] = -0.25 * width;
    laneX[1] = 0.015 * width;
    laneX[2] = 0.245 * width;
  }

  return {
    count: n,
    period,
    laneX,
    H,
    bottomZ,
    topZ,
    approachZ: bottomZ + approachLen,
    exitZ: topZ - exitLen,
    inclineBottomZ,
    inclineTopZ,
    bottomDeck,
    inclineLen,
    topDeck,
    rideLen,
    approachTime,
    rideTime,
    exitTime,
    rideSpeed,
  };
}

export function evaluateEscalatorRider(
  plan: EscalatorRiderPlan,
  elapsed: number,
  index: number,
  out: CrowdPose,
): void {
  const i = index < 0 ? 0 : index >= plan.count ? plan.count - 1 : index;
  const cycle = plan.period;
  // Evenly spread along the loop (with a small lead so one rider is always on the incline).
  const phase = (i / plan.count + 0.12) * cycle;
  let t = (elapsed + phase) % cycle;
  if (t < 0) t += cycle;

  out.x = plan.laneX[i];
  out.yaw = Math.PI; // facing -Z, uphill
  out.stride = 0;

  if (t < plan.approachTime) {
    const u = t / plan.approachTime;
    out.y = 0;
    out.z = plan.approachZ - (plan.approachZ - plan.bottomZ) * smoother01(u);
    out.stride = walkStride(u);
    return;
  }

  const rideT = t - plan.approachTime;
  if (rideT < plan.rideTime) {
    const dist = Math.min(plan.rideLen, rideT * plan.rideSpeed);
    if (dist <= plan.bottomDeck) {
      out.z = plan.bottomZ - dist;
      out.y = 0;
    } else if (dist <= plan.bottomDeck + plan.inclineLen) {
      const f = (dist - plan.bottomDeck) / plan.inclineLen;
      out.z = plan.inclineBottomZ - (plan.inclineBottomZ - plan.inclineTopZ) * f;
      out.y = plan.H * f;
    } else {
      const dt = dist - plan.bottomDeck - plan.inclineLen;
      out.z = plan.inclineTopZ - Math.min(dt, plan.topDeck);
      out.y = plan.H;
    }
    out.stride = 0; // standing on moving treads
    return;
  }

  const exitT = rideT - plan.rideTime;
  if (exitT < plan.exitTime) {
    const u = exitT / plan.exitTime;
    out.y = plan.H;
    out.z = plan.topZ - (plan.topZ - plan.exitZ) * smoother01(u);
    out.stride = walkStride(u);
    return;
  }

  // Hold just off the top landing, then loop from the bottom approach.
  out.y = plan.H;
  out.z = plan.exitZ;
  out.stride = 0;
}
