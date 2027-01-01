// Someone in the Wall: one dark piece of glass in wet lime is a pupil, and eight thousand more make the face
// that looks through it. Her second eye comes last of all. Then the glass lets go, until one piece is left.
// node mosaic.mjs <out.png | out.mp4> [wide] [fine: not used] [second]
import { TAU, mix, clamp, smooth, lin, random, noise, fbm, hypot, run, blur } from "../../lib/draw.mjs";
const { sin, cos, exp, sqrt, abs, PI, max, min, floor, ceil, atan2 } = Math,
  rnd = random(77),
  SECONDS = 62,
  LOOK = 48.6, // the last glint falls into the second eye: now she sees
  CLOSE = 53.4, // she closes her eyes
  GO = 54.6, // the glass lets go
  CX = 540,
  EY = 806,
  EX = [414, 666],
  SEED = [EX[0], EY - 11];
const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const pick = (list, t) => {
  const x = clamp(t, 0, 0.9999) * (list.length - 1),
    i = floor(x + 0.5 + (rnd() - 0.5) * 0.7);
  return list[clamp(i, 0, list.length - 1)];
};
const P = (...h) => h.map(lin);
const SKIN = P("#4b2a26", "#7d4433", "#a8644a", "#c98a68", "#dfae88", "#eecba6", "#f7e0c2", "#fcf0dc"),
  OLIVE = P("#565a3c", "#7f7f55", "#a8a073"),
  ROSE = P("#b4523f", "#cf7860", "#dc9479"),
  HAIR = P("#0c0a16", "#1a1226", "#2c1a30", "#4b2630", "#7c3f30", "#a8603a"),
  ROBE = P("#08203a", "#0d3a5c", "#0f5c7c", "#1f8a9c", "#63b8b8"),
  GOLD = P("#8a5a12", "#b97d1c", "#d99f2e", "#edbd4c", "#f8d878"),
  IRIS = P("#2b1a0e", "#5a3a16", "#8c6420", "#b98d34"),
  WHITE = P("#b9b8ac", "#d9d8cc", "#f1eee2", "#fbf9f0"),
  LINE = P("#150d14", "#24141c", "#3a1c1e"),
  LIP = P("#5c1a1c", "#85302a", "#a84c3c", "#c67a62");
// ---- The face, as lines that the rows of glass follow.
const bez = (...p) => {
  const out = [];
  for (let k = 0; k + 3 < p.length; k += 3)
    for (let i = 0; i <= 24; i++) {
      const t = i / 24,
        q = 1 - t;
      out.push(
        [0, 1].map(
          (a) =>
            q ** 3 * p[k][a] +
            3 * q * q * t * p[k + 1][a] +
            3 * q * t * t * p[k + 2][a] +
            t ** 3 * p[k + 3][a],
        ),
      );
    }
  return out;
};
const flip = (l) => l.map(([x, y]) => [2 * CX - x, y]);
const half = bez(
    [540, 498],
    [660, 498],
    [768, 600],
    [776, 770],
    [782, 930],
    [742, 1060],
    [668, 1160],
    [628, 1214],
    [584, 1240],
    [540, 1240],
  ),
  FACE = [...half, ...flip(half).reverse()],
  right = bez(
    [540, 322],
    [742, 316],
    [888, 440],
    [902, 690],
    [910, 850],
    [1012, 930],
    [992, 1110],
    [974, 1260],
    [890, 1340],
    [930, 1500],
    [960, 1620],
    [1030, 1700],
    [1010, 1940],
  ),
  left = bez(
    [540, 322],
    [330, 318],
    [186, 450],
    [176, 700],
    [168, 860],
    [92, 960],
    [96, 1120],
    [100, 1270],
    [196, 1330],
    [168, 1490],
    [140, 1620],
    [60, 1720],
    [84, 1940],
  ),
  right2 = bez(
    [690, 1120],
    [668, 1220],
    [700, 1290],
    [742, 1380],
    [784, 1480],
    [716, 1590],
    [742, 1710],
    [760, 1800],
    [800, 1850],
    [796, 1940],
  ),
  left2 = bez(
    [388, 1120],
    [412, 1220],
    [384, 1300],
    [338, 1380],
    [290, 1470],
    [362, 1600],
    [330, 1720],
    [310, 1800],
    [280, 1850],
    [284, 1940],
  ),
  RIGHT = right,
  LEFT = left,
  HEAD = [...right, ...right2.slice().reverse(), ...left2, ...left.slice().reverse()],
  // Little suns in the gold, each opened from one piece as she is.
  SUNS = [
    [176, 250, 96],
    [902, 214, 118],
    [552, 150, 74],
    [1010, 560, 70],
    [64, 610, 82],
    [26, 1290, 60],
    [1066, 1330, 56],
  ],
  ring = (x, y, r) =>
    Array.from({ length: 49 }, (_, i) => [x + r * cos((i / 48) * TAU), y + r * sin((i / 48) * TAU)]),
  neck = bez([655, 1150], [650, 1280], [650, 1360], [700, 1440]),
  shoulder = bez([800, 1400], [930, 1440], [1040, 1500], [1100, 1640]),
  collar = bez([700, 1420], [680, 1560], [610, 1640], [540, 1660]);
