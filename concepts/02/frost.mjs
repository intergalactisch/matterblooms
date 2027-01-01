// One crystal of ice on a winter window grows into a summer garden; its largest flower waits for a heart.
// node frost.mjs <out.png | out.mp4> [wide] [fine: not used] [second]
import { TAU, mix, clamp, smooth, lin, ramp, random, noise, fbm, hypot, run, blur } from "../../lib/draw.mjs";
const { sin, cos, exp, sqrt, abs, PI, max, min, floor, ceil, atan2 } = Math,
  rnd = random(12),
  SECONDS = 10,
  SEED = [548, 1330],
  HEART = [540, 640, 62],
  SUN_AT = 7.3,
  CELL = 3,
  GW = 360,
  GH = 640,
  own = new Int32Array(GW * GH),
  lines = [];
// ---- The garden grows step by step; a tip stops where other ice already stands, as real frost does.
const FLOWERS = [
  [HEART[0], HEART[1], 262, 12, 62, 0.1],
  [232, 912, 142, 8, 22, 0.35],
  [856, 940, 158, 6, 24, 0.1],
  [214, 338, 150, 6, 24, 0.5],
  [872, 300, 136, 9, 20, 0.2],
  [560, 176, 104, 6, 16, 0.3],
  [118, 1236, 92, 6, 14, 0],
  [972, 1290, 98, 8, 15, 0.4],
];
let ids = 1;
const cell = (x, y) => {
  const i = floor(x / CELL),
    j = floor(y / CELL);
  return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i;
};
function grow() {
  // The flowers keep their place free.
  FLOWERS.forEach(([x, y, r], n) => {
    for (let j = -r; j <= r; j += CELL)
      for (let i = -r; i <= r; i += CELL) {
        const c = cell(x + i, y + j);
        if (c >= 0 && hypot(i, j) < r * 0.97) own[c] = -1 - n;
      }
  });
  const queue = [],
    add = (b) => {
      b.id = ids++;
      b.s = 0;
      b.next = b.first ?? 6;
      b.side = rnd() < 0.5 ? 1 : -1;
      queue.push(b);
      return b;
    };
  // A frond: how long, how wide its side leaves reach, how it curls.
  const frond = (x, y, a, long, curl, at, more = {}) =>
    add({ x, y, a, long, curl, at, level: 0, speed: 330, w: 4.6, reach: 0.34, parent: 0, ...more });
  const stem = (pts, at, flower, speed) => {
    // A stem is led along a line to its flower, and sends out fronds on its way.
    let t = at,
      n = 0,
      since = 0;
    const id = ids++;
    for (let k = 0; k < 220; k++) {
      const [p, q] = [k / 220, (k + 1) / 220].map((u) => {
        const v = 1 - u;
        return [0, 1].map(
          (c) =>
            v ** 3 * pts[0][c] + 3 * v * v * u * pts[1][c] + 3 * v * u * u * pts[2][c] + u ** 3 * pts[3][c],
        );
      });
      const d = hypot(q[0] - p[0], q[1] - p[1]);
      lines.push([...p, ...q, mix(7.5, 2.6, (k / 220) ** 1.5), mix(7.5, 2.6, (k / 220) ** 1.5), t, 1]);
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const c = cell(q[0] + i * 3, q[1] + j * 3);
          if (c >= 0 && own[c] >= 0) own[c] = id;
        }
      t += d / speed;
      since += d;
      if (since > 52 && k > 6 && k < 205 && (own[cell(q[0], q[1])] ?? 0) >= 0) {
        since = 0;
        n++;
        const way = atan2(q[1] - p[1], q[0] - p[0]),
          s = n % 2 ? 1 : -1;
        frond(
          q[0],
          q[1],
          way + s * mix(0.75, 1.15, rnd()),
          mix(120, 290, rnd()),
          s * mix(-0.9, 1.6, rnd()),
          t,
          { parent: id, w: 3.6, speed: 300 },
        );
      }
    }
    if (flower !== null) bloom(flower, t - 0.1);
  };
  const bloom = (n, at) => {
    const [x, y, r, petals, hole, turn] = FLOWERS[n];
    const rings =
      n === 0
        ? [
            [1, 0, 0.0],
            [0.72, 0.5, 0.35],
          ]
        : [[1, 0, 0]];
    for (const [size, half, late] of rings)
      for (let p = 0; p < petals; p++) {
        const a = turn + ((p + half) / petals) * TAU,
          R = r * size * (0.94 + 0.08 * rnd()),
          wide = ((R * PI) / petals) * (n === 0 ? 1.2 : 0.8),
          c = cos(a),
          s = sin(a),
          bend = (rnd() - 0.5) * 0.14,
          put = (u, v) => {
            const q = hole + u * (R - hole),
              b = a + bend * u * u;
            return [x + cos(b) * q - sin(b) * v, y + sin(b) * q + cos(b) * v];
          },
          edge = (u) => wide * sin(PI * clamp(u) ** (n % 3 === 1 ? 1.05 : 1.45)) ** (n % 3 === 1 ? 1 : 0.8),
          t0 = at + late + 0.05 * rnd() + 0.012 * p,
          time = n === 0 ? 1.15 : 0.75,
          when = (u) => t0 + time * u ** 1.3;
        const level = half ? 0.9 : 0.72;
        for (let k = 0; k < 40; k++) {
          const u = k / 40,
            v = (k + 1) / 40;
          lines.push([...put(u, 0), ...put(v, 0), mix(3, 1.1, u), mix(3, 1.1, v), when(u), level]);
          for (const q of [1, -1])
            lines.push([
              ...put(u, q * edge(u)),
              ...put(v, q * edge(v)),
              2.1,
              2.1,
              when(u) + 0.1,
              level * 1.1,
            ]);
        }
        // Veins from the middle of the petal to its rim, each with finer ones.
        const many = Math.round(R / 5.2);
        for (let k = 1; k < many; k++)
          for (const q of [1, -1]) {
            const u = k / many,
              far = edge(min(1, u + 0.16));
            let last = put(u, 0);
            for (let m = 1; m <= 7; m++) {
              const f = m / 7,
                here = put(min(1, u + 0.2 * f ** 1.2 * (1 - 0.45 * u)), q * far * f * 0.97);
              lines.push([
                ...last,
                ...here,
                mix(1.5, 0.8, f),
                mix(1.5, 0.7, f),
                when(u) + 0.13 * f,
                level * mix(0.9, 0.55, f),
              ]);
              if (m % 2 && R > 90) {
                const z = put(min(1, u + 0.2 * f + 0.05), q * far * f * 0.97 + q * 1.5);
                lines.push([...here, ...z, 0.8, 0.5, when(u) + 0.16 * f, level * 0.45]);
              }
              last = here;
            }
          }
      }
    // Little beads around the heart.
    const beads = n === 0 ? 40 : 14;
    for (let k = 0; k < beads * 2; k++) {
      const a = (k / beads) * TAU + (k >= beads ? 0.5 / beads : 0),
        q = hole * (k >= beads ? 1.22 : 0.98);
      const X = x + cos(a) * q,
        Y = y + sin(a) * q;
      lines.push([
        X,
        Y,
        X + 0.3,
        Y,
        n === 0 ? 3.4 : 2.4,
        n === 0 ? 3.4 : 2.4,
        at + 0.3 + (0.5 * k) / beads,
        1,
      ]);
    }
    if (n > 0) {
      // The small ones have a heart of their own: a snow crystal.
      for (let k = 0; k < 6; k++) {
        const a = turn + 0.52 + (k / 6) * TAU;
        lines.push([x, y, x + cos(a) * hole * 0.8, y + sin(a) * hole * 0.8, 2.6, 1.2, at + 0.2, 1]);
      }
    }
  };
  // The seed: a crystal with six arms.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + PI / 6,
      c = cos(a),
      s = sin(a),
      L = 104;
    lines.push([...SEED, SEED[0] + c * L, SEED[1] + s * L, 6, 2, -5, 1.1]);
    for (const [q, l] of [
      [0.24, 32],
      [0.42, 45],
      [0.6, 33],
      [0.78, 20],
    ])
      for (const d of [1, -1]) {
        const b = a + (d * PI) / 3,
          X = SEED[0] + c * L * q,
          Y = SEED[1] + s * L * q;
        lines.push([X, Y, X + cos(b) * l, Y + sin(b) * l, 3.6, 1.4, -5, 1]);
      }
    for (let m = 0; m < 6; m++) {
      const b = a + PI / 3;
      lines.push([
        SEED[0] + c * 20,
        SEED[1] + s * 20,
        SEED[0] + cos(b) * 20,
        SEED[1] + sin(b) * 20,
        2.2,
        2.2,
        -5,
        0.5,
      ]);
    }
  }
  const [x, y] = SEED;
  stem(
    [
      [x, y - 70],
      [430, 1180],
      [650, 960],
      [HEART[0], HEART[1] + 72],
    ],
    0.15,
    0,
    400,
  );
  stem(
    [
      [x - 60, y - 40],
      [420, 1240],
      [250, 1210],
      [233, 940],
    ],
    0.4,
    1,
    310,
  );
  stem(
    [
      [x + 60, y - 40],
      [700, 1230],
      [880, 1260],
      [857, 970],
    ],
    0.55,
    2,
    310,
  );
  stem(
    [
      [x - 72, y + 10],
      [380, 1400],
      [210, 1400],
      [132, 1246],
    ],
    0.7,
    6,
    300,
  );
  stem(
    [
      [x + 72, y + 10],
      [720, 1420],
      [900, 1460],
      [958, 1302],
    ],
    0.8,
    7,
    300,
  );
  stem(
    [
      [342, 1211],
      [90, 1130],
      [10, 640],
      [207, 366],
    ],
    0.9,
    3,
    350,
  );
  stem(
    [
      [776, 1232],
      [1060, 1120],
      [1080, 580],
      [877, 324],
    ],
    1.1,
    4,
    350,
  );
  stem(
    [
      [110, 613],
      [290, 560],
      [300, 330],
      [544, 188],
    ],
    2.7,
    5,
    380,
  );
  for (let k = 0; k < 17; k++) {
    const a = mix(-0.12, PI + 0.12, k / 16);
    frond(
      x + cos(a) * 84,
      y + sin(a) * 84,
      a + (rnd() - 0.5) * 0.3,
      mix(340, 720, rnd()),
      (rnd() - 0.5) * 2.4,
      0.35 + 0.9 * rnd(),
      { speed: 260 },
    );
  }
  // Time runs; every tip takes its step.
  const DT = 1 / 90;
  for (let now = 0; now < 7.2; now += DT) {
    // Frost that starts late from the rims, to fill what the garden leaves open.
    if (now > 3.4 && now < 5.2 && rnd() < 0.42) {
      const side = rnd() * 4,
        q = rnd();
      const p =
        side < 1
          ? [0, q * 1920, 0]
          : side < 2
            ? [1080, q * 1920, PI]
            : side < 3
              ? [q * 1080, 1920, -PI / 2]
              : [q * 1080, 0, PI / 2];
      frond(...p.slice(0, 2), p[2] + (rnd() - 0.5) * 1.2, mix(160, 420, rnd()), (rnd() - 0.5) * 2.6, now, {
        w: 3,
        speed: 340,
      });
    }
    for (let i = queue.length - 1; i >= 0; i--) {
      const b = queue[i];
      if (b.at > now) continue;
      if (b.done) {
        queue[i] = queue.at(-1);
        queue.pop();
        continue;
      }
      let left = b.speed * DT * (1 - 0.55 * (b.s / b.long) ** 2);
      b.left = (b.left ?? 0) + left;
      while (b.left > 3.2 && !b.done) {
        b.left -= 3.2;
        const u = b.s / b.long;
        b.a += ((b.curl * (0.35 + 2.2 * u ** 2.2)) / b.long) * 3.2 + (rnd() - 0.5) * 0.02;
        const nx = b.x + cos(b.a) * 3.2,
          ny = b.y + sin(b.a) * 3.2,
          c = cell(nx, ny),
          w = b.w * mix(1, 0.3, u),
          w2 = b.w * mix(1, 0.3, min(1, u + 3.2 / b.long));
        if (c < 0) {
          b.done = nx < -20 || ny < -20 || nx > 1100 || ny > 1940;
        } else if (own[c] && own[c] !== b.id && own[c] !== b.parent) {
          b.done = true;
          continue;
        } else if (own[c] !== b.parent || b.s > 8) own[c] = b.id;
        lines.push([b.x, b.y, nx, ny, w, w2, now, [1, 0.86, 0.62][b.level]]);
        b.x = nx;
        b.y = ny;
        b.s += 3.2;
        if (b.s >= b.long) b.done = true;
        if (b.level < 2 && b.s > b.next) {
          b.next += b.level ? 7.4 : 12.5;
          const v = b.s / b.long,
            shape = sin(PI * clamp(0.1 + 0.9 * v) ** 0.72) ** 0.9,
            len = b.level ? b.long * 0.3 * (1 - v) + 5 : b.long * b.reach * shape + 6;
          for (const s of [1, -1])
            add({
              x: b.x,
              y: b.y,
              a: b.a + s * (b.level ? 0.95 : 1.02),
              long: len,
              curl: -s * (b.level ? 0.3 : 0.75) + 0.3 * b.curl,
              at: now + 0.02,
              level: b.level + 1,
              speed: b.speed * (b.level ? 0.5 : 0.62),
              w: b.level ? 1.15 : 2,
              parent: b.id,
              first: 5,
            });
        }
      }
    }
  }
}
// ---- What stands behind the glass: a winter night that becomes morning.
const NIGHT = ramp("#050d1c", "#08182d", "#0d2740", "#143a54", "#1b4a62", "#122e44", "#081a2b"),
  DAWN = ramp("#0e2c48", "#17485f", "#2f6f78", "#8f8f78", "#d98d58", "#a24e4c", "#2b2744", "#14182e");
