// Looks at a film the way a stranger does: its opening at the size of a thumb, and how much the picture
// changes in every second.
// node tools/check.mjs <film.mp4> <sheet.png> (FFMPEG from the environment; what to do with it:
// docs/guides/shorts.md)
import { spawnSync } from "node:child_process";
const [film, sheet] = process.argv.slice(2),
  FFMPEG = process.env.FFMPEG ?? "ffmpeg",
  W = 180,
  H = 320,
  RATE = 5,
  FLOOR = 0.7;
if (!film || !sheet) {
  console.error("node tools/check.mjs <film.mp4> <sheet.png>");
  process.exit(2);
}
const run = (...args) => {
  const r = spawnSync(FFMPEG, ["-loglevel", "error", "-y", ...args], { maxBuffer: 2 ** 30 });
  if (r.status !== 0) {
    console.error(r.error?.message ?? r.stderr.toString());
    process.exit(1);
  }
  return r.stdout;
};
// Mean change of a pixel between pictures 0.2 s apart, 0 to 255, for each second. A sky in which one bird
// flies has 0.2 to 0.65, so below FLOOR nothing seems to happen.
const all = run("-i", film, "-vf", `fps=${RATE},scale=${W}:${H},format=gray`, "-f", "rawvideo", "-"),
  size = W * H,
  frames = all.length / size,
  change = [];
for (let f = 1; f < frames; f++) {
  let d = 0;
  for (let i = 0; i < size; i++) d += Math.abs(all[f * size + i] - all[(f - 1) * size + i]);
  (change[Math.floor((f - 1) / RATE)] ??= []).push(d / size);
}
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length,
  second = change.map(mean),
  usual = mean(second),
  still = Math.max(usual / 5, FLOOR);
second.forEach((v, s) =>
  console.log(
    `${String(s).padStart(3)} s ${v.toFixed(2).padStart(6)} ${"#".repeat(Math.round((v / Math.max(...second)) * 50))}${v < still ? " still" : ""}`,
  ),
);
const runs = [];
second.forEach((v, s) => {
  if (v >= still) return;
  const last = runs.at(-1);
  if (last && last[1] === s) last[1] = s + 1;
  else runs.push([s, s + 1]);
});
console.log(`\nusual change ${usual.toFixed(2)}; still is less than ${still.toFixed(2)}`);
console.log(
  `still: ${runs.map(([a, b]) => `${a}-${b} s${a < second.length / 2 ? " (first half!)" : ""}`).join(", ") || "nowhere"}`,
);
const top = second.indexOf(Math.max(...second));
console.log(
  `strongest change: second ${top} of ${second.length}${top < (second.length * 2) / 3 ? " (before the last third)" : ""}`,
);
// Seconds 0, 1, 2, 3, 5 and 10, the one that changes most and the last. Between the lines nothing of a
// channel covers the picture (288 to 1248 of 1920).
const at = [...new Set([0, 1, 2, 3, 5, 10, top, second.length - 1])]
    .filter((s) => s < second.length)
    .sort((a, b) => a - b),
  line = (y) => `drawbox=y=${Math.round((y / 1920) * H)}:h=1:color=white@0.6:t=fill`;
run(
  "-i",
  film,
  "-vf",
  `fps=10,select='${at.map((s) => `eq(n,${s * 10})`).join("+")}',scale=${W}:${H},${line(288)},${line(1248)},tile=${at.length}x1:padding=6`,
  "-frames:v",
  "1",
  sheet,
);
console.log(`the sheet shows seconds ${at.join(", ")}`);
