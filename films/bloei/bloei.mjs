// One line that grows, never lifts, and lets every part unfold behind it.
// node films/bloei/bloei.mjs <out> [wide] [first until] (STILL=1: a picture of second `first`; TELL=only:
// how long it is)
import { spawn } from "node:child_process";
const [out, w = "1080", first = "0", until = "1e9"] = process.argv.slice(2);
const W = +w,
  H = ((W * 16) / 9) | 0,
  U = W / 1080,
  RATE = 30,
  STILL = process.env.STILL,
  PACE = +(process.env.PACE ?? 1);
const { sin, cos, PI, exp, hypot, min, max, floor, ceil, abs, sqrt, round } = Math,
  TAU = PI * 2;
const mix = (a, b, t) => a + (b - a) * t,
  clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  ease = (t) => t * t * (3 - 2 * t),
  smooth = (a, b, x) => ease(clamp((x - a) / (b - a)));
const gom = (x, b, tau) => (exp(-b * exp(-max(0, x) / tau)) - exp(-b)) / (1 - exp(-b));
let seed = 11;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const lin = (h) => [1, 3, 5].map((k) => (parseInt(h.slice(k, k + 2), 16) / 255) ** 2.2);
const ramp = (list) => {
  const c = list.map(lin);
  return (t) => {
    const x = clamp(t, 0, 0.9999) * (c.length - 1),
      i = floor(x),
      f = x - i;
    return [mix(c[i][0], c[i + 1][0], f), mix(c[i][1], c[i + 1][1], f), mix(c[i][2], c[i + 1][2], f)];
  };
};
const GROUND = ["#33163f", "#160a20"].map(lin),
  back = ramp(["#7a2f9a", "#c22f86", "#f0587a", "#ff9088", "#ffc6b4"]),
  front = ramp(["#5a35b8", "#a03cc0", "#ec4f96", "#ff8fa4", "#ffe0d6"]),
  green = ramp(["#3f8f7c", "#7fc09a", "#d6e8b8"]),
  gold = ramp(["#ffb45a", "#ffe9b0"]);

// ---- The parts, in the order in which the line makes them. Each gives a spot for q (0..1 along it), `off`
// (how many turns inward) and t.
const HX = 545,
  HY = 740,
  R0 = 13,
  EDGE = 1470,
  K = 9,
  parts = [];
