// She is ink. Nothing of her is added to the water: grains of the drops that fell are drawn together along
// a spine and fins, many where she is thick and few where she thins, and they bleed at every edge.
use crate::fish::{Koi, N};
use crate::fluid::Ink;
use crate::tools::*;
use std::f32::consts::TAU;

const BODY: f32 = 0.36; // how many of her grains are in her body; the others are in her fins
pub const FULL: f32 = 3.5; // the heaviest a place on her can be

/// A soft chance around nought, now and then far out: how ink bleeds.
fn bleed(a: f32, b: f32) -> f32 {
    (TAU * b).cos() * (-(1.0 - a).max(1e-5).ln()).sqrt()
}
/// Small eddies in the ink she is made of: they turn it about, and never heap it up. Waves from all sides, since
/// the squares of a noise would show as steps.
fn eddy(x: f32, y: f32, clock: f32) -> [f32; 2] {
    const WAVES: [[f32; 4]; 6] = [[1.9, 0.7, 0.9, 0.62], [-1.1, 2.3, -0.7, 0.48], [2.6, -1.7, 1.2, 0.36], [0.6, -3.5, -1.0, 0.30], [-4.1, -1.2, 0.8, 0.24], [3.3, 3.7, -1.3, 0.20]];
    WAVES.iter().enumerate().fold([0.0; 2], |v, (i, w)| {
        let c = w[3] * (w[0] * x + w[1] * y + w[2] * clock + 1.7 * i as f32).cos();
        [v[0] + c * w[1] * 0.6, v[1] - c * w[0] * 0.6]
    })
}
const FINE: usize = 1500; // in so many steps her ink is laid along her: fewer show as stripes
/// Her shape at this moment, as places for grains of ink.
pub struct Ghost<'a> {
    k: &'a Koi,
    clock: f32,
    sum: Vec<f32>,
    fins: Vec<Vec<V3>>,
}
impl<'a> Ghost<'a> {
    pub fn new(k: &'a Koi, clock: f32) -> Self {
        // Where along her the ink lies: as much as she is thick there.
        let mut sum = vec![0.0f32; FINE + 1];
        for i in 0..FINE {
            let u = (i as f32 + 0.5) / FINE as f32;
            sum[i + 1] = sum[i] + (k.wide(u) * k.high(u)).powf(0.8);
        }
        // Ink has no folds as sharp as cloth can have: every part of a fin lies between its neighbours.
        let fins = k.fins.iter().map(|f| {
            let mut at = f.at.clone();
            for _ in 0..8 {
                let old = at.clone();
                for i in 0..f.rays {
                    for j in 1..f.nodes {
                        let o = |i: usize, j: usize| old[i * f.nodes + j];
                        let next = [o(i.saturating_sub(1), j), o((i + 1).min(f.rays - 1), j), o(i, j - 1), if j + 1 < f.nodes { o(i, j + 1) } else { o(i, j) }];
                        at[i * f.nodes + j] = [0, 1, 2].map(|e| 0.4 * o(i, j)[e] + 0.15 * next.iter().map(|q| q[e]).sum::<f32>());
                    }
                }
            }
            at
        }).collect();
        Ghost { k, clock, sum, fins }
    }
    /// Where it belongs, how likely there is ink there, and when it comes: her head first, the tips of her fins last.
    pub fn grain(&self, id: usize) -> (V3, f32, f32) {
        let (k, clock, b) = (self.k, self.clock, self.k.long());
        let r = |q: usize| chance(id, q);
        let stir = |p: V3, much: f32| {
            let e = eddy(p[0] / b * 5.0, p[1] / b * 5.0, clock);
            [p[0] + e[0] * much * b, p[1] + e[1] * much * b, p[2]]
        };
        if r(6) < BODY {
            let want = r(0) * self.sum[FINE];
            let i = self.sum.partition_point(|x| *x < want).clamp(1, FINE) - 1;
            let u = (i as f32 + r(5)) / FINE as f32;
            let x = u * (N - 1) as f32;
            let (p, q) = (k.spine[x as usize], k.spine[(x as usize + 1).min(N - 1)]);
            let f = x.fract();
            // Across her turns as smoothly as along her, or every joint shows as a stripe.
            let side = [0, 1].map(|e| mix(k.side[x as usize][e], k.side[(x as usize + 1).min(N - 1)][e], f));
            let (a, d) = (TAU * r(1), r(2).sqrt());
            // Her edge is no line: it gives and takes, and some grains wander off.
            let give = 1.0 + 0.12 * noise(u * 9.0 + 3.0, a.sin() * 2.0 + clock * 0.25) + 0.15 * bleed(r(3), r(4)) * smooth(0.2, 1.0, d);
            let (c, e) = (a.cos() * d * give * 1.2 * (k.wide(u) + 0.008 * b), a.sin() * d * give * k.high(u));
            // The brush was wettest at her head and along her back; it ran dry toward her tail.
            let pool = 0.30 + 1.3 * smooth(0.42, 0.05, u) + 1.5 * fbm(u * 3.2 + 7.0, a.cos() * d * 1.3 + 2.0, 3) + 0.5 * smooth(0.45, 0.0, (a.cos() * d).abs());
            let at = [mix(p[0], q[0], f) + side[0] * c, mix(p[1], q[1], f) + side[1] * c, mix(p[2], q[2], f) + e];
            (stir(at, 0.002 + 0.007 * u * u), pool.max(0.10), 0.9 * u + 0.5 * r(7))
        } else {
            let which = [0, 1, 2, 3, 4, 4, 4, 4, 4, 4, 2, 3][((r(0) * 12.0) as usize).min(11)];
            let (fin, lies) = (&k.fins[which], &self.fins[which]);
            let (u, v) = (r(1), r(2).powf(0.62) * 1.12);
            let (x, y) = (u * (fin.rays - 1) as f32, v.min(0.999) * (fin.nodes - 1) as f32);
            let (i, j) = ((x as usize).min(fin.rays - 2), (y as usize).min(fin.nodes - 2));
            let (f, g) = (x - i as f32, y - j as f32);
            let n = |i: usize, j: usize| lies[i * fin.nodes + j];
            let p = [0, 1, 2].map(|e| mix(mix(n(i, j)[e], n(i + 1, j)[e], f), mix(n(i, j + 1)[e], n(i + 1, j + 1)[e], f), g));
            let tail = fin.kind == 0;
            // Small fins are little more than a breath of ink.
            let far = b * if tail { 0.005 + 0.045 * v * v } else { 0.006 + 0.045 * v };
            let (e, o) = (bleed(r(3), r(4)) * far, bleed(r(4), r(5)) * far);
            // Silk of ink: a few wide folds, dense where it leaves her, and a wet rim where it ends.
            let fold = 0.62 + 1.1 * noise(u * 6.0 + fin.kind as f32 * 7.0, v * 1.1 + 3.0) + 0.5 * noise(u * 17.0, v * 1.6);
            let rim = (-((v - 0.96) / 0.05).powi(2)).exp();
            let heavy = (0.10 + smooth(0.75, 0.0, v) + if tail { 0.5 } else { 0.2 } * rim) * fold.max(0.05) * smooth(1.13, 1.0, v) * (0.25 + 0.75 * smooth(0.0, 0.25, v));
            (stir([p[0] + e, p[1] + o, p[2]], 0.003 + 0.019 * v), heavy * if tail { 2.6 } else if fin.kind == 1 { 0.25 } else { 0.95 }, (if tail { 1.1 } else { 0.7 }) + 0.9 * v + 0.4 * r(7))
        }
    }
}
/// The grains that are her: which of the ink, and where each belongs.
pub struct Her {
    of: Vec<(u32, u32)>,
    from: f32,
}
impl Her {
    pub fn nobody() -> Self {
        Her { of: vec![], from: 0.0 }
    }
    /// Which grains are hers, and back.
    pub fn save(&self) -> Vec<f32> {
        [self.from.to_bits()].into_iter().chain(self.of.iter().flat_map(|q| [q.0, q.1])).map(f32::from_bits).collect()
    }
    pub fn load(v: &[f32]) -> Self {
        Her { from: v[0], of: v[1..].chunks_exact(2).map(|c| (c[0].to_bits(), c[1].to_bits())).collect() }
    }
    pub fn mark(&self, many: usize) -> Vec<bool> {
        let mut m = vec![false; many];
        self.of.iter().for_each(|q| m[q.0 as usize] = true);
        m
    }
    /// How much ink she holds changes: she takes the colour of the water she lives in.
    pub fn deepen(&self, ink: &mut Ink, by: f32) {
        self.of.iter().for_each(|q| ink.mass[q.0 as usize] *= by);
    }
    pub fn is_there(&self) -> bool {
        !self.of.is_empty()
    }
    /// Calls a share of the stain together, what is nearest; its thin edge stays where it is. Each grain gets the place
    /// that lies most as it lies itself, so the stain draws in like a cloth and no grain has to cross another.
    pub fn call(&mut self, ink: &mut Ink, share: f32, k: &Koi, t: f32, clock: f32) {
        let many = (ink.at.len() as f32 * share) as usize;
        let far = |i: usize, p: &V3| (p[0] - k.at[0]).hypot(p[1] - k.at[1]) * (0.7 + 0.6 * chance(i, 7));
        let mut all: Vec<(f32, V3, f32)> = ink.at.iter().zip(&ink.violet).enumerate().map(|(i, (p, v))| (far(i, p), *p, *v)).collect();
        all.select_nth_unstable_by(many, |a, b| a.0.total_cmp(&b.0));
        ink.at.iter_mut().zip(&mut ink.violet).zip(&all).for_each(|((p, v), q)| (*p, *v) = (q.1, q.2));
        ink.hers[..many].fill(true);
        let ghost = Ghost::new(k, clock);
        let mut mine: Vec<(u32, V3)> = (0..many).map(|i| (i as u32, ink.at[i])).collect();
        let mut place: Vec<(u32, V3)> = (0..).filter_map(|id| { let (p, m, _) = ghost.grain(id); (m > chance(id + (1 << 40), 0) * FULL).then_some((id as u32, p)) }).take(many).collect();
        let (c, s) = (k.way.cos(), k.way.sin());
        let along = |p: &V3| p[0] * c + p[1] * s;
        let across = |p: &V3| p[1] * c - p[0] * s;
        let strip = ((mine.len() as f32).sqrt() * 1.5) as usize + 1;
        for list in [&mut mine, &mut place] {
            list.sort_unstable_by(|a, b| along(&a.1).total_cmp(&along(&b.1)));
            list.chunks_mut(strip).for_each(|q| q.sort_unstable_by(|a, b| across(&a.1).total_cmp(&across(&b.1))));
        }
        self.from = t;
        self.of.extend(mine.iter().zip(&place).map(|(a, b)| (a.0, b.0)));
    }
    /// Draws them on: hardly at first, while the water still does with them what it likes, and then they are hers.
    pub fn pull(&self, ink: &mut [V3], k: &Koi, t: f32, clock: f32, dt: f32) {
        let ghost = Ghost::new(k, clock);
        let raw = Raw(ink.as_mut_ptr());
        let raw = &raw;
        par(self.of.len(), |a, b| {
            for &(i, id) in &self.of[a..b] {
                let (to, _, late) = ghost.grain(id as usize);
                let q = ((t - self.from - late) / 2.0).clamp(0.0, 1.0);
                let go = 1.0 - (-dt * (1.5 * q + 60.0 * q.powi(5))).exp();
                unsafe {
                    let p = raw.get(i as usize);
                    raw.set(i as usize, [0, 1, 2].map(|e| mix(p[e], to[e], go)));
                }
            }
        });
    }
    /// Some of her comes loose with every stroke, and is ink again.
    pub fn shed(&mut self, ink: &mut Ink, part: f32, seed: usize) {
        self.of.retain(|q| {
            let stays = chance(q.0 as usize * 31 + seed, 6) >= part;
            ink.hers[q.0 as usize] = stays;
            stays
        });
    }
}
