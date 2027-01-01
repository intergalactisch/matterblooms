// Drops of ink fall on water and push each other aside; one stroke outward makes feathers of them, and a
// peacock looks up.
// node peacock.mjs <out.png | out.mp4> [wide] [fine] [second]
import { TAU, mix, clamp, smooth, lin, random, noise, fbm, hypot, run } from "../../lib/draw.mjs";
const { sin, cos, exp, sqrt, atan2, abs, PI, max, min, floor, round } = Math,
  rnd = random(7);
const C = Object.fromEntries(
  Object.entries({
    paper: "#f7eedd",
    deep: "#07333f",
    pine: "#0b4d47",
    teal: "#0d8583",
    mint: "#a5dcc0",
    leaf: "#3c8a4a",
    lime: "#a9bf4a",
    bronze: "#8a3f1d",
    copper: "#c8672c",
    gold: "#efb443",
    cream: "#fdeec4",
    sky: "#38bfd6",
    cobalt: "#1a3aa8",
    royal: "#2a55dc",
    ink: "#0e0b2b",
    violet: "#5a35a8",
    white: "#fffaf0",
  }).map(([k, v]) => [k, lin(v)]),
);
const X = 540,
  Y = 1015,
  WIDE = 0.76,
  RIM = 628,
  SPAN = 2.06,
  MANY = 17,
  ops = [];
const polar = (a, far) => [X + sin(a) * far * WIDE, Y - cos(a) * far * (1 - 0.1 * smooth(1.2, 2.1, abs(a)))];
// The eyes, row by row from the rim inward; a row stands in the gaps of the one before.
const EYE = [
  [1, "pine", "teal"],
  [0.9, "gold", "lime"],
  [0.85, "leaf", "teal"],
  [0.7, "cream", "gold"],
  [0.665, "copper", "gold"],
  [0.5, "bronze", "copper"],
  [0.455, "sky", "mint"],
  [0.33, "royal", "sky"],
  [0.235, "ink", "cobalt"],
];
const SMALL = [
  [1, "deep", "teal"],
  [0.84, "mint", "sky"],
  [0.78, "teal", "sky"],
  [0.52, "gold", "cream"],
  [0.46, "cobalt", "royal"],
  [0.26, "ink", "violet"],
];
let far = RIM - 46;
for (let row = 0; row < 13; row++) {
  const half = row % 2,
    many = MANY - half,
    step = (2 * SPAN) / MANY,
    size = far * step * 0.5 * 0.8;
  for (let i = 0; i < many; i++) {
    const order = i % 2 ? many - 1 - (i >> 1) : i >> 1,
      a = (order - (many - 1) / 2) * step + (rnd() - 0.5) * 0.012,
      [x, y] = polar(a, far + (rnd() - 0.5) * 8);
    ops.push({
      x,
      y,
      r: size * (row < 7 ? 0.8 : 0.86) * mix(0.96, 1.04, rnd()),
      rings: row < 7 ? EYE : SMALL,
      tone: 1 + (rnd() - 0.5) * 0.14,
      row,
    });
  }
  far -= size * 1.08;
}
// Loose drops, still landing.
for (const [x, y, r] of [
  [236, 1420, 34],
  [330, 1530, 17],
  [820, 1478, 25],
  [756, 1600, 12],
  [912, 1452, 13],
  [150, 1486, 11],
  [590, 1690, 8],
])
  ops.push({ x, y, r, rings: EYE, tone: 1, loose: true });
const RAY = SPAN / MANY; // a needle through every eye, and back between them
// The moment: how far the stroke has come, how much of the bird there is, how the fan trembles.
let now = 9,
  front = 0,
  grown = 1,
  shake = 0,
  gaze = 1,
  crown = 1;
const comb = (p, way) => {
  const dx = (p[0] - X) / WIDE,
    dy = p[1] - Y,
    f = hypot(dx, dy),
    a = atan2(dx, -dy) + shake * sin(now * 34 - f / 26) * smooth(150, 620, f),
    k = a / RAY,
    near = abs(k - round(k)),
    g =
      smooth(front, front - 150, f) *
      smooth(60, 300, f) *
      smooth(RIM * 1.35, RIM * 0.98, f) *
      smooth(SPAN + 0.32, SPAN + 0.05, abs(a)),
    pull = f * 0.088 * (exp(-near * 7) - 0.32) * g,
    r = f - way * pull;
  p[0] = X + sin(a) * r * WIDE;
  p[1] = Y - cos(a) * r;
};
// The bird: one bend from breast to head.
const FAR = [1e3, 0, 0, [0, 0]],
  P = [
    [560, 1262],
    [420, 1090],
    [690, 930],
    [548, 742],
  ],
  bend = (t) => {
    const q = 1 - t;
    return [0, 1].map(
      (k) => q ** 3 * P[0][k] + 3 * q * q * t * P[1][k] + 3 * q * t * t * P[2][k] + t ** 3 * P[3][k],
    );
  };
