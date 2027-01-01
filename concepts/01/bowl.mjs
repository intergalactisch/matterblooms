// Shards out of the dark find each other; gold runs where they broke. The last one hangs above its place,
// and then it lands.
// node bowl.mjs <out.png | out.mp4> [wide] [fine] [second]
import { TAU, mix, clamp, smooth, lin, random, noise, fbm, hypot, run, blur } from "../../lib/draw.mjs";
const { sin, cos, exp, sqrt, atan2, abs, PI, max, min, floor } = Math,
  rnd = random(23);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  unit = (a) => {
    const l = hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  plus = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const turnX = ([x, y, z], a) => [x, y * cos(a) - z * sin(a), y * sin(a) + z * cos(a)],
  turnY = ([x, y, z], a) => [x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a)],
  turnZ = ([x, y, z], a) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a), z];
// The bowl: the lower part of a sphere, a little flat, standing on a ring.
const R = 1,
  LIP = -0.02,
  THICK = 0.034,
  W0 = sqrt(R * R - LIP * LIP),
  FLAT = 0.8;
const shell = (x, y, z) => {
  y /= FLAT;
  const q = hypot(x, z) * (1 + 0.012 * sin(3 * atan2(z, x) + 1)),
    a = LIP * q < W0 * y ? hypot(q - W0, y - LIP) : abs(hypot(q, y) - R);
  const foot = max(abs(q - 0.36) - 0.035, abs(y + 1.02) - 0.07);
  return min(a - THICK * mix(1, 1.5, smooth(-0.4, -1, y)), foot) * 0.82;
};
// How it broke: cells round one blow, near the rim.
const at = (turn, down) => {
    const c = sqrt(1 - down * down);
    return [cos(turn) * c, -down * FLAT, sin(turn) * c];
  },
  BLOW = -PI / 2 + 0.42;
const SEEDS = [
    at(BLOW, 0.2),
    at(BLOW + 0.62, 0.22),
    at(BLOW - 0.66, 0.28),
    at(BLOW + 0.1, 0.66),
    at(BLOW + 1.35, 0.42),
    at(BLOW - 1.42, 0.36),
    at(BLOW + 0.9, 0.8),
    at(BLOW - 0.95, 0.76),
    at(BLOW + 2.3, 0.3),
    at(BLOW - 2.4, 0.42),
    at(BLOW + 2.0, 0.78),
    at(BLOW - 2.2, 0.84),
    at(BLOW + 3.1, 0.62),
  ],
  GAP = 0;
const PAIR = SEEDS.map((a, i) =>
  SEEDS.map((b, j) => (i === j ? null : { m: a.map((v, k) => (v + b[k]) / 2), n: unit(minus(b, a)) })),
);
const warp = (p) => [
  p[0] + 0.085 * noise(p[0] * 3.1, p[1] * 3.1, p[2] * 3.1) + 0.022 * noise(p[0] * 11, p[1] * 11, p[2] * 11),
  p[1] +
    0.085 * noise(p[0] * 3.1 + 9, p[1] * 3.1, p[2] * 3.1) +
    0.022 * noise(p[0] * 11 + 9, p[1] * 11, p[2] * 11),
  p[2] +
    0.085 * noise(p[0] * 3.1, p[1] * 3.1 + 9, p[2] * 3.1) +
    0.022 * noise(p[0] * 11, p[1] * 11 + 9, p[2] * 11),
];
const seam = (p) => {
  const q = warp(p);
  let best = 9,
    k = 0;
  for (let i = 0; i < SEEDS.length; i++) {
    const s = SEEDS[i],
      d = hypot(q[0] - s[0], q[1] - s[1], q[2] - s[2]);
    if (d < best) {
      best = d;
      k = i;
    }
  }
  let d = 9,
    j = 0;
  PAIR[k].forEach((e, i) => {
    if (!e) return;
    const v = -dot(minus(q, e.m), e.n);
    if (v < d) {
      d = v;
      j = i;
    }
  });
  return [d, k, j, q];
};
// ---- Where every shard is at this moment. The deepest come home first; the one from the rim comes last and
// waits.
const SECONDS = 10,
  LAST = 7.7,
  HANG = [0.1, 0.74, -0.16],
  TILT = [0.3, 0.34, -0.26],
  HOMING = [11, 6, 10, 7, 3, 12, 4, 9, 5, 8, 2, 1, 0],
  LAND = SEEDS.map((_, i) => (i === GAP ? LAST : 1.5 + 3.9 * (HOMING.indexOf(i) / 11) ** 0.85)),
  WILD = SEEDS.map((s, i) => {
    const a = atan2(s[2], s[0]) + (rnd() - 0.5) * 0.9;
    return {
      far: [cos(a) * (1.0 + 0.8 * rnd()), 0.9 * (rnd() - 0.25), sin(a) * (1.5 + 0.8 * rnd())],
      tilt: [(rnd() - 0.5) * 3.4, (rnd() - 0.5) * 3.4, (rnd() - 0.5) * 3.4],
    };
  });
