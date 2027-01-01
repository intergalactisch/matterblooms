// She is ink too. No skin, no scales, no line: only grains, many where she is thick and few where she thins,
// held together along her spine and her fins, and bleeding at every edge as a drop does on wet paper.
use crate::fish::{Koi, N};
use crate::light::*;
use crate::tools::*;
use std::f32::consts::TAU;

const BODY: usize = 420_000;
const SILK: usize = 780_000;

fn spread(i: usize, k: usize) -> f32 {
    let mut x = (i as u64 * 8 + k as u64 + 1).wrapping_mul(0x9E37_79B9_7F4A_7C15);
    x = (x ^ (x >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    x = (x ^ (x >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    ((x ^ (x >> 31)) >> 40) as f32 / (1u64 << 24) as f32
}
/// A soft chance around nought, now and then far out: how ink bleeds.
fn bleed(a: f32, b: f32) -> f32 {
    (TAU * b).cos() * (-(1.0 - a).max(1e-5).ln()).sqrt()
}
/// Small eddies in the ink she is made of: they turn it about, and never heap it up.
fn eddy(x: f32, y: f32, clock: f32) -> [f32; 2] {
    let f = |x: f32, y: f32| noise(x + clock * 0.35, y - clock * 0.22) + 0.5 * noise(x * 2.1 + 9.0, y * 2.1 + clock * 0.5);
    const D: f32 = 0.22;
    [(f(x, y + D) - f(x, y - D)) / (2.0 * D), -(f(x + D, y) - f(x - D, y)) / (2.0 * D)]
}
/// Her ink at this moment, grain by grain: where each is, how much it weighs, and how loose it hangs on her.
pub struct Ghost<'a> {
    k: &'a Koi,
    clock: f32,
    sum: Vec<f32>,
}
impl<'a> Ghost<'a> {
    pub fn new(k: &'a Koi, clock: f32) -> Self {
        // Where along her the ink lies: as much as she is thick there.
        let mut sum = vec![0.0f32; N + 1];
        for i in 0..N {
            let u = (i as f32 + 0.5) / N as f32;
            sum[i + 1] = sum[i] + (k.wide(u) * k.high(u)).powf(0.8);
        }
        Ghost { k, clock, sum }
    }
    pub fn grain(&self, id: usize) -> (V3, f32, f32) {
        let (k, clock, b) = (self.k, self.clock, self.k.long());
        let r = |q: usize| spread(id, q);
        let stir = |p: V3, much: f32| {
            let e = eddy(p[0] / b * 5.0, p[1] / b * 5.0, clock);
            [p[0] + e[0] * much * b, p[1] + e[1] * much * b, p[2]]
        };
        if id < BODY {
            let want = r(0) * self.sum[N];
            let i = self.sum.partition_point(|x| *x < want).clamp(1, N) - 1;
            let u = (i as f32 + r(5)) / N as f32;
            let x = u * (N - 1) as f32;
            let (p, q) = (k.spine[x as usize], k.spine[(x as usize + 1).min(N - 1)]);
            let f = x.fract();
            let side = k.side[x as usize];
            let (a, d) = (TAU * r(1), r(2).sqrt());
            // Her edge is no line: it gives and takes, and some grains wander off.
            let give = 1.0 + 0.12 * noise(u * 9.0 + 3.0, a.sin() * 2.0 + clock * 0.25) + 0.10 * bleed(r(3), r(4)) * smooth(0.2, 1.0, d);
            let (c, e) = (a.cos() * d * give * k.wide(u), a.sin() * d * give * k.high(u));
            // The brush was wettest at her head and along her back; it ran dry toward her tail.
            let pool = 0.30 + 1.3 * smooth(0.42, 0.05, u) + 1.5 * fbm(u * 3.2 + 7.0, a.cos() * d * 1.3 + 2.0, 3) + 0.5 * smooth(0.45, 0.0, (a.cos() * d).abs());
            let at = [mix(p[0], q[0], f) + side[0] * c, mix(p[1], q[1], f) + side[1] * c, mix(p[2], q[2], f) + e];
            (stir(at, 0.002 + 0.007 * u * u), pool.max(0.10), smooth(0.75, 1.05, d) * u)
        } else {
            let fin = &k.fins[[0, 1, 2, 3, 4, 4, 4, 4, 4, 4, 2, 3][((r(0) * 12.0) as usize).min(11)]];
            let (u, v) = (r(1), r(2).powf(0.62) * 1.12);
            let (x, y) = (u * (fin.rays - 1) as f32, v.min(0.999) * (fin.nodes - 1) as f32);
            let (i, j) = ((x as usize).min(fin.rays - 2), (y as usize).min(fin.nodes - 2));
            let (f, g) = (x - i as f32, y - j as f32);
            let n = |i: usize, j: usize| fin.at[i * fin.nodes + j];
            let p = [0, 1, 2].map(|e| mix(mix(n(i, j)[e], n(i + 1, j)[e], f), mix(n(i, j + 1)[e], n(i + 1, j + 1)[e], f), g));
            let far = b * (0.003 + 0.018 * v * v);
            let (e, o) = (bleed(r(3), r(4)) * far, bleed(r(4), r(5)) * far);
            // Silk of ink: a few wide folds, dense where it leaves her, and a wet rim where it ends.
            let fold = 0.62 + 1.1 * noise(u * 6.0 + fin.kind as f32 * 7.0, v * 1.1 + 3.0) + 0.5 * noise(u * 17.0, v * 1.6);
            let rim = (-((v - 0.96) / 0.05).powi(2)).exp();
            let tail = fin.kind == 0;
            let heavy = (0.10 + smooth(0.75, 0.0, v) + 0.9 * rim) * fold.max(0.05) * smooth(1.13, 1.0, v) * (0.25 + 0.75 * smooth(0.0, 0.25, v));
            (stir([p[0] + e, p[1] + o, p[2]], 0.003 + 0.019 * v), heavy * if tail { 2.6 } else if fin.kind == 1 { 0.25 } else { 0.95 }, smooth(0.6, 1.0, v) * if tail { 1.0 } else { 0.5 })
        }
    }
    /// What comes loose of her at this moment, and goes on as ink in the water.
    pub fn shed(&self, many: usize, seed: usize) -> Vec<V3> {
        (0..many * 12)
            .filter_map(|i| {
                let id = (seed * 7919 + i * 104_729) % (BODY + SILK);
                let (p, _, loose) = self.grain(id);
                (loose > spread(id + seed, 4) * 6.0 && p[2] > 0.004 && p[2] < 0.18).then_some(p)
            })
            .take(many)
            .collect()
    }
}
/// The ink she is made of, as the eye sees it and as the floor does.
pub fn blot(k: &Koi, view: &View, clock: f32) -> (Vec<f32>, Vec<f32>) {
    let (w, h) = (view.w, view.h);
    let s = view.scale();
    let (dw, dh) = (w / 2, h / 2);
    let b = k.long();
    let ghost = Ghost::new(k, clock);
    let total = BODY + SILK;
    let chunk = total.div_ceil(THREADS);
    let parts: Vec<(Vec<f32>, Vec<f32>)> = std::thread::scope(|t| {
        (0..THREADS)
            .map(|c| {
                let ghost = &ghost;
                t.spawn(move || {
                    let (mut seen, mut down) = (vec![0.0f32; w * h], vec![0.0f32; dw * dh]);
                    let drop = |f: &mut [f32], w: usize, h: usize, p: [f32; 2], m: f32| {
                        let (x, y) = (p[0] - 0.5, p[1] - 0.5);
                        if x < 0.0 || y < 0.0 || x >= w as f32 - 1.0 || y >= h as f32 - 1.0 {
                            return;
                        }
                        let (i, j) = (x as usize, y as usize);
                        let (u, v) = (x - i as f32, y - j as f32);
                        let o = j * w + i;
                        f[o] += m * (1.0 - u) * (1.0 - v);
                        f[o + 1] += m * u * (1.0 - v);
                        f[o + w] += m * (1.0 - u) * v;
                        f[o + w + 1] += m * u * v;
                    };
                    for id in c * chunk..((c + 1) * chunk).min(total) {
                        let (p, m, _) = ghost.grain(id);
                        drop(&mut seen, w, h, view.to(p[0], p[1]), m);
                        let g = view.to(p[0] + SUN[0] * p[2], p[1] + SUN[1] * p[2]);
                        drop(&mut down, dw, dh, [g[0] * 0.5, g[1] * 0.5], m);
                    }
                    (seen, down)
                })
            })
            .collect::<Vec<_>>()
            .into_iter()
            .map(|h| h.join().unwrap())
            .collect()
    });
    // As much ink as a fish of her size holds, whatever the size of the picture.
    let each = 0.24 * b * b * s * s / BODY as f32;
    let join = |n: usize, c: f32, f: &dyn Fn(&(Vec<f32>, Vec<f32>)) -> &Vec<f32>| (0..n).map(|o| c * parts.iter().map(|p| f(p)[o]).sum::<f32>()).collect::<Vec<_>>();
    (join(w * h, each, &|p| &p.0), join(dw * dh, each * 0.25 * 0.5, &|p| &p.1))
}