const thick = (t) => mix(17, 78, (1 - t) ** 1.7) * 0.94 + 11 * exp(-(((t - 0.985) / 0.05) ** 2)),
  LINE = Array.from({ length: 161 }, (_, i) => [...bend(i / 160), thick(i / 160), i / 160]);
const body = (x, y) => {
  if (x < 380 || x > 730 || y < 660 || y > 1420) return FAR;
  const tip = grown * 160;
  let best = 1e9,
    at = 0,
    side = 0;
  for (let i = 0; i <= tip; i++) {
    const l = LINE[i],
      d = hypot(x - l[0], y - l[1]) - l[2] * (grown < 1 ? sqrt(clamp((tip - i) / 14 + 0.04)) : 1);
    if (d < best) {
      best = d;
      at = i;
    }
  }
  const a = LINE[max(0, at - 1)],
    b = LINE[min(160, at + 1)],
    l = LINE[at],
    n = hypot(b[0] - a[0], b[1] - a[1]);
  side = ((x - l[0]) * -(b[1] - a[1]) + (y - l[1]) * (b[0] - a[0])) / n / l[2];
  const past = at === 0 ? ((x - l[0]) * (b[0] - a[0]) + (y - l[1]) * (b[1] - a[1])) / n : 0;
  return [best, l[3] + past / 640, side, l];
};
const HEAD = LINE[158],
  BX = HEAD[0],
  BY = HEAD[1];
const beak = (x, y) => {
  const u = (BX - 19 - x) / 38,
    v = y - (BY + 3 + 12 * u * u);
  return u > 0 && u < 1 ? abs(v) - 9 * (1 - u) ** 0.75 : 9;
};
const crest = Array.from({ length: 7 }, (_, k) => {
  const a = (k - 3) * 0.19 + 0.2,
    l = 88 - 3.2 * (k - 3) ** 2;
  return [BX + 6 + sin(a) * l, BY - 14 - cos(a) * l, a];
});
const shed = (p, op) => {
  const dx = p[0] - op.x,
    dy = p[1] - op.y,
    d2 = dx * dx + dy * dy,
    r2 = op.r * op.r;
  if (d2 < r2) return false;
  const s = sqrt(1 - r2 / d2);
  p[0] = op.x + dx * s;
  p[1] = op.y + dy * s;
  return true;
};
// Every drop is let in where it must be to end up in its place, once all later ones have pushed.
for (let i = ops.length - 2; i >= 0; i--) {
  const p = [ops[i].x, ops[i].y];
  for (let j = ops.length - 1; j > i; j--) shed(p, ops[j]);
  ops[i].x = p[0];
  ops[i].y = p[1];
}
// One drop, then another, then more and more; the loose ones come last.
const SECONDS = 10,
  FAN = ops.filter((o) => !o.loose).length;
ops.forEach((o, i) => {
  o.full = o.r;
  o.born = o.loose ? 6.9 + 0.33 * (i - FAN) : 0.35 + 4.7 * (i / FAN) ** 0.52;
});
let live = ops,
  pool = 1;