const brow = (s) => bez([CX + s * 46, 724], [CX + s * 100, 676], [CX + s * 180, 676], [CX + s * 236, 742]),
  nose = bez(
    [578, 738],
    [556, 800],
    [566, 880],
    [584, 940],
    [596, 966],
    [590, 990],
    [566, 992],
    [556, 992],
    [552, 988],
    [546, 990],
  ),
  nostril = bez([506, 992], [490, 992], [484, 968], [496, 950]),
  mouth = bez([462, 1076], [496, 1088], [520, 1080], [540, 1086], [560, 1080], [584, 1088], [618, 1076]),
  lipTop = bez([462, 1076], [494, 1062], [520, 1048], [540, 1058], [560, 1048], [586, 1062], [618, 1076]),
  lipLow = bez([462, 1076], [496, 1128], [584, 1128], [618, 1076]);
const lid = (x, e) => {
  const s = e ? 1 : -1,
    u = ((x - EX[e]) * s) / 98; // -1 at the nose, 1 outside
  if (abs(u) >= 1) return null;
  const k = 1 - u * u;
  return [EY - 8 * u - 44 * k ** 0.74, EY - 8 * u + 34 * k ** 0.86];
};
const eyeLine = (e, low) =>
  Array.from({ length: 41 }, (_, i) => {
    const x = EX[e] - 97.9 + (195.8 * i) / 40;
    return [x, lid(x, e)[low]];
  });
const inside = (poly, x, y) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
    if (
      poly[i][1] > y !== poly[j][1] > y &&
      x < ((poly[j][0] - poly[i][0]) * (y - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]
    )
      c = !c;
  return c;
};
const to = (lines, x, y) => {
  let best = 1e9;
  for (const l of lines)
    for (let i = 1; i < l.length; i++) {
      const ax = l[i - 1][0],
        ay = l[i - 1][1],
        bx = l[i][0] - ax,
        by = l[i][1] - ay,
        t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1)),
        dx = x - ax - t * bx,
        dy = y - ay - t * by,
        d = dx * dx + dy * dy;
      if (d < best) best = d;
    }
  return sqrt(best);
};
const NECK = [...neck, ...flip(neck).reverse()],
  CLOTH = [...shoulder, [1200, 2100], [-120, 2100], ...flip(shoulder).reverse()],
  OPEN = [[710, 1380], ...collar, ...flip(collar).reverse(), [370, 1380]],
  LIPS = [...lipTop, ...lipLow.slice().reverse()],
  LIDS = [0, 1].flatMap((e) => [eyeLine(e, 0), eyeLine(e, 1)]),
  BROWS = [brow(1), brow(-1)];
