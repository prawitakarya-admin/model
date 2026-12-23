/**
 * Escalator / moving-walk working-line profile in local 2D (u = horizontal travel, y = height):
 * lower flat → lower transition arc (R1) → straight incline (θ) → upper transition arc (R2) → upper flat.
 * Step noses follow this curve; arc-length parameterised so steps advance at a constant 0.5 m/s.
 */
export interface Profile {
  rise: number;
  theta: number;
  flat: number;
  u3: number; // horizontal end of upper transition
  length: number; // arc length from u = -flat to u3 + flat
  at: (s: number) => { u: number; y: number };
  yAt: (u: number) => number;
  spanU: [number, number];
}

export function makeProfile(rise: number, angleDeg: number, R1 = 1.5, R2 = 2.7, flat = 1.2, walkLength = 18): Profile {
  const th = (angleDeg * Math.PI) / 180;
  let u1 = 0, y1 = 0, u2 = 0, u3 = 0;
  if (th > 0 && rise > 0) {
    u1 = R1 * Math.sin(th);
    y1 = R1 * (1 - Math.cos(th));
    const y2 = rise - R2 * (1 - Math.cos(th));
    u2 = u1 + (y2 - y1) / Math.tan(th);
    u3 = u2 + R2 * Math.sin(th);
  } else {
    u3 = walkLength - 2 * flat;
  }
  const yAt = (u: number): number => {
    if (th === 0 || u <= 0) return 0;
    if (u <= u1) return R1 - Math.sqrt(Math.max(0, R1 * R1 - u * u));
    if (u <= u2) return y1 + (u - u1) * Math.tan(th);
    if (u <= u3) { const du = u3 - u; return rise - (R2 - Math.sqrt(Math.max(0, R2 * R2 - du * du))); }
    return rise;
  };
  // dense polyline + cumulative arc length
  const N = 1600;
  const us: number[] = [], ys: number[] = [], ss: number[] = [];
  const a = -flat, bnd = u3 + flat;
  let acc = 0;
  for (let i = 0; i <= N; i++) {
    const u = a + ((bnd - a) * i) / N;
    const y = yAt(u);
    if (i > 0) acc += Math.hypot(u - us[i - 1], y - ys[i - 1]);
    us.push(u); ys.push(y); ss.push(acc);
  }
  const at = (s: number) => {
    if (s <= 0) return { u: a + s, y: 0 };
    if (s >= acc) return { u: bnd + (s - acc), y: th > 0 ? rise : 0 };
    let lo = 0, hi = N;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ss[m] < s) lo = m; else hi = m; }
    const t = (s - ss[lo]) / (ss[hi] - ss[lo] || 1);
    return { u: us[lo] + (us[hi] - us[lo]) * t, y: ys[lo] + (ys[hi] - ys[lo]) * t };
  };
  return { rise: th > 0 ? rise : 0, theta: th, flat, u3, length: acc, at, yAt, spanU: [a, bnd] };
}

/** World z for a local u (escalator rises toward −z, centred on z = 0). */
export const zOf = (p: Profile, u: number) => p.u3 / 2 - u;