const see = (x, y, z) => {
  const a = 0.58,
    b = -0.27;
  [y, z] = [y * cos(a) - z * sin(a), y * sin(a) + z * cos(a)];
  [x, z] = [x * cos(b) + z * sin(b), z * cos(b) - x * sin(b)];
  const s = 3000 / (3000 + z);
  return [HX + x * s, HY + y * s, z];
};
const foot = (turn, r = R0) => see(r * cos(turn), r * sin(turn), 0);
const curve = (p, look, dur) => {
  const at = (t) => {
    const q = 1 - t;
    return [0, 1].map(
      (k) => q ** 3 * p[0][k] + 3 * q * q * t * p[1][k] + 3 * q * t * t * p[2][k] + t ** 3 * p[3][k],
    );
  };
  const long = hypot(p[3][0] - p[0][0], p[3][1] - p[0][1]);
  parts.push({
    kind: "stem",
    dur,
    dense: 400,
    spot: (q, off) => {
      const [x, y] = at(q);
      if (!off) return [x, y, 0];
      const [a, b] = [at(max(0, q - 0.01)), at(min(1, q + 0.01))],
        l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
        n = 5.5 * sin((q * long) / 85 + off * TAU) * smooth(0, 0.12, q) * smooth(1, 0.88, q);
      return [x - ((b[1] - a[1]) / l) * n, y + ((b[0] - a[0]) / l) * n, 0];
    },
    look: (q) => look(q),
  });
};
function swell({ loops, least, put, look, body, wide, kind, open, fan = K, dur }) {
  const r = rnd() * TAU,
    size = (g) => (g >= 0 ? mix(least, 1, g ** 0.9) : least * max(0.05, 1 + g * loops * 0.85));
  const shape = (q, off) => {
    const turn = q * loops * TAU,
      s = size(q - off / loops),
      a = (1 - cos(turn)) / 2;
    return [s * a * (1 + 0.014 * sin((turn - off * TAU) * 0.37 + r)), sin(turn) * s * body(a) * wide, s];
  };
  parts.push({
    kind,
    loops,
    fan,
    dur,
    dense: loops * 260,
    open,
    spot: (q, off, t) => put(...shape(q, off), t),
    look: (q, off) => {
      const [u, , s] = shape(q, off);
      return look(u, s);
    },
  });
}
const leaf = (x, y, way, long, bend, loops, up, dur, fan) => {
  const d = [cos(way), sin(way)],
    e = [-d[1], d[0]],
    turn = e[1] < 0 === up < 0 ? 1 : -1;
  const part = { born: 0 };
  swell({
    kind: "leaf",
    open: part,
    loops,
    dur,
    fan,
    least: 0.22,
    wide: 0.27,
    body: (a) => 0.55 + 0.75 * a * (1.3 - a),
    look: (u) => green(0.1 + 0.85 * u),
    put: (u, v, s, t) => {
      const young = exp(-max(0, t - part.born) / 3.5),
        b = v * turn * (1 - 0.35 * young) + (bend * (1 + 0.9 * young) + 0.012 * sin(t * 0.9 + way)) * u * u;
      return [x + (d[0] * u + e[0] * b) * long, y + (d[1] * u + e[1] * b) * long, -abs(v) * long * 0.6];
    },
  });
};
curve(
  [
    [1130, EDGE],
    [860, EDGE],
    [600, 1500],
    [570, 1300],
  ],
  (t) => green(0.55 - 0.4 * t),
  1.3,
);
leaf(570, 1300, -0.5, 315, -0.2, 5, -1, 2.7, 11);
curve(
  [
    [570, 1300],
    [568, 1275],
    [565, 1250],
    [562, 1225],
  ],
  (t) => green(0.15 + 0.05 * t),
  0.3,
);
leaf(562, 1225, PI + 0.16, 262, 0.26, 4, 1, 1.9, 10);
let at = PI / 2 - 0.2;
{
  const [x, y] = foot(at);
  curve(
    [
      [562, 1225],
      [552, 1080],
      [537, 930],
      [x, y],
    ],
    (t) => green(0.2 + 0.15 * t),
    0.9,
  );
}
const round_ = (a, b, look, r = R0) =>
  parts.push({ kind: "hop", dur: 0.28, dense: 60, spot: (q) => foot(mix(a, b, q), r), look });
// turn: from the petal before; size; loops; lift, curl: how it stands and folds; lean; dur: seconds.
const PETALS = [
  {
    look: back,
    long: 470,
    wide: 0.47,
    mass: 1,
    fan: 9,
    list: [
      { turn: 0, size: 1.0, loops: 6, lift: 0.26, curl: 0.5, lean: 0.05, dur: 7.6 },
      { turn: 1.12, size: 0.93, loops: 6, lift: 0.36, curl: 0.72, lean: -0.1, dur: 6.2 },
      { turn: 0.96, size: 1.08, loops: 5, lift: 0.24, curl: 0.42, lean: 0.12, dur: 4.8 },
      { turn: 1.1, size: 0.96, loops: 5, lift: 0.44, curl: 1.02, lean: -0.05, dur: 4.4 },
      { turn: 1.0, size: 1.04, loops: 4, lift: 0.28, curl: 0.55, lean: 0.1, dur: 3.7 },
      { turn: 1.07, size: 0.8, loops: 5, lift: 0.52, curl: 0.6, lean: -0.08, dur: 6.0, late: true },
    ],
  },
  {
    look: front,
    long: 262,
    wide: 0.5,
    mass: 0.35,
    fan: 9,
    list: [
      { turn: 0.62, size: 1.05, loops: 4, lift: 0.74, curl: 0.36, lean: 0.06, dur: 2.7 },
      { turn: 1.3, size: 0.92, loops: 4, lift: 0.86, curl: 0.5, lean: -0.08, dur: 2.4 },
      { turn: 1.18, size: 1.08, loops: 4, lift: 0.7, curl: 0.24, lean: 0.1, dur: 2.2 },
      { turn: 1.34, size: 0.96, loops: 4, lift: 0.82, curl: 0.42, lean: -0.05, dur: 2.0 },
      { turn: 1.16, size: 0.88, loops: 4, lift: 0.92, curl: 0.55, lean: 0.04, dur: 2.0 },
    ],
  },
];
let BLOOM = 1e9,
  HALT;