const WAYS = {
  skin: [FACE, ...LIDS, ...BROWS, nose, nostril, lipTop, lipLow],
  lips: [mouth, lipTop, lipLow],
  neck: [FACE, neck, flip(neck), collar, flip(collar)],
  hair: [FACE, right, left, right2, left2],
  robe: [collar, flip(collar), shoulder, flip(shoulder)],
  gold: [right, left, ...SUNS.map((c) => ring(...c))],
  lash: [eyeLine(0, 0), eyeLine(1, 0)],
  low: [eyeLine(0, 1), eyeLine(1, 1)],
  brow: BROWS,
  nose: [nose, nostril],
  band: [FACE],
  white: LIDS,
};
// What lies at a place: its name, the size of its glass.
function what(x, y) {
  for (const e of [0, 1]) {
    const l = lid(x, e);
    if (!l) continue;
    const d = hypot(x - EX[e], y - (EY - 11));
    if (y > l[0] && y < l[1]) return d < 15.5 ? "pupil" : d < 45 ? "iris" : "white";
  }
  const face = inside(FACE, x, y);
  if (face) {
    for (const [e, l] of [
      [0, lid(x, 0)],
      [1, lid(x, 1)],
    ])
      if (l && y <= l[0] && y > l[0] - 15 - 4 * abs((x - EX[e]) / 98)) return "lash";
      else if (l && y >= l[1] && y < l[1] + 7.5) return "low";
    const b = to(BROWS, x, y),
      u = abs(x - CX);
    if (b < mix(11.5, 5, smooth(120, 232, u))) return "brow";
    if (to(WAYS.nose, x, y) < 5) return "nose";
    if (inside(LIPS, x, y)) return "lips";
    return "skin";
  }
  if (inside(HEAD, x, y)) {
    const f = to([FACE], x, y);
    if (y < 760 && f > 30 && f < 62) return "band";
    return "hair";
  }
  if (inside(OPEN, x, y) || (inside(NECK, x, y) && y > 1100)) return "neck";
  if (inside(CLOTH, x, y)) return "robe";
  for (const [a, b, r] of SUNS) if (hypot(x - a, y - b) < r) return "sun";
  return "gold";
}
const SIZE = {
  pupil: 31,
  iris: 9.5,
  white: 11.5,
  lash: 9.5,
  low: 7.5,
  brow: 11,
  nose: 9.5,
  lips: 12.5,
  skin: 15,
  neck: 16,
  hair: 16,
  band: 30,
  robe: 18,
  gold: 18,
  sun: 15,
};
const bump = (x, y, a, b, w, h) => exp(-(((x - a) / w) ** 2) - ((y - b) / h) ** 2);
// How light the skin is, and how red: light from the upper left.
function skin(x, y) {
  const nx = (x - CX) / 236,
    ny = (y - 850) / 380,
    r = sqrt(nx * nx + ny * ny * 0.72);
  let l = 0.8 - 0.5 * smooth(0.55, 1.08, r) - 0.17 * smooth(-0.1, 0.9, nx);
  const down = smooth(735, 800, y) * smooth(985, 940, y);
  l +=
    0.16 * exp(-(((x - 534) / 13) ** 2)) * down -
    0.3 * exp(-(((x - 586) / 17) ** 2)) * down -
    0.1 * exp(-(((x - 494) / 14) ** 2)) * down;
  l += 0.16 * bump(x, y, 536, 962, 20, 18) - 0.36 * bump(x, y, 548, 1008, 46, 13);
  for (const s of [0, 1]) {
    l -=
      (0.26 + 0.08 * s) * bump(x, y, EX[s] + (s ? -24 : 24), 752, 84, 23) +
      0.2 * bump(x, y, EX[s], 858, 92, 15);
    l += 0.1 * bump(x, y, EX[s] + (s ? 26 : -18), 920, 56, 44);
  }
  l -= 0.3 * bump(x, y, 542, 1138, 50, 12) + 0.08 * bump(x, y, 540, 1032, 12, 20);
  l += 0.14 * bump(x, y, 534, 1184, 42, 26) + 0.1 * bump(x, y, 520, 610, 110, 60);
  const red =
    0.85 * bump(x, y, 372, 950, 62, 52) +
    0.85 * bump(x, y, 708, 950, 62, 52) +
    0.4 * bump(x, y, 538, 975, 30, 20);
  return [clamp(l), red];
}
function colour(k, x, y) {
  if (k === "pupil") return lin("#08070c");
  if (k === "glint") return lin("#ffffff");
  if (k === "eye") return lin("#0b1a3a");
  if (k === "sun") {
    const [a, b, r] = SUNS.find((c) => hypot(x - c[0], y - c[1]) < c[2] + 4),
      d = hypot(x - a, y - b) / 15;
    return d < 1
      ? lin("#0b1a3a")
      : d < 2
        ? pick(ROBE, 0.75)
        : d < 3
          ? lin("#a3262a")
          : r / 15 - d < 1
            ? pick(ROBE, 0.3)
            : pick(GOLD, 0.35 + 0.5 * rnd());
  }
  if (k === "iris") {
    const e = x < CX ? 0 : 1,
      d = hypot(x - EX[e], y - EY + 11),
      a = atan2(y - EY + 11, x - EX[e]);
    return d > 37
      ? pick(LINE, 0.4)
      : pick(IRIS, clamp(0.35 + 0.5 * sin(a + 0.35) + 0.25 * smooth(17, 32, d)));
  }
  if (k === "white") {
    const e = x < CX ? 0 : 1;
    return pick(
      WHITE,
      clamp(0.95 - 0.55 * smooth(EY - 14, EY - 44, y) - 0.5 * smooth(62, 98, abs(x - EX[e]))),
    );
  }
  if (k === "lash") return pick(LINE, 0.15);
  if (k === "low") return pick(SKIN, 0.12);
  if (k === "brow") return pick(LINE, 0.5);
  if (k === "nose") return pick(SKIN, 0.16);
  if (k === "lips")
    return pick(
      LIP,
      y < 1083 ? 0.28 : 0.62 + 0.3 * bump(x, y, 522, 1104, 34, 12) - 0.3 * smooth(560, 620, x),
    );
  if (k === "skin" || k === "neck") {
    let [l, red] = skin(x, y);
    if (k === "neck") {
      const u = (x - CX) / 150;
      l = clamp(
        0.66 - 0.42 * smooth(1310, 1215, y) - 0.3 * u * u - 0.16 * u + 0.1 * bump(x, y, 500, 1420, 30, 90),
      );
      red = 0;
    }
    if (rnd() < red * 0.62) return pick(ROSE, l);
    if (l < 0.5 && rnd() < 0.36) return pick(OLIVE, l * 1.7);
    return pick(SKIN, l * 1.02);
  }
  if (k === "hair") {
    const f = to(WAYS.hair, x, y),
      wave = 0.5 + 0.5 * sin(f / 9.5 + 1.3 * sin(y / 140) + (x < CX ? 0 : 1.4));
    return pick(
      HAIR,
      clamp(0.5 * wave ** 2 + 0.42 * smooth(760, 250, x) * smooth(1900, 400, y) * wave + 0.04),
    );
  }
  if (k === "band")
    return tiles.length % 4 === 0 ? lin("#14438a") : tiles.length % 2 ? lin("#efe6d2") : lin("#e4d9c2");
  if (k === "robe") {
    const fold = 0.5 + 0.5 * sin(x / 34 + 2.2 * sin(y / 120) + (x < CX ? 0 : 1.5)),
      edge = to([collar, flip(collar)], x, y);
    if (edge < 24) return pick(GOLD, 0.5);
    if (edge < 42) return lin("#8e1f2a");
    if (rnd() < 0.05) return pick(GOLD, 0.6);
    return pick(ROBE, clamp(0.02 + 0.62 * fold ** 2.4 - 0.15 * smooth(540, 1000, x)));
  }
  return pick(GOLD, 0.25 + 0.6 * rnd() + 0.12 * smooth(900, 200, y));
}
// ---- Lay the glass: row after row along the lines, each piece where there is room.
const GW = 1080,
  GH = 1920,
  full = new Uint8Array(GW * GH),
  tiles = [];
