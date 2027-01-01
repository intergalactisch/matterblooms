// A few birds sit in a bare tree. The golden one leaves first and draws one line up into the sky; then every
// twig buds with birds, and they follow. Along that line thousands of birds build a whale, from its tail to
// its head.
// One thing is missing at last, and the golden bird becomes it: the eye. The whale wakes, leaps, and gives
// its birds back; at night they come home.
// node films/whale/whale.mjs <out.png | out.mp4> [wide] [fine: not used] [second]; the cover: COVER=1 node
// films/whale/whale.mjs <out.png> 2160
import { TAU, mix, clamp, smooth, lin, ramp, random, noise, fbm, hypot, run, blur } from "../../lib/draw.mjs";
const { sin, cos, exp, atan2, abs, PI, max, min, floor, ceil } = Math,
  rnd = random(41),
  SHORE = 1490,
  SUN = [742, 1448];
// The moments: the golden bird leaves, the line is drawn, the last of the body is there, the golden bird
// lands, the head meets the water, the end.
const GO = 0.3,
  DRAWN = 4.75,
  FULL = 31,
  EYE = 36.6,
  HIT = 46.8,
  END = 61,
  BODY = 880;
let W,
  H,
  S,
  zoom = 1,
  left = 0,
  top = 0,
  pic,
  day,
  dark,
  hills,
  now = 0,
  night = 0;
const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// ---- The sky.
const DAY = ramp("#23406f", "#3f6192", "#7d84ae", "#bb96ae", "#eaa793", "#fbc58a", "#ffe2a6");
const DARK = ramp("#050818", "#0a1230", "#141d47", "#26285a", "#443566", "#6a4468", "#8a5668");
function sky(x, y, late) {
  const SKY = late ? DARK : DAY;
  const h = clamp(y / SHORE),
    wave = fbm(x / 620 + 3, y / 190, 1, 5),
    c = SKY(clamp(h ** 1.12 + 0.05 * wave)),
    d = hypot((x - SUN[0]) * 0.8, y - SUN[1]),
    glow = late ? 0.05 * exp(-d / 520) : 0.55 * exp(-d / 210) + 0.22 * exp(-d / 620);
  const bank = fbm(x / 520 + 0.5 * fbm(x / 200, y / 90, 7, 3), y / 95, 12, 6),
    veil =
      smooth(0.02, 0.42, bank + 0.1 * sin(y / 90)) * smooth(0.12, 0.55, h) * (1 - 0.35 * smooth(0.9, 1, h)),
    lit = late
      ? lerp(lin("#2a2c5c"), lin("#7a5070"), smooth(1100, 250, d))
      : lerp(lin("#8f7fa8"), lin("#ffcf9a"), smooth(1100, 250, d) * 0.9),
    edge = smooth(0.0, 0.16, bank) * smooth(0.36, 0.16, bank);
  let r = lerp(c, lit, 0.42 * veil);
  const e = edge * veil * (late ? 0.25 : 1);
  return [r[0] + e * 0.1 + glow * 1.0, r[1] + e * 0.07 + glow * 0.62, r[2] + e * 0.05 + glow * 0.26];
}
// ---- The cover (COVER=1) is a picture of its own: the sky is empty and the tree bare, and the whale is
// there only in the lake, as what the tree would mirror. NEAR: the camera on the land; DREAM: how large the
// whale is, and where.
const COVER = !!process.env.COVER,
  NEAR = [2.6, 57, 1243],
  DREAM = [1.08, 150, -62];
let MIR;
// ---- The camera begins close to the tree and draws back while the line grows. The point it draws back from
// stays where it is.
const CLOSE = 3.4,
  FROM = [215, 1551];
function look(t) {
  const e = clamp((t - 0.1) / 4.7),
    k = e * e * (3 - 2 * e);
  zoom = CLOSE ** (1 - k);
  left = FROM[0] * (1 - 1 / zoom);
  top = FROM[1] * (1 - 1 / zoom);
}
const toX = (x) => (x - left) * zoom * S,
  toY = (y) => (y - top) * zoom * S,
  fromX = (i) => (i + 0.5) / (S * zoom) + left,
  fromY = (j) => (j + 0.5) / (S * zoom) + top;
