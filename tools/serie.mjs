// A channel of works, each one thread. The thread leaves on the left and comes in on the right of the next,
// at the same height and in the same colour. node tools/serie.mjs <work> <out> [wide] [first until]
import { spawn } from "node:child_process";
const [work, out, w = "1080", first = "0", until = "1e9"] = process.argv.slice(2);
const W = +w,
  H = ((W * 16) / 9) | 0,
  U = W / 1080,
  RATE = +(process.env.RATE ?? 30),
  LONG = +(process.env.LONG ?? 27),
  STILL = process.env.STILL;
const round = Math.round;
const { sin, cos, PI, exp, hypot, min, max, floor, ceil, abs, sqrt, pow } = Math,
  TAU = PI * 2;
const mix = (a, b, t) => a + (b - a) * t,
  clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  ease = (t) => t * t * (3 - 2 * t),
  smooth = (a, b, x) => ease(clamp((x - a) / (b - a)));
let seed = 11;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const plain = (h) => [1, 3, 5].map((k) => (parseInt(h.slice(k, k + 2), 16) / 255) ** 2.2);
const ramp = (list) => {
  const c = list.map(lin);
  return (t) => {
    const x = clamp(t, 0, 0.9999) * (c.length - 1),
      i = floor(x),
      f = x - i;
    return [0, 1, 2].map((k) => mix(c[i][k], c[i + 1][k], f));
  };
};

const LINKS = [
  "#8fb8a0",
  "#b98ac8",
  "#c98a5a",
  "#6f9fc0",
  "#5f8fd0",
  "#c07a90",
  "#d08a60",
  "#58a8a0",
  "#b0a050",
  "#c0806a",
];
const THEMES = {
  bloem: {
    dark: 1,
    ground: ["#2c1238", "#0f0616"],
    main: ["#5a3fd0", "#a838c8", "#e8357f", "#ff7d8c", "#ffc9c0"],
    side: ["#2f7f78", "#6fb79a", "#d3ecc4"],
    spark: ["#ff5fa0", "#ffd27a", "#fff3c8"],
  },
  schelp: {
    dark: 0,
    ground: ["#fbeee2", "#f1d5c2"],
    main: ["#123a5e", "#13707a", "#3f8fa8", "#d9738a", "#e8604a", "#f0925a"],
    side: ["#c2543f", "#e8946a"],
    spark: ["#123a5e", "#13707a"],
  },
  lint: {
    dark: 1,
    ground: ["#0b3230", "#041413"],
    main: ["#ffd98a", "#f2a65a", "#6fd6b4", "#2fa7a0", "#e9f2b8", "#ffd98a"],
    side: ["#ffd98a", "#f2a65a"],
    spark: ["#fff3c8", "#ffd98a"],
  },
  inkt: {
    dark: 0,
    ground: ["#eaf1f8", "#cddcec"],
    main: ["#f0703f", "#d81e5b", "#7a2bb8", "#2f35c0", "#141a4a"],
    side: ["#2f35c0", "#141a4a"],
    spark: ["#f0703f", "#d81e5b"],
  },
  veer: {
    dark: 1,
    ground: ["#111d4a", "#060a1e"],
    main: ["#3fd0c8", "#4a8cff", "#8f7bff", "#ffd9a0"],
    side: ["#e8f2ff", "#9fc4ff"],
    spark: ["#ffd9a0", "#ffffff"],
  },
  vlinder: {
    dark: 0,
    ground: ["#fdf4d6", "#f6dfa0"],
    main: ["#3a1450", "#a01a68", "#e0353a", "#f07a1c", "#e8a010"],
    side: ["#3a1450", "#5a2060"],
    spark: ["#1f5f8f", "#3a1450"],
  },
  kwal: {
    dark: 1,
    ground: ["#0a3244", "#03101a"],
    main: ["#ffe3ec", "#ff9fc0", "#c77bff", "#5fc8ff"],
    side: ["#ff9fc0", "#8a8cff", "#4fd0e0"],
    spark: ["#ffffff", "#ffd0e0"],
  },
  varen: {
    dark: 0,
    ground: ["#eef7e8", "#cfe6cf"],
    main: ["#0c4a3c", "#1f7a4c", "#5f9f30", "#b8902a"],
    side: ["#6a3a20", "#0c4a3c"],
    spark: ["#b8902a", "#d0702a"],
  },
  planeet: {
    dark: 1,
    ground: ["#3a1016", "#120406"],
    main: ["#ffe0a8", "#ff9a5a", "#e8405a", "#8a3ab0"],
    side: ["#ffd9b0", "#ff8f7a", "#b06ad8"],
    spark: ["#ffffff", "#ffe0a8"],
  },
};
const ORDER = Object.keys(THEMES),
  TURN = ORDER.indexOf(work),
  LOOK = THEMES[work],
  DARK = LOOK.dark;
const lin = (h) => (DARK ? plain(h) : plain(h).map((v) => -Math.log(max(0.012, v))));
const main = ramp(LOOK.main),
  side = ramp(LOOK.side),
  spark = ramp(LOOK.spark),
  comes = ramp([LINKS[TURN], LOOK.side[0]]),
  goes = ramp([LOOK.side.at(-1), LINKS[TURN + 1]]);