const corners = (x, y, a, w, h) => {
  const c = cos(a),
    s = sin(a);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([p, q]) => [x + (p * w * c - q * h * s) / 2, y + (p * w * s + q * h * c) / 2]);
};
const room = (x, y, a, w, h) => {
  const c = cos(a),
    s = sin(a);
  let hit = 0;
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const u = (i / 4.3) * w,
        v = (j / 4.3) * h,
        px = (x + u * c - v * s) | 0,
        py = (y + u * s + v * c) | 0;
      if (px >= 0 && py >= 0 && px < GW && py < GH && full[py * GW + px]) hit++;
    }
  return hit;
};
const lay = (x, y, a, w, h, k) => {
  const c = cos(a),
    s = sin(a),
    r = (w + h) / 1.6;
  for (let j = max(0, floor(y - r)); j <= min(GH - 1, y + r); j++)
    for (let i = max(0, floor(x - r)); i <= min(GW - 1, x + r); i++) {
      const u = (i + 0.5 - x) * c + (j + 0.5 - y) * s,
        v = -(i + 0.5 - x) * s + (j + 0.5 - y) * c;
      if (abs(u) < w / 2 && abs(v) < h / 2) full[j * GW + i] = 1;
    }
  const j = () => (rnd() - 0.5) * min(w, h) * 0.13,
    gap = k === "pupil" ? 0 : 1.9;
  const tilt = rnd() * TAU,
    steep = k === "gold" || k === "band" ? 0.05 + 0.24 * rnd() : 0.03 + 0.12 * rnd();
  tiles.push({
    k,
    x,
    y,
    h: max(w, h),
    c: colour(k, x, y),
    p:
      k === "pupil" || k === "eye"
        ? Array.from({ length: 9 }, (_, i) => {
            const b = (i / 9) * TAU + 0.25 * (rnd() - 0.5),
              q = 14.5 * (0.94 + 0.1 * rnd());
            return [cos(b) * q, sin(b) * q];
          })
        : k === "band"
          ? Array.from({ length: 12 }, (_, i) => [
              cos((i / 12) * TAU) * w * 0.47,
              sin((i / 12) * TAU) * h * 0.47,
            ])
          : corners(0, 0, a, w - gap, h - gap).map(([p, q]) => [p + j(), q + j()]),
    n: [cos(tilt) * steep, sin(tilt) * steep],
    s: rnd() * 1000,
    l: 0.86 + 0.28 * rnd(),
    a,
  });
};
const fields = {};
const STEP = 3,
  FW = GW / STEP,
  FH = GH / STEP,
  name = new Array((FW + 1) * (FH + 1));