// ---- One stroke of a wing: wide in the middle, sharp at its end.
function stroke(x0, y0, x1, y1, r0, r1, c, alpha) {
  x0 = toX(x0);
  y0 = toY(y0);
  x1 = toX(x1);
  y1 = toY(y1);
  r0 *= S * zoom;
  r1 *= S * zoom;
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
const LONG = 1080;
const T = [0, 0.03, 0.08, 0.15, 0.22, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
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
    [555, 385, 40],
    [420, 620, 10],
    [290, 865, 0],
    [355, 1180, 30],
  ],
  BEAT = TAU / 3.6;
// Its way, in even steps of 4: from the tail through the head of the place where it is built, then over in
// one leap that comes toward us, and down.
const WAY = [];
let HEAD0 = 0,
  LEAP = 0,
  HITX = 0;
{
  const fine = [];
  for (let i = 1200; i >= 0; i--) {
    const t = i / 1200,
      q = 1 - t;
    fine.push(
      [0, 1, 2].map(
        (k) => q ** 3 * B[0][k] + 3 * q * q * t * B[1][k] + 3 * q * t * t * B[2][k] + t ** 3 * B[3][k],
      ),
    );
  }
  let [x, y, z] = B[0],
    a = atan2(B[0][1] - B[1][1], B[0][0] - B[1][0]);
  for (let i = 0; i < 2600; i++) {
    a = min(1.5, a + 1 / 262);
    const aside = 1.05 * smooth(0, 300, i);
    x += cos(a) * cos(aside);
    y += sin(a);
    z += cos(a) * sin(aside);
    fine.push([x, y, z]);
  }
  WAY.push(fine[0]);
  let left = 4;
  for (let i = 1; i < fine.length; i++) {
    left -= hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1], fine[i][2] - fine[i - 1][2]);
    if (left <= 0) {
      WAY.push(fine[i]);
      left += 4;
      if (!LEAP && i > 1200 && fine[i][1] > SHORE) {
        LEAP = WAY.length * 4 - HEAD0;
        HITX = fine[i][0];
      }
    }
    if (i === 1200) HEAD0 = WAY.length * 4;
  }
}
const way_ = (d) => {
  const x = clamp(d / 4, 0, WAY.length - 1.001),
    i = floor(x),
    f = x - i,
    p = WAY[i],
    q = WAY[i + 1],
    under = min(0, d);
  return [mix(p[0], q[0], f) - under * 0.1, mix(p[1], q[1], f) - under, mix(p[2], q[2], f)];
};
// It swims: a slow wave runs from the head to the tail and grows on its way. It hardly breathes until it can
// see.
const beat = () => BEAT * (now < EYE ? 0.45 : 1) * (now - EYE),
  alive = () => mix(0.4, 1, smooth(EYE, EYE + 2.5, now));
// How far it has come since it woke: slowly at first, then faster until the water; SPEED is how fast it goes
// in.
const IDLE = 34,
  NEED = HIT - EYE,
  FAST = (LEAP - IDLE * NEED) / NEED ** 3.2,
  SPEED = IDLE + 3.2 * FAST * NEED ** 2.2;
const come = (t) =>
  t < EYE ? 0 : t < HIT ? IDLE * (t - EYE) + FAST * (t - EYE) ** 3.2 : LEAP + SPEED * (t - HIT);
const spine = (t) => {
  const f = beat(),
    w = alive() * (1 - 0.55 * smooth(HIT - 3, HIT, now)),
    p = way_(HEAD0 + come(now) - t * BODY),
    wave = (7 + 54 * t * t) * sin(f - 3.4 * t);
  return [p[0] + 0.95 * wave * w, p[1] + 0.25 * wave * w, p[2]];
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
  for (const f of FR) f.back = f.back.map((v) => -v);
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
// When each part is done, from the tail (0) to the head (1); a fin opens from its root to its tip.
const DONE = [
    [0, 4],
    [0.12, 7.4],
    [0.42, 15],
    [0.7, 22],
    [0.86, 26.4],
    [1.001, FULL - 0.4],
  ],
  done = (reach) => {
    let i = 0;
    while (i < DONE.length - 2 && DONE[i + 1][0] < reach) i++;
    const [a, s] = DONE[i],
      [b, e] = DONE[i + 1];
    return mix(s, e, clamp((reach - a) / (b - a)));
  };
const front = (t) => {
  let i = 0;
  while (i < DONE.length - 2 && DONE[i + 1][1] < t) i++;
  const [a, s] = DONE[i],
    [b, e] = DONE[i + 1];
  return 1 - mix(a, b, clamp((t - s) / (e - s)));
};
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
      arrive:
        (order === 3
          ? 20.5 + (5 * (reach - 0.72)) / 0.12
          : order === 0
            ? 23.5 + (5 * (reach - 0.72)) / 0.12
            : done(reach)) +
        0.5 * (rnd() + rnd() - 1),
      body: order === 0 || order === 3 ? 0.36 : clamp(1 - reach),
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
        [end.back, (0.035 * sin(a * 2.4) + 0.05 * a * cos(beat() - 3.6) * alive()) * LONG],
      );
    },
    1,
    1,
    0,
  );