const path = [];
const add = (x, y, c, a = 0.5, wide = 1.2) => path.push([x, y, c, a, wide]);
const EDGE = 1470,
  STRONG = DARK ? 1 : 0.8;
const spin = (p, ax, ay, az) => {
  let [x, y, z] = p;
  [y, z] = [y * cos(ax) - z * sin(ax), y * sin(ax) + z * cos(ax)];
  [x, z] = [x * cos(ay) + z * sin(ay), z * cos(ay) - x * sin(ay)];
  return [x * cos(az) - y * sin(az), x * sin(az) + y * cos(az), z];
};
const curve = (p, t) => {
  const q = 1 - t;
  return [0, 1].map(
    (k) => q ** 3 * p[0][k] + 3 * q * q * t * p[1][k] + 3 * q * t * t * p[2][k] + t ** 3 * p[3][k],
  );
};
const stem = (p, c, a = 0.95, wide = 2.4) => {
  const n = 170;
  for (let i = 0; i <= n; i++) {
    const [x, y] = curve(p, i / n);
    add(x, y, c(i / n), a, wide);
  }
};
// From the edge to a place, arriving in a direction; and from there out again.
const enter = (to, [dx, dy], hold = 220) =>
  stem([[1110, EDGE], [860, EDGE], [to[0] - dx * hold, to[1] - dy * hold], to], comes);
const leave = (from, [dx, dy], hold = 220) =>
  stem([from, [from[0] + dx * hold, from[1] + dy * hold], [220, EDGE], [-30, EDGE]], goes);
const heading = () => {
  const [a, b] = [path.at(-3), path.at(-1)],
    l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};