function plan() {
  for (let j = 0; j <= FH; j++)
    for (let i = 0; i <= FW; i++) name[j * (FW + 1) + i] = what(i * STEP + 0.01, j * STEP + 0.01);
  for (const e of [0, 1]) {
    lay(EX[e], EY - 11, 0, 29, 29, "pupil");
    lay(EX[e] - 15, EY - 26, 0.5, 10.5, 9.5, "glint");
  }
  for (const [x, y] of SUNS) lay(x, y, 0, 29, 29, "eye");
  const far = (k, x, y) => {
    if (k === "sun") return min(...SUNS.map((c) => hypot(x - c[0], y - c[1])));
    if (k === "iris") return hypot(x - EX[x < CX ? 0 : 1], y - EY + 11) - 15.5;
    const g = (fields[k] ??= new Float32Array((FW + 1) * (FH + 1)).fill(-1)),
      u = clamp(x / STEP, 0, FW - 0.001),
      v = clamp(y / STEP, 0, FH - 0.001),
      i = floor(u),
      j = floor(v),
      get = (i, j) => {
        const o = j * (FW + 1) + i;
        if (g[o] < 0) g[o] = to(WAYS[k], i * STEP, j * STEP);
        return g[o];
      };
    return mix(mix(get(i, j), get(i + 1, j), u - i), mix(get(i, j + 1), get(i + 1, j + 1), u - i), v - j);
  };
  const way = (k, x, y) => {
    const e = 2.5,
      gx = far(k, x + e, y) - far(k, x - e, y),
      gy = far(k, x, y + e) - far(k, x, y - e),
      l = hypot(gx, gy) || 1;
    return [gx / l, gy / l];
  };
  for (const k of [
    "iris",
    "lash",
    "low",
    "white",
    "brow",
    "nose",
    "lips",
    "band",
    "skin",
    "neck",
    "hair",
    "robe",
    "sun",
    "gold",
  ]) {
    const s = SIZE[k],
      spots = [];
    for (let j = 0; j <= FH; j++)
      for (let i = 0; i <= FW; i++)
        if (name[j * (FW + 1) + i] === k) spots.push([i * STEP, j * STEP, far(k, i * STEP, j * STEP)]);
    const first = k === "brow" || k === "nose" ? 0 : k === "band" ? 31 : 0;
    const rows = new Map();
    for (const q of spots) {
      const r = k === "brow" ? Math.round(q[2] / s) : floor((q[2] - first) / s);
      (rows.get(r) ?? rows.set(r, []).get(r)).push(q);
    }
    for (const r of [...rows.keys()].sort((a, b) => a - b)) {
      const level = k === "brow" || k === "nose" ? r * s : first + (r + 0.5) * s;
      for (const [sx, sy] of rows.get(r))
        for (const dir of [1, -1]) {
          let x = sx,
            y = sy;
          for (let n = 0; n < 400; n++) {
            for (let q = 0; q < 2; q++) {
              const g = way(k, x, y),
                d = far(k, x, y) - level;
              if (k !== "brow" && k !== "nose") {
                x -= g[0] * d;
                y -= g[1] * d;
              }
            }
            if (
              x < -4 ||
              y < -4 ||
              x > GW + 4 ||
              y > GH + 4 ||
              (x > 2 && y > 2 && x < GW - 2 && y < GH - 2 && what(x, y) !== k)
            )
              break;
            const g = way(k, x, y),
              a = atan2(g[1], g[0]) + PI / 2,
              w = s * (k === "band" ? 1 : 0.86 + 0.34 * rnd());
            if (room(x, y, a, w, s) > 1) break;
            lay(x, y, a, w, s, k);
            x += cos(a) * w * dir;
            y += sin(a) * w * dir;
          }
        }
    }
    // What is left open gets smaller, cut pieces.
    if (k !== "band")
      for (const q of [0.72, 0.5, 0.36])
        for (const [x, y] of spots) {
          if (full[y * GW + x] || x >= GW || y >= GH) continue;
          const g = way(k, x, y),
            a = atan2(g[1], g[0]) + PI / 2;
          if (room(x, y, a, s * q, s * q) <= (q < 0.4 ? 3 : 1)) lay(x, y, a, s * q, s * q, k);
        }
  }
}
plan();
// The order in which they come: her first eye, piece by piece; the face around it; hair, pearls, gold; and
// after a long wait the other eye.
const count = {},
  key = (t) => t.k + (t.x < CX ? 0 : 1);
