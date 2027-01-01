// One bird leaves a bare tree, thirty thousand follow, and together they swim as a whale.
// node whale.mjs <out.png | out.mp4> [wide] [fine: not used] [second]
import { TAU, mix, clamp, smooth, lin, ramp, random, noise, fbm, hypot, run, blur } from "../../lib/draw.mjs";
const { sin, cos, exp, sqrt, atan2, abs, PI, max, min, floor, ceil } = Math,
  rnd = random(41),
  SHORE = 1490,
  SUN = [742, 1448],
  SECONDS = 10;
let W, H, S, pic, base; // the picture being drawn, and the still land behind it
const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// ---- The sky.
const SKY = ramp("#23406f", "#3f6192", "#7d84ae", "#bb96ae", "#eaa793", "#fbc58a", "#ffe2a6");
function sky(x, y) {
  const h = clamp(y / SHORE),
    wave = fbm(x / 620 + 3, y / 190, 1, 5),
    c = SKY(clamp(h ** 1.12 + 0.05 * wave)),
    d = hypot((x - SUN[0]) * 0.8, y - SUN[1]),
    glow = 0.55 * exp(-d / 210) + 0.22 * exp(-d / 620);
  const bank = fbm(x / 520 + 0.5 * fbm(x / 200, y / 90, 7, 3), y / 95, 12, 6),
    veil =
      smooth(0.02, 0.42, bank + 0.1 * sin(y / 90)) * smooth(0.12, 0.55, h) * (1 - 0.35 * smooth(0.9, 1, h)),
    lit = lerp(lin("#8f7fa8"), lin("#ffcf9a"), smooth(1100, 250, d) * 0.9),
    edge = smooth(0.0, 0.16, bank) * smooth(0.36, 0.16, bank);
  let r = lerp(c, lit, 0.42 * veil);
  r = [
    r[0] + edge * veil * 0.1 + glow * 1.0,
    r[1] + edge * veil * 0.07 + glow * 0.62,
    r[2] + edge * veil * 0.05 + glow * 0.26,
  ];
  const disc = smooth(47, 44, hypot(x - SUN[0], y - SUN[1]));
  return lerp(r, [1.25, 1.05, 0.74], disc);
}
// ---- One stroke of a wing: wide in the middle, sharp at its end.
function stroke(x0, y0, x1, y1, r0, r1, c, alpha) {
  x0 *= S;
  y0 *= S;
  x1 *= S;
  y1 *= S;
  r0 *= S;
  r1 *= S;
  const dx = x1 - x0,
    dy = y1 - y0,
    l2 = dx * dx + dy * dy || 1e-9,
    e = max(r0, r1) + 1;
  for (let j = max(0, floor(min(y0, y1) - e)); j <= min(H - 1, max(y0, y1) + e); j++)
    for (let i = max(0, floor(min(x0, x1) - e)); i <= min(W - 1, max(x0, x1) + e); i++) {
      const px = i + 0.5 - x0,
        py = j + 0.5 - y0,
        t = clamp((px * dx + py * dy) / l2),
        r = mix(r0, r1, t),
        fat = max(r, 0.5),
        a = clamp(fat + 0.5 - hypot(px - t * dx, py - t * dy)) * alpha * min(1, r / 0.5);
      if (a <= 0) continue;
      const o = (j * W + i) * 3;
      for (let k = 0; k < 3; k++) pic[o + k] += (c[k] - pic[o + k]) * a;
    }
}
function bird(x, y, way, size, c, alpha, bank, up) {
  const dx = cos(way),
    dy = sin(way),
    nx = -dy,
    ny = dx;
  for (const s of [1, -1]) {
    const open = (s > 0 ? 1 - max(0, bank) : 1 + min(0, bank)) * size,
      ex = x + nx * s * open * 0.52 + dx * size * 0.1,
      ey = y + ny * s * open * 0.52 + dy * size * 0.1 - up * size * 0.22,
      tx = x + nx * s * open - dx * size * 0.24,
      ty = y + ny * s * open - dy * size * 0.24 - up * size * 0.1;
    stroke(x, y, ex, ey, size * 0.13, size * 0.11, c, alpha);
    stroke(ex, ey, tx, ty, size * 0.11, size * 0.02, c, alpha);
  }
  stroke(
    x + dx * size * 0.34,
    y + dy * size * 0.34,
    x - dx * size * 0.42,
    y - dy * size * 0.42,
    size * 0.09,
    size * 0.05,
    c,
    alpha,
  );
}
// ---- The whale: a spine, how thick it is above, below and beside it, and how it rolls from head to tail.
const LONG = 1080,
  T = [0, 0.03, 0.08, 0.15, 0.22, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
  TOP = [0.004, 0.024, 0.038, 0.05, 0.063, 0.076, 0.084, 0.081, 0.07, 0.054, 0.037, 0.024, 0.016],
  LOW = [0.004, 0.032, 0.06, 0.088, 0.106, 0.114, 0.104, 0.084, 0.061, 0.042, 0.028, 0.019, 0.014],
  SIDE = [0.004, 0.034, 0.056, 0.076, 0.092, 0.1, 0.094, 0.078, 0.057, 0.038, 0.023, 0.013, 0.007];
const table = (list, t) => {
  t = clamp(t, 0, 0.99999);
  let i = 0;
  while (T[i + 1] < t) i++;
  const f = (t - T[i]) / (T[i + 1] - T[i]),
    a = list[max(0, i - 1)],
    b = list[i],
    c = list[i + 1],
    d = list[min(12, i + 2)];
  return LONG * (b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))));
};
const B = [
    [862, 372, 60],
    [660, 440, 10],
    [520, 830, 0],
    [250, 950, 90],
  ],
  BEAT = TAU / 3.6;