const SIZE = SEEDS.map(() => 0);
for (let i = 0; i < 6000; i++) {
  const p = at(rnd() * TAU, 0.02 + 0.97 * rnd()),
    [, k] = seam(p);
  SIZE[k] = max(SIZE[k], hypot(...minus(p, SEEDS[k])) + 0.07);
}
let now = 0,
  turn = 0,
  dawn = 1,
  home = [],
  away = [];
const HOME = [cos(BLOW) * 0.93, -0.2, sin(BLOW) * 0.93];
const set = (t) => {
  now = t;
  turn = 0.055 * (t - 6.4);
  dawn = smooth(-0.4, 2.3, t);
  home = LAND.map((l) => t >= l);
  away = SEEDS.map((s, i) => {
    if (home[i]) return null;
    const go = clamp((LAND[i] - t) / (LAND[i] + 1.4)),
      w = WILD[i];
    let off, tilt;
    if (i === GAP) {
      const come = smooth(-1.4, 5.0, t),
        down = 1 - smooth(6.95, LAST, t),
        sway = sin(t * 2.1) * 0.022;
      off = HANG.map((h, k) => mix([1.3, 1.25, -0.9][k], h, come) * down + (k === 1 ? sway * down : 0));
      tilt = TILT.map((h, k) => mix([1.9, -1.5, 1.2][k], h + 0.05 * sin(t * 1.6 + k), come) * down);
    } else {
      const g = go ** 1.7,
        c = cos(go * 1.5),
        z = sin(go * 1.5);
      off = [
        (w.far[0] * c - w.far[2] * z) * g * 1.35,
        (w.far[1] + 0.35) * g * 1.5,
        (w.far[0] * z + w.far[2] * c) * g * 1.1,
      ];
      tilt = w.tilt.map((v) => v * go ** 1.3);
    }
    return { off, tilt, pivot: s, mid: plus(s, off), size: SIZE[i] };
  });
};
const toShard = (p, a) =>
    plus(turnX(turnY(turnZ(minus(minus(p, a.off), a.pivot), -a.tilt[2]), -a.tilt[1]), -a.tilt[0]), a.pivot),
  fromShard = (p, a) =>
    plus(plus(turnZ(turnY(turnX(minus(p, a.pivot), a.tilt[0]), a.tilt[1]), a.tilt[2]), a.pivot), a.off);