for (const t of tiles) t.i = count[key(t)] = (count[key(t)] ?? -1) + 1;
const SUN = SUNS.map((_, n) => 25.5 + [0, 3.2, 1.7, 5.6, 4.4, 7, 8][n]);
function arrival(t) {
  const right = t.x > CX,
    { x, y, k } = t,
    u = t.i / (count[key(t)] || 1),
    d = hypot(x - SEED[0], y - SEED[1]),
    out = right ? (x - EX[1]) / 98 : (EX[0] - x) / 98,
    any = 0.5 * (rnd() - 0.5);
  if (k === "pupil") return right ? 47.5 : -9;
  if (k === "glint") return right ? LOOK : 8.2;
  if (k === "iris") return right ? 44.3 + 2.5 * u ** 0.8 : 1.0 + 4.5 * u ** 0.72;
  if (k === "white") return (right ? 43.2 : 5) + 1.9 * clamp(abs(out)) + 0.4 * any;
  if (k === "lash" || k === "low")
    return (right ? 42.2 : 5.5) + (k === "low" ? 0.5 : 0) + 0.9 * (out + 1) + 0.3 * any;
  if (k === "brow") return (right ? 14.6 : 8.7) + (2.6 * (abs(x - CX) - 40)) / 200 + 0.3 * any;
  if (k === "nose") return 12 + (4 * (y - 730)) / 260 + 0.3 * any;
  if (k === "lips") return 18.3 + (2.8 * (x - 456)) / 168 + 0.4 * any;
  if (k === "skin") return 8.7 + 12.6 * clamp((d - 70) / 620) ** 0.85 + any;
  if (k === "hair")
    return (
      17.5 +
      15 * clamp((y - 520) / 1400) ** 0.8 +
      (right ? 1.4 : 0) +
      min(4, to([FACE], x, y) / 42) +
      1.2 * any
    );
  if (k === "band") return 23.6 + 4.6 * clamp((x - 250) / 580) ** 0.85;
  if (k === "neck") return 21.5 + (4.8 * (y - 1150)) / 500 + any;
  if (k === "robe") return 27.5 + 9.5 * clamp((y - 1380) / 560) ** 0.8 + abs(x - CX) / 300 + 1.4 * any;
  const suns = SUNS.map(([a, b, r], n) => [hypot(x - a, y - b), r, SUN[n]]);
  if (k === "eye") return suns.find((q) => q[0] < 2)[2];
  if (k === "sun") {
    const q = suns.find((q) => q[0] < q[1] + 5);
    return q[2] + 0.5 + (2.3 * q[0]) / q[1] + 0.5 * any;
  }
  const edge = to([right ? RIGHT : LEFT], x, y);
  return min(
    41.2 + any,
    29 + edge / 27 + 2.4 * any,
    ...suns.map((q) => q[2] + 2.9 + (q[0] - q[1]) / 34 + 1.6 * any),
  );
}
for (const t of tiles) {
  t.at = arrival(t);
  // And how they leave: from the rims inward, her first eye last, its pupil never.
  const d = hypot(t.x - SEED[0], t.y - SEED[1]),
    first = t.x < CX && ["iris", "white", "lash", "low", "glint"].includes(t.k);
  t.off =
    t.k === "pupil" && t.x < CX
      ? 99
      : t.k === "iris" && first
        ? 60.3 - 1.3 * (t.i / count.iris0)
        : t.k === "glint" && first
          ? 59.2
          : first
            ? 59.1 - 0.9 * clamp(d / 110) + 0.3 * rnd()
            : GO + 3.7 * (1 - clamp((d - 60) / 1240) ** 0.55) + 0.9 * rnd() ** 2;
  // Closed: what this piece shows when the eye is shut.
  const e = t.x < CX ? 0 : 1,
    l = lid(t.x, e);
  if (l && ["pupil", "iris", "white", "lash", "glint"].includes(t.k)) {
    const low = t.y > l[1] - 11;
    t.shut = low ? pick(LINE, 0.15) : pick(SKIN, 0.62 + 0.14 * smooth(l[0], l[1], t.y) - (e ? 0.1 : 0));
    t.turn = clamp((t.y - l[0]) / (l[1] - l[0]));
  }
}
tiles.sort((a, b) => a.at - b.at);
const LIME = lin("#cbbfa9"),
  BED = lin("#8d7d68");