const further = (t) => gom(t - BLOOM, 4, 1.5);
PETALS.forEach((ring, index) =>
  ring.list.forEach((one, p) => {
    const next = at + one.turn;
    if (p || index) round_(at, next, () => ring.look(0.05));
    at = next;
    const own0 = at,
      long0 = ring.long * one.size,
      r1 = rnd() * TAU,
      r2 = rnd() * TAU,
      part = { born: 0, way: own0, mass: ring.mass * one.size };
    let spine,
      made = NaN,
      own = own0,
      frill = 0,
      long = long0;
    // It opens as plants grow: slowly, then fast, then a long settling; the curl comes later and the edge
    // last.
    const pose = (t) => {
      if (made === t) return;
      made = t;
      const dt = t - part.born,
        young = 1 - gom(dt, 4, 2.2),
        late = 1 - gom(dt - 1.4, 4, 2.4),
        more = further(t),
        lift = one.lift + 0.62 * young - (index ? 0.2 : 0.1) * more + 0.02 * sin(t * 0.8 + r1),
        curl = one.curl * (1 - 0.8 * late);
      long = long0 * (1 + 0.035 * more);
      frill = gom(dt - 2.5, 4, 2.4);
      own = own0 + 0.012 * sin(t * 0.6 + r2);
      spine = [[R0, 0, lift]];
      for (let i = 1; i <= 110; i++) {
        const u = i / 100,
          a = lift - curl * u * u * 1.15,
          [r, z] = spine[i - 1];
        spine.push([r + (cos(a) * long) / 100, z + (sin(a) * long) / 100, a]);
      }
    };
    if (one.late) HALT = parts.length;
    swell({
      kind: "petal",
      open: part,
      loops: one.loops,
      fan: round(54 / one.loops) - (index ? 3 : 0),
      dur: one.dur,
      least: 0.2,
      wide: ring.wide,
      body: (a) => 0.5 + 1.15 * a ** 1.2 * (1.25 - 0.75 * a * a),
      look: (u, s) => ring.look(clamp(0.04 + 0.78 * u + 0.18 * s * u)),
      put: (u, v, s, t) => {
        pose(t);
        const q = clamp(u * 100, 0, 108.9),
          i = floor(q),
          f = q - i,
          A = spine[i],
          B = spine[i + 1],
          r = mix(A[0], B[0], f),
          z = mix(A[1], B[1], f),
          a = mix(A[2], B[2], f),
          n = v / ring.wide,
          cup = 0.2 * long * n * n * (1 - 0.7 * u),
          ruf =
            long *
            (mix(0.012, 0.05, frill) * u ** 3 * sin(n * 4.2 + r2) +
              0.014 * frill * max(0, s) ** 5 * u * sin(n * 10 + r1 + 0.35 * t)),
          side = (v + one.lean * u * u) * long,
          x = r - sin(a) * (cup + ruf) + long * (0.03 * sin(n * 2.7 + r1) - 0.04 * exp(-n * n * 9)) * u ** 6,
          zz = z + cos(a) * (cup + ruf);
        return see(x * cos(own) - side * sin(own), x * sin(own) + side * cos(own), -zz);
      },
    });
  }),
);
// The heart: slender drops, each out and back in one turn.
for (let i = 0; i < 13; i++) {
  const next = at + 2.399963;
  round_(at, next, () => gold(0), 9);
  parts.at(-1).dur = 0.05;
  at = next;
  const own = at,
    long = 66 + 74 * sqrt((i + 1) / 13),
    rise = mix(1.05, 0.4, i / 13),
    sway = (rnd() - 0.5) * 0.5,
    part = { born: 0 },
    hand = i % 2 ? 1 : -1;
  swell({
    kind: "curl",
    open: part,
    loops: 1,
    dur: 0.3,
    least: 0.94,
    wide: hand,
    body: (a) => 0.022 + 0.115 * a ** 4,
    look: (u) => gold(0.05 + 0.95 * u * u),
    put: (u, v, s, t) => {
      const young = exp(-max(0, t - part.born) / 2.5),
        up = rise + 0.5 * young,
        r = 9 + cos(up) * long * u,
        side = v * long + sway * long * 0.35 * u * u + 1.5 * u * sin(t * 1.1 + i);
      return see(
        r * cos(own) - side * sin(own),
        r * sin(own) + side * cos(own),
        -sin(up) * long * u - 6 * u * (1 - u),
      );
    },
  });
}
// Down again, winding round its own stem, to the other leaf and on to the next film.
{
  const from = foot(at, 9),
    down = [
      [HX - 2, HY + 13],
      [535, 960],
      [558, 1160],
      [566, 1255],
    ],
    bez = (t) => {
      const q = 1 - t;
      return [0, 1].map(
        (k) =>
          q ** 3 * down[0][k] + 3 * q * q * t * down[1][k] + 3 * q * t * t * down[2][k] + t ** 3 * down[3][k],
      );
    };
  parts.push({
    kind: "stem",
    behind: true,
    dur: 2.0,
    dense: 500,
    look: (q) => mix3(gold(0), green(0.35), smooth(0, 0.18, q)),
    spot: (q) => {
      const [x, y] = bez(q),
        s = smooth(0, 0.08, q);
      return [mix(from[0], x + 9 * sin(q * 19) * smooth(1, 0.85, q), s), mix(from[1], y, s), 0];
    },
  });
}
function mix3(a, b, t) {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}
curve(
  [
    [566, 1255],
    [574, 1380],
    [480, EDGE],
    [-420, EDGE],
  ],
  (t) => green(0.25 + 0.5 * t),
  2.0,
);

