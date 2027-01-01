// What the Ink Left Alone: one drop of ink becomes a black pond, and leaves one place white: a koi. Then the
// ink wants her too. A red drop wakes her; she swims, and takes the pond back with her into one drop.
// node koi.mjs <out.png | out.mp4> [wide] [fine: points a pixel for the fish] [second]
import { TAU, mix, clamp, smooth, lin, noise, fbm, hypot, run, blur } from "../../lib/draw.mjs";
const { sin, cos, exp, sqrt, abs, PI, max, min, floor, ceil, asin } = Math,
  SECONDS = 62,
  DROP = [742, 968],
  LONG = 985,
  RED_AT = 36.9,
  WAKE = 39.2,
  SWIM = [40.4, 57.6], // she swims, around and into the drop
  LEAVE = [51.5, 59.4], // the ink goes back with her
  PAPER = lin("#f3f2ec"),
  RED = lin("#cf1508"),
  DEEP = lin("#04070f"),
  BLUE = lin("#1b314e"),
  WASH = lin("#8fa3b8");
let now = 0,
  size = 1; // how large she is: smaller as she dives
const MID = [540, 960];
const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// ---- The spine: an open circle around the place where the drop fell, head up.
const KNOTS = [
  [742, 556],
  [640, 590],
  [515, 672],
  [424, 800],
  [388, 950],
  [404, 1105],
  [476, 1240],
  [580, 1340],
];
const curve = (() => {
  const many = [],
    n = KNOTS.length;
  for (let i = 0; i < n - 1; i++)
    for (let k = 0; k < 60; k++) {
      const f = k / 60,
        [a, b, c, d] = [max(0, i - 1), i, i + 1, min(n - 1, i + 2)].map((j) => KNOTS[j]);
      many.push(
        [0, 1].map(
          (q) =>
            b[q] +
            0.5 *
              f *
              (c[q] -
                a[q] +
                f * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + f * (3 * (b[q] - c[q]) + d[q] - a[q]))),
        ),
      );
    }
  const way = [0];
  for (let i = 1; i < many.length; i++)
    way.push(way[i - 1] + hypot(many[i][0] - many[i - 1][0], many[i][1] - many[i - 1][1]));
  const all = way.at(-1);
  return Array.from({ length: 401 }, (_, i) => {
    const s = (i / 400) * all;
    let k = 0;
    while (k < many.length - 2 && way[k + 1] < s) k++;
    const f = (s - way[k]) / (way[k + 1] - way[k]);
    return [mix(many[k][0], many[k + 1][0], f), mix(many[k][1], many[k + 1][1], f)];
  });
})();
// The way she swims: first along herself, then around the pond and in towards the drop.
const ROAD = (() => {
  const pts = curve.slice().reverse(),
    turn = TAU * 2.12,
    from = -0.86;
  const around = [];
  for (let i = 0; i <= 260; i++) {
    const u = i / 260,
      a = from + u * turn,
      late = smooth(0.45, 1, u),
      r = mix(mix(392, 300, smooth(0, 0.22, u)), 14, smooth(0.42, 1, u)),
      c = [mix(540, DROP[0], late), mix(940, DROP[1], late)];
    around.push([c[0] + cos(a) * r * 0.88, c[1] + sin(a) * r * 1.12]);
  }
  // From her nose a soft bend leads into the round.
  const a = pts.at(-1),
    b = pts.at(-12),
    l = hypot(a[0] - b[0], a[1] - b[1]),
    e = around[0],
    g = around[3],
    m = hypot(g[0] - e[0], g[1] - e[1]),
    far = hypot(e[0] - a[0], e[1] - a[1]) * 0.4;
  for (let i = 1; i < 30; i++) {
    const u = i / 30,
      q = 1 - u;
    pts.push(
      [0, 1].map(
        (k) =>
          q ** 3 * a[k] +
          3 * q * q * u * (a[k] + ((a[k] - b[k]) / l) * far) +
          3 * q * u * u * (e[k] - ((g[k] - e[k]) / m) * far) +
          u ** 3 * e[k],
      ),
    );
  }
  pts.push(...around);
  const way = [0];
  for (let i = 1; i < pts.length; i++)
    way.push(way[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, way, nose: way[400], all: way.at(-1) };
})();
const along = (s) => {
  const { pts, way } = ROAD;
  if (s <= 0) {
    const d = hypot(pts[0][0] - pts[6][0], pts[0][1] - pts[6][1]);
    return [0, 1].map((k) => pts[0][k] + ((pts[6][k] - pts[0][k]) / d) * s);
  }
  let a = 0,
    b = way.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (way[m] <= s) a = m;
    else b = m;
  }
  const f = clamp((s - way[a]) / (way[b] - way[a] || 1));
  return [mix(pts[a][0], pts[b][0], f), mix(pts[a][1], pts[b][1], f)];
};
let SP;
// She sleeps, breathing; once the red has landed a slow wave runs from head to tail, and she goes.
function pose() {
  const wake = smooth(WAKE, WAKE + 1.4, now),
    u = clamp((now - SWIM[0]) / (SWIM[1] - SWIM[0])),
    go = u * u * (3 - 2 * u) * (ROAD.all - ROAD.nose);
  size = mix(1, 0.84, smooth(40.5, 45, now)) * mix(1, 0.11, smooth(50.2, 57.6, now));
  const raw = Array.from({ length: 401 }, (_, i) => along(ROAD.nose + go - (i / 400) * ROAD.nose * size));
  const pts = raw.map((p, i) => {
    const t = i / 400,
      a = raw[max(0, i - 4)],
      b = raw[min(400, i + 4)],
      l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
      side =
        2.5 * sin(now * 1.3 - 2 * t) * t + wake * (8 + 46 * t * t) * sin((now - WAKE) * 2.9 - 3.6 * t + 0.4);
    return [
      MID[0] + (p[0] - MID[0]) / size - ((b[1] - a[1]) / l) * side,
      MID[1] + (p[1] - MID[1]) / size + ((b[0] - a[0]) / l) * side,
    ];
  });
  SP = pts.map((p, i) => {
    const a = pts[max(0, i - 4)],
      b = pts[min(400, i + 4)],
      l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
      d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    return { p, d, n: [-d[1], d[0]] };
  });
}
const spine = (t) => SP[Math.round(clamp(t) * 400)];
const T = [0, 0.02, 0.05, 0.1, 0.16, 0.22, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
  WIDE = [0.006, 0.04, 0.056, 0.072, 0.085, 0.095, 0.101, 0.102, 0.094, 0.079, 0.061, 0.044, 0.031, 0.025];
const wide = (t) => {
  t = clamp(t, 0, 0.99999);
  let i = 0;
  while (T[i + 1] < t) i++;
  const f = (t - T[i]) / (T[i + 1] - T[i]),
    b = WIDE[i],
    c = WIDE[i + 1],
    a = WIDE[max(0, i - 1)],
    d = WIDE[min(13, i + 2)];
  return t < 0.02
    ? LONG * 0.04 * sqrt(clamp(t / 0.02))
    : LONG * (b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))));
};
// ---- What the ink leaves and draws on her. Each gives [ink 0..1, red 0..1, how much of her covers the
// water].
function body(t, v) {
  const phi = asin(clamp(v, -1, 1)),
    z = cos(phi),
    x = t * LONG,
    y = phi * 100;
  let ink = 0.04 + 0.62 * (1 - z) ** 1.7 + 0.16 * clamp(v) * (1 - z) + 0.05 * clamp(-sin(phi + 0.5));
  // Scales: the one nearer the head lies on top; its free edge holds the ink.
  const on = smooth(0.205 - 0.03 * v * v, 0.235 - 0.03 * v * v, t);
  if (on > 0) {
    const l = x / 21.5,
      k = (phi / (PI / 2)) * 7.5 * mix(1, 0.72, smooth(0.6, 1, t));
    for (let r = floor(l) - 1; r <= floor(l) + 1; r++) {
      const shift = (r & 1) * 0.5,
        c = Math.round(k - shift) + shift,
        d = hypot((l - r) / 1.55, (k - c) / 0.62);
      if (d > 1) continue;
      const line = smooth(0.74, 0.97, d),
        root = smooth(0.55, 0.0, l - r - 0.1) * 0.4,
        ridge = 1 - 0.5 * exp(-((phi / 0.34) ** 2)),
        odd = 0.75 + 0.5 * (noise(r * 3.7, c * 5.1, 3) * 0.5 + 0.5);
      ink += on * ridge * odd * (0.5 * line + 0.24 * root) * (0.55 + 0.45 * smooth(1, 0.5, abs(v)));
      break;
    }
  }
  // The row along her back.
  ink += 0.16 * exp(-((y / 5) ** 2)) * smooth(0.3, 0.36, t);
  // The head: gill covers, a soft brow, nostrils, eyes.
  const av = abs(v),
    gill = t - (0.212 - 0.055 * av ** 2.2);
  ink +=
    0.6 * exp(-((gill / 0.0035) ** 2)) * smooth(0.16, 0.5, av) +
    0.3 * smooth(-0.045, 0, gill) * smooth(0.004, 0, gill) * smooth(0.1, 0.8, av);
  const cheek = t - (0.15 - 0.05 * (av - 0.55) ** 2 * 4);
  ink += 0.22 * exp(-((cheek / 0.003) ** 2)) * smooth(0.5, 0.66, av) * smooth(1, 0.9, av);
  ink += 0.1 * smooth(0.25, 0.75, av) * smooth(0.2, 0.05, t);
  const nose = hypot((t - 0.036) * LONG, (av - 0.42) * 48);
  ink += 0.6 * smooth(5, 2, nose) + 0.16 * smooth(13, 6, nose);
  // Her eyes sit on the sides: from above only the dark upper half shows.
  const eye = hypot((t - 0.082) * LONG * 0.72, (av - 0.95) * 70);
  ink = mix(ink, 0.34, smooth(17, 11, eye) * 0.7);
  ink = mix(ink, 0.98, smooth(9.5, 7, eye));
  const dx = (t - 0.128) * LONG,
    dy = v * wide(t),
    rim =
      51 *
      smooth(RED_AT, RED_AT + 0.16, now) ** 0.5 *
      (0.42 + 0.58 * smooth(RED_AT, RED_AT + 1.5, now) ** 0.7),
    far = hypot(dx * 0.94, dy) + 5 * fbm(dx / 22, dy / 22, 2, 4) + 2.4 * noise(dx / 5, dy / 5),
    red = rim > 1 ? smooth(rim + 1.5, rim - 2.5, far) * (0.9 + 0.1 * smooth(rim - 14, rim - 2, far)) : 0;
  return [clamp(ink), red, 1, 0.3 + 0.7 * (1 - t) + 0.06 * (1 - abs(v))];
}
// Silk: fine rays that fork, folds that catch the white, thinner toward the rim.
const silk =
  (rays, seed, thin, first, rise = 0) =>
  (a, b) => {
    const u = b * rays,
      ray = (q) => exp(-(((q - floor(q) - 0.5) / (0.1 + 0.05 * a)) ** 2)),
      line = mix(ray(u), ray(2 * u), smooth(0.3, 0.75, a)),
      fold = 0.5 + 0.5 * sin(b * 13 + 4 * a * a + seed + 1.4 * noise(b * 3 + seed, a * 2, now * 0.3)),
      rag = a + 0.05 * noise(b * 26, seed, 1) + 0.035 * noise(b * 70, seed, 2),
      edge = smooth(0, 0.035, b) * smooth(1, 0.965, b);
    return [
      clamp(
        0.03 +
          0.34 * line * (0.3 + 0.7 * a) +
          0.12 * (1 - fold) * smooth(0.05, 0.5, a) +
          0.26 * smooth(0.16, 0, a),
      ),
      0,
      smooth(1, 0.72, rag) ** 0.8 *
        edge *
        mix(0.97, mix(thin, 0.93, fold ** 1.7) * (1 - 0.35 * line), smooth(0.0, 0.62, a)),
      first + rise * (1 - b) + 0.3 * (1 - a) * (rise ? 0.2 : 1),
    ];
  };