// In the leap the fins lie back along the body.
const fin = (phi, dir, order, many, late) =>
  plate(
    many,
    (a, b) => {
      const r = at(0.3, phi),
        f = r.f,
        back = 1.5 * smooth(HIT - 6.2, HIT - 3.8, now) * (1 - 0.5 * smooth(HIT - 1.6, HIT, now)),
        row = 0.26 * alive() * sin(beat() - 1.0 - 1.1 * a - late),
        d = unit(
          sum([0, 0, 0], [f.beside, dir[0]], [f.back, dir[1] - row * 0.7], [f.along, dir[2] + row + back]),
        ),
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
        [f.p[0] + cos(a + w * (now - EYE) * 0.5) * d, f.p[1] + sin(a + w * (now - EYE) * 0.5) * d * 0.9, 0],
        null,
        f.along,
      ];
    },
    9,
    1 - t,
  );
  Object.assign(flock.at(-1), { size: mix(4, 8.5, rnd() ** 2), stray: 0.3 * rnd() });
}
flock.sort((a, b) => a.order - b.order);
// ---- What a bird does before and after: it leaves the tree, winds up along the line to the place where the
// whale is growing, and takes its own.
const lot = random(77),
  TREETOP = [236, SHORE - 82],
  STEM = 270,
  soft = (t) => t * t * (3 - 2 * t),
  INKY = lin("#0d1130");
const drawn = (t) => soft(clamp((t - GO) / (DRAWN - GO))) ** 0.75 * (STEM + BODY); // how far the line is
for (const b of flock) {
  b.at = clamp(b.body);
  b.far = STEM + (1 - b.at) * BODY;
  b.fly = (1.5 + 2.6 * (1 - b.at)) * (0.85 + 0.4 * lot());
  b.join = b.arrive - 0.5 - b.fly - 1.6 * lot();
  // One in nine follows the golden bird at once: together they are the line. Nobody leaves before it does.
  if (lot() < 0.12 && b.order !== 0 && b.order !== 3) {
    b.fly = 1.2 + 0.7 * lot();
    b.join = max(GO + 0.3, min(b.join, GO + 0.3 + 3.6 * lot() ** 0.6));
    b.first = true;
  } else if (b.join < 4.5) {
    b.join = max(GO + 1.4, b.arrive - 1.7 - 1.5 * lot());
    b.fly = b.arrive - b.join;
  }
  b.leaf = floor(lot() * 250);
  b.across = sin(PI * (lot() - 0.5)) * (1 + 0.12 * (lot() - 0.5));
  b.free = lot() * TAU;
  b.loose = 0.35 + 0.9 * lot() ** 1.5;
  b.kick = [lot() + lot() - 1, 0.25 + 0.95 * lot() ** 1.3, 0.8 + 1.3 * lot(), lot() * TAU];
}
// The line: out of the tree in one bend, then along the spine. It is a ribbon that turns over and over, wide
// in the middle and closed at its ends; where the body is, birds wind around that.
function line(far) {
  if (far < STEM) {
    const j = far / STEM,
      k = 1 - j,
      e = FR[400].p;
    return [
      [
        k * k * TREETOP[0] + 2 * k * j * (TREETOP[0] + 30) + j * j * e[0],
        k * k * TREETOP[1] + 2 * k * j * (e[1] + 190) + j * j * e[1],
        e[2],
      ],
      400,
    ];
  }
  const i = Math.round(clamp(1 - (far - STEM) / BODY) * 400);
  return [FR[i].p, i];
}
function wind(b, t) {
  const q = clamp((t - b.join) / b.fly),
    far = b.far * (1 - (1 - q) ** 1.5) * min(1, (drawn(t) / (STEM + BODY)) * (b.first ? 1 : 2.2)),
    [p, i] = line(far),
    built = smooth(0.12, -0.02, front(t) - i / 400),
    a = built * b.free + 1.3 * t - far / 150,
    wide =
      b.across *
        mix(64, 34, built) *
        smooth(STEM + BODY + 30, STEM + BODY - 330, far) *
        smooth(-30, 330, far) +
      (b.first ? 0 : 46 * b.across * b.loose * smooth(0, 90, far) * smooth(430, 270, far)),
    r = wide + built * 0.075 * LONG * b.loose * sin(PI * clamp(i / 400) ** 0.7),
    f = FR[i],
    tip = TIPS[b.leaf],
    c = 1 - soft(clamp(far / 260));
  return [
    p[0] +
      (f.back[0] * cos(a) + f.beside[0] * sin(a)) * r +
      5 * b.loose * cos(3 * a) +
      c * (tip[0] - TREETOP[0]),
    p[1] +
      (f.back[1] * cos(a) + f.beside[1] * sin(a)) * r +
      5 * b.loose * sin(2.3 * a) +
      c * (tip[1] - TREETOP[1]),
  ];
}
const TIPS = [];
const spline = (list, t) => {
  let i = 0;
  while (i < list.length - 2 && list[i + 1][0] < t) i++;
  const f = clamp((t - list[i][0]) / (list[i + 1][0] - list[i][0])),
    p = list[max(0, i - 1)],
    q = list[i],
    r = list[i + 1],
    s = list[min(list.length - 1, i + 2)];
  return [1, 2].map(
    (k) =>
      q[k] +
      0.5 *
        f *
        (r[k] - p[k] + f * (2 * p[k] - 5 * q[k] + 4 * r[k] - s[k] + f * (3 * (q[k] - r[k]) + s[k] - p[k]))),
  );
};
const sit = ([x, y], c, s = 1, k = 1) => {
  const at = (x0, y0, x1, y1, r0, r1) =>
    stroke(x + x0 * s * k, y + y0 * k, x + x1 * s * k, y + y1 * k, r0 * k, r1 * k, c, 1);
  at(-1.2, -1.2, 1.2, -2.6, 1.5, 1.4);
  at(1.7, -3.9, 1.8, -4, 1.05, 1);
  at(-1.4, -1.2, -4.6, 0.9, 0.8, 0.35);
  at(2.4, -3.9, 3.5, -3.7, 0.4, 0.1);
};
// Before it leaves, a bird is in the tree: a few sit there from the start and stir their wings now and then,
// all others bud on their twig.
const FEW = 34,
  BUD = 0.7;
