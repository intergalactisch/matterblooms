// How a drop of ink runs out. It flows more easily where ink has been already, so every small lead grows into
// an arm, and the arms branch. That is all: nobody draws the stain.
use crate::tools::*;
use std::f32::consts::TAU;

pub const RATIO: f32 = 30.0; // how much easier ink flows where ink has been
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
}
const N: usize = 420;
const WIDE: f32 = 0.63;
fn both(a: f32, b: f32) -> f32 {
    2.0 * a * b / (a + b)
}
/// Which way ink runs over wet ground `w` wide, and how fast: away from where it is fed, by the easiest way. `press` is
/// how hard it is pushed, and begins as it was a moment ago; `sink` is how much of the push the ground takes up.
#[allow(clippy::too_many_arguments)]
pub fn seep(press: &mut [f32], ease: &[f32], flow: &[f32], w: usize, cell: f32, rounds: usize, over: f32, sink: f32) -> [Vec<f32>; 2] {
    let (p, h) = (press, flow.len() / w);
    for round in 0..rounds {
        for j in 1..h - 1 {
            for i in (1 + (round + j) % 2..w - 1).step_by(2) {
                let o = i + w * j;
                let [e, f, n, s] = [o + 1, o - 1, o + w, o - w].map(|q| both(ease[o], ease[q]));
                let v = (e * p[o + 1] + f * p[o - 1] + n * p[o + w] + s * p[o - w] + flow[o]) / (e + f + n + s + sink);
                p[o] += over * (v - p[o]);
            }
        }
    }
    let [mut u, mut v] = [vec![0.0f32; w * h], vec![0.0f32; w * h]];
    for j in 1..h - 1 {
        for i in 1..w - 1 {
            let o = i + w * j;
            u[o] = -both(ease[o], ease[o - 1]) * (p[o] - p[o - 1]) / cell;
            v[o] = -both(ease[o], ease[o - w]) * (p[o] - p[o - w]) / cell;
        }
    }
    [u, v]
}
impl Ground {
    pub fn new(mid: [f32; 2]) -> Self {
        let cell = WIDE / N as f32;
        let corner = mid.map(|m| m - 0.5 * WIDE);
        let ease = (0..N * N).map(|o| {
            let (x, y) = (corner[0] + (o % N) as f32 * cell, corner[1] + (o / N) as f32 * cell);
            (0.95 * fbm(x * 60.0 + 3.0, y * 60.0, 4) + 1.9 * fbm(x * 170.0, y * 170.0 + 7.0, 3)).exp()
        }).collect();
        Ground { corner, cell, ease, been: vec![0.0; N * N], press: vec![0.0; N * N] }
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
        let [u, v] = seep(&mut self.press, &ease, &flow, N, c, 140, 1.85, 0.0);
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
                    let w = [between(&u, N, N, x, y - 0.5), between(&v, N, N, x - 0.5, y)];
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