const set = (t) => {
  now = t;
  for (const o of ops) o.r = o.full * sqrt(smooth(0, 0.65, t - o.born));
  live = ops.filter((o) => o.r > 0.05);
  pool = sqrt(smooth(-0.2, 1.1, t));
  front = mix(-10, 1150, smooth(5.0, 7.0, t));
  grown = smooth(6.1, 7.9, t);
  crown = smooth(7.7, 8.5, t);
  gaze = smooth(8.0, 8.3, t) * (1 - exp(-(((t - 9.35) / 0.07) ** 2)));
  shake = 0.01 * smooth(8.3, 8.8, t) * (0.75 + 0.25 * sin(t * 5));
};
const three = (a, b, t, m) => [mix(a[0], b[0], t) * m, mix(a[1], b[1], t) * m, mix(a[2], b[2], t) * m];
function plumage(t, s, x, y) {
  // rows of small scales, each drawn to a point
  const v = t * 40 + 0.85 * min(1.2, abs(s)) ** 1.6 * (1 - clamp(t)) + 0.1 * noise(x / 14, y / 14),
    row = floor(v),
    k = s * mix(5.2, 2.4, clamp(t + 0.25 * max(0, -t))) + (row % 2) * 0.5,
    col = floor(k),
    a = k - col - 0.5,
    b = v - row,
    q = hypot(a * 1.7, (b - 0.1) * 0.95),
    light = 1.22 - 0.62 * abs(s + 0.28) ** 1.7;
  const base =
      t < 0.3 ? three(C.pine, C.teal, smooth(0, 0.3, t), 1) : three(C.teal, C.royal, smooth(0.3, 0.5, t), 1),
    rim = t + 0.1 * noise(x / 9, y / 9) < 0.42 ? C.gold : C.sky,
    core = t < 0.22 ? C.deep : C.cobalt;
  return q < 0.34
    ? three(core, base, q / 0.34, light)
    : q < 0.56
      ? three(base, C.sky, (q - 0.34) / 0.5, light)
      : q < 0.7
        ? three(rim, C.sky, 0.35, light * (t < 0.45 ? 0.95 : 0.8))
        : three(core, C.ink, 0.35, light);
}
function pixel(x, y) {
  const wob = 2.4;
  let x1 = x + wob * noise(x / 46, y / 46, 3),
    y1 = y + wob * noise(x / 46, y / 46, 8),
    grain = 1 + 0.03 * noise(x / 1.6, y / 1.6) + 0.045 * fbm(x / 80, y / 80, 2, 3);
  const lean = 5 * sin(now * 1.3) * smooth(1250, 800, y1) * (now > 6 ? 1 : 0),
    here0 = grown > 0 ? body(x1 - lean, y1) : FAR;
  if (grown > 0) {
    const [d, t, s] = here0,
      xb = x1;
    x1 -= lean;
    if (d < 0) {
      const ex = x1 - (BX - 7),
        ey = (y1 - (BY - 3)) / max(0.12, gaze);
      if (grown === 1) {
        if (hypot(ex - 1.4, ey + 1.5) < 1.5) return C.white;
        if (hypot(ex, ey) < 4.6) return three(C.ink, C.ink, 0, 0.35);
        if (hypot(ex, ey) < 6.2) return three(C.copper, C.gold, 0.5, 1);
        const lidU = hypot(ex / 1.9, ey + 3.4),
          lidD = hypot((ex - 2) / 1.8, ey - 5.2),
          dark = abs(ey - 0.1 * ex) < 2.3 && ex > -22 && ex < 17;
        if (!dark && ((lidU < 6.6 && ey < -1) || (lidD < 7.4 && ey > 1.5)))
          return three(C.white, C.mint, 0.12, grain);
        if (dark && ex < 17) return three(C.ink, C.cobalt, 0.25, grain);
      }
      return plumage(t, s, x, y).map((c) => c * grain * (1 - 0.45 * smooth(-4, 0, d)));
    }
    const bk = grown > 0.97 ? beak(x1, y1) : 9;
    if (bk < 0)
      return three(
        C.cream,
        C.bronze,
        0.35 + 0.5 * smooth(-3, 14, y1 - BY),
        grain * (1 - 0.4 * smooth(-3, 0, bk)),
      );
    if (crown > 0 && y1 < BY && y1 > BY - 130 && abs(x1 - BX) < 110)
      for (const [fx, fy, a0] of crest) {
        const a = 0.2 + (a0 - 0.2) * mix(0.15, 1, crown),
          l0 = hypot(fx - BX - 6, fy - BY + 14) * crown,
          cx = BX + 6 + sin(a) * l0,
          cy = BY - 14 - cos(a) * l0;
        const dx = x1 - cx,
          dy = y1 - cy,
          q = hypot(dx, dy) / (10 * max(0.2, crown));
        if (q < 1)
          return q < 0.4
            ? C.ink
            : q < 0.72
              ? three(C.royal, C.sky, (q - 0.4) / 0.32, 1)
              : three(C.gold, C.cream, 0, 1);
        const u = (x1 - BX - 6) * sin(a) - (y1 - BY + 14) * cos(a),
          v = (x1 - BX - 6) * cos(a) + (y1 - BY + 14) * sin(a);
        if (u > 0 && u < hypot(cx - BX - 6, cy - BY + 14) && abs(v) < 1.7)
          return three(C.deep, C.cobalt, 0.5, 1);
      }
    x1 = xb;
  }
  const p = [x1, y1];
  if (grown > 0) {
    const [d, , , l] = here0;
    const push = 26 * exp(-d / 30),
      n = hypot(x1 - l[0], y1 - l[1]) || 1;
    p[0] -= ((x1 - l[0]) / n) * push * 0.7;
    p[1] -= ((y1 - l[1]) / n) * push * 0.7;
  }
  comb(p, 1);
  for (let i = live.length - 1; i >= 0; i--) {
    const op = live[i];
    if (!shed(p, op)) {
      const q = hypot(p[0] - op.x, p[1] - op.y) / op.r;
      let k = op.rings.length - 1;
      while (k > 0 && q > op.rings[k][0]) k--;
      const [o, a, b] = op.rings[k],
        inner = op.rings[k + 1]?.[0] ?? 0,
        f = clamp((q - inner) / (o - inner));
      return three(
        C[a],
        C[b],
        1 - f,
        op.tone * grain * (1 - 0.22 * smooth(0.75, 1, f) * (o - inner > 0.08 ? 1 : 0)),
      );
    }
  }
  // What was on the water first: a dark pool under the fan, and thin rings of ink that everything has pushed
  // outward.
  const dx = (p[0] - X) / WIDE,
    dy = p[1] - Y,
    f = hypot(dx, dy),
    a = atan2(dx, -dy),
    edge = pool * mix(425, 175, smooth(SPAN - 0.25, PI - 0.25, abs(a)) * pool);
  if (f < edge) {
    const s = 0.5 + 0.5 * sin(a * 120 + 3 * noise(f / 50, a * 9)),
      thin = smooth(90, 330, f);
    return s > 0.9
      ? three(C.gold, C.leaf, 0.45, grain * mix(0.35, 0.9, thin))
      : three(C.deep, C.pine, s * thin, grain * mix(0.62, 1, thin));
  }
  const v = 1 - 0.13 * smooth(450, 1150, hypot(x - 540, (y - 820) * 0.8)),
    here = water(p);
  let wide = 1;
  {
    const q = [x1 + 1, y1],
      r = [x1, y1 + 1];
    under(q);
    under(r);
    wide = hypot(water(q) - here, water(r) - here) + 1e-5;
  }
  const l = abs(here - round(here)) / wide,
    line =
      smooth(1.7, 0.4, l) *
      0.72 *
      smooth(1.2, 0.3, wide * 3) *
      smooth(1000, 430, hypot(x - 540, y - 830)) *
      (0.25 + 0.75 * smooth(-0.25, 0.35, noise(x / 130, y / 130, 11)));
  return [0, 1, 2].map((k) => mix(C.paper[k] * v, C.teal[k], line) * grain);
}
const water = (q) => {
  const p = ripple(q);
  return (hypot(p[0] - 540, (p[1] - 860) * 0.86) + 40 * fbm(p[0] / 240, p[1] / 240, 5, 3)) / 13 - now * 0.1;
};
function under(p) {
  if (grown > 0) {
    const [d, , , l] = body(p[0], p[1]),
      push = 18 * exp(-max(0, d) / 30),
      n = hypot(p[0] - l[0], p[1] - l[1]) || 1;
    p[0] -= ((p[0] - l[0]) / n) * push;
    p[1] -= ((p[1] - l[1]) / n) * push;
  }
  comb(p, 1);
  for (let i = live.length - 1; i >= 0; i--) shed(p, live[i]);
}
// The dark pool pushed the water outward as well.
const ripple = (p) => {
  const dx = (p[0] - X) / WIDE,
    dy = p[1] - Y,
    f2 = dx * dx + dy * dy,
    r2 = (pool * 380) ** 2,
    s = sqrt(max(0.0001, 1 - (0.8 * r2) / max(f2, r2)));
  return [X + dx * s * WIDE, Y + dy * s];
};
await run(import.meta.url, { seconds: SECONDS, still: 9, set, pixel });
