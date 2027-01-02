// What every concept picture shares: colour, noise, a picture drawn by several workers, a PNG without
// anything installed.
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import { deflateSync, crc32 as crc } from "node:zlib";
import { writeFileSync } from "node:fs";
export const TAU = Math.PI * 2,
  mix = (a, b, t) => a + (b - a) * t,
  clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
export const lin = (h) => [1, 3, 5].map((k) => (parseInt(h.slice(k, k + 2), 16) / 255) ** 2.2);
export const ramp = (...list) => {
  const c = list.map(lin);
  return (t) => {
    const x = clamp(t, 0, 0.99999) * (c.length - 1),
      i = Math.floor(x),
      f = x - i;
    return [0, 1, 2].map((k) => mix(c[i][k], c[i + 1][k], f));
  };
};
export const random = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
};
export const hypot = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
export const noise = (x, y, z = 0) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  let u = x - i,
    v = y - j,
    w = z - k;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  w *= w * (3 - 2 * w);
  const a = hash(i, j, k),
    b = hash(i, j + 1, k),
    c = a + (hash(i + 1, j, k) - a) * u,
    d = b + (hash(i + 1, j + 1, k) - b) * u,
    low = c + (d - c) * v;
  if (w === 0) return low * 2 - 1;
  const e = hash(i, j, k + 1),
    f = hash(i, j + 1, k + 1),
    g = e + (hash(i + 1, j, k + 1) - e) * u,
    h = f + (hash(i + 1, j + 1, k + 1) - f) * u;
  return (low + (g + (h - g) * v - low) * w) * 2 - 1;
};
export const fbm = (x, y, z = 0, n = 5) => {
  let s = 0,
    a = 0.5;
  for (let i = 0; i < n; i++) {
    s += a * noise(x, y, z);
    x = x * 2.03 + 17;
    y = y * 2.03 + 5;
    z = z * 2.03 + 9;
    a *= 0.5;
  }
  return s;
};
export function png(file, W, H, rgb) {
  // rgb: linear light, 0..1
  const crc32 = crc,
    raw = Buffer.alloc((W * 3 + 1) * H),
    r = random(5);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W * 3; i++)
      raw[j * (W * 3 + 1) + 1 + i] = clamp(
        255 * clamp(rgb[j * W * 3 + i]) ** (1 / 2.2) + r() + r() - 0.5,
        0,
        255,
      );
  const part = (name, data) => {
      const b = Buffer.alloc(12 + data.length);
      b.writeUInt32BE(data.length);
      b.write(name, 4);
      data.copy(b, 8);
      b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
      return b;
    },
    head = Buffer.alloc(13);
  head.writeUInt32BE(W);
  head.writeUInt32BE(H, 4);
  head[8] = 8;
  head[9] = 2;
  writeFileSync(
    file,
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      part("IHDR", head),
      part("IDAT", deflateSync(raw)),
      part("IEND", Buffer.alloc(0)),
    ]),
  );
}
const FINE = Float32Array.from({ length: 4097 }, (_, i) => 255 * (i / 4096) ** (1 / 2.2));
// One work: `node work.mjs out.png [wide] [fine] [second]` draws a moment, `out.mp4` all `seconds` of it
// (from the environment: FFMPEG, JOBS, RATE for pictures a second, LENGTH for only so many seconds,
// START for the second it begins at).
// Give either pixel(x, y) in a frame of 1080 x 1920, after set(t), with after(pic, W, H, t) to finish; or
// shot(t, W, H) for the whole picture.
export async function run(
  url,
  { seconds, still, rate = +(process.env.RATE ?? 25), set, pixel, after = (p) => p, shot },
) {
  const [out, w = "540", f = "2", second = still] = process.argv.slice(2),
    W = +w,
    H = Math.round((W * 16) / 9 / 2) * 2,
    fine = +f,
    U = 1080 / W,
    film = out.endsWith(".mp4"),
    from = +(process.env.START ?? 0),
    frames = Math.round((process.env.LENGTH ?? seconds - from) * rate),
    JOBS = +(process.env.JOBS ?? 8);
  const row = (pic, j) => {
    for (let i = 0; i < W; i++) {
      let r = 0,
        g = 0,
        b = 0;
      for (let q = 0; q < fine * fine; q++) {
        const c = pixel((i + ((q % fine) + 0.5) / fine) * U, (j + (Math.floor(q / fine) + 0.5) / fine) * U);
        r += c[0];
        g += c[1];
        b += c[2];
      }
      const o = (j * W + i) * 3,
        n = fine * fine;
      pic[o] = r / n;
      pic[o + 1] = g / n;
      pic[o + 2] = b / n;
    }
  };
  // In a film one point a pixel, and only where the picture changes quickly three more.
  const sharp = (pic) => {
    const point = (x, y) => pixel(x * U, y * U);
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const c = point(i + 0.5, j + 0.5),
          o = (j * W + i) * 3;
        pic[o] = c[0];
        pic[o + 1] = c[1];
        pic[o + 2] = c[2];
      }
    if (fine < 2) return;
    const first = Float32Array.from(pic, (v) => Math.sqrt(Math.min(1, Math.max(0, v))));
    for (let j = 1; j < H - 1; j++)
      for (let i = 1; i < W - 1; i++) {
        const o = (j * W + i) * 3;
        let far = 0;
        for (let k = 0; k < 3; k++)
          for (const n of [3, -3, W * 3, -W * 3])
            far = Math.max(far, Math.abs(first[o + k] - first[o + k + n]));
        if (far < 0.07) continue;
        for (const [x, y] of [
          [0.2, 0.15],
          [0.85, 0.3],
          [0.35, 0.85],
        ]) {
          const c = point(i + x, j + y);
          for (let k = 0; k < 3; k++) pic[o + k] += c[k];
        }
        for (let k = 0; k < 3; k++) pic[o + k] /= 4;
      }
  };
  if (!isMainThread) {
    const { share, k } = workerData;
    if (share) {
      set(+second);
      const pic = new Float32Array(share);
      for (let j = k; j < H; j += JOBS) row(pic, j);
      return parentPort.postMessage(1);
    }
    const grain = random(k + 1),
      dust = Float32Array.from({ length: 65536 }, () => grain() + grain() - 0.5);
    for (let n = k; n < frames; n += JOBS) {
      const t = from + n / rate;
      let pic;
      if (shot) pic = shot(t, W, H);
      else {
        set(t);
        pic = new Float32Array(W * H * 3);
        sharp(pic);
        pic = after(pic, W, H, t);
      }
      const rgb = new Uint8Array(W * H * 3);
      let g = Math.floor(grain() * 65536);
      for (let i = 0; i < rgb.length; i++) {
        g = (g + 1) & 65535;
        rgb[i] = clamp(FINE[(clamp(pic[i]) * 4096) | 0] + dust[g], 0, 255);
      }
      parentPort.postMessage({ n, rgb }, [rgb.buffer]);
    }
    return;
  }
  const team = (data, hear) =>
    Promise.all(
      Array.from(
        { length: JOBS },
        (_, k) =>
          new Promise((ok, no) => {
            const one = new Worker(new URL(url), { workerData: { ...data, k }, argv: process.argv.slice(2) });
            one.on("message", (m) => hear?.(m));
            one.on("error", no);
            one.on("exit", ok);
          }),
      ),
    );
  if (!film) {
    let pic;
    if (shot) pic = shot(+second, W, H);
    else {
      const share = new SharedArrayBuffer(W * H * 12);
      await team({ share });
      set(+second);
      pic = after(new Float32Array(share), W, H, +second);
    }
    return png(out, W, H, pic);
  }
  const { spawn } = await import("node:child_process"),
    to = spawn(
      process.env.FFMPEG ?? "ffmpeg",
      [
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
        `${rate}`,
        "-i",
        "-",
        "-vf",
        "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709",
        "-c:v",
        "libx264",
        "-crf",
        "15",
        "-preset",
        "medium",
        "-threads",
        "2",
        "-movflags",
        "+faststart",
        out,
      ],
      { stdio: ["pipe", "inherit", "inherit"] },
    ),
    wait = new Map();
  let next = 0;
  await team({}, ({ n, rgb }) => {
    wait.set(n, rgb);
    while (wait.has(next)) {
      to.stdin.write(wait.get(next));
      wait.delete(next++);
    }
  });
  to.stdin.end();
  await new Promise((ok, no) =>
    to.on("close", (code) => (code === 0 ? ok() : no(new Error(`ffmpeg stopped with ${code}`)))),
  );
}
export function blur(pic, W, H, r) {
  let a = Float32Array.from(pic),
    b = new Float32Array(a.length);
  for (let pass = 0; pass < 3; pass++)
    for (const [n, m, one, other] of [
      [W, H, 3, W * 3],
      [H, W, W * 3, 3],
    ]) {
      for (let l = 0; l < m; l++)
        for (let k = 0; k < 3; k++) {
          const o = l * other + k;
          let s = 0;
          for (let i = -r; i <= r; i++) s += a[o + clamp(i, 0, n - 1) * one];
          for (let i = 0; i < n; i++) {
            b[o + i * one] = s / (2 * r + 1);
            s += a[o + Math.min(n - 1, i + r + 1) * one] - a[o + Math.max(0, i - r) * one];
          }
        }
      [a, b] = [b, a];
    }
  return a;
}