function wait(b) {
  const tip = TIPS[b.leaf],
    s = b.leaf % 3 ? 1 : -1;
  if (!b.early) {
    const k = smooth(max(GO, b.join - BUD), b.join, now);
    if (k > 0) sit([tip[0] + 7 * b.across, tip[1] + 5 * b.tint * 8], INKY, s, 0.15 + 0.85 * k);
    return;
  }
  const up = smooth(0.93, 1, sin(now * 1.9 + b.leaf * 2.4));
  if (up > 0)
    bird(tip[0], tip[1] - 2 - 3 * up, -PI / 2 + 0.3 * s, 4.6, INKY, 1, 0, 0.8 * sin(now * 22 + b.leaf));
  else sit(tip, INKY, s);
}
function fly(b) {
  if (now < b.join) {
    wait(b);
    return;
  }
  const end = HIT + (b.body * BODY) / SPEED + (0.1 * b.dx) / 26;
  let x,
    y,
    way,
    size = b.size,
    lit = b.stray ?? 0.1,
    show = 1,
    flap = 0.2 + 0.62 * sin(now * b.beat + b.flap);
  if (now > end) {
    const u = now - end,
      [side, up, drag, turn] = b.kick,
      far = (1 - exp(-u * drag)) / drag,
      spot = (u) => {
        const far = (1 - exp(-u * drag)) / drag;
        return [
          HITX + side * 130 + side * 760 * far + side * 95 * u + 30 * sin(u * 1.3 + turn) * min(1, u),
          SHORE -
            14 -
            up * 1500 * far * (1 - 0.35 * abs(side)) +
            150 * up * (1 - exp(-u * 0.9)) -
            14 * u * u * up,
        ];
      };
    [x, y] = spot(u);
    if (b.perch) {
      const e = b.perch,
        k = smooth(e.t - 4.4, e.t, now),
        p = TIPS[e.i],
        a = [mix(x, 420 + 160 * side, 0.6), mix(y, 900, 0.6)];
      const q = 1 - k;
      x = q * q * x + 2 * q * k * a[0] + k * k * p[0];
      y = q * q * y + 2 * q * k * a[1] + k * k * (p[1] - 1.5);
      if (now >= e.t) {
        sit(p, INKY);
        return;
      }
      way = atan2(p[1] - y, p[0] - x) * k + (1 - k) * -1.2;
      size *= mix(1, 0.75, k);
    } else {
      const [x1, y1] = spot(u + 0.05);
      way = atan2(y1 - y, x1 - x);
      show = 1 - smooth(4.5, 8.5, u + b.luck);
      size *= mix(1.1, 0.55, smooth(0, 7, u));
    }
    lit = 0.5 * exp(-u * 1.2) * (0.5 + b.tint * 2 + 0.5);
    if (show <= 0) return;
  } else {
    const e = soft(clamp((now - b.arrive) / 1.5 + 1)),
      here = now >= b.arrive;
    let p, n, along;
    if (e > 0) {
      [p, n, along] = b.spot();
      if (n) {
        if (n[2] < -0.05 && here) return;
        const day_ = clamp(0.4 + 0.62 * (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2])),
          rim = (1 - abs(n[2])) ** 2.2;
        show =
          clamp((b.keep * (mix(1, 0.34, day_ ** 1.3) + 0.75 * rim) - b.luck) / 0.05) *
          smooth(-0.05, 0.03, n[2]);
        const run =
          0.55 * exp(-(((abs(b.body - 0.22) - 0.36 * (now - EYE)) / 0.1) ** 2)) * (now > EYE ? 1 : 0);
        lit = clamp(
          day_ * 0.95 +
            b.tint -
            0.25 * rim -
            0.16 * smooth(FULL - 1, FULL + 2, now) * (1 - smooth(EYE, EYE + 1.4, now)) +
            run,
        );
        if (show <= 0 && here) return;
      }
      const sway = sin(now * 1.7 + b.flap) * 1.6;
      p = [p[0] + b.dx + sway, p[1] + b.dy + sway * 0.6, p[2]];
      size *= mix(0.9, 1.15, clamp(p[2] / 200 + 0.4));
    }
    if (here) {
      [x, y] = p;
      way = atan2(-along[1], -along[0]) + b.turn;
    }
    // At the end of its way a bird swings out, so the growing edge is always an opening bud, and folds in.
    else {
      const spot = (t) => {
          const q = wind(b, t);
          if (!p) return q;
          const e = soft(clamp((t - b.arrive) / 1.5 + 1)),
            out = 62 * sin(PI * e ** 0.8) * (0.4 + b.loose);
          return [
            mix(q[0], p[0], e) + (n ? n[0] : 0.3) * out - along[0] * out * 0.7,
            mix(q[1], p[1], e) + (n ? n[1] : 0) * out - along[1] * out * 0.7,
          ];
        },
        [x1, y1] = spot(now + 0.05);
      [x, y] = spot(now);
      const own = atan2(y1 - y, x1 - x),
        to = along ? atan2(-along[1], -along[0]) : own;
      way = own + atan2(sin(to - own), cos(to - own)) * smooth(0.7, 1, e) + b.turn * 0.6;
      lit = mix(0.08 + 0.35 * (0.5 + 0.5 * sin(way * 2 + 0.6)) * (0.5 + b.tint), lit, smooth(0.6, 1, e));
      show = mix(1, show, smooth(0.7, 1, e));
      size *= 0.9 * mix(0.7, 1, smooth(0, 0.5, now - b.join));
    }
    lit += 0.75 * exp(-(((x - GP[0]) ** 2 + (y - GP[1]) ** 2) / (now < EYE ? 5200 : 900)));
  }
  if (y < SHORE - 5 && y > -30 && x > -30 && x < 1110)
    bird(x, y, way, size, lerp(colour(clamp(lit)), INKY, 0.7 * night), 0.94 * show, b.bank, flap);
}
// Some of them come back to the tree.
{
  const back = random(5);
  let k = 0;
  for (const b of flock)
    if (k < 330 && back() < 0.013) {
      b.perch = { i: k, t: HIT + 6.8 + 4.4 * (k / 330) ** 0.7 };
      if (k < FEW) {
        b.early = true;
        b.leaf = k;
        b.join = GO + 0.35 + 2.6 * back();
      }
      k++;
    }
}
// ---- The golden one.
// It sits on its twig (HOME), draws the line, keeps to the growing edge as if it shows the others where,
// flies once around the finished whale, and lands.
const ROUND = [
    [FULL, 0, 0],
    [32.2, 860, 540],
    [33.4, 850, 1000],
    [34.6, 560, 1330],
    [35.7, 190, 900],
    [EYE, 0, 0],
  ],
  BACK = [
    [HIT + 0.4, 0, 1470],
    [HIT + 1.5, 690, 1120],
    [HIT + 3.1, 720, 800],
    [HIT + 4.9, 560, 660],
    [HIT + 6.8, 360, 830],
    [HIT + 8.6, 262, 1130],
    [HIT + 9.8, 240.9, 1377.1],
  ];
