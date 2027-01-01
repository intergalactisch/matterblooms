// How a drop of ink runs out. It flows more easily where ink has been already, so every small lead grows into
// an arm, and the arms branch. That is all: nobody draws the stain.
use crate::tools::*;
use std::f32::consts::TAU;

const RATIO: f32 = 30.0; // how much easier ink flows where ink has been
const FEED: f32 = 1.1; // seconds in which a drop gives most of its ink away
/// A drop that feeds the stain: where, how large, and how long ago it fell.
pub struct Spring {
    pub at: [f32; 2],
    pub size: f32,
    pub age: f32,
    pub from: usize,
    pub to: usize,
}
/// A square of wet ground.
pub struct Ground {
    corner: [f32; 2],
    cell: f32,
    ease: Vec<f32>, // how easily ink runs here: no ground is even
    been: Vec<f32>, // 1 where ink has been
    press: Vec<f32>,
    soak: f32, // how much of the push the ground takes: then a stain stays near its drop
}
const N: usize = 420;
const WIDE: f32 = 0.63;
fn both(a: f32, b: f32) -> f32 {
    2.0 * a * b / (a + b)
}
impl Ground {
    pub fn new(mid: [f32; 2], soak: f32) -> Self {
        let cell = WIDE / N as f32;
        let corner = mid.map(|m| m - 0.5 * WIDE);
        let ease = (0..N * N).map(|o| {
            let (x, y) = (corner[0] + (o % N) as f32 * cell, corner[1] + (o / N) as f32 * cell);
            (0.95 * fbm(x * 60.0 + 3.0, y * 60.0, 4) + 1.9 * fbm(x * 170.0, y * 170.0 + 7.0, 3)).exp()
        }).collect();
        Ground { corner, cell, ease, been: vec![0.0; N * N], press: vec![0.0; N * N], soak }
    }
    /// Lets the ink run for a moment. `full` is how many grains lie in a cell right under the largest drop.
    pub fn run(&mut self, ink: &mut [V3], hers: &[bool], springs: &[Spring], full: f32, dt: f32, seed: usize) {
        let (c, corner) = (self.cell, self.corner);
        let mut lies = vec![0.0f32; N * N];
        for s in springs {
            for p in ink[s.from..s.to].iter().step_by(3) {
                let (i, j) = (((p[0] - corner[0]) / c) as usize, ((p[1] - corner[1]) / c) as usize);
                if i < N && j < N {
                    lies[i + N * j] += 3.0;
                }
            }
        }
        blur(&mut lies, N, N, 1.2);
        for (b, l) in self.been.iter_mut().zip(&lies) {
            let l = l / full;
            *b = b.max(l / (l + 0.02));
        }
        let ease: Vec<f32> = (0..N * N).map(|o| self.ease[o] * mix(1.0 / RATIO, 1.0, self.been[o])).collect();
        let mut flow = vec![0.0f32; N * N];
        for s in springs {
            let much = 0.0165 * (s.size / 0.0175).powi(2) * (-s.age / FEED).exp();
            let r = (s.size * 0.7 / c) as isize;
            let (x, y) = (((s.at[0] - corner[0]) / c) as isize, ((s.at[1] - corner[1]) / c) as isize);
            let spot: Vec<usize> = (-r..=r).flat_map(|b| (-r..=r).map(move |a| (a, b))).filter(|(a, b)| a * a + b * b <= r * r)
                .map(|(a, b)| (x + a) as usize + N * (y + b) as usize).collect();
            spot.iter().for_each(|o| flow[*o] += much / spot.len() as f32);
        }
        let (p, soak) = (&mut self.press, self.soak);
        for round in 0..140 {
            for j in 1..N - 1 {
                for i in (1 + (round + j) % 2..N - 1).step_by(2) {
                    let o = i + N * j;
                    let (e, w, n, s) = (both(ease[o], ease[o + 1]), both(ease[o], ease[o - 1]), both(ease[o], ease[o + N]), both(ease[o], ease[o - N]));
                    let v = (e * p[o + 1] + w * p[o - 1] + n * p[o + N] + s * p[o - N] + flow[o]) / (e + w + n + s + soak);
                    p[o] += 1.85 * (v - p[o]);
                }
            }
        }
        let (mut u, mut v) = (vec![0.0f32; N * N], vec![0.0f32; N * N]);
        for j in 1..N - 1 {
            for i in 1..N - 1 {
                let o = i + N * j;
                u[o] = -both(ease[o], ease[o - 1]) * (p[o] - p[o - 1]) / c;
                v[o] = -both(ease[o], ease[o - N]) * (p[o] - p[o - N]) / c;
            }
        }
        let at = |f: &[f32], x: f32, y: f32| {
            let (x, y) = (x.clamp(0.0, N as f32 - 1.01), y.clamp(0.0, N as f32 - 1.01));
            let o = x as usize + N * y as usize;
            mix(mix(f[o], f[o + 1], x.fract()), mix(f[o + N], f[o + N + 1], x.fract()), y.fract())
        };
        for s in springs {
            let raw = Raw(ink[s.from..s.to].as_mut_ptr());
            let raw = &raw;
            par(s.to - s.from, |a, b| {
                for i in a..b {
                    let id = s.from + i;
                    if hers[id] {
                        continue;
                    }
                    let q = unsafe { raw.get(i) };
                    let soft = (-(1.0 - chance(id * 7 + seed, 4)).max(1e-6).ln()).sqrt();
                    let a = TAU * chance(id * 7 + seed, 5);
                    // The drop gives its ink away little by little; what waits only softens.
                    if s.age < -FEED * (1.0 - chance(id, 1) * 0.985).ln() {
                        let r = 0.0075 * dt.sqrt() * smooth(0.1, 0.7, s.age) * soft;
                        unsafe { raw.set(i, [q[0] + r * a.cos(), q[1] + r * a.sin(), q[2]]) };
                        continue;
                    }
                    let (x, y) = ((q[0] - corner[0]) / c, (q[1] - corner[1]) / c);
                    let w = [at(&u, x, y - 0.5), at(&v, x - 0.5, y)];
                    // Heavy grains lag behind, and the finest run ahead of the others: a dark heart, a pale edge.
                    let lag = mix(0.25, 1.0, chance(id, 2).powf(0.6));
                    let far = (1.2 * (0.3 + 2.5 * chance(id, 3).powi(4)) * (1e-5 + 0.0016 * w[0].hypot(w[1])) * dt).sqrt();
                    let r = far * soft;
                    unsafe { raw.set(i, [q[0] + lag * w[0] * dt + r * a.cos(), q[1] + lag * w[1] * dt + r * a.sin(), q[2]]) };
                }
            });
        }
    }
}