const whole = (q) => {
  let d = shell(q[0], q[1], q[2]);
  if (d > 0.12 || home.every(Boolean)) return d;
  const w = warp(q);
  let best = 9,
    k = 0;
  for (let i = 0; i < SEEDS.length; i++) {
    const s = SEEDS[i],
      e = hypot(w[0] - s[0], w[1] - s[1], w[2] - s[2]);
    if (e < best) {
      best = e;
      k = i;
    }
  }
  if (home[k]) return d;
  let to = 9;
  for (let j = 0; j < SEEDS.length; j++)
    if (home[j]) {
      const e = PAIR[k][j];
      to = min(to, -dot(minus(w, e.m), e.n));
    }
  return max(d, to * 0.8);
};
const inside = (q, i) => {
  const w = warp(q);
  let d = 9;
  for (const e of PAIR[i]) if (e) d = min(d, -dot(minus(w, e.m), e.n));
  return d;
};
const map = (world) => {
  const p = turnY(world, turn);
  let d = 9,
    id = -1,
    q = p;
  if (home.some(Boolean)) d = whole(p);
  for (let i = 0; i < SEEDS.length; i++) {
    const a = away[i];
    if (!a) continue;
    const near = hypot(p[0] - a.mid[0], p[1] - a.mid[1], p[2] - a.mid[2]) - a.size;
    if (near > d) continue;
    if (near > 0.08) {
      if (near < d) {
        d = near;
        id = i;
        q = p;
      }
      continue;
    }
    const s = toShard(p, a);
    let v = shell(s[0], s[1], s[2]);
    if (v < 0.12) v = max(v, -inside(s, i) * 0.8);
    if (v < d) {
      d = v;
      id = i;
      q = s;
    }
  }
  return [d, id, q];
};
// How wide the gold is on this seam, and how hot: it runs in when the second of the two has landed, and
// cools.
const G = 0.0145,
  gild = (q, id) => {
    const [d, k, j] = seam(q),
      born = max(LAND[k], LAND[j]),
      wide = G * (0.5 + 1.1 * (0.5 + 0.5 * noise(q[0] * 4, q[1] * 4, q[2] * 4 + 7))),
      open = id >= 0 || !home[k] || !home[j];
    if (open) return { d, w: wide * 1.1, hot: 0.75 };
    const age = now - born,
      far = now - LAST,
      reach = hypot(q[0] - HOME[0], q[1] - HOME[1], q[2] - HOME[2]),
      wave =
        far > 0
          ? 1.5 * exp(-(((reach - far * 1.7) / 0.34) ** 2)) + 0.28 * smooth(0, 0.5, far * 1.7 - reach)
          : 0;
    return {
      d,
      w: wide * (0.5 + 0.5 * smooth(0, 0.5, age)) * (1 + 0.8 * exp(-age * 3)),
      hot: 0.95 * exp(-age * 1.5) + wave,
    };
  };
const skin = (p) => {
  const [d, id, q] = map(p),
    g = gild(q, id);
  return (
    d - (g.d < g.w ? 0.011 * sqrt(1 - (g.d / g.w) ** 2) : 0) - 0.0022 * fbm(q[0] * 5, q[1] * 5, q[2] * 5, 2)
  );
};
const normal = (p, f, e) => {
  const c = f(p);
  return unit([f([p[0] + e, p[1], p[2]]) - c, f([p[0], p[1] + e, p[2]]) - c, f([p[0], p[1], p[2] + e]) - c]);
};
// The eye looks down into the bowl, which leans toward it.
const EYE = [0, 3.95, 3.75],
  LOOK = [0.0, -0.3, 0],
  F = unit(minus(LOOK, EYE)),
  RIGHT = unit([-F[2], 0, F[0]]),
  UP = [
    RIGHT[1] * F[2] - RIGHT[2] * F[1],
    RIGHT[2] * F[0] - RIGHT[0] * F[2],
    RIGHT[0] * F[1] - RIGHT[1] * F[0],
  ],
  ZOOM = 2320;
const ray = (x, y) =>
    unit([0, 1, 2].map((k) => F[k] + (RIGHT[k] * (x - 540)) / ZOOM - (UP[k] * (y - 1000)) / ZOOM)),
  seen = (p) => {
    const d = minus(p, EYE),
      z = dot(d, F);
    return [540 + (ZOOM * dot(d, RIGHT)) / z, 1000 - (ZOOM * dot(d, UP)) / z, z];
  };
const KEY = unit([-0.62, 0.95, -0.38]),
  GLOW = plus(plus(HOME, HANG, 0.42), [0, 0.02, 0]);