const here = () => path.at(-1).slice(0, 2);
function swell({ loops, least = 0.1, put, look, body, wide = 1, steps = 150 }) {
  const n = loops * steps,
    sway = rnd() * TAU,
    sway2 = rnd() * TAU;
  for (let i = 0; i <= n; i++) {
    const turn = (i / steps) * TAU,
      grown = i / n,
      s = mix(least, 1, grown ** 0.86),
      a = (1 - cos(turn)) / 2,
      hand = 1 + 0.01 * sin(turn * 0.37 + sway) + 0.007 * sin(turn * 0.61 + sway2);
    const u = s * a * hand,
      v = sin(turn) * s * body(a) * wide,
      [x, y] = put(u, v, s, a),
      [c, strong] = look(u, v, s, a);
    add(x, y, c, strong * STRONG, mix(1.5, 1, min(1, grown * 6)) * (grown > 1 - 1.2 / loops ? 1.7 : 1.15));
  }
}
// A leaf in the plane. `up` is which way the thread runs at its foot.
const leaf = (x, y, way, long, bend, loops, up, c = side, wide = 0.3, strong = 0.42, steps = 150) => {
  const d = [cos(way), sin(way)],
    e = [-d[1], d[0]],
    turn = e[1] < 0 === up < 0 ? 1 : -1;
  swell({
    loops,
    wide,
    steps,
    body: (a) => 0.55 + 0.75 * a * (1.3 - a),
    put: (u, v) => {
      const b = v * turn + bend * u * u;
      return [x + (d[0] * u + e[0] * b) * long, y + (d[1] * u + e[1] * b) * long];
    },
    look: (u, v, s) => [c(0.1 + 0.85 * u), strong * (0.75 + 0.5 * s ** 8)],
  });
};
const works = {
  bloem() {
    const HX = 545,
      HY = 745,
      R0 = 6,
      see = (p) => {
        const [x, y, z] = spin(p, 0.46, -0.2, 0),
          s = 3000 / (3000 + z);
        return [HX + x * s, HY + y * s];
      };
    enter([566, 1300], [-0.1, -1], 200);
    leaf(566, 1300, -0.55, 300, -0.2, 24, -1);
    const foot = (turn) => see([R0 * cos(turn), R0 * sin(turn), 0]);
    const start = PI / 2 - 0.2,
      f0 = foot(start),
      f1 = foot(start + 0.05),
      go = [f1[0] - f0[0], f1[1] - f0[1]],
      gl = hypot(...go);
    stem([[566, 1300], [560, 1180], [f0[0] - (go[0] / gl) * 70, f0[1] + 190], f0], side);
    // Ring after ring, neighbour after neighbour. Between two petals the thread runs along the heart.
    const rings = [
      { count: 5, long: 205, lift: 1.02, curl: 0.1, wide: 0.45, loops: 34, tone: [0.02, 0.62] },
      { count: 7, long: 345, lift: 0.66, curl: 0.42, wide: 0.43, loops: 54, tone: [0.04, 0.82] },
      { count: 9, long: 482, lift: 0.3, curl: 0.58, wide: 0.39, loops: 74, tone: [0.08, 1] },
    ];
    let at = start;
    rings.forEach((ring, index) => {
      for (let p = 0; p < ring.count; p++) {
        const next = at + (p ? TAU / ring.count : index ? (TAU / ring.count) * 0.62 : 0);
        if (p || index)
          for (let i = 1; i <= 24; i++) {
            const [x, y] = foot(mix(at, next, i / 24));
            add(x, y, main(0.05), 0.5, 1.2);
          }
        at = next;
        const own = at,
          long = ring.long * mix(0.94, 1.07, rnd()),
          r1 = rnd() * TAU,
          r2 = rnd() * TAU,
          lean = (rnd() - 0.5) * 0.14,
          lift = ring.lift + (rnd() - 0.5) * 0.1;
        // How the middle of the petal runs through space, from its foot to its tip.
        const spine = [[R0, 0, lift]];
        for (let i = 1; i <= 110; i++) {
          const u = i / 100,
            a = lift - ring.curl * u * u * 1.15,
            [r, z] = spine[i - 1];
          spine.push([r + (cos(a) * long) / 100, z + (sin(a) * long) / 100, a]);
        }
        swell({
          loops: ring.loops,
          least: 0.09,
          wide: ring.wide,
          body: (a) => 0.5 + 1.15 * a ** 1.2 * (1.25 - 0.75 * a * a),
          put: (u, v) => {
            const q = clamp(u * 100, 0, 108.9),
              i = floor(q),
              f = q - i,
              [r, z, a] = spine[i].map((value, k) => mix(value, spine[i + 1][k], f));
            const n = v / ring.wide,
              cup = 0.22 * long * n * n * (1 - 0.7 * u),
              ruf = long * 0.045 * u ** 3 * sin(n * 4.2 + r2) + long * 0.01 * u ** 5 * sin(n * 7.3 + r1);
            const side = (v + lean * u * u) * long,
              x =
                r -
                sin(a) * (cup + ruf) +
                long * (0.034 * sin(n * 2.7 + r1) - 0.045 * exp(-n * n * 9)) * u ** 6,
              zz = z + cos(a) * (cup + ruf);
            return see([x * cos(own) - side * sin(own), x * sin(own) + side * cos(own), -zz]);
          },
          look: (u, v, s) => [
            main(mix(...ring.tone, clamp(u * 0.85 + 0.15 * s))),
            [0.3, 0.25, 0.23][index] * clamp(u * 2.6 + 0.16) * (0.85 + 0.35 * u) * (0.85 + 0.6 * s ** 12),
          ],
        });
      }
    });
    // Last, back in the heart: thin loops with a grain of light at their end.
    mark = path.length;
    for (let i = 0, many = 34; i < many; i++) {
      const next = at + 2.399963;
      for (let k = 1; k <= 20; k++) {
        const [x, y] = foot(mix(at, next, k / 20));
        add(x, y, spark(0), 0.35, 1);
      }
      at = next;
      const long = 70 + 62 * sqrt((i + 1) / many) + rnd() * 16,
        rise = mix(1.25, 0.55, i / many),
        own = at;
      for (let k = 0; k <= 90; k++) {
        const turn = (k / 90) * TAU,
          a = (1 - cos(turn)) / 2,
          side = sin(turn) * 3.2 * (0.5 + a),
          e = rise - 0.35 * a * a,
          r = R0 + cos(e) * long * a,
          z = sin(e) * long * a;
        const [x, y] = see([r * cos(own) - side * sin(own), r * sin(own) + side * cos(own), -z]);
        add(x, y, spark(a), 0.45 + (a > 0.985 ? 5 : 0), a > 0.985 ? 4 : 1.1);
      }
    }
    {
      const [x, y] = here();
      stem(
        [
          [x, y],
          [x + 30, y + 170],
          [580, 1120],
          [540, 1260],
        ],
        side,
        0.8,
        1.8,
      );
      stem(
        [
          [540, 1260],
          [520, 1330],
          [528, 1370],
          [520, 1410],
        ],
        side,
        0.8,
        2.0,
      );
    }
    leaf(520, 1410, PI + 0.42, 310, 0.2, 24, 1);
    leave([520, 1410], [-0.1, 1], 60);
  },
  schelp() {
    const turns = 3.05,
      grow = 0.176,
      R = 500,
      C = [625, 745],
      wind = 470,
      all = turns * TAU,
      see = (p) => {
        const [x, y, z] = spin([-p[0], p[1], p[2]], 0.34, -0.36, -0.62),
          s = 3000 / (3000 + z);
        return [C[0] + x * s, C[1] + y * s];
      };
    const place = (a, f, share = 1) => {
      const r = R * exp(grow * (a - all)),
        tube = r * 0.47 * share * (1 + 0.02 * sin(a * 22)),
        x = r * 0.72 + tube * cos(f),
        z = tube * sin(f) * 0.86;
      return see([x * cos(a), x * sin(a), z]);
    };
    enter(place(0, 0), [-0.5, -0.8], 420);
    const n = wind * 90;
    for (let i = 0; i <= n; i++) {
      const g = i / n,
        a = all * g ** 0.8,
        f = g * wind * TAU,
        [x, y] = place(a, f);
      add(
        x,
        y,
        main(0.02 + 0.93 * (a / all) ** 1.7 + 0.05 * sin(f)),
        mix(0.24, 0.46, g) * STRONG * (1 + 0.8 * max(0, sin(a * 22)) ** 6),
        1.1,
      );
    }
    for (let i = 0; i <= 14 * 90; i++) {
      const g = i / 1260,
        [x, y] = place(all + g * 0.05, g * 14 * TAU, 1 + 0.02 * g);
      add(x, y, main(0.97), 0.5 * STRONG, 1.4);
    }
    leave(here(), [-0.5, 0.85], 200);
  },
  lint() {
    const [P, Q] = [3, 8],
      laps = 116,
      n = 1500,
      tilt = (p) => {
        const [x, y, z] = spin(p, -0.34, 0.22, 0.3),
          s = 3200 / (3200 + z);
        return [545 + x * s * 1.0, 790 + y * s * 1.16];
      };
    const at = (t) => {
        const a = t * TAU * P,
          b = t * TAU * Q,
          r = 285 + 118 * cos(b);
        return [r * cos(a), r * sin(a), 150 * sin(b)];
      },
      base = [],
      sides = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        p = at(t),
        q = at(t + 1e-4),
        d = q.map((v, k) => v - p[k]),
        l = hypot(...d),
        T = d.map((v) => v / l),
        c = [0.55 * cos(t * TAU * P), 0.55 * sin(t * TAU * P), 1.4 + 0.3 * sin(t * TAU)],
        o = c[0] * T[0] + c[1] * T[1] + c[2] * T[2];
      let N = c.map((v, k) => v - o * T[k]);
      const m = hypot(...N);
      N = N.map((v) => v / m);
      base.push(p);
      sides.push([N, [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]]]);
    }
    const spot = (i, s) => {
      const t = i / n,
        [N, B] = sides[i],
        tw = t * TAU * 4 + 0.5 * sin(t * TAU * 8),
        e = s * (70 + 22 * sin(t * TAU * 3 + 1)),
        bow = 26 * (1 - s * s) * sin(t * TAU * 4 + 2);
      return tilt(
        base[i].map(
          (v, k) => v + N[k] * (e * cos(tw) - bow * sin(tw)) + B[k] * (e * sin(tw) + bow * cos(tw)),
        ),
      );
    };
    let f = 0;
    for (let i = 0; i < n; i++)
      if (spot(i, 0)[1] - 0.3 * abs(spot(i, 0)[0] - 540) > spot(f, 0)[1] - 0.3 * abs(spot(f, 0)[0] - 540))
        f = i;
    const [a, b] = [spot(f, -1), spot(f + 3, -1)],
      l = hypot(b[0] - a[0], b[1] - a[1]);
    enter(a, [(b[0] - a[0]) / l, (b[1] - a[1]) / l], 190);
    for (let i = 0; i <= laps * n; i++) {
      const s = -1 + (2 * i) / (laps * n),
        k = (f + i) % n,
        [x, y] = spot(k, s);
      add(
        x,
        y,
        main(((k / n) * 2 + 0.04 * s + 1) % 1),
        0.185 * (1 + 1.6 * abs(s) ** 24),
        abs(s) > 0.98 ? 1.7 : 1.1,
      );
    }
    leave(here(), [-0.85, 0.5], 150);
  },
  inkt() {
    const waves = Array.from({ length: 13 }, (_, i) => {
      const k = TAU / mix(1300, 230, (i / 12) ** 0.7),
        a = rnd() * TAU;
      return [cos(a) * k, sin(a) * k, rnd() * TAU, (1 / k) * mix(0.8, 0.5, i / 12)];
    });
    const speed = (x, y) => {
      let u = 0,
        v = 0;
      for (const [kx, ky, s, a] of waves) {
        const c = cos(x * kx + y * ky + s) * a;
        u += ky * c;
        v -= kx * c;
      }
      return [u, v];
    };
    const moved = (x, y) => {
      for (let s = 0; s < 13; s++) {
        const [u, v] = speed(x, y),
          [p, q] = speed(x + u * 2.6, y + v * 2.6);
        x += p * 5.2;
        y += q * 5.2;
      }
      return [545 + x * 0.88, 845 + y * 0.88];
    };
    enter(moved(0, 0), [-0.35, -0.93], 330);
    const turns = 170;
    let turn = 0;
    while (turn < turns) {
      const g = turn / turns,
        share = g + (0.88 * sin(g * 44)) / 44,
        R = 4 + 400 * share ** 0.9;
      const a = turn * TAU + 2.0,
        [x, y] = moved(cos(a) * R * 0.95, sin(a) * R * 1.28);
      add(x, y, main(share), 0.62 * (0.85 + 0.3 * sin(a * 3 + turn * 0.05)), 1.35);
      turn += 1 / (90 + 420 * share);
    }
    leave(here(), [-0.75, 0.6], 150);
  },
  veer() {
    const shaft = (t) =>
        curve(
          [
            [640, 1400],
            [560, 1080],
            [330, 840],
            [545, 420],
          ],
          t,
        ),
      many = 250;
    enter([640, 1400], [-0.45, -0.9], 200);
    for (let i = 0; i <= 40; i++) {
      const [x, y] = shaft((i / 40) * 0.13);
      add(x, y, side(0), 0.95, 2.4);
    }
    const barb = (t, way, back) => {
      const p = shaft(t),
        q = shaft(min(1, t + 0.01)),
        l = hypot(q[0] - p[0], q[1] - p[1]) || 1,
        d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l],
        e = [-d[1] * way, d[0] * way],
        x = (t - 0.13) / 0.87,
        long =
          315 *
          sin(PI * clamp(x * 0.93 + 0.05)) ** 0.62 *
          (way > 0 ? 1 : 0.82) *
          (1 - 0.16 * (sin(x * 47 + way) > 0.93 ? 1 : 0)) *
          (0.97 + 0.03 * sin(x * 190)),
        pts = [];
      for (let i = 0; i <= 44; i++) {
        const s = back ? 1 - i / 44 : i / 44,
          o = s * long * (1 - 0.3 * x ** 8),
          up = o * (0.42 + 0.62 * s + 1.5 * x ** 7);
        pts.push([
          p[0] + e[0] * o * (1 - 0.18 * s) * (1 - 0.72 * x ** 7) + d[0] * up,
          p[1] + e[1] * o * (1 - 0.18 * s) * (1 - 0.72 * x ** 7) + d[1] * up,
          s,
          x,
        ]);
      }
      return pts;
    };
    for (const way of [1, -1])
      for (let i = 0; i < many; i++) {
        const t = 0.13 + 0.865 * (way > 0 ? i / many : 1 - i / many),
          eye = (s, x) => exp(-(((s - 0.52) / 0.26) ** 2) - ((x - 0.7) / 0.12) ** 2);
        for (const [x, y, s, along] of barb(t, way, i % 2))
          add(
            x,
            y,
            main(clamp(0.02 + 0.66 * s * (0.6 + 0.5 * along) + 0.75 * eye(s, along))),
            0.42 + 0.42 * s ** 3 + 0.35 * eye(s, along),
            1.15,
          );
      }
    const back = here();
    stem([back, [back[0] + 20, back[1] + 60], [600, 1400], [560, 1440]], side, 0.9, 2.2);
    leave([560, 1440], heading(), 90);
  },
  vlinder() {
    const X = 540,
      Y = 800;
    enter([X, Y + 150], [-0.05, -1], 260);
    stem(
      [
        [X, Y + 150],
        [X - 4, Y + 100],
        [X + 4, Y + 50],
        [X, Y + 10],
      ],
      side,
      0.8,
      2.4,
    );
    const wing = (sx, way, long, wide, loops, tail, dy) => {
      const d = [cos(way) * sx, sin(way)],
        e = [-d[1], d[0]],
        up = rnd();
      swell({
        loops,
        least: 0.06,
        wide,
        body: (a) => 0.42 + 1.25 * a * a * (1.5 - 0.72 * a),
        put: (u, v, s, a) => {
          const n = v / wide,
            edge = u ** 7,
            o = u * (1 + 0.045 * edge * cos(n * 13)) + tail * edge * exp(-(((n - 0.22 * sx) / 0.13) ** 2));
          const b = v - 0.16 * sx * u * u * (tail ? -1 : 1);
          return [X + 7 * sx + (d[0] * o + e[0] * b) * long, Y + dy + (d[1] * o + e[1] * b) * long];
        },
        look: (u, v, s) => [
          main(clamp(0.06 + 0.95 * u - 0.55 * smooth(0.9, 0.985, s))),
          0.4 * clamp(u * 3 + 0.2) * (1 + 0.9 * smooth(0.88, 0.96, s)),
        ],
      });
    };
    for (const sx of [1, -1]) {
      wing(sx, -0.62, 530, 0.42, 66, 0, 0);
      wing(sx, 0.92, 385, 0.46, 50, 0.24, 30);
    }
    for (let i = 0; i <= 60 * 60; i++) {
      const g = i / 3600,
        y = Y - 78 + 285 * g,
        r =
          19 *
          sin(PI * clamp(g * 0.97 + 0.03)) ** 0.6 *
          (1 + 0.1 * sin(g * 60)) *
          (g < 0.16 ? 1.1 : g < 0.42 ? 1.35 : 0.85);
      add(X + cos(g * 60 * TAU) * r, y + sin(g * 60 * TAU) * 3, side(g), 1.1, 1.5);
    }
    {
      const [x, y] = here();
      stem(
        [
          [x, y],
          [X + 26, Y + 20],
          [X + 10, Y - 40],
          [X + 4, Y - 72],
        ],
        side,
        0.5,
        1.2,
      );
      for (const sx of [1, -1]) {
        stem(
          [
            [X + 4, Y - 72],
            [X + 14 * sx, Y - 230],
            [X + 46 * sx, Y - 380],
            [X + 118 * sx, Y - 420],
          ],
          side,
          0.8,
          1.6,
        );
        stem(
          [
            [X + 118 * sx, Y - 420],
            [X + 50 * sx, Y - 374],
            [X + 17 * sx, Y - 230],
            [X + 4, Y - 72],
          ],
          side,
          0.8,
          1.6,
        );
      }
      stem(
        [
          [X + 4, Y - 72],
          [X - 20, Y + 40],
          [X - 22, Y + 160],
          [X - 30, Y + 260],
        ],
        side,
        0.8,
        1.8,
      );
      leave(here(), heading(), 200);
    }
  },
  kwal() {
    const X = 560,
      Y = 640,
      R = 330,
      rim = 1.72,
      tip = (x, y, z) => {
        const [a, b, c] = spin([x, y, z], 0.3, 0, 0.16),
          s = 3000 / (3000 + c);
        return [X + a * s, Y + b * s];
      };
    const bell = (th, f) => {
      const fold = smooth(1.1, rim, th),
        r = R * sin(th) * (1 + 0.055 * fold * cos(f * 16)) * (1 - 0.1 * fold);
      return tip(r * cos(f), -R * 0.98 * cos(th) + 16 * fold * cos(f * 16), r * sin(f));
    };
    {
      const o = bell(0.01, 0);
      stem(
        [
          [1110, EDGE],
          [930, EDGE],
          [985, 1120],
          [990, 860],
        ],
        comes,
      );
      stem([[990, 860], [998, 420], [760, 215], o], side);
    }
    const rings = 105,
      n = rings * 240;
    for (let i = 0; i <= n; i++) {
      const g = i / n,
        th = 0.01 + (rim - 0.01) * (g + (0.6 * sin(g * 25)) / 25),
        f = g * rings * TAU,
        [x, y] = bell(th, f);
      add(
        x,
        y,
        main((0.95 * th) / rim),
        0.27 * (1 + 0.9 * g ** 14) * (0.8 + 0.4 * max(0, cos(f * 16)) * smooth(0.5, 1.5, th)),
        1.1,
      );
    }
    const many = 46;
    for (let k = 0; k < many; k++) {
      const f = k * 2.399963,
        inner = k % 3 === 0,
        r = inner ? 0.34 : 0.93,
        long = inner ? 420 + 200 * rnd() : 380 + 420 * rnd(),
        s1 = rnd() * TAU,
        amp = inner ? 34 : 20;
      for (let i = 0; i <= 260; i++) {
        const q = i / 130,
          t = q <= 1 ? q : 2 - q,
          away = q <= 1 ? 0 : (inner ? 16 : 5) * sin(PI * t),
          wob = amp * t * sin(t * 7 + s1) + (inner ? 13 * t * sin(t * 46 + s1) * (1 - t) : 0) - 120 * t * t;
        const [x, y] = tip(R * r * cos(f) * (1 - 0.3 * t), 40 + long * t, R * r * sin(f) * (1 - 0.3 * t));
        add(x + wob + away, y, side(t), (inner ? 0.62 : 0.5) * (1 - 0.55 * t), 1.25);
      }
      if (k < many - 1) {
        const g = (k + 1) * 2.399963,
          r2 = (k + 1) % 3 === 0 ? 0.34 : 0.93;
        for (let i = 1; i <= 30; i++) {
          const m = i / 30,
            [x, y] = tip(R * mix(r * cos(f), r2 * cos(g), m), 40, R * mix(r * sin(f), r2 * sin(g), m));
          add(x, y, side(0), 0.1, 1);
        }
      }
    }
    const o = here();
    stem([o, [o[0] + 60, o[1] + 300], [420, 1250], [330, 1400]], side, 0.6, 1.8);
    leave([330, 1400], heading(), 60);
  },
  varen() {
    const spine = [];
    {
      let [x, y, a] = [640, 1430, -PI / 2 + 0.34];
      for (let i = 0; i <= 3000; i++) {
        spine.push([x, y, a]);
        const t = i / 3000,
          step = 0.7,
          near =
            1 / 1500 +
            (t < 0.36 ? 0 : (1 / mix(285, 17, ((t - 0.36) / 0.64) ** 0.8)) * smooth(0.36, 0.46, t));
        a -= near * step;
        x += cos(a) * step;
        y += sin(a) * step;
      }
    }
    const n = spine.length - 1;
    enter([640, 1430], [0.33, -0.94], 160);
    const run = (a, b) => {
      for (let i = a; i <= b; i += 6)
        add(spine[i][0], spine[i][1], side(0.3 + (0.7 * i) / n), 0.9, mix(2.6, 1.2, i / n));
    };
    let last = 0;
    const nodes = 46;
    for (let k = 0; k < nodes; k++) {
      const t = 0.1 + 0.86 * (k / nodes) ** 0.92,
        i = round(t * n),
        [x, y, a] = spine[i];
      run(last, i);
      last = i;
      const long = 262 * (0.55 + 0.45 * smooth(0, 0.22, k / nodes)) * (1 - k / nodes) ** 1.05 + 9,
        loops = max(4, round(15 * (1 - k / nodes) ** 0.5));
      for (const s of [1, -1]) {
        const way = a + s * mix(1.12, 0.95, k / nodes),
          up = 1;
        const d = [cos(way), sin(way)],
          e = [-d[1] * -s, d[0] * -s];
        swell({
          loops,
          least: 0.14,
          wide: 0.135,
          steps: 60,
          body: (q) => 0.75 + 0.45 * q * (1.2 - q),
          put: (u, v) => {
            const b = v * up - 0.2 * -1 * u * u * 1 + 0.012 * sin(u * 40) * (v > 0 ? 1 : -1);
            return [x + (d[0] * u + e[0] * b) * long, y + (d[1] * u + e[1] * b) * long];
          },
          look: (u, v, q) => [main(clamp(0.1 + 0.45 * u + (0.45 * k) / nodes)), 0.55 * (0.8 + 0.4 * q ** 6)],
        });
      }
    }
    run(last, n);
    {
      const o = here();
      stem([o, [o[0] - 40, o[1] + 60], [o[0] - 190, o[1] + 260], [300, 1290]], side, 0.8, 1.6);
      leave([300, 1290], heading(), 90);
    }
  },
  planeet() {
    const X = 540,
      Y = 790,
      R = 262,
      tilt = (p) => {
        const [x, y, z] = spin(p, 0.36, 0, -0.36),
          s = 3200 / (3200 + z);
        return [X + x * s, Y + y * s];
      };
    enter(tilt([0, R, 0]), [0.2, -0.98], 260);
    const rings = 118,
      n = rings * 200;
    for (let i = 0; i <= n; i++) {
      const g = i / n,
        th = PI * (1 - g - (0.35 * sin(g * 60)) / 60),
        f = g * rings * TAU,
        r = R * sin(th) * (1 + 0.004 * sin(f * 3 + g * 40)),
        [x, y] = tilt([r * cos(f), -R * cos(th), r * sin(f)]);
      add(
        x,
        y,
        main(clamp(0.55 * (1 - g) + 0.45 * (0.5 + 0.5 * cos(f - 2.4)))),
        0.3 * (0.45 + 0.9 * (0.5 + 0.5 * cos(f - 2.4))),
        1.1,
      );
    }
    {
      const a = here(),
        b = tilt([345, 0, 0]);
      stem([a, [a[0] + 180, a[1] - 60], [b[0] + 40, b[1] - 150], b], side, 0.5, 1.2);
    }
    const laps = 78,
      m = laps * 300;
    for (let i = 0; i <= m; i++) {
      const g = i / m,
        r = 345 + 172 * (g + (0.86 * sin(g * 27)) / 27),
        f = g * (laps + 0.5) * TAU,
        [x, y] = tilt([r * cos(f), 0, r * sin(f)]);
      const behind = sin(f) > 0 && hypot(x - X, y - Y) < R * 0.985;
      add(x, y, side(g), behind ? 0.05 : 0.4, 1.15);
    }
    leave(here(), [-0.12, 0.99], 200);
  },
};
let mark = 0;
works[work]();
const last = mark || floor(path.length * 0.96);
// Where one shape goes over into the next the thread bends, it doesn't break.
for (let round = 0; round < 3; round++)
  for (let i = 1; i < path.length - 1; i++) {
    const [p, q, r] = [path[i - 1], path[i], path[i + 1]];
    q[0] = (p[0] + 2 * q[0] + r[0]) / 4;
    q[1] = (p[1] + 2 * q[1] + r[1]) / 4;
  }