const morning = (t) => smooth(5.2, 8.6, t);
const sun = (t) => [HEART[0], mix(1120, HEART[1], smooth(5.4, SUN_AT + 0.5, t) ** 0.9)];
function sky(x, y, t, m, s) {
  const h = clamp(y / 1920 + 0.03 * sin(x / 300)),
    a = NIGHT(h),
    b = DAWN(clamp(h * 1.18)),
    d = hypot(x - s[0], y - s[1]),
    hill = smooth(1180, 1290, y + 50 * sin(x / 170 + 1) + 26 * sin(x / 71)),
    wood = smooth(1330, 1430, y + 40 * sin(x / 90 + 2) * sin(x / 41) + 50 * sin(x / 310)),
    g = m * (0.75 * exp(-d / 60) + 0.3 * exp(-d / 250)),
    disc = m * smooth(60, 44, d) * 1.7;
  const out = [0, 1, 2].map((k) => mix(a[k], b[k], m) * (1 - 0.38 * hill * (1 - 0.5 * m)) * (1 - 0.5 * wood));
  return [out[0] + g * 1.0 + disc, out[1] + g * 0.66 + disc * 0.86, out[2] + g * 0.26 + disc * 0.5];
}
// ---- Every line of ice goes into two maps: how thick, and since when.
let thick, since, W0;
function carve(W, H) {
  const S = W / 1080;
  W0 = W;
  grow();
  thick = new Float32Array(W * H);
  since = new Float32Array(W * H).fill(99);
  for (const [a, b, c, d, r0, r1, at, much] of lines) {
    const x0 = a * S,
      y0 = b * S,
      dx = (c - a) * S,
      dy = (d - b) * S,
      l2 = dx * dx + dy * dy || 1e-9,
      e = max(r0, r1) * S + 1.2;
    for (let j = max(0, floor(min(y0, y0 + dy) - e)); j <= min(H - 1, max(y0, y0 + dy) + e); j++)
      for (let i = max(0, floor(min(x0, x0 + dx) - e)); i <= min(W - 1, max(x0, x0 + dx) + e); i++) {
        const px = i + 0.5 - x0,
          py = j + 0.5 - y0,
          t = clamp((px * dx + py * dy) / l2),
          r = mix(r0, r1, t) * S,
          fat = max(r, 0.6),
          q = hypot(px - t * dx, py - t * dy) / fat;
        if (q > 1.5) continue;
        const o = j * W + i,
          v = much * smooth(1.5, 0.15, q) * min(1, r / 0.6);
        if (v > thick[o]) thick[o] = v;
        if (v > 0.04 && at < since[o]) since[o] = at;
      }
  }
}
function shot(t, W, H) {
  if (W0 !== W) carve(W, H);
  const S = W / 1080,
    pic = new Float32Array(W * H * 3),
    ice = new Float32Array(W * H),
    m = morning(t),
    s = sun(t),
    lit = smooth(SUN_AT, SUN_AT + 0.5, t),
    run_ = (t - SUN_AT - 0.1) * 900,
    warm = smooth(8.9, 10.6, t) * 250;
  for (let o = 0; o < ice.length; o++) {
    const a = t - since[o];
    if (a <= 0) continue;
    const x = (o % W) / S,
      y = floor(o / W) / S,
      d = hypot(x - HEART[0], y - HEART[1]) + 22 * noise(x / 26, y / 26);
    ice[o] = thick[o] * smooth(0, 0.3, a) * smooth(warm - 30, warm + 24, d);
  }
  // A thin breath of frost around every line.
  const soft = new Float32Array(W * H * 3);
  for (let o = 0; o < ice.length; o++) soft[o * 3] = ice[o];
  const mist = blur(soft, W, H, max(1, Math.round(5 * S))),
    far = blur(soft, W, H, max(2, Math.round(20 * S)));
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const o = j * W + i,
        x = (i + 0.5) / S,
        y = (j + 0.5) / S,
        v = ice[o],
        gx = (ice[j * W + min(W - 1, i + 1)] - ice[j * W + max(0, i - 1)]) / 2,
        gy = (ice[min(H - 1, j + 1) * W + i] - ice[max(0, j - 1) * W + i]) / 2,
        film = mist[o * 3],
        haze = far[o * 3],
        back = sky(x + gx * 190, y + gy * 190, t, m, s),
        dx = x - s[0],
        dy = y - s[1],
        d = hypot(dx, dy) || 1,
        // Light from behind runs through the ice, strongest near the sun and on the flanks that face it.
        face = clamp((-(gx * dx + gy * dy) / d) * 3.2, -0.6, 1),
        top = clamp((-gy * 0.85 - gx * 0.5) * 2.6, -0.5, 1),
        blaze =
          m *
          (0.16 + 0.85 * exp(-d / 190) + 0.5 * exp(-d / 560)) *
          (1 + 0.9 * lit * exp(-(((d - run_) / (d > run_ ? 90 : 420)) ** 2))),
        grain = noise(x / 3.1, y / 3.1, 4),
        cover = clamp(v * 0.84 + film * 0.5 + haze * 0.12, 0, 0.96),
        cold = (0.2 + 0.56 * v + 0.42 * top + 0.05 * grain) * (1 - 0.5 * m * smooth(900, 200, d)),
        // A glint that wanders over the first crystal.
        glint =
          exp(-(((x - SEED[0] + 0.6 * (y - SEED[1]) - 260 * sin(t * 2.3 - 0.9)) / 34) ** 2)) *
          smooth(150, 90, hypot(x - SEED[0], y - SEED[1])) *
          (1 - m) *
          v,
        gold = blaze * (0.1 + 0.82 * v + 0.55 * face + 0.06 * grain);
      let r = mix(back[0], back[0] * 0.35 + cold * 0.55 + glint * 0.7 + gold * 1.12, cover),
        g = mix(back[1], back[1] * 0.35 + cold * 0.79 + glint * 0.8 + gold * 0.66, cover),
        b = mix(back[2], back[2] * 0.35 + cold * 1.0 + glint * 0.8 + gold * 0.25, cover);
      // Single crystals catch the light and lose it.
      const cx = floor(x / 7),
        cy = floor(y / 7),
        q = noise(cx * 7.13 + 0.5, cy * 5.31 + 0.5, 11);
      if (q > 0.72 && v > 0.3) {
        const tw =
          max(0, sin(t * (1.3 + q * 2) + cx * 3.1 + cy * 1.7)) ** 14 *
          smooth(4, 1, hypot(x - cx * 7 - 3.5, y - cy * 7 - 3.5));
        r += tw * mix(0.8, 1.3, m);
        g += tw * mix(0.95, 1.05, m);
        b += tw * mix(1.15, 0.7, m);
      }
      pic[o * 3] = max(0, r);
      pic[o * 3 + 1] = max(0, g);
      pic[o * 3 + 2] = max(0, b);
    }
  const bright = pic.map((v) => max(0, v - 0.72)),
    glow = blur(bright, W, H, max(1, Math.round(10 * S))),
    wide = blur(bright, W, H, max(2, Math.round(46 * S)));
  for (let i = 0; i < pic.length; i++) {
    const v = pic[i] + 0.4 * glow[i] + 0.6 * wide[i];
    pic[i] = v < 0.62 ? v : 0.62 + 0.38 * (1 - exp(-(v - 0.62) / 0.38));
  }
  return pic;
}
await run(import.meta.url, { seconds: SECONDS, still: 8.2, shot });