let GP = [0, 0];
const HOME = [240.9, 1377.1],
  lead = (t) => {
    const [q] = line(min(drawn(t), STEM + BODY - 1)),
      rest = 1 - soft(clamp(drawn(t) / 220)),
      p = [q[0] + (HOME[0] - TREETOP[0]) * rest, q[1] + (HOME[1] - TREETOP[1]) * rest],
      f = FR[Math.round(clamp(front(t)) * 400)],
      a = 1.25 * t - 5.2,
      edge = [f.p[0] + 165 * cos(a), f.p[1] - 70 + 80 * sin(a)],
      k = soft(clamp((t - DRAWN + 0.4) / 2.4));
    return [mix(p[0], edge[0], k), mix(p[1], edge[1], k)];
  };
const goldAt = (t) => {
  if (t > HIT + 0.4) {
    BACK[0][1] = HITX;
    return spline(BACK, t);
  }
  if (t >= EYE) return at(0.222, PI - 1.36).p;
  if (t <= FULL) return lead(t);
  const s = lead(FULL),
    e = at(0.222, PI - 1.36).p;
  ROUND[0] = [FULL, s[0], s[1]];
  ROUND[5] = [EYE, e[0], e[1]];
  return spline(ROUND, t);
};
function golden() {
  const [x, y] = GP,
    [x1, y1] = goldAt(now + 0.05),
    home = now >= HIT + 9.8 || now < 0.3,
    on = now >= EYE && now < HIT + 0.4,
    size = on ? 9 : mix(9, 24, smooth(GO, 4, now)) - 9 * smooth(DRAWN, 9, now);
  if (y > SHORE - 5 || y < -30) return;
  const beam = (0.42 + (now > EYE ? 0.9 * exp(-(now - EYE) * 0.9) : 0)) * (on ? 0.8 : 1),
    r = (on ? 15 : mix(13, 27, smooth(GO, 4, now))) + 26 * (now > EYE && on ? exp(-(now - EYE) * 0.8) : 0);
  for (let j = max(0, floor(toY(y - 3 * r))); j <= min(H - 1, toY(y + 3 * r)); j++)
    for (let i = max(0, floor(toX(x - 3 * r))); i <= min(W - 1, toX(x + 3 * r)); i++) {
      const g = beam * exp(-((fromX(i) - x) ** 2 + (fromY(j) - y) ** 2) / (r * r)),
        o = (j * W + i) * 3;
      pic[o] += g;
      pic[o + 1] += g * 0.66;
      pic[o + 2] += g * 0.25;
    }
  const GOLD = [1.15, 0.8, 0.34];
  if (home) {
    sit([x, y], GOLD);
    return;
  }
  bird(
    x,
    y,
    atan2(y1 - y, x1 - x),
    size,
    GOLD,
    1,
    0.1 * sin(now),
    0.15 + 0.6 * sin(now * (on ? 2 : 8.5)) * smooth(-0.4, 0.5, sin(now * 1.1) + 0.5),
  );
}
const LAKE = lin("#22305e"),
  DUSK = [0.64, 0.68, 0.24]; // how much light the sky still misses before the golden bird has risen