// ---- Even steps along the line, and when it gets where: one calm hand, slower through a bend, never a stop.
const AFTER = 5.6,
  STEP = 5,
  S = [];
{
  let need = 0;
  for (const [p, part] of parts.entries()) {
    let a = part.spot(0, 0, 1e4);
    part.from = S.length;
    for (let i = 1; i <= part.dense * 2; i++) {
      const q = i / part.dense / 2,
        b = part.spot(q, 0, 1e4),
        l = hypot(b[0] - a[0], b[1] - a[1]);
      while (need <= l && l > 0) {
        S.push([
          p,
          q - (1 - need / l) / part.dense / 2,
          a[0] + ((b[0] - a[0]) * need) / l,
          a[1] + ((b[1] - a[1]) * need) / l,
        ]);
        need += STEP;
      }
      need -= l;
      a = b;
    }
    part.to = S.length;
  }
}
const N = S.length,
  pace = new Float32Array(N),
  when = new Float32Array(N);
const HAND = [1 / 300, 1 / 25];
for (let i = 0; i < N; i++) {
  const a = S[max(0, i - 5)],
    b = S[i],
    c = S[min(N - 1, i + 5)],
    u = [b[2] - a[2], b[3] - a[3]],
    v = [c[2] - b[2], c[3] - b[3]],
    bend = Math.atan2(abs(u[0] * v[1] - u[1] * v[0]), u[0] * v[0] + u[1] * v[1]) / (5 * STEP),
    part = parts[S[i][0]],
    x = (i - part.from) / (part.to - part.from);
  pace[i] = clamp(bend, ...HAND) ** (-1 / 3) * (part.kind === "petal" ? 0.8 + 0.35 * sin(PI * x ** 0.85) : 1);
}
// A hand slows in a bend and has a breath in every petal; each part takes the time it was given.
for (let round = 0; round < 4; round++) {
  for (const part of parts) {
    let sum = 0;
    for (let i = part.from; i < part.to; i++) sum += STEP / pace[i];
    for (let i = part.from; i < part.to; i++) pace[i] *= sum / part.dur;
  }
  let s = pace[0];
  for (let i = 0; i < N; i++) pace[i] = s += (pace[i] - s) * 0.16;
  for (let i = N - 1; i >= 0; i--) pace[i] = s += (pace[i] - s) * 0.16;
}
when[0] = -1.35;
for (let i = 1; i < N; i++) when[i] = when[i - 1] + STEP / pace[i] / PACE;
// Before the last large petal the line falters, all but stops with the ring still open, and then goes on.
const halt = parts[HALT],
  FALTER = when[halt.from] + 1.05;
for (let i = 0; i < N; i++) {
  const w = when[i];
  when[i] += 0.9 * smooth(FALTER - 0.9, FALTER + 0.7, w) + 1.5 * smooth(FALTER - 0.14, FALTER + 0.14, w);
}
const PAUSE = [FALTER, FALTER + 2.4];
for (const part of parts) if (part.open) part.open.born = when[part.from];
const LONG = when[N - 1],
  HEART =
    when[parts.findIndex((p) => p.kind === "curl") >= 0 ? parts.find((p) => p.kind === "curl").from : 0];
BLOOM = when[parts.findLast((p) => p.kind === "curl").to - 1] - 1.0;
if (process.env.TELL === "map") {
  const seen = parts
    .filter((p) => p.kind !== "hop")
    .map((p) => [
      p.kind,
      +when[p.from].toFixed(2),
      round(((p.to - p.from) * STEP) / (when[p.to - 1] - when[p.from])),
    ]);
  console.log(JSON.stringify({ PAUSE, BLOOM, LONG, HEART }), JSON.stringify(seen));
  process.exit();
}
if (process.env.TELL) {
  console.log(
    JSON.stringify({ px: N * STEP, seconds: +LONG.toFixed(1), frames: ceil((LONG + AFTER) * RATE) }),
  );
  if (process.env.TELL === "only") process.exit();
}