let now = 0;
// It swims: a slow wave runs from the head to the tail and grows on its way, and the whole animal climbs.
const spine = (t) => {
  const q = 1 - t,
    wave = (9 + 62 * t * t) * sin(BEAT * (now - 7.6) - 3.4 * t) + 7 * (1 - t) * sin(BEAT * (now - 7.6) + 0.6),
    climb = 6.5 * (now - 7.6);
  const p = [0, 1, 2].map(
    (k) => q ** 3 * B[0][k] + 3 * q * q * t * B[1][k] + 3 * q * t * t * B[2][k] + t ** 3 * B[3][k],
  );
  return [p[0] + 0.62 * wave + climb, p[1] + 0.8 * wave - climb * 0.9, p[2]];
};
const unit = (a) => {
    const l = hypot(...a) || 1;
    return a.map((v) => v / l);
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  sum = (p, ...list) => list.reduce((s, [v, m]) => [s[0] + v[0] * m, s[1] + v[1] * m, s[2] + v[2] * m], p);
// z points at us. Back: away from the belly; beside: toward us.
const frame = (t) => {
  const a = spine(max(0, t - 0.004)),
    b = spine(min(1, t + 0.004)),
    along = unit(b.map((v, k) => v - a[k])),
    flat = unit(cross(along, [0, 0, 1])),
    out_ = cross(flat, along),
    roll = 0.42 + 0.62 * smooth(0.55, 1, t),
    c = cos(roll),
    s = sin(roll);
  const back = sum([0, 0, 0], [flat, c], [out_, -s]),
    beside = sum([0, 0, 0], [flat, s], [out_, c]);
  return { p: spine(t), along, back, beside };
};
let FR;
const pose = () => {
  FR = Array.from({ length: 401 }, (_, i) => frame(i / 400));
  if (FR[150].back[1] > 0) for (const f of FR) f.back = f.back.map((v) => -v);
};
const LIGHT = unit([0.62, 0.7, 0.3]),
  INK = lin("#141a3a"),
  PLUM = lin("#3a2450"),
  EMBER = lin("#c8603a"),
  HONEY = lin("#ffc27a"),
  flock = [];
const colour = (lit) =>
  lit < 0.5
    ? lerp(INK, PLUM, lit * 2 * 0.9)
    : lerp(PLUM, lerp(EMBER, HONEY, smooth(0.75, 1, lit)), smooth(0.5, 1, lit));
// Every bird has its own place on the animal, its own moment to leave the tree and its own way there.
const TREE = [232, SHORE - 4],
  member = (order, spot, keep, reach) => {
    const a = rnd() * TAU,
      loose = rnd() ** 7 * 26;
    flock.push({
      order,
      spot,
      keep,
      luck: rnd(),
      dx: cos(a) * loose + (rnd() - 0.5) * 3,
      dy: sin(a) * loose + (rnd() - 0.5) * 3,
      turn: (rnd() - 0.5) * 0.8,
      size: mix(5.0, 7.6, rnd()),
      tint: (rnd() - 0.5) * 0.25,
      bank: rnd() * 0.9 - 0.45,
      flap: rnd() * TAU,
      beat: 9 + 8 * rnd(),
      arrive: mix(2.9, 6.1, clamp(reach) ** 0.85) + 0.5 * (rnd() + rnd() - 1),
      fly: 1.9 + 0.7 * rnd(),
      off: [rnd() + rnd() - 1, rnd() + rnd() - 1],
      out: rnd() < 0.1 ? 2.4 : 1,
    });
  };
const at = (t, phi) => {
  const f = FR[Math.round(clamp(t) * 400)],
    c = cos(phi),
    s = sin(phi),
    up = c > 0 ? table(TOP, t) : table(LOW, t),
    wide = table(SIDE, t);
  return {
    f,
    p: sum(f.p, [f.back, up * c], [f.beside, wide * s]),
    n: unit(
      sum(
        [0, 0, 0],
        [f.back, c / up],
        [f.beside, s / wide],
        [f.along, t < 0.12 ? (-0.02 * (0.12 - t)) / 0.12 : 0.0006],
      ),
    ),
  };
};
for (let i = 0; i < 64000; i++) {
  const t = rnd() ** 1.15,
    wide = (table(TOP, t) + table(LOW, t)) / LONG / 0.19,
    phi = rnd() * TAU;
  if (rnd() > wide) continue;
  const belly = abs(abs(phi - PI)),
    jaw = 1.55 - 0.42 * smooth(0, 0.22, t);
  let keep = 0.86;
  if (t < 0.56 && belly < 1.3 - 0.5 * smooth(0.4, 0.56, t))
    keep = 0.24 + 1.0 * smooth(0.25, 0.85, 0.5 + 0.5 * sin(belly * 26));
  if (t < 0.21 && abs(belly - jaw) < 0.13) keep = 0.015;
  if (t < 0.21 && abs(belly - jaw - 0.2) < 0.06) keep = 3;
  const eye = hypot((t - 0.222) * LONG, (belly - 1.36) * 80);
  if (eye < 7) keep = 6;
  else if (eye < 15) keep = 0.03;
  member(
    2,
    () => {
      const g = at(t, phi);
      return [g.p, g.n, g.f.along];
    },
    keep,
    1 - t,
  );
}
// Tail, fins and the small fin on the back: flat, so both faces show.
const plate = (many, spot, order, dens, reach) => {
  for (let i = 0; i < many; i++) {
    const a = rnd(),
      b = rnd(),
      edge = min(b, 1 - b);
    member(
      order,
      () => {
        const p = spot(a, b),
          u = spot(min(1, a + 0.01), b).map((v, k) => v - p[k]),
          v = spot(a, b + 0.01).map((q, k) => q - p[k]);
        let n = unit(cross(u, v));
        if (n[2] < 0) n = n.map((q) => -q);
        return [p, n, unit(v)];
      },
      (0.72 + 0.9 * smooth(0.1, 0.0, edge) + 0.5 * smooth(0.9, 1, a)) * dens,
      reach + 0.12 * a,
    );
  }
};
for (const s of [1, -1])
  plate(
    5200,
    (a, b) => {
      const end = FR[398],
        chord = 0.112 * (1 - a) ** 0.7 * (0.5 + 0.95 * a) + 0.003,
        sweep = -0.004 + 0.115 * a ** 1.35;
      return sum(
        end.p,
        [end.beside, s * a * 0.19 * LONG],
        [end.along, (sweep - 0.03 + chord * b + 0.004 * sin(b * 9 + a * 30)) * LONG],
        [end.back, (0.035 * sin(a * 2.4) + 0.05 * a * cos(BEAT * (now - 7.6) - 3.6)) * LONG],
      );
    },
    1,
    1,
    0,
  );
const fin = (phi, dir, order, many, late) =>
  plate(
    many,
    (a, b) => {
      const r = at(0.3, phi),
        f = r.f,
        row = 0.26 * sin(BEAT * (now - 7.6) - 1.0 - 1.1 * a - late),
        d = unit(sum([0, 0, 0], [f.beside, dir[0]], [f.back, dir[1] - row * 0.7], [f.along, dir[2] + row])),
        e = unit(sum(f.along, [d, -(d[0] * f.along[0] + d[1] * f.along[1] + d[2] * f.along[2])])),
        chord =
          0.088 *
            mix(0.35, 1, smooth(0, 0.32, a)) *
            (0.5 + 0.62 * sin(PI * min(1, a * 0.95 + 0.1))) *
            (1 - a ** 3.5) +
          0.003,
        knob = 0.006 * abs(sin(a * 17)) * (1 - b);
      return sum(
        r.p,
        [d, (a * 0.34 - 0.035) * LONG],
        [e, (chord * (b - 0.4) - knob + 0.12 * a * a) * LONG],
        [f.back, 0.02 * sin(a * 3) * LONG],
      );
    },
    order,
    1,
    0.72,
  );
fin(PI - 1.12, [0.42, -0.62, 0.8], 3, 7600, 0);
fin(PI + 0.5, [-0.3, -0.9, -0.1], 0, 5600, 0.5);
plate(
  900,
  (a, b) => {
    const g = FR[Math.round((0.64 + 0.07 * b) * 400)],
      f = FR[256];
    return sum(
      g.p,
      [g.back, table(TOP, 0.64 + 0.07 * b) + a * 0.034 * LONG * sin(PI * clamp(b * 0.8 + 0.2)) ** 1.5],
      [f.along, a * 0.03 * LONG],
    );
  },
  2,
  1,
  0.38,
);
// Strays, always a little beside it; and the first few, who go alone.
for (let i = 0; i < 620; i++) {
  const t = rnd(),
    a = rnd() * TAU,
    d = (70 + 190 * rnd() ** 2.2) * (0.7 + 0.6 * (1 - t)),
    w = 0.3 + 0.5 * rnd();
  member(
    rnd() * 4,
    () => {
      const f = FR[floor(t * 400)];
      return [
        [f.p[0] + cos(a + w * (now - 7.6) * 0.5) * d, f.p[1] + sin(a + w * (now - 7.6) * 0.5) * d * 0.9, 0],
        null,
        f.along,
      ];
    },
    9,
    1 - t,
  );
  Object.assign(flock.at(-1), { size: mix(4, 8.5, rnd() ** 2), stray: 0.3 * rnd() });
  if (i < 9)
    Object.assign(flock.at(-1), {
      arrive: 2.35 + 0.16 * i ** 0.8,
      fly: 2.5,
      size: 8.5,
      off: [0.3 * (rnd() - 0.5), 0.3 * (rnd() - 0.5)],
    });
}
flock.sort((a, b) => a.order - b.order);
function fly(b) {
  const u = (now - b.arrive) / b.fly + 1;
  if (u <= 0) return;
  const [p, n, along] = b.spot();
  let show = 1,
    lit = b.stray ?? 0;
  if (n) {
    if (n[2] < -0.05 && u >= 1) return;
    const day = clamp(0.4 + 0.62 * (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2])),
      rim = (1 - abs(n[2])) ** 2.2;
    show =
      clamp((b.keep * (mix(1, 0.34, day ** 1.3) + 0.75 * rim) - b.luck) / 0.05) * smooth(-0.05, 0.03, n[2]);
    lit = clamp(day * 0.95 + b.tint - 0.25 * rim);
    if (show <= 0) return;
  }
  let x = p[0] + b.dx,
    y = p[1] + b.dy,
    way = atan2(-along[1], -along[0]) + b.turn,
    size = b.size * mix(0.9, 1.15, clamp(p[2] / 200 + 0.4));
  const sway = sin(now * 1.7 + b.flap) * 1.6;
  x += sway;
  y += sway * 0.6;
  if (u < 1) {
    const e = 1 - (1 - u) ** 1.7,
      go = (e) => {
        const q = 1 - e,
          wide = 44 * sin(PI * min(1, e * 1.05)) ** 1.2 * b.out,
          w = sin(e * 7 + 0.6 * now) * 26 * sin(PI * e);
        return [
          q ** 3 * (TREE[0] + 6 + b.off[0] * 60) +
            3 * q * q * e * 600 +
            3 * q * e * e * 10 +
            e ** 3 * x +
            b.off[0] * wide +
            w,
          q ** 3 * (TREE[1] - 74 + b.off[1] * 34) +
            3 * q * q * e * 1330 +
            3 * q * e * e * 1250 +
            e ** 3 * y +
            b.off[1] * wide,
        ];
      },
      [x0, y0] = go(e),
      [x1, y1] = go(min(1, e + 0.01));
    const own = atan2(y1 - y0, x1 - x0),
      turn = atan2(sin(way - own), cos(way - own));
    x = x0;
    y = y0;
    way = own + turn * smooth(0.82, 1, u) + b.turn * 0.5;
    size *= mix(0.62, 1, u);
    lit *= smooth(0.75, 1, u);
    lit += 0.12 * (1 - u);
    show = mix(1, show, smooth(0.8, 1, u)) * smooth(0, 0.06, u);
  }
  if (y < SHORE - 6)
    bird(x, y, way, size, colour(lit), 0.94 * show, b.bank, 0.2 + 0.62 * sin(now * b.beat + b.flap));
}
const NIGHT = lin("#1b1733"),
  LAKE = lin("#22305e");