const box = (d, to, a, b, soft) => {
  const t = unit(to),
    u = unit([t[2], 0, -t[0]]),
    v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]],
    z = dot(d, t);
  if (z <= 0) return 0;
  const p = abs(dot(d, u) / z),
    q = abs(dot(d, v) / z);
  return smooth(a + soft, a - soft, p) * smooth(b + soft, b - soft, q);
};
const room = (d) => {
  const s =
      2.6 * box(d, [-0.55, 1, -0.1], 0.26, 0.13, 0.1) +
      1.6 * box(d, [0.75, 1, 0.55], 0.1, 0.34, 0.09) +
      3.4 * box(d, [-0.75, 1, -0.75], 0.42, 0.3, 0.07) +
      1.5 * box(d, [1, 0.55, -0.35], 0.1, 0.75, 0.05) +
      0.7 * box(d, [0.1, 0.7, 1], 0.7, 0.12, 0.08),
    h = 0.05 + 0.1 * smooth(-0.3, 1, d[1]);
  return [s + h * 0.9, s * 0.97 + h * 0.85, s * 0.93 + h];
};
const NAVY = lin("#050a24"),
  BLUE = lin("#1238a8"),
  VIOLET = lin("#5a2fb0"),
  TEAL = lin("#1fa6b8"),
  SILVER = lin("#cfe6ff"),
  RUST = lin("#7a3a1c"),
  HONEY = lin("#d8923e"),
  ROSE = lin("#e07ab0"),
  GOLD = [1.0, 0.6, 0.17];
const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const STARS = Array.from({ length: 900 }, () => {
  const down = rnd() ** 0.9,
    a = rnd() * TAU;
  return {
    p: at(a, 0.06 + 0.94 * down * 0.995),
    r: 0.005 + 0.036 * rnd() ** 4 * (0.6 + 0.6 * down),
    hue: rnd(),
  };
})
  .sort((a, b) => b.r - a.r)
  .filter((s, i, all) => {
    s.on = all.slice(0, i).every((o) => !o.on || hypot(...minus(o.p, s.p)) > (o.r + s.r) * 1.25);
    return s.on;
  });