// ---- Drawing: silk between fine lines.
const ground = new Float32Array(W * H * 3),
  pic = new Float32Array(W * H * 3);
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) {
    const f = ease(clamp(hypot((i / W - 0.5) * 0.8, (j / H - 0.42) * 1.1) / 0.75));
    for (let k = 0; k < 3; k++) ground[(i + j * W) * 3 + k] = mix(GROUND[0][k], GROUND[1][k], f);
  }
function stroke(x0, y0, x1, y1, r, c0, c1, c2, alpha, joined) {
  if (alpha < 0.004) return;
  const thin = min(1, r / 0.55);
  r = max(r, 0.55);
  alpha *= thin;
  const e = r + 0.7,
    dx = x1 - x0,
    dy = y1 - y0,
    l2 = dx * dx + dy * dy || 1e-9,
    ya = max(0, floor(min(y0, y1) - e)),
    yb = min(H - 1, ceil(max(y0, y1) + e)),
    xa = max(0, floor(min(x0, x1) - e)),
    xb = min(W - 1, ceil(max(x0, x1) + e));
  for (let y = ya; y <= yb; y++)
    for (let x = xa; x <= xb; x++) {
      const px = x + 0.5 - x0,
        py = y + 0.5 - y0,
        t = (px * dx + py * dy) / l2;
      if (!joined && (t < 0 || t >= 1)) continue;
      const c = clamp(t),
        d = joined ? hypot(px - c * dx, py - c * dy) : abs(px * dy - py * dx) / sqrt(l2),
        a = min(1, r + 0.5 - d) * alpha;
      if (a <= 0) continue;
      const o = (x + y * W) * 3;
      pic[o] += (c0 - pic[o]) * a;
      pic[o + 1] += (c1 - pic[o + 1]) * a;
      pic[o + 2] += (c2 - pic[o + 2]) * a;
    }
}
function dot(x0, y0, r, c, alpha) {
  for (let y = max(0, floor(y0 - r - 1)); y <= min(H - 1, y0 + r + 1); y++)
    for (let x = max(0, floor(x0 - r - 1)); x <= min(W - 1, x0 + r + 1); x++) {
      const a = clamp(r + 0.5 - hypot(x + 0.5 - x0, y + 0.5 - y0)) * alpha,
        o = (x + y * W) * 3;
      for (let k = 0; k < 3; k++) pic[o + k] += (c[k] - pic[o + k]) * a;
    }
}
function tri(ax, ay, bx, by, cx, cy, c0, c1, c2, alpha) {
  const ya = max(0, ceil(min(ay, by, cy) - 0.5)),
    yb = min(H - 1, ceil(max(ay, by, cy) - 0.5) - 1);
  for (let y = ya; y <= yb; y++) {
    const v = y + 0.5;
    let lo = 1e9,
      hi = -1e9;
    const cut = (px, py, qx, qy) => {
      if (py <= v !== qy <= v) {
        const x = px + ((qx - px) * (v - py)) / (qy - py);
        if (x < lo) lo = x;
        if (x > hi) hi = x;
      }
    };
    cut(ax, ay, bx, by);
    cut(bx, by, cx, cy);
    cut(cx, cy, ax, ay);
    for (let x = max(0, ceil(lo - 0.5)); x < min(W, ceil(hi - 0.5)); x++) {
      const o = (x + y * W) * 3;
      pic[o] += (c0 - pic[o]) * alpha;
      pic[o + 1] += (c1 - pic[o + 1]) * alpha;
      pic[o + 2] += (c2 - pic[o + 2]) * alpha;
    }
  }
}
function glow(x0, y0, wide, c, much) {
  const r = wide * 2.8 * U,
    w = 2 * (wide * U) ** 2;
  for (let y = max(0, floor(y0 - r)); y <= min(H - 1, y0 + r); y++)
    for (let x = max(0, floor(x0 - r)); x <= min(W - 1, x0 + r); x++) {
      const a = much * exp(-((x + 0.5 - x0) ** 2 + (y + 0.5 - y0) ** 2) / w),
        o = (x + y * W) * 3;
      for (let k = 0; k < 3; k++) pic[o + k] += c[k] * a;
    }
}
const GOLD = gold(0.7),
  MOTES = Array.from({ length: 34 }, () => {
    const way = rnd() * TAU,
      far = 20 + 70 * rnd();
    return {
      x: cos(way) * far,
      y: sin(way) * far * 0.7 + 25,
      wait: 0.3 + 3.6 * rnd() ** 1.3,
      speed: 26 + 44 * rnd(),
      drift: (rnd() - 0.35) * 40,
      turn: 0.7 + 0.9 * rnd(),
      r: rnd() * TAU,
      life: 5 + 4.5 * rnd(),
      size: 1.1 + 1.5 * rnd() ** 2,
    };
  });