const back = (t, angle) => {
  const { d } = spine(t),
    c = cos(angle),
    s = sin(angle);
  return [d[0] * c - d[1] * s, d[0] * s + d[1] * c];
};
// A fan of rays from a short root on her side; water bends the ends back.
const fan = (t0, t1, side, from, to, long, lag) => (a, b) => {
  const t = mix(t0, t1, b),
    f = spine(t),
    w = wide(t) * 0.86,
    stir = 0.07 * sin(now * 1.5 - lag) + 0.16 * smooth(WAKE, WAKE + 1, now) * sin((now - WAKE) * 2.9 - lag),
    e = back(t, side * (mix(from, to, b) + stir)),
    l = long * (0.5 + 0.5 * sin(PI * clamp(0.12 + 0.8 * (1 - b)) ** 0.9)) * (0.93 + 0.07 * sin(b * 11 + lag)),
    drift = 0.34 * a * a * l,
    wave = 15 * a * sin(5.2 * a + 5 * b - now * 1.6 + lag);
  return [
    f.p[0] + side * f.n[0] * w + e[0] * a * l + f.d[0] * drift - e[1] * wave,
    f.p[1] + side * f.n[1] * w + e[1] * a * l + f.d[1] * drift + e[0] * wave,
  ];
};
const tail = (a, b) => {
  const f = SP[397],
    u = b * 2 - 1,
    k = abs(u),
    swing = smooth(WAKE, WAKE + 1, now) * sin((now - WAKE) * 2.9 - 4.2 - 1.3 * a),
    turn = u * (0.5 + 0.3 * (1 - a)) - 0.16 - 0.75 * a * (0.9 + 0.1 * u) - 0.24 * swing * (0.3 + a),
    e = back(0.99, turn),
    l = 530 * (0.5 + 0.5 * k ** 1.25) * (1 + 0.05 * sin(u * 9 + 1)) * (u < 0 ? 1 : 0.94),
    wave = (14 + 20 * k) * a * sin(5 * a + 4.5 * u - now * 1.5);
  return [
    f.p[0] + f.n[0] * u * 21 + e[0] * a * l - e[1] * wave,
    f.p[1] + f.n[1] * u * 21 + e[1] * a * l + e[0] * wave,
  ];
};
// Two short threads beside her mouth.
const beard = (side) => (a, b) => {
  const f = spine(0.022),
    e = back(0.022, side * (1.9 - 1.15 * a) + 0.12 * sin(now * 1.7 + 3 * a)),
    w = (b - 0.5) * mix(6, 1.5, a);
  return [
    f.p[0] + side * f.n[0] * 34 + e[0] * a * 62 - e[1] * w,
    f.p[1] + side * f.n[1] * 34 + e[1] * a * 62 + e[0] * w,
  ];
};
const dorsal = (a, b) => {
  const t = mix(0.36, 0.8, b) + 0.085 * a,
    f = spine(t),
    h = 88 * a * sin(PI * clamp(0.1 + 0.86 * (1 - b) ** 0.8)) ** 0.8 * (1 + 0.1 * sin(b * 12 + now * 1.4)),
    side = h * (0.86 + 0.12 * sin(6 * b - now * 1.3));
  return [f.p[0] + f.n[0] * side, f.p[1] + f.n[1] * side];
};
const PARTS = [
  [beard(1), () => [0.12, 0, 1, 1], 12, 2],
  [beard(-1), () => [0.12, 0, 1, 1], 12, 2],
  [fan(0.57, 0.63, 1, 0.95, 0.35, 205, 2), silk(11, 2, 0.4, 0.16), 26, 40],
  [fan(0.57, 0.63, -1, 0.95, 0.35, 205, 3.4), silk(11, 5, 0.4, 0.2), 26, 40],
  [tail, silk(34, 1, 0.3, 0), 50, 130],
  [fan(0.225, 0.3, 1, 1.3, 0.3, 365, 0.3), silk(15, 7, 0.38, 0.34), 34, 60],
  [fan(0.225, 0.3, -1, 1.3, 0.3, 365, 1.2), silk(15, 9, 0.38, 0.4), 34, 60],
  [
    (q, r) => {
      const t = q ** 1.4,
        f = spine(t),
        w = (r * 2 - 1) * wide(t);
      return [f.p[0] + f.n[0] * w, f.p[1] + f.n[1] * w];
    },
    (q, r) => body(q ** 1.4, r * 2 - 1),
    150,
    24,
  ],
  [dorsal, silk(22, 4, 0.55, 0.4, 0.34), 10, 70],
];
// ---- Draw every part as small triangles; in `f` ink, red, cover per point.
function fish(w, h, scale, ox = 0, oy = 0) {
  const ink = new Float32Array(w * h),
    red = new Float32Array(w * h),
    cover = new Float32Array(w * h),
    late = new Float32Array(w * h);
  for (const [place, look, na, nb] of PARTS) {
    const grid = [];
    for (let i = 0; i <= na; i++)
      for (let j = 0; j <= nb; j++) {
        const q = place(i / na, j / nb);
        grid.push([
          (MID[0] + (q[0] - MID[0]) * size) * scale + ox,
          (MID[1] + (q[1] - MID[1]) * size) * scale + oy,
        ]);
      }
    const seen = new Uint8Array(w * h);
    const tri = (A, B, C, a, b, c) => {
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (abs(area) < 1e-6) return;
      for (
        let y = max(0, ceil(min(A[1], B[1], C[1]) - 0.5));
        y <= min(h - 1, max(A[1], B[1], C[1]) - 0.5);
        y++
      )
        for (
          let x = max(0, ceil(min(A[0], B[0], C[0]) - 0.5));
          x <= min(w - 1, max(A[0], B[0], C[0]) - 0.5);
          x++
        ) {
          const px = x + 0.5,
            py = y + 0.5,
            p = ((B[0] - px) * (C[1] - py) - (B[1] - py) * (C[0] - px)) / area,
            q = ((C[0] - px) * (A[1] - py) - (C[1] - py) * (A[0] - px)) / area,
            r = 1 - p - q;
          if (p < -1e-4 || q < -1e-4 || r < -1e-4) continue;
          const o = y * w + x;
          if (seen[o]) continue;
          seen[o] = 1;
          const [i, rd, al, la] = look(p * a[0] + q * b[0] + r * c[0], p * a[1] + q * b[1] + r * c[1]);
          ink[o] = mix(ink[o], i, al);
          red[o] = mix(red[o], rd, al);
          late[o] = mix(late[o], la, al);
          cover[o] = 1 - (1 - cover[o]) * (1 - al);
        }
    };
    for (let i = 0; i < na; i++)
      for (let j = 0; j < nb; j++) {
        const n = nb + 1,
          k = [i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1],
          g = k.map((q) => grid[q]),
          uv = [
            [i / na, j / nb],
            [(i + 1) / na, j / nb],
            [(i + 1) / na, (j + 1) / nb],
            [i / na, (j + 1) / nb],
          ];
        tri(g[0], g[1], g[2], uv[0], uv[1], uv[2]);
        tri(g[0], g[2], g[3], uv[0], uv[2], uv[3]);
      }
  }
  return { ink, red, cover, late };
}
// ---- When the ink gets anywhere: a front that runs from the drop, quick in wet places, slow into her.
const CELL = 5,
  GW = 216,
  GH = 384;