const far = [0];
for (let i = 1; i < path.length; i++)
  far.push(far[i - 1] + hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
const total = far.at(-1),
  heart = far[last];

// ---- The pace: slow enough to follow at first, then faster and faster, and slow again for the heart. It
// never stops.
const END = LONG - 2.6,
  HEART = 3.4,
  grown = [0];
{
  const flat = 1500,
    frames = 2000,
    dt = (END - HEART) / frames;
  const speed = (t, top) => {
    const x = t / (END - HEART);
    return (
      mix(430, flat, clamp(x / 0.1)) *
      exp(Math.log(top / flat) * ease(clamp((x - 0.12) / 0.55))) *
      mix(1, 0.3, ease(clamp((x - 0.86) / 0.14)))
    );
  };
  const sum = (top) => {
    let s = 0;
    for (let i = 0; i < frames; i++) s += speed(i * dt, top) * dt;
    return s;
  };
  let [low, high] = [1500, 4e6];
  for (let i = 0; i < 60; i++) {
    const m = sqrt(low * high);
    if (sum(m) < heart) low = m;
    else high = m;
  }
  for (let i = 0, s = 0; i < frames; i++) grown.push((s += speed(i * dt, low) * dt));
  if (process.env.TELL) console.log("points", path.length, "px", total | 0, "top px/s", low | 0);
}
const reach = (t) => {
  if (t <= 0) return 0;
  const before = END - HEART;
  if (t < before) {
    const x = (t / before) * 2000,
      i = floor(x);
    return mix(grown[i], grown[i + 1], x - i);
  }
  const x = clamp((t - before) / HEART);
  return heart + (total - heart) * (x * 1.5 - 0.5 * x ** 3);
};

// ---- Light: what lies stays, and what has just been laid still glows.
const light = new Float32Array(W * H * 3),
  fresh = new Float32Array(W * H * 3),
  QW = ceil(W / 4),
  QH = ceil(H / 4),
  halo = new Float32Array(QW * QH * 3);
function dot(x, y, a, c) {
  x -= 0.5;
  y -= 0.5;
  const i = floor(x),
    j = floor(y),
    p = x - i,
    q = y - j;
  if (i < 1 || j < 1 || i >= W - 2 || j >= H - 2) return;
  const o = i + j * W;
  for (let n = 0; n < 4; n++) {
    const at = (o + (n & 1) + (n >> 1) * W) * 3,
      s = a * (n & 1 ? p : 1 - p) * (n >> 1 ? q : 1 - q);
    for (let k = 0; k < 3; k++) {
      light[at + k] += s * c[k];
      fresh[at + k] += s * c[k];
    }
  }
  const h = ((i >> 2) + (j >> 2) * QW) * 3;
  for (let k = 0; k < 3; k++) halo[h + k] += (a * c[k]) / 16;
}
let step = 1,
  done = 0;
const GAIN = pow(W / 720, 0.8);
function lay(until) {
  while (done < until && step < path.length) {
    const [x0, y0, c, a, wide] = path[step - 1],
      [x1, y1] = path[step],
      long = far[step] - far[step - 1];
    const end = min(until, far[step]);
    if (long > 1e-6) {
      const n = max(1, ceil(((end - done) * U) / 0.6)),
        nx = -(y1 - y0) / long,
        ny = (x1 - x0) / long,
        ply = wide * U <= 1.05 ? 1 : ceil(wide * U) + 1;
      const each = (((GAIN * a * (end - done) * U) / n) * max(1, wide * U)) / ply;
      for (let s = 0; s < n; s++) {
        const t = (mix(done, end, (s + 0.5) / n) - far[step - 1]) / long,
          x = mix(x0, x1, t),
          y = mix(y0, y1, t);
        for (let q = 0; q < ply; q++) {
          const o = ply > 1 ? (q / (ply - 1) - 0.5) * (wide - 1 / U) : 0;
          dot((x + nx * o) * U, (y + ny * o) * U, each, c);
        }
      }
    }
    done = end;
    if (done >= far[step]) step++;
  }
}
const blurred = (from, r) => {
  let a = Float32Array.from(from),
    b = new Float32Array(a.length);
  for (let pass = 0; pass < 2; pass++)
    for (const [n, m, one, other] of [
      [QW, QH, 3, QW * 3],
      [QH, QW, QW * 3, 3],
    ]) {
      for (let l = 0; l < m; l++)
        for (let k = 0; k < 3; k++) {
          let s = 0;
          const o = l * other + k;
          for (let i = -r; i <= r; i++) s += a[o + clamp(i, 0, n - 1) * one];
          for (let i = 0; i < n; i++) {
            b[o + i * one] = s / (2 * r + 1);
            s += a[o + min(n - 1, i + r + 1) * one] - a[o + max(0, i - r) * one];
          }
        }
      [a, b] = [b, a];
    }
  return a;
};
const [heartC, edgeC] = LOOK.ground.map(plain),
  ground = new Float32Array(W * H * 3);
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) {
    const f = ease(clamp(hypot((i / W - 0.5) * 0.8, (j / H - 0.43) * 1.1) / 0.75));
    for (let k = 0; k < 3; k++) ground[(i + j * W) * 3 + k] = mix(heartC[k], edgeC[k], f);
  }