// ---- The land: sky, hills, the shore with one tree, and somebody small who looks up.
function land(rnd) {
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const c = sky((i + 0.5) / S, (j + 0.5) / S),
        o = (j * W + i) * 3;
      pic[o] = c[0];
      pic[o + 1] = c[1];
      pic[o + 2] = c[2];
    }
  // Far hills in mist, one behind the other.
  for (const [base, high, scale, tint, a, z] of [
    [1478, 74, 330, "#b9879a", 0.55, 1],
    [1486, 48, 210, "#8a6485", 0.7, 5],
    [1492, 26, 130, "#4d3f66", 0.85, 9],
  ]) {
    const c = lin(tint);
    for (let i = 0; i < W; i++) {
      const x = (i + 0.5) / S,
        top = base - high * (0.55 + 0.9 * fbm(x / scale, z, 0, 5) + 0.3 * smooth(300, 0, x));
      for (let j = floor(top * S); j < SHORE * S; j++) {
        const o = (j * W + i) * 3,
          q = a * clamp(j - top * S + 1) * mix(1, 0.62, clamp((j / S - top) / high));
        for (let k = 0; k < 3; k++) pic[o + k] = mix(pic[o + k], c[k], q);
      }
    }
  }
  const grow = (x, y, way, long, wide, n) => {
    const x1 = x + cos(way) * long,
      y1 = y + sin(way) * long;
    stroke(x, y, x1, y1, wide, wide * 0.72, NIGHT, 1);
    if (n)
      for (const s of [1, -1])
        grow(
          x1,
          y1,
          way + s * mix(0.18, 0.55, rnd()) - 0.03,
          long * mix(0.68, 0.86, rnd()),
          wide * 0.68,
          n - 1,
        );
  };
  grow(TREE[0], TREE[1] + 4, -PI / 2 + 0.05, 25, 3.6, 8);
  for (let i = 0; i < W; i++) {
    const x = (i + 0.5) / S,
      top = SHORE - 3 - 13 * smooth(470, 60, x) - 3 * fbm(x / 30, 4) * smooth(520, 420, x);
    for (let j = floor(top * S); j < (SHORE + 5) * S; j++) {
      const o = (j * W + i) * 3,
        q = clamp(j - top * S + 1) * smooth(560, 470, x);
      for (let k = 0; k < 3; k++) pic[o + k] = mix(pic[o + k], NIGHT[k], q);
    }
  }
  {
    const [x, y] = [398, SHORE - 8];
    stroke(x - 3, y + 3, x - 1.5, y - 14, 1.9, 2.4, NIGHT, 1);
    stroke(x + 3.5, y + 3, x + 1.5, y - 14, 1.9, 2.4, NIGHT, 1);
    stroke(x, y - 13, x, y - 27, 4.8, 3.9, NIGHT, 1);
    stroke(x - 3.5, y - 26, x - 6, y - 14, 1.5, 1.2, NIGHT, 1);
    stroke(x + 3.5, y - 26, x + 6, y - 14, 1.5, 1.2, NIGHT, 1);
    stroke(x, y - 26, x - 0.6, y - 32, 2.2, 1.9, NIGHT, 1);
    stroke(x - 0.8, y - 34, x - 0.8, y - 34.4, 3.9, 3.9, NIGHT, 1);
  }
}
function shot(t, w, h) {
  now = t;
  if (!base) {
    W = w;
    H = h;
    S = W / 1080;
    pic = new Float32Array(W * H * 3);
    land(random(9));
    base = Float32Array.from(pic);
  }
  pic.set(base);
  pose();
  for (const b of flock) fly(b);
  // ---- The lake gives it all back.
  const above = Float32Array.from(pic),
    get = (x, y, k) => {
      x = clamp(x * S - 0.5, 0, W - 1.001);
      y = clamp(y * S - 0.5, 0, H - 1.001);
      const i = floor(x),
        j = floor(y),
        p = x - i,
        q = y - j,
        o = (j * W + i) * 3 + k;
      return mix(mix(above[o], above[o + 3], p), mix(above[o + W * 3], above[o + W * 3 + 3], p), q);
    };
  for (let j = ceil((SHORE + 2) * S); j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = (i + 0.5) / S,
        y = (j + 0.5) / S,
        d = y - SHORE,
        near = d / (1920 - SHORE),
        wave = fbm(x / (60 + 260 * near), d / (3 + 17 * near) - now * 0.55, 3 + now * 0.35, 4),
        wave2 = noise(x / (18 + 90 * near), d / (1.6 + 7 * near) - now * 0.9, 8 + now * 0.8),
        o = (j * W + i) * 3,
        sx = x + (wave * 16 + wave2 * 5) * (0.25 + near * 1.5),
        sy = SHORE - d * 2.55 + (wave * 46 + wave2 * 14) * (0.15 + near),
        dim = 0.86 - 0.36 * near;
      for (let k = 0; k < 3; k++) {
        let v = 0;
        const path =
          exp(-(((x - SUN[0] - wave * 40 * near) / (26 + 90 * near)) ** 2)) *
          smooth(0.02, 0.3, wave2 * 0.6 + wave) *
          smooth(0.62, 0.3, near) *
          0.55;
        for (let n = -3; n <= 3; n++) v += get(sx, clamp(sy + n * (1.5 + 7 * near), 0, SHORE - 1), k) / 7;
        pic[o + k] =
          mix(v * dim, LAKE[k], 0.1 + 0.34 * near) +
          0.05 * smooth(0.25, 0.6, wave) * [1, 0.7, 0.5][k] * (1 - near * 0.6) +
          path * [1, 0.72, 0.36][k];
      }
    }
  const bright = pic.map((v) => max(0, v - 0.8)),
    glow = blur(bright, W, H, Math.round(30 * S));
  for (let i = 0; i < pic.length; i++) {
    const v = pic[i] * (1 + 0.02 * noise((i % (W * 3)) / 4, i / (W * 6))) + 0.5 * glow[i];
    pic[i] = v < 0.7 ? v : 0.7 + 0.3 * (1 - exp(-(v - 0.7) / 0.3));
  }
  return pic;
}
await run(import.meta.url, { seconds: SECONDS, still: 7.6, shot });