// ---- The land: sky, hills, the shore with one tree, and somebody small who looks up.
const WIDER = 70,
  STARS = Array.from({ length: 260 }, () => [
    lot() * 1080,
    lot() ** 1.3 * 1250,
    0.6 + 1.1 * lot() ** 4,
    lot(),
    lot() * TAU,
  ]);
function make() {
  const w = W + ceil(WIDER * S) + 2;
  day = new Float32Array(w * H * 3);
  dark = new Float32Array(w * H * 3);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 3;
      day.set(sky((i + 0.5) / S, (j + 0.5) / S, false), o);
      dark.set(sky((i + 0.5) / S, (j + 0.5) / S, true), o);
    }
  hills = new Float32Array(W * H * 4);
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
        const p = (j * W + i) * 4,
          q = a * clamp(j - top * S + 1) * mix(1, 0.62, clamp((j / S - top) / high));
        for (let k = 0; k < 3; k++) hills[p + k] = mix(hills[p + k], c[k] * 1, q);
        hills[p + 3] = 1 - (1 - hills[p + 3]) * (1 - q);
      }
    }
  }
}
function land(rnd, bare) {
  const w = W + ceil(WIDER * S) + 2,
    move = (WIDER * S * now) / END,
    sun = [SUN[0], mix(1398, 1475, smooth(0, HIT - 2, now)) + 85 * smooth(HIT - 3, HIT + 8, now)],
    n = night;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const o = (j * W + i) * 3,
        SK = MIR ? zoom * 1.5 : 1,
        u = (MIR ? 300 + (fromX(i) - left) * 0.7 : fromX(i)) * S - 0.5 + move,
        v = clamp((SHORE - (SHORE - fromY(j)) * SK) * S - 0.5, 0, H - 1.001),
        i0 = floor(u),
        j0 = floor(v),
        f = u - i0,
        g = v - j0,
        a = (j0 * w + i0) * 3,
        b = a + (g > 1e-6 ? w * 3 : 0),
        of = (from, k) => mix(mix(from[a + k], from[a + 3 + k], f), mix(from[b + k], from[b + 3 + k], f), g);
      for (let k = 0; k < 3; k++) {
        const d = of(day, k);
        pic[o + k] = n > 0 ? d + (of(dark, k) - d) * n : d;
      }
    }
  if (n > 0)
    for (const [x, y, r, b, p] of STARS) {
      const a = n * n * (0.25 + 0.75 * b) * (0.7 + 0.3 * sin(now * 2.2 + p)) * smooth(1300, 500, y);
      stroke(x, y, x + 0.01, y, r, r, [1, 0.93, 0.85], a);
    }
  if (!bare && !MIR)
    for (let j = floor(toY(sun[1] - 50)); j < min(H, toY(min(SHORE + 2, sun[1] + 50))); j++)
      for (let i = floor(toX(sun[0] - 50)); i < min(W, toX(sun[0] + 50)); i++) {
        const a = smooth(47, 45, hypot(fromX(i) - sun[0], fromY(j) - sun[1])),
          o = (j * W + i) * 3;
        if (a > 0)
          for (let k = 0; k < 3; k++)
            pic[o + k] = mix(
              pic[o + k],
              [1.25, mix(1.05, 0.62, smooth(20, 60, now)), mix(0.74, 0.3, smooth(20, 60, now))][k],
              a,
            );
      }
  {
    const k = smooth(5.5, 0.4, now);
    if (k > 0) for (let i = 0; i < pic.length; i++) pic[i] *= 1 - k * DUSK[i % 3];
  }
  if (!bare) {
    const shade = [mix(1, 0.16, n), mix(1, 0.17, n), mix(1, 0.3, n)];
    for (let j = max(0, floor(toY(1300))); j < min(H, toY(SHORE)); j++)
      for (let i = 0; i < W; i++) {
        const u = clamp(fromX(i) * S - 0.5, 0, W - 1.001),
          v = fromY(j) * S - 0.5,
          i0 = floor(u),
          j0 = floor(v),
          f = u - i0,
          g = v - j0,
          p = (j0 * W + i0) * 4,
          q = p + W * 4,
          o = (j * W + i) * 3,
          of = (k) => mix(mix(hills[p + k], hills[p + 4 + k], f), mix(hills[q + k], hills[q + 4 + k], f), g),
          a = of(3);
        if (a) for (let k = 0; k < 3; k++) pic[o + k] = pic[o + k] * (1 - a) + of(k) * shade[k];
      }
  }
  const NIGHT = lerp(lin("#1b1733"), lin("#070818"), n);
  TIPS.length = 0;
  const grow = (x, y, way, long, wide, n) => {
    const x1 = x + cos(way) * long,
      y1 = y + sin(way) * long;
    if (!bare) stroke(x, y, x1, y1, wide, wide * 0.72, NIGHT, 1);
    if (!n) TIPS.push([x1, y1]);
    else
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
  if (!bare)
    for (let i = 0; i < W; i++) {
      const x = fromX(i),
        edge = toY(SHORE - 3 - 13 * smooth(470, 60, x) - 3 * fbm(x / 30, 4) * smooth(520, 420, x));
      for (let j = floor(edge); j < toY(SHORE + 5); j++) {
        const o = (j * W + i) * 3,
          q = clamp(j - edge + 1) * smooth(560, 470, x);
        for (let k = 0; k < 3; k++) pic[o + k] = mix(pic[o + k], NIGHT[k], q);
      }
    }
  if (!bare) {
    const [x, y] = [398, SHORE - 8];
    stroke(x - 3, y + 3, x - 1.5, y - 14, 1.9, 2.4, NIGHT, 1);
    stroke(x + 3.5, y + 3, x + 1.5, y - 14, 1.9, 2.4, NIGHT, 1);
    stroke(x, y - 13, x, y - 27, 4.8, 3.9, NIGHT, 1);
    stroke(x - 3.5, y - 26, x - 6, y - 14, 1.5, 1.2, NIGHT, 1);
    stroke(x + 3.5, y - 26, x + 6, y - 14, 1.5, 1.2, NIGHT, 1);
    stroke(x, y - 26, x - 0.6, y - 32, 2.2, 1.9, NIGHT, 1);
    stroke(x - 0.8, y - 34, x - 0.8, y - 34.4, 3.9, 3.9, NIGHT, 1);
  }
  TIPS.sort((a, b) => ((a[0] * 7919) % 13) - ((b[0] * 7919) % 13));
  while (TIPS.length < 330) TIPS.push([TIPS[TIPS.length - 250][0] + 4, TIPS[TIPS.length - 250][1] + 5]);
}
function shot(t, w, h) {
  now = t;
  look(t);
  night = smooth(HIT - 3, HIT + 9.5, now);
  if (!pic) {
    W = w;
    H = h;
    S = W / 1080;
    pic = new Float32Array(W * H * 3);
    make();
  }
  pose();
  GP = goldAt(now);
  if (COVER) {
    [zoom, left, top] = [1, 0, 0];
    land(random(9), true);
    for (const b of flock) fly(b);
    golden();
    MIR = Float32Array.from(pic);
    [zoom, left, top] = NEAR;
    pic.fill(0);
    land(random(9));
    GP = HOME;
    {
      const n = now;
      now = 0.2;
      golden();
      now = n;
    }
  } else {
    land(random(9));
    for (const b of flock) fly(b);
    golden();
  }
  // ---- The lake gives it all back.
  const above = Float32Array.from(pic),
    get = (x, y, k) => {
      x = clamp(toX(x) - 0.5, 0, W - 1.001);
      y = clamp(toY(y) - 0.5, 0, H - 1.001);
      const i = floor(x),
        j = floor(y),
        p = x - i,
        q = y - j,
        o = (j * W + i) * 3 + k;
      return mix(mix(above[o], above[o + 3], p), mix(above[o + W * 3], above[o + W * 3 + 3], p), q);
    };
  const shore = toY(SHORE),
    [DS, DX, DY] = DREAM,
    dream = (x, y, k) => {
      x = clamp(x * S - 0.5, 0, W - 1.001);
      y = clamp(y * S - 0.5, 0, H - 1.001);
      const i = floor(x),
        j = floor(y),
        p = x - i,
        q = y - j,
        o = (j * W + i) * 3 + k;
      return mix(mix(MIR[o], MIR[o + 3], p), mix(MIR[o + W * 3], MIR[o + W * 3 + 3], p), q);
    };
  const deep = min(2.55, (SHORE - top - 40) / (fromY(H) - SHORE)); // close by, the lake shows no more sky than the picture holds
  for (let j = ceil(toY(SHORE + 2 / zoom)); j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = fromX(i),
        y = fromY(j),
        d = y - SHORE,
        near = d / (1920 - SHORE),
        wave = fbm(x / (60 + 260 * near), d / (3 + 17 * near) - now * 0.55, 3 + now * 0.35, 4),
        wave2 = noise(x / (18 + 90 * near), d / (1.6 + 7 * near) - now * 0.9, 8 + now * 0.8),
        o = (j * W + i) * 3,
        ring = hypot(x - HITX, d * 3.4),
        age = now - HIT - 0.2,
        hit =
          age > 0
            ? smooth(age * 300, age * 300 - 260, ring) *
              exp(-age * 0.42) *
              sin(ring / 17 - age * 13) *
              smooth(0, 0.6, age)
            : 0,
        sx = x + (wave * 16 + wave2 * 5) * (0.25 + near * 1.5) + hit * 16,
        sy = SHORE - d * deep + (wave * 46 + wave2 * 14) * (0.15 + near) + hit * 55,
        dim = 0.86 - 0.36 * near;
      for (let k = 0; k < 3; k++) {
        let v = 0;
        const bank_ = MIR
          ? 0.8 *
            smooth(34, 2, (j - shore) / S + 9 * noise(i / S / 70, (j - shore) / S / 5, 4)) *
            smooth(1080, 880, i / S)
          : 0;
        const path =
          exp(-(((x - SUN[0] - wave * 40 * near) / (26 + 90 * near)) ** 2)) *
          smooth(0.02, 0.3, wave2 * 0.6 + wave) *
          smooth(0.62, 0.3, near) *
          0.55 *
          (1 - night);
        if (MIR) {
          const dd = (j - shore) / S,
            px = (i + 0.5) / S,
            calm = 0.35,
            r = dd / (1920 - shore / S),
            w1 = fbm(px / (90 + 260 * r), dd / (4 + 16 * r), 3, 4),
            w2 = noise(px / (26 + 80 * r), dd / (2.4 + 6 * r), 8);
          for (let n = -1; n <= 1; n++)
            v +=
              dream(
                (px - DX) * DS + (w1 * 30 + w2 * 9) * calm * (0.4 + r),
                clamp(
                  SHORE - (dd - DY) * DS + (w1 * 40 + w2 * 12) * calm * (0.3 + r) + n * 1.2 * DS,
                  0,
                  SHORE - 1,
                ),
                k,
              ) / 3;
        } else
          for (let n = -3; n <= 3; n++) v += get(sx, clamp(sy + n * (1.5 + 7 * near), 0, SHORE - 1), k) / 7;
        pic[o + k] =
          mix(mix(v * dim, [0.02, 0.012, 0.04][k], bank_), LAKE[k] * mix(1, 0.22, night), 0.1 + 0.34 * near) +
          0.1 * max(0, hit) * [1, 0.75, 0.6][k] * (1 - 0.7 * night) +
          0.05 * smooth(0.25, 0.6, wave) * [1, 0.7, 0.5][k] * (1 - near * 0.6) * (1 - 0.85 * night) +
          (MIR ? 0 : path) * [1, 0.72, 0.36][k];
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
await run(import.meta.url, { seconds: END, still: COVER ? 36.9 : 39, shot });