const place = (t) => {
  let [a, b] = [0, N - 1];
  if (t <= when[0]) return 0;
  if (t >= when[b]) return b;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (when[m] <= t) a = m;
    else b = m;
  }
  return a + (t - when[a]) / (when[b] - when[a]);
};
const LEAN = new Float32Array(ceil((LONG + 10) * 120));
{
  const w = TAU / 3.4,
    z = 0.42;
  let x = 0,
    v = 0;
  for (let i = 0; i < LEAN.length; i++) {
    const t = i / 120;
    let f = 0;
    for (const p of parts)
      if (p.kind === "petal")
        f += p.open.mass * cos(p.open.way) * smooth(when[p.from], when[p.to - 1] + 1.5, t);
    const now = S[floor(place(t))],
      k = parts[now[0]].kind;
    if (k === "petal" || k === "curl") f += (0.7 * (now[2] - HX)) / 400;
    v += (w * w * (9 * f - x) - 2 * z * w * v) / 120;
    x += v / 120;
    LEAN[i] = x;
  }
}
const swayX = (t) =>
    LEAN[clamp(t * 120, 0, LEAN.length - 1) | 0] +
    smooth(5, 14, t) * (9 * sin((TAU * t) / 11) + 1.5 * sin((TAU * t) / 2.7 + 1)),
  swayY = (t) => smooth(5, 14, t) * 3.2 * cos((TAU * t) / 11);
const air = (x, y, t) => {
  const h = max(0, (EDGE - y) / (EDGE - HY));
  if (h === 0) return [x, y];
  const b = h < 1 ? (h * h * (3 - h)) / 2 : 1 + 1.5 * (h - 1),
    slope = h < 1 ? (h * (6 - 3 * h)) / 2 : 1.5,
    late = t - ((0.35 * hypot(x - HX, y - HY)) / 450) * min(1, h),
    A = swayX(late);
  return [x + A * b, y + ((A * slope) / (EDGE - HY)) * (x - HX) + swayY(late) * min(1, b)];
};
const hue = parts.map((part) => {
  const many = part.loops ? part.fan + 1 : part.kind === "stem" ? 3 : 1,
    list = new Float32Array((part.to - part.from) * many * 3);
  for (let i = part.from; i < part.to; i++)
    for (let k = 0; k < many; k++)
      list.set(part.look(S[i][1], part.loops ? k / part.fan : 0), ((i - part.from) * many + k) * 3);
  return list;
});
const L = [-0.42, -0.55, -0.72],
  OPEN = 2.7,
  soft5 = (t) => t * t * t * (10 - 15 * t + 6 * t * t);