// A smooth way through a list of [second, value], that never overshoots.
const VIEW = [
  [0, 9.5],
  [1, 9.4],
  [7.4, 4.7],
  [10.8, 4.1],
  [20, 1.72],
  [33, 1],
  [55, 1],
  [60.5, 9.5],
  [62.1, 9.5],
].map(([a, b]) => [a, Math.log(b)]);
function track(list, t) {
  const n = list.length,
    step = (i) => (list[i + 1][1] - list[i][1]) / (list[i + 1][0] - list[i][0]),
    slope = (i) => {
      if (i === 0 || i === n - 1) return 0;
      const a = step(i - 1),
        b = step(i);
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    };
  let i = 0;
  while (i < n - 2 && list[i + 1][0] < t) i++;
  const h = list[i + 1][0] - list[i][0],
    u = clamp((t - list[i][0]) / h),
    v = u * u,
    w = v * u;
  return (
    (2 * w - 3 * v + 1) * list[i][1] +
    (w - 2 * v + u) * h * slope(i) +
    (3 * v - 2 * w) * list[i + 1][1] +
    (w - v) * h * slope(i + 1)
  );
}
// How far an eye is shut: the first one tries a blink as soon as it is there.
const shut = (t, right) => {
  const once = (a, down, stay, up) =>
    smooth(a, a + down, t) * (1 - smooth(a + down + stay, a + down + stay + up, t));
  return right
    ? max(once(51.1, 0.3, 0.12, 0.45), smooth(CLOSE, CLOSE + 0.8, t))
    : max(
        once(9.5, 0.28, 0.1, 0.4),
        once(41.3, 0.3, 0.1, 0.5),
        once(51.1, 0.3, 0.12, 0.45),
        once(CLOSE, 0.8, 2.3, 0.9),
      );
};
function shot(t, W, H) {
  const S = W / 1080,
    pic = new Float32Array(W * H * 3),
    zoom = exp(track(VIEW, t)),
    see = smooth(9.5, 1, zoom) ** 0.9,
    k0 = (1 / zoom - 1 / 9.5) / (1 - 1 / 9.5),
    cx = mix(SEED[0], 540, k0),
    cy = mix(SEED[1], 960, k0),
    Z = S * zoom,
    X = (x) => (x - cx) * Z + W / 2,
    Y = (y) => (y - cy) * Z + H / 2 - (1 - k0) * 40 * S;
  // A flame that is carried past her.
  const turn = (t * TAU * 4) / SECONDS - 1.5,
    // The flame sinks while her second eye stays away, and comes up as she sees.
    dim = 1 - 0.56 * smooth(38.5, 41.8, t) * (1 - smooth(47.3, 49.6, t)),
    lamp = [540 + 620 * sin(turn) * mix(0.35, 1, see), 560 + 260 * cos(turn), 520],
    flick = dim * (1 + 0.035 * sin(t * 9) + 0.03 * sin(t * 14.3 + 1)),
    wave = t > LOOK + 0.3 ? (t - LOOK - 0.3) * 520 : -1e4,
    glad = 1 + 0.75 * smooth(LOOK + 0.3, LOOK + 2.6, t) * (1 - smooth(CLOSE, GO + 2, t));
  const lit = (x, y) => {
    const d2 = ((x - lamp[0]) / 900) ** 2 + ((y - lamp[1]) / 1150) ** 2;
    return flick * (0.34 + 0.86 / (1 + 1.25 * d2));
  };
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = (i + 0.5 - W / 2) / Z + cx,
        y = (j + 0.5 - H / 2 + (1 - k0) * 40 * S) / Z + cy,
        rough = fbm(x / 60, y / 60, 2, 5) + 0.5 * fbm(x / 9, y / 9, 3, 4),
        r2 = fbm((x + 1.2) / 60, (y + 1.2) / 60, 2, 5) + 0.5 * fbm((x + 1.2) / 9, (y + 1.2) / 9, 3, 4),
        l = lit(x, y) * (0.82 + 0.16 * rough - clamp((r2 - rough) * 1.5, -0.3, 0.3)),
        o = (j * W + i) * 3;
      for (let k = 0; k < 3; k++) pic[o + k] = LIME[k] * l * [1, 0.93, 0.8][k];
    }
  // Once the glass is in, the lime between it lies in shadow.
  const poly = (pts, paint) => {
    let x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9;
    for (const [x, y] of pts) {
      x0 = min(x0, x);
      x1 = max(x1, x);
      y0 = min(y0, y);
      y1 = max(y1, y);
    }
    if (x1 < 0 || y1 < 0 || x0 > W || y0 > H) return;
    const n = pts.length,
      e = pts.map((p, i) => {
        const q = pts[(i + 1) % n],
          dx = q[0] - p[0],
          dy = q[1] - p[1],
          l = hypot(dx, dy) || 1;
        return [dy / l, -dx / l, -(dy * p[0] - dx * p[1]) / l];
      });
    for (let j = max(0, floor(y0 - 1)); j <= min(H - 1, y1 + 1); j++)
      for (let i = max(0, floor(x0 - 1)); i <= min(W - 1, x1 + 1); i++) {
        let d = -1e9,
          side = 0;
        for (let q = 0; q < n; q++) {
          const v = e[q][0] * (i + 0.5) + e[q][1] * (j + 0.5) + e[q][2];
          if (v > d) {
            d = v;
            side = q;
          }
        }
        if (d < 0.5) paint((j * W + i) * 3, clamp(0.5 - d), -d, i, j, e[side]);
      }
  };
  const shuts = [shut(t, false), shut(t, true)];
  for (const g of tiles) {
    const u = (t - g.at) / (g.at < 9 ? 0.62 : 0.5),
      gone = clamp((t - g.off) / 0.85),
      blink = shuts[g.x < CX ? 0 : 1];
    if (u <= 0 || gone >= 1) continue;
    const e = 1 - (1 - clamp(u)) ** 3,
      high = (1 - e) * 46 + 30 * gone,
      big = 1 + (1 - e) * 0.9 + 0.35 * gone,
      spin = ((1 - e) * 1.1 + gone * gone * 1.6) * (g.s % 2 > 1 ? 1 : -1),
      fall = 150 * gone * gone,
      c0 = cos(spin),
      s0 = sin(spin);
    // A piece that turns over: thin for a moment, then its other side.
    let other = 0,
      thin = 1;
    if (g.shut && blink > 0) {
      const f = clamp(blink * 1.9 - 0.9 * g.turn);
      other = f > 0.5;
      thin = max(0.06, abs(cos(f * PI)));
    }
    const pts = g.p.map(([a, b]) => {
      const q = [a * c0 - b * s0, (a * s0 + b * c0) * thin];
      return [X(g.x + q[0] * big), Y(g.y - high * 0.5 + fall + q[1] * big)];
    });
    const ld = [lamp[0] - g.x, lamp[1] - g.y, lamp[2]],
      ll = hypot(...ld),
      n = [g.n[0], g.n[1], 1],
      nl = hypot(...n),
      hv = [ld[0] / ll, ld[1] / ll, ld[2] / ll + 1],
      hl = hypot(...hv),
      spec = clamp((n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]) / nl / hl),
      gold =
        ((g.k === "sun" || g.k === "gold") && g.c[0] > 0.2 && g.c[1] > 0.08) ||
        (g.k === "robe" && g.c[0] > 0.25 && g.c[2] < 0.15),
      dw = hypot(g.x - EX[1], g.y - EY) - wave,
      pulse = exp(-((dw / (dw > 0 ? 70 : 330)) ** 2)) * (gold ? 1 : 0.28),
      shine = gold
        ? spec ** 26 * 2.1 + spec ** 160 * 3
        : g.k === "pupil"
          ? 0
          : spec ** 60 * 0.2 + spec ** 400 * 0.5,
      l = lit(g.x, g.y),
      base = other ? g.shut : g.c,
      near = Z * g.h,
      show = smooth(0, 0.25, u) * (1 - gone) ** 1.3;
    const col = base.map((v, k) => {
      const warm = [1, 0.9, 0.72][k];
      return gold
        ? v * warm * ((0.28 * l + shine * l * 0.62) * glad + pulse * 1.05) * g.l
        : v * warm * l * 1.06 * g.l * (1 + pulse) + shine * l * 0.3 * warm;
    });
    // Its shadow on the lime, then the dark joint, then the glass.
    const drop = (1.6 + high * 0.55) * Z,
      dir = [-ld[0] / ll, -ld[1] / ll];
    poly(
      pts.map(([x, y]) => [x + dir[0] * drop, y + dir[1] * drop + high * 0.5 * Z]),
      (o, a) => {
        const q = a * (0.5 - 0.3 * (1 - e)) * show;
        for (let k = 0; k < 3; k++) pic[o + k] = mix(pic[o + k], BED[k] * 0.16, q);
      },
    );
    const mx = X(g.x),
      my = Y(g.y - high * 0.5 + fall),
      grow_ = 1 + 5.2 / g.h;
    if (e > 0.6 && gone === 0)
      poly(
        pts.map(([x, y]) => [mx + (x - mx) * grow_, my + (y - my) * grow_]),
        (o, a) => {
          for (let k = 0; k < 3; k++) pic[o + k] = mix(pic[o + k], BED[k] * 0.1, a * 0.5 * smooth(0.6, 1, e));
        },
      );
    poly(pts, (o, a, deep, i, j, side) => {
      a *= show;
      let m = 1,
        add = 0;
      const bevel = exp(-deep / max(0.6, near * 0.055));
      m += bevel * 0.5 * clamp(-(side[0] * dir[0] + side[1] * dir[1]), -0.8, 1);
      if (near > 9) {
        const x = (i - X(g.x)) / Z,
          y = (j - my) / Z,
          f = smooth(9, 26, near);
        m += f * (0.2 * fbm(x / 5 + g.s, y / 5, 1, 4) + 0.12 * noise(x / 1.1 + g.s, y / 1.1, 3));
        add =
          f *
          0.5 *
          exp(
            -(
              ((x * 0.8 +
                y * 0.6 +
                7 -
                (g.k === "pupil" ? 7 + 5.5 * sin((t * TAU * 13) / SECONDS + 0.5) : 3.6) +
                0.9 * noise(x / 3, y / 3, g.s)) /
                1.7) **
              2
            ),
          ) *
          (0.25 + 0.5 * clamp(noise(x / 6, y / 6, g.s) + 0.5)) *
          smooth(14, 120, near) *
          l;
      }
      for (let k = 0; k < 3; k++) pic[o + k] = mix(pic[o + k], col[k] * m + add * [0.9, 0.95, 1][k], a);
    });
  }
  const bright = pic.map((v) => max(0, v - 0.75)),
    glow = blur(bright, W, H, max(1, Math.round(9 * S))),
    wide = blur(bright, W, H, max(1, Math.round(38 * S)));
  for (let i = 0; i < pic.length; i++) {
    const v = pic[i] + 0.45 * glow[i] + 0.5 * wide[i];
    pic[i] = v < 0.65 ? v : 0.65 + 0.35 * (1 - exp(-(v - 0.65) / 0.35));
  }
  return pic;
}
await run(import.meta.url, { seconds: SECONDS, still: 53, shot });