const TABLE = Float32Array.from({ length: 65537 }, (_, i) => 255 * (i / 65536) ** (1 / 2.2)),
  EXP = Float32Array.from({ length: 65537 }, (_, i) => exp(-i / 8192));
const noise = Float32Array.from({ length: 1 << 18 }, () => (Math.random() + Math.random() - 1) * 2.2);
function shot() {
  const soft = blurred(halo, max(2, round(13 * U))),
    rgb = Buffer.allocUnsafe(W * H * 3);
  let g = floor(Math.random() * 2 ** 18);
  for (let j = 0; j < H; j++) {
    const hy = clamp((j + 0.5) / 4 - 0.5, 0, QH - 1.001),
      j0 = floor(hy),
      q = hy - j0;
    for (let i = 0; i < W; i++) {
      const hx = clamp((i + 0.5) / 4 - 0.5, 0, QW - 1.001),
        i0 = floor(hx),
        p = hx - i0,
        h = (i0 + j0 * QW) * 3,
        at = (i + j * W) * 3;
      g = (g + 1) & 0x3ffff;
      for (let k = 0; k < 3; k++) {
        const glow =
          (soft[h + k] * (1 - p) + soft[h + 3 + k] * p) * (1 - q) +
          (soft[h + QW * 3 + k] * (1 - p) + soft[h + QW * 3 + 3 + k] * p) * q;
        const l = DARK
            ? 1.25 * light[at + k] + 1.7 * fresh[at + k] + 0.15 * glow
            : 0.92 * light[at + k] + 0.7 * fresh[at + k] + 0.02 * glow,
          e = EXP[min(65536, (l * 8192) | 0)];
        rgb[at + k] = clamp(
          TABLE[((DARK ? 1 - (1 - ground[at + k]) * e : ground[at + k] * e) * 65536) | 0] + noise[g],
          0,
          255,
        );
      }
    }
  }
  return rgb;
}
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
  : [+first, min(+until, LONG * RATE)];
for (let f = 0; f < to; f++) {
  for (let i = 0; i < fresh.length; i++) fresh[i] *= 0.84;
  lay(reach(f / RATE - 0.5));
  if (f >= from && !run.stdin.write(shot())) await new Promise((go) => run.stdin.once("drain", go));
}
run.stdin.end();
await new Promise((go) => run.on("close", go));