function glaze(p, inside, face) {
  const a = atan2(p[2], p[0]),
    h = clamp(-p[1] / FLAT),
    u = a + 0.1 * fbm(p[0] * 2, p[1] * 2, p[2] * 2, 3);
  const calm = smooth(1.0, 0.86, h),
    hair =
      calm * fbm(cos(u) * 26, sin(u) * 26, h * 2.2, 4) + (1 - calm) * fbm(p[0] * 14, p[1] * 14, p[2] * 14, 4),
    hair2 = fbm(cos(u) * 9 + 5, sin(u) * 9, h * 1.6, 3),
    run = clamp(0.5 + 1.1 * hair + 0.6 * hair2),
    rim = smooth(0.16 + 0.2 * run, 0.0, h);
  let c = lerp(NAVY, BLUE, run * smooth(0.05, 0.5, h) * 0.95);
  c = lerp(
    c,
    VIOLET,
    0.75 * smooth(0.25, 0.75, h + 0.35 * hair2) * smooth(1.0, 0.7, h) * (0.35 + 0.65 * run),
  );
  c = lerp(c, TEAL, 0.85 * smooth(0.72, 1.0, h + 0.16 * hair) * (0.55 + 0.45 * run));
  c = lerp(c, ROSE, 0.3 * smooth(0.62, 0.9, h + 0.3 * hair) * smooth(0.99, 0.86, h) * run);
  c = lerp(c, lerp(RUST, HONEY, run), rim * 0.92);
  if (!inside) return lerp(NAVY, lerp(RUST, BLUE, 0.55), clamp(0.12 + 0.5 * run * smooth(0.9, 0.1, h)));
  for (const s of STARS) {
    const dx = p[0] - s.p[0] * 0.966,
      dy = p[1] - s.p[1] * 0.966,
      dz = p[2] - s.p[2] * 0.966,
      d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > s.r * s.r * 5) continue;
    const q = sqrt(d2) / s.r,
      tint = s.hue < 0.45 ? SILVER : s.hue < 0.75 ? TEAL : s.hue < 0.92 ? ROSE : HONEY;
    c = lerp(c, NAVY, 0.75 * smooth(1, 0.75, q));
    const ring =
      exp(-(((q - 0.92) / 0.16) ** 2)) +
      0.3 * exp(-(((q - 1.35) / 0.35) ** 2)) +
      0.55 * exp(-((q / 0.35) ** 2));
    c = plus(c, tint, 0.34 * ring * (0.6 + 0.8 * face));
  }
  return c;
}
function shade(p, id, q, v) {
  const g0 = gild(q, id),
    cut = (id >= 0 || !home.every(Boolean)) && g0.d < 0.012 && shell(q[0], q[1], q[2]) < -0.004,
    gold = cut || g0.d < g0.w,
    n = normal(p, skin, 0.0014),
    look = -dot(n, v),
    r = plus(v, n, 2 * look),
    diff = max(0, dot(n, KEY));
  let shadow = 1;
  {
    let t = 0.03;
    for (let i = 0; i < 20 && t < 2.2; i++) {
      const h = map(plus(p, KEY, t))[0];
      shadow = min(shadow, (9 * h) / t);
      if (h < 0.002) {
        shadow = 0;
        break;
      }
      t += clamp(h, 0.04, 0.3);
    }
    shadow = clamp(shadow);
  }
  let open = 0;
  for (const s of [0.06, 0.24]) open += clamp(map(plus(p, n, s))[0] / s) / 2;
  let free = 1;
  {
    let t = 0.05;
    for (let i = 0; i < 9 && t < 1.6; i++) {
      const h = map(plus(p, r, t))[0];
      if (h < 0.004) {
        free = 0.1;
        break;
      }
      t += max(0.06, h);
    }
  }
  const lit = room(r).map((c) => c * dawn),
    flare = now > LAST ? 2.4 * exp(-(now - LAST) * 1.1) : 0,
    g = minus(turnY(GLOW, -turn), p),
    gd = hypot(...g),
    warm =
      ((0.3 * smooth(1.5, 5, now) * (1 - 0.75 * smooth(LAST, LAST + 1.6, now)) + 0.25 * flare) *
        max(0.12, dot(n, g) / gd)) /
      (0.05 + gd * gd * 1.6),
    fres = 0.075 + 0.925 * (1 - clamp(look)) ** 5;
  if (gold) {
    const rough = 0.1 * noise(q[0] * 40, q[1] * 40, q[2] * 40),
      base = (0.16 + 0.55 * diff * shadow + 0.22 * open + rough) * dawn + 0.6 * warm,
      hot = (cut ? 1.15 : g0.hot) * mix(0.18, 1, dawn);
    return [0, 1, 2].map((c) => GOLD[c] * (base + 1.15 * lit[c] * free) + [1, 0.5, 0.12][c] * hot);
  }
  const within = hypot(q[0], q[1] / FLAT, q[2]) < R,
    c = glaze(q, within, clamp(look)),
    h = clamp(-q[1] / FLAT),
    wake =
      now > LAST && within
        ? 0.75 *
          smooth(0, 0.9, (now - LAST) * 1.7 - hypot(q[0] - HOME[0], q[1] - HOME[1], q[2] - HOME[2]) + 0.2) *
          (0.35 + h)
        : 0;
  return [0, 1, 2].map(
    (i) =>
      c[i] * (0.16 * open + 0.95 * diff * shadow + 0.3 * open * max(0, n[1])) * 1.32 * dawn +
      c[i] * wake +
      c[i] * [2.4, 1.4, 0.5][i] * warm +
      [1, 0.52, 0.14][i] * warm * 0.035 +
      fres * lit[i] * free * (0.35 + 0.65 * open),
  );
}
const EYE2 = dot(EYE, EYE);
function pixel(x, y) {
  const v = ray(x, y),
    b = dot(EYE, v),
    reach = now < LAST ? 8.5 : 2.6,
    disc = b * b - EYE2 + reach;
  if (disc > 0) {
    let t = max(0, -b - sqrt(disc));
    const far = -b + sqrt(disc);
    for (let i = 0; i < 130 && t < far; i++) {
      const p = plus(EYE, v, t),
        [d, id, q] = map(p);
      if (d < 0.0014) return shade(p, id, q, v);
      t += d * 0.88;
    }
  }
  const f = hypot((x - 560) / 760, (y - 800) / 1050),
    haze = 0.5 + 0.5 * fbm(x / 420, y / 420, 4, 4),
    m = exp(-f * f * 2.2) * (0.6 + 0.8 * haze);
  const halo =
    (0.055 * smooth(1.5, 5, now) * (1 - 0.6 * smooth(LAST, LAST + 1.5, now)) +
      (now > LAST ? 0.09 * exp(-(now - LAST) * 1.2) : 0)) *
    exp(-(((x - 735) / 330) ** 2) - ((y - 600) / 520) ** 2);
  return [0.0035 + 0.02 * m + halo, 0.003 + 0.0085 * m + halo * 0.42, 0.0065 + 0.015 * m + halo * 0.16];
}
// Gold dust: always a little of it rising in the dark, a stream under the waiting shard, and a breath of it
// when that one lands.
const DUST = Array.from({ length: 1150 }, (_, i) => ({
  kind: i < 330 ? 0 : i < 700 ? 1 : 2,
  a: rnd(),
  b: rnd(),
  c: rnd(),
  d: rnd(),
  r: 0.9 + 2.6 * rnd() ** 5,
  glow: 0.25 + 0.9 * rnd(),
}));
function after(pic, W, H) {
  const S = W / 1080,
    add = (x, y, r, a, c) => {
      for (let j = max(0, floor((y - 3 * r) * S)); j <= min(H - 1, (y + 3 * r) * S); j++)
        for (let i = max(0, floor((x - 3 * r) * S)); i <= min(W - 1, (x + 3 * r) * S); i++) {
          const g = a * exp(-(((i + 0.5) / S - x) ** 2 + ((j + 0.5) / S - y) ** 2) / (r * r));
          for (let k = 0; k < 3; k++) pic[(j * W + i) * 3 + k] += c[k] * g;
        }
    };
  for (const m of DUST) {
    let p, a;
    if (m.kind === 0) {
      const u = (m.d + now * (0.05 + 0.05 * m.c)) % 1;
      p = [(m.a - 0.5) * 3.2 + 0.12 * sin(now * 0.8 + m.c * 9), -1.2 + 2.9 * u, (m.b - 0.5) * 2.6];
      a = 0.55 * sin(PI * u) * (0.6 + 0.4 * sin(now * 2 + m.d * 30));
    } else if (m.kind === 1) {
      const up = (m.d + now * 0.13) % 1,
        wide = 0.12 + 0.36 * up,
        s = plus(HOME, HANG, up * 1.9 + 0.05);
      p = [
        s[0] + (m.a - 0.5) * wide * 2 + 0.03 * sin(now * 1.5 + m.c * 9),
        s[1] + (m.b - 0.5) * 0.3 + up * 0.35,
        s[2] + (m.c - 0.5) * wide * 2,
      ];
      a = (1 - 0.75 * up) * smooth(0, 0.08, up) * smooth(2.6, 5, now) * (1 - smooth(LAST, LAST + 0.8, now));
    } else {
      const u = now - LAST;
      if (u <= 0) continue;
      const way = m.a * TAU,
        speed = 0.25 + 1.3 * m.b ** 2,
        far = ((speed * (1 - exp(-u * 1.6))) / 1.6) * 1.7;
      p = [
        HOME[0] * 0.9 + cos(way) * far,
        HOME[1] + 0.25 + m.c * 1.1 * far + 0.1 * u,
        HOME[2] * 0.9 + sin(way) * far,
      ];
      a = 1.1 * exp(-u * (0.7 + m.d));
    }
    const [x, y] = seen(turnY(p, -turn));
    add(x, y, m.r * max(1, 0.62 / S), a * m.glow * min(1, S * 1.4), [1.5, 0.82, 0.26]);
  }
  const bright = pic.map((v) => max(0, v - 0.62)),
    near = blur(bright, W, H, max(1, Math.round(5 * S))),
    wide = blur(bright, W, H, Math.round(34 * S));
  for (let i = 0; i < pic.length; i++) {
    const v = pic[i] + 0.35 * near[i] + 0.55 * wide[i];
    pic[i] = v < 0.6 ? v : 0.6 + 0.4 * (1 - exp(-(v - 0.6) / 0.4));
  }
  return pic;
}
await run(import.meta.url, { seconds: SECONDS, still: 6.4, set, pixel, after });