let when;
function spread() {
  const keep = now;
  now = 3;
  pose();
  const { cover } = fish(GW, GH, 1 / CELL);
  now = keep;
  const slow = new Float32Array(GW * GH),
    far = new Float32Array(GW * GH).fill(1e9),
    done = new Uint8Array(GW * GH);
  const wide3 = new Float32Array(GW * GH * 3);
  for (let i = 0; i < wide3.length; i++) wide3[i] = cover[(i / 3) | 0];
  const close = blur(wide3, GW, GH, 11);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = i * CELL,
        y = j * CELL,
        wet =
          exp(1.25 * fbm(x / 210, y / 210, 4, 4) + 0.8 * fbm(x / 46, y / 46, 9, 3)) *
          (1 + 3.4 * smooth(0.0, 0.2, close[(j * GW + i) * 3]));
      slow[j * GW + i] = (1 + 2.6 * smooth(0.35, 0.95, cover[j * GW + i])) / wet;
    }
  const heap = [],
    push = (v, o) => {
      let i = heap.length;
      heap.push([v, o]);
      while (i && heap[(i - 1) >> 1][0] > v) {
        heap[i] = heap[(i - 1) >> 1];
        i = (i - 1) >> 1;
      }
      heap[i] = [v, o];
    },
    pop = () => {
      const top = heap[0],
        last = heap.pop();
      if (heap.length) {
        let i = 0;
        for (;;) {
          let k = 2 * i + 1;
          if (k >= heap.length) break;
          if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
          if (heap[k][0] >= last[0]) break;
          heap[i] = heap[k];
          i = k;
        }
        heap[i] = last;
      }
      return top;
    };
  const start = Math.round(DROP[1] / CELL) * GW + Math.round(DROP[0] / CELL);
  far[start] = 0;
  push(0, start);
  while (heap.length) {
    const [v, o] = pop();
    if (done[o]) continue;
    done[o] = 1;
    const i = o % GW,
      j = (o / GW) | 0;
    for (const [p, q] of [
      [i + 1, j],
      [i - 1, j],
      [i, j + 1],
      [i, j - 1],
    ]) {
      if (p < 0 || q < 0 || p >= GW || q >= GH) continue;
      const n = q * GW + p;
      if (done[n]) continue;
      const a = min(p ? far[n - 1] : 1e9, p < GW - 1 ? far[n + 1] : 1e9),
        b = min(q ? far[n - GW] : 1e9, q < GH - 1 ? far[n + GW] : 1e9),
        s = slow[n],
        d = abs(a - b) >= s ? min(a, b) + s : (a + b + sqrt(2 * s * s - (a - b) ** 2)) / 2;
      if (d < far[n]) {
        far[n] = d;
        push(d, n);
      }
    }
  }
  const sorted = Float32Array.from(far).sort(),
    full = sorted[floor(sorted.length * 0.93)];
  when = far.map((v) => v / full);
}
const arrive = (x, y) => {
  const u = clamp(x / CELL, 0, GW - 1.001),
    v = clamp(y / CELL, 0, GH - 1.001),
    i = floor(u),
    j = floor(v),
    p = u - i,
    q = v - j,
    o = j * GW + i;
  return mix(mix(when[o], when[o + 1], p), mix(when[o + GW], when[o + GW + 1], p), q);
};
function shot(t, W, H) {
  const fine = +(process.argv[4] ?? 2),
    S = W / 1080;
  if (!when) spread();
  now = t;
  pose();
  // The view: close to the drop, back to see her whole, and close again when only the drop is left.
  const close = max(1 - smooth(1.2, 15, t), smooth(51.5, 60.4, t)),
    zoom = exp(mix(0, Math.log(2.7), close)),
    part = (1 - 1 / zoom) / (1 - 1 / 2.7),
    cx = mix(MID[0], DROP[0], part),
    cy = mix(MID[1], DROP[1], part),
    Z = S * zoom;
  const big = fish(W * fine, H * fine, Z * fine, (W / 2 - cx * Z) * fine, (H / 2 - cy * Z) * fine),
    ink = new Float32Array(W * H),
    red = new Float32Array(W * H),
    late = new Float32Array(W * H),
    cover = new Float32Array(W * H * 3);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      let a = 0,
        b = 0,
        c = 0,
        e = 0;
      for (let q = 0; q < fine; q++)
        for (let p = 0; p < fine; p++) {
          const o = (j * fine + q) * W * fine + i * fine + p;
          a += big.ink[o] * big.cover[o];
          b += big.red[o] * big.cover[o];
          c += big.cover[o];
          e += big.late[o] * big.cover[o];
        }
      const o = j * W + i;
      ink[o] = c ? a / c : 0;
      red[o] = c ? b / c : 0;
      late[o] = c ? e / c : 0;
      cover[o * 3] = c / fine / fine;
    }
  const near = blur(cover, W, H, max(1, Math.round(9 * Z)));
  // How far the front has come: first it holds as a drop, then it runs, slower and slower.
  const u0 = clamp((t - 0.4) / 25.6),
    front =
      1.28 * u0 ** 1.3 * (1.3 - 0.3 * u0) + 0.085 * smooth(0.0, 1.7, t) - 0.03 + 0.45 * smooth(39, 48, t),
    hold = smooth(0.6, 3, t),
    // The ink wants her too: from the ends of her fins towards her head.
    soak = 0.86 * (1 - (1 - clamp((t - 26.2) / 9.6)) ** 1.5),
    clean = 1.25 * smooth(RED_AT + 0.5, 40.6, t),
    ebb = mix(1.5, 0.02, smooth(0, 1, clamp((t - LEAVE[0]) / (LEAVE[1] - LEAVE[0])) ** 0.8)),
    // Her swimming turns the pond.
    spin = 2.9 * smooth(SWIM[0], 58, t) ** 1.15,
    hub = [mix(570, DROP[0], smooth(47, 56, t)), mix(945, DROP[1], smooth(47, 56, t))],
    dive = smooth(54.6, 57.4, t),
    again = smooth(58.5, 59.7, t),
    nose = spine(0.128).p.map((v, k) => MID[k] + (v - MID[k]) * size),
    pic = new Float32Array(W * H * 3);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = (i + 0.5 - W / 2) / Z + cx,
        y = (j + 0.5 - H / 2) / Z + cy,
        o = j * W + i,
        dx = x - DROP[0],
        dy = y - DROP[1],
        d = hypot(dx, dy),
        fibre =
          0.018 * fbm(x / 7, y / 40, 1, 4) +
          0.018 * fbm(x / 46, y / 8, 2, 4) +
          0.012 * noise(x / 2.2, y / 2.2, 5),
        paper = PAPER.map((v) => v * (1 + fibre - 0.02 * smooth(500, 1250, hypot(x - 540, y - 900))));
      let c = paper;
      const at = arrive(x, y) - 0.16 * exp(-((d / 105) ** 2));
      if ((at < front + 0.3 || d < 130) && d < ebb * 1250 + 420) {
        // Threads that run ahead of the front, and a pond that keeps turning.
        const hx = x - hub[0],
          hy = y - hub[1],
          angle = -spin * exp(-(hx * hx + hy * hy) / 176400),
          ca = cos(angle),
          sa = sin(angle),
          X = hub[0] + hx * ca - hy * sa,
          Y = hub[1] + hx * sa + hy * ca,
          w1 = fbm(X / 330 + 3, Y / 330, 0.05 * t, 4),
          w2 = fbm(X / 330, Y / 330 + 7, 5 + 0.05 * t, 4),
          u = X + 190 * w1,
          v = Y + 190 * w2,
          w3 = fbm(u / 150, v / 150, 3 + 0.07 * t, 5),
          thread = 1 - abs(noise(u / 34 + 5 * w3, v / 34 - 4 * w3, 2)) * 2,
          vein = 1 - abs(fbm(u / 75 + 2 * w1, v / 75, 8 + 0.06 * t, 4)) * 3.2,
          left =
            ebb < 1.49
              ? ebb +
                0.27 * exp(-((d / 76) ** 2)) -
                d / 1250 -
                smooth(0.07, 0.4, ebb) *
                  (0.3 * w3 + 0.13 * w1 + 0.05 * sin(2 * Math.atan2(dy, dx) - 5.5 * Math.log(d + 60)))
              : 9,
          age = min(left, front - at + 0.05 * hold * (0.6 * clamp(thread) + 1.1 * w3)),
          soft = mix(0.012, 0.11, smooth(-0.25, 0.3, fbm(x / 120, y / 120, 6, 3))),
          body_ = smooth(0, soft, age) * (1 - smooth(59.1, 59.7, t)),
          halo = 0.34 * smooth(-0.1, 0.02, age) ** 2 * (1 - again),
          old = smooth(0, 0.5, age),
          grain = noise(x / 1.9, y / 1.9, 3) * 0.5 + noise(x / 4.5, y / 4.5, 4) * 0.5,
          tide = at * 7.5 + 1.1 * w1 + 0.55 * w3,
          rim = exp(-(((tide - floor(tide) - 0.2) / 0.055) ** 2)) * smooth(0.02, 0.1, age),
          wash = fbm(u / 250 + 9, v / 250, 4 + 0.05 * t, 4),
          thick =
            mix(0.52, 0.82, old) +
            0.55 * wash +
            0.2 * w3 +
            0.05 * clamp(vein) ** 3 +
            0.085 * rim +
            0.05 * grain * (1.3 - old) +
            0.28 * exp(-(((age - 0.006) / 0.012) ** 2)) -
            0.62 * smooth(0.55, 1.12, at + 0.25 * w1) * smooth(1.7, 1.28, front) +
            0.42 * near[o * 3] +
            0.75 * exp(-((d / 120) ** 2));
        const tone = clamp(max(halo * (1 - body_), body_ * clamp(thick, 0.03, 1))),
          water =
            tone < 0.5 ? lerp(WASH, BLUE, smooth(0.1, 0.5, tone)) : lerp(BLUE, DEEP, smooth(0.5, 0.96, tone));
        c = lerp(paper, water, smooth(0, 0.42, tone));
        // Light lies on the pond in long soft threads.
        const shine = clamp(vein - 0.5) ** 2 * old * clamp(0.3 + 1.6 * w1) * 0.1;
        // Rings run out from where the red drop lands.
        const ring = t - RED_AT,
          near_ = hypot(x - nose[0], y - nose[1]),
          wave =
            ring > 0 && ring < 4
              ? 0.085 *
                (1 - ring / 4) ** 1.5 *
                sin(near_ / 13 - ring * 24) *
                exp(-(((near_ - ring * 300) / 90) ** 2)) *
                old
              : 0,
          light = max(-0.01, shine + wave);
        c = [c[0] + light * 0.45, c[1] + light * 0.7, c[2] + light].map((v) => max(0, v));
        // The drop itself: round, black, with the window in it, until it gives way.
        const wob =
            90 *
            (1 + 0.06 * sin(t * 7) * (1 - hold)) *
            (1 + 0.045 * (1 + 0.9 * max(1 - hold, 0)) * sin(3 * Math.atan2(dy, dx) + t * 3.2)),
          bead = smooth(wob + 1.2, wob - 1.2, d) * max(1 - smooth(1.25, 2.2, t), again);
        if (bead > 0) {
          const g =
            exp(-(((dx + 26 + 7 * sin(t * 3.5)) / 15) ** 2 + ((dy + 32) / 10) ** 2)) +
            0.25 * smooth(0.72, 0.95, d / wob) * clamp((dx + dy) / 90);
          c = lerp(c, [0.012 + g * 0.9, 0.018 + g * 0.93, 0.035 + g], bead);
        }
        const k = cover[o * 3];
        if (k > 0) {
          const wet = smooth(-0.02, 0.1, min(front * 1.04 - at * 0.93, left + 0.08)),
            taken =
              smooth(0, 0.1, soak - late[o] + 0.16 * w3 + 0.03 * thread) *
              (1 - smooth(0, 0.1, clean - (1 - late[o]) + 0.16 * w3)),
            mark = clamp(ink[o] * wet * 1.08);
          let her = lerp(
            paper.map((v) => v * (1 - 0.03 * wet)),
            mark < 0.5 ? lerp(WASH, BLUE, mark * 1.2) : lerp(BLUE, DEEP, (mark - 0.4) * 1.5),
            smooth(0, 0.85, mark) ** 1.1,
          );
          // Where the ink has her, she is night blue, and her scales are only just there.
          if (taken > 0)
            her = lerp(
              her,
              lerp(lerp(BLUE, DEEP, clamp(0.35 + 0.5 * mark + 0.5 * w3)), WASH, 0.04),
              0.995 * taken,
            );
          if (dive > 0) her = lerp(her, DEEP, dive);
          c = lerp(c, her, mix(k * smooth(0, 0.05, k), k, 0.5) * (1 - smooth(57.5, 58.3, t)));
          if (red[o] > 0)
            c = lerp(
              c,
              RED.map((v) => v * (1 - 0.35 * mark)),
              clamp(red[o] * 1.15) * (1 - smooth(57.6, 58.7, t)),
            );
        }
      }
      // The red drop on its way down: small and sharp, then wide as it lands.
      const fall = clamp((t - RED_AT + 0.7) / 0.7);
      if (fall > 0 && fall < 1) {
        const f = nose,
          r = mix(64, 21, fall ** 1.6),
          e = hypot(x - f[0], y - f[1] + 190 * (1 - fall ** 1.7)),
          sh = 0.5 * fall * smooth(40, 8, hypot(x - f[0] - 4, y - f[1] - 6));
        c = c.map((v) => v * (1 - sh));
        c = lerp(
          c,
          lerp(
            RED,
            [1, 0.75, 0.65],
            exp(
              -(
                ((x - f[0] + r * 0.35) / (r * 0.24)) ** 2 +
                ((y - f[1] + 190 * (1 - fall ** 1.7) + r * 0.38) / (r * 0.2)) ** 2
              ),
            ),
          ),
          smooth(r + 1.5, r - 1.5, e),
        );
      }
      pic[o * 3] = c[0];
      pic[o * 3 + 1] = c[1];
      pic[o * 3 + 2] = c[2];
    }
  return pic;
}
await run(import.meta.url, { seconds: SECONDS, still: 43, shot });