const ORDER = [...parts.entries()].sort((a, b) => (a[1].behind ? 2.5 : a[0]) - (b[1].behind ? 2.5 : b[0]));
const INNER = parts.findIndex((p) => p.kind === "petal" && p.open.mass < 1);
function shot(t) {
  pic.set(ground);
  const cover = smooth(when[parts[INNER].from], when[parts[INNER].from] + 16, t),
    heart = smooth(8, 50, t) + 0.35 * further(t),
    dim =
      1 - 0.34 * smooth(PAUSE[0] - 0.9, PAUSE[0] + 0.5, t) * (1 - smooth(PAUSE[1] - 0.1, PAUSE[1] + 1.6, t)),
    wave = (far) => {
      const d = t - BLOOM;
      return d < 0
        ? 0
        : 0.95 * exp(-(((far - d * 190) / (70 + 25 * d)) ** 2)) * exp(-d / 3.6) +
            0.16 * smooth(0, 60, d * 190 - far);
    };
  const head = place(t),
    last = floor(head);
  let tip;
  for (const [p, part] of ORDER) {
    if (part.from > last || t <= when[0]) continue;
    const to = min(part.to, last + 1),
      n = to - part.from + 1,
      many = part.loops ? part.fan + 1 : part.kind === "stem" ? 3 : 1,
      X = new Float32Array(n * many),
      Y = new Float32Array(n * many),
      Z = new Float32Array(n * many),
      age = new Float32Array(n);
    // The last spot is exactly where the line is now; between two parts it is the next part's first.
    for (let i = 0; i < n; i++) {
      const j = part.from + i;
      let q,
        a,
        use = part;
      if (i < n - 1) {
        q = S[j][1];
        a = t - when[j];
      } else if (j >= N) {
        q = 1;
        a = t - when[N - 1];
      } else if (S[j][0] !== p) {
        use = parts[S[j][0]];
        q = S[j][1];
        a = t - when[j];
        if (last < j) {
          const f = head - last,
            o = S[j - 1];
          use = part;
          q = mix(o[1], 1, f);
          a = 0;
        }
      } else {
        const f = head - last;
        q = mix(S[j - 1][1], S[j][1], f);
        a = 0;
      }
      age[i] = a;
      const grown = ease(clamp(a / OPEN)),
        wide = 0.28 * exp(-a * 1.5);
      for (let k = 0; k < many; k++) {
        const spread = part.loops
            ? (k / part.fan) * soft5(clamp((a - (1.2 * k) / part.fan) / OPEN)) - wide * (1 - k / part.fan)
            : (k / 3) * grown,
          [x0, y0, z] = use.spot(q, use.loops ? spread : k ? k / 3 : 0, t),
          [x, y] = air(x0, y0, t),
          o = i * many + k;
        X[o] = x * U;
        Y[o] = y * U;
        Z[o] = z * U;
        if (part.kind === "stem" && k) {
          X[o] = mix(X[i * many], X[o], grown);
          Y[o] = mix(Y[i * many], Y[o], grown);
        }
      }
    }
    const C = hue[p],
      cols = (i, k) => (min(i, part.to - part.from - 1) * many + k) * 3;
    if (part.loops)
      for (let i = 0; i < n - 1; i++) {
        const soft = smooth(0.1, 2.4, age[i]);
        if (soft <= 0) continue;
        for (let k = 0; k < many; k++) {
          const a = i * many + k,
            b = a + many,
            c = k + 1 < many ? a + 1 : -1;
          if (c < 0) continue;
          const d = c + many,
            ux = X[b] - X[a],
            uy = Y[b] - Y[a],
            uz = Z[b] - Z[a],
            vx = X[c] - X[a],
            vy = Y[c] - Y[a],
            vz = Z[c] - Z[a];
          let nx = uy * vz - uz * vy,
            ny = uz * vx - ux * vz,
            nz = ux * vy - uy * vx;
          const l = hypot(nx, ny, nz);
          if (l < 1e-6) continue;
          const day = abs(nx * L[0] + ny * L[1] + nz * L[2]) / l,
            o = cols(i, k),
            far = hypot(X[a] / U - HX, Y[a] / U - HY),
            petal = part.kind === "petal",
            way = true ? min(4, l / max(abs(nz), l * 0.2)) - 1 : 0,
            deep = petal && p < INNER ? 1 - 0.62 * cover * smooth(300, 170, far) : 1,
            glow = petal ? 0.55 * heart * exp(-far / 190) : 0,
            m =
              (petal
                ? (0.2 + 0.42 * day * day + 0.34 * day ** 12 + glow) *
                  exp(-0.1 * way) *
                  dim *
                  (1 + 1.5 * wave(far))
                : (0.15 + 0.4 * day * day + 0.34 * day ** 12) * dim) * deep,
            al = (petal ? 1 - 0.46 ** (1 + 0.45 * way) : 0.58) * soft,
            g = petal ? 0.52 * exp(-0.42 * way) + 0.35 * glow : 0.9,
            h = petal ? 0.8 * exp(-0.2 * way) : 0.9;
          tri(X[a], Y[a], X[b], Y[b], X[c], Y[c], C[o] * m, C[o + 1] * m * g, C[o + 2] * m * h, al);
          tri(X[b], Y[b], X[d], Y[d], X[c], Y[c], C[o] * m, C[o + 1] * m * g, C[o + 2] * m * h, al);
        }
      }
    for (let k = part.loops ? part.fan - 1 : many - 1; k >= 0; k--)
      for (let i = 0; i < n - 1; i++) {
        const a = i * many + k,
          b = a + many,
          o = cols(i, k),
          fresh = exp(-age[i] * 1.1),
          main = k === 0,
          tip = 0.45 + 0.55 * smooth(0, 0.16, age[i]),
          r =
            (main ? (part.kind === "curl" ? 1.55 : 1.45) + 1.0 * fresh : part.loops ? 0.62 : 0.85) * tip * U,
          bright =
            (main ? 1 + 0.55 * fresh : 0.95) *
            mix(dim, 1, fresh) *
            (part.kind === "stem" || part.kind === "leaf"
              ? 1
              : 1 + 0.75 * wave(hypot(X[a] / U - HX, Y[a] / U - HY))),
          al = main ? 0.95 : (part.loops ? 0.62 : 0.8) * smooth(0.05, 1.1, age[i]),
          lift = main ? 0.1 * fresh : 0;
        stroke(
          X[a],
          Y[a],
          X[b],
          Y[b],
          r,
          C[o] * bright + lift,
          C[o + 1] * bright + lift,
          C[o + 2] * bright + lift,
          al,
          main,
        );
      }
    if (to === last + 1 && head < N - 1) {
      const o = cols(n - 2, 0);
      dot(
        X[(n - 1) * many],
        Y[(n - 1) * many],
        1.5 * U,
        [C[o] * 1.55 + 0.1, C[o + 1] * 1.55 + 0.1, C[o + 2] * 1.55 + 0.1],
        0.95,
      );
      tip = [X[(n - 1) * many], Y[(n - 1) * many], C[o], C[o + 1], C[o + 2]];
    }
  }
  if (tip) {
    const still = smooth(PAUSE[0] - 0.4, PAUSE[0] + 0.3, t) * (1 - smooth(PAUSE[1] - 0.2, PAUSE[1] + 0.5, t));
    glow(
      tip[0],
      tip[1],
      20 + 8 * still,
      tip.slice(2),
      0.16 + still * (0.16 + 0.12 * sin((t - PAUSE[0]) * 3.4)),
    );
  }
  for (const m of MOTES) {
    const d = t - BLOOM - m.wait;
    if (d <= 0) continue;
    const [hx, hy] = air(HX, HY, t),
      rise = m.speed * d * (1 + 0.1 * d),
      x = hx + m.x + m.drift * d + 16 * sin(d * m.turn + m.r) * min(1, d),
      y = hy + m.y - rise,
      a = smooth(0, 0.8, d) * (1 - smooth(m.life - 2.2, m.life, d)) * (0.65 + 0.35 * sin(d * 2.3 + m.r));
    glow(x * U, y * U, m.size * 3.2, GOLD, 0.2 * a);
    dot(
      x * U,
      y * U,
      m.size * U,
      GOLD.map((c) => c * 1.15),
      0.85 * a,
    );
  }
}
const TABLE = Float32Array.from({ length: 65537 }, (_, i) => 255 * (i / 65536) ** (1 / 2.2)),
  noise = Float32Array.from({ length: 1 << 18 }, () => (Math.random() + Math.random() - 1) * 1.3);
const size = [
  "-y",
  "-loglevel",
  "error",
  "-f",
  "rawvideo",
  "-pix_fmt",
  "rgb24",
  "-s",
  `${W}x${H}`,
  "-r",
  `${RATE}`,
  "-i",
  "-",
];
const run = spawn(
  process.env.FFMPEG ?? "ffmpeg",
  STILL
    ? [...size, "-frames:v", "1", out]
    : [
        ...size,
        "-vf",
        "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-c:v",
        "libx264",
        "-crf",
        "15",
        "-threads",
        "1",
        out,
      ],
  { stdio: ["pipe", "inherit", "inherit"] },
);
const [from, to] = STILL
  ? [round(+first * RATE), round(+first * RATE) + 1]
  : [+first, min(+until, ceil((LONG + AFTER) * RATE))];
for (let f = from; f < to; f++) {
  shot(f / RATE);
  const rgb = Buffer.allocUnsafe(W * H * 3);
  let g = floor(Math.random() * 2 ** 18);
  for (let i = 0; i < pic.length; i++) {
    if (i % 3 === 0) g = (g + 1) & 0x3ffff;
    rgb[i] = clamp(TABLE[(clamp(pic[i]) * 65536) | 0] + noise[g], 0, 255);
  }
  if (!run.stdin.write(rgb)) await new Promise((go) => run.stdin.once("drain", go));
}
run.stdin.end();
await new Promise((go) => run.on("close", go));
