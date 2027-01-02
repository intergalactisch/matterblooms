// The ink she leaves wherever she swims: first as grains that run out over the wet floor as every stain does, later
// dissolved, when the water itself has its colour. Nothing of it fades: she makes the water darker and darker.
use crate::fish::{Koi, N};
use crate::fluid::{gone, Ink, Water, GONE};
use crate::her::Ghost;
use crate::light::{Veil, View};
use crate::tools::*;
use std::f32::consts::TAU;

const CELL: f32 = 0.003;
const W: usize = 360;
const H: usize = 624;
const CORNER: [f32; 2] = [0.5 - 0.5 * W as f32 * CELL, 0.8889 - 0.5 * H as f32 * CELL];
const STAY: usize = 200; // pictures in which a grain is surely dissolved
const RATIO: f32 = 30.0; // how much easier ink flows where ink has been

pub struct Trail {
    ease: Vec<f32>,
    been: Vec<f32>,
    press: Vec<f32>,
    flow: [Vec<f32>; 2],
    water: Vec<f32>,             // the dissolved ink one looks through
    violet: Vec<f32>,            // and how much of it is violet
    wells: Vec<([f32; 2], f32)>, // where she was, and when
    per: usize,                  // grains a picture
    from: usize,                 // her trail's grains, a ring of them
    head: usize,
}
fn both(a: f32, b: f32) -> f32 {
    2.0 * a * b / (a + b)
}
fn cell(x: f32, y: f32) -> [f32; 2] {
    [(x - CORNER[0]) / CELL, (y - CORNER[1]) / CELL]
}
fn at(f: &[f32], x: f32, y: f32) -> f32 {
    let (x, y) = (x.clamp(0.0, W as f32 - 1.01), y.clamp(0.0, H as f32 - 1.01));
    let o = x as usize + W * y as usize;
    mix(mix(f[o], f[o + 1], x.fract()), mix(f[o + W], f[o + W + 1], x.fract()), y.fract())
}
impl Trail {
    pub fn new(per: usize) -> Self {
        let ease = (0..W * H).map(|o| {
            let (x, y) = (CORNER[0] + (o % W) as f32 * CELL, CORNER[1] + (o / W) as f32 * CELL);
            (fbm(x * 42.0 + 3.0, y * 42.0, 4) + 1.6 * fbm(x * 110.0, y * 110.0 + 7.0, 2)).exp()
        }).collect();
        let none = || vec![0.0f32; W * H];
        Trail { ease, been: none(), press: none(), flow: [none(), none()], water: none(), violet: none(), wells: vec![], per, from: 0, head: 0 }
    }
    pub fn save(&self) -> [Vec<f32>; 6] {
        let wells = self.wells.iter().flat_map(|w| [w.0[0], w.0[1], w.1]).collect();
        [vec![self.from as f32, self.head as f32], wells, self.been.clone(), self.press.clone(), self.water.clone(), self.violet.clone()]
    }
    pub fn load(&mut self, v: [Vec<f32>; 6]) {
        let [n, wells, been, press, water, violet] = v;
        (self.from, self.head) = (n[0] as usize, n[1] as usize);
        self.wells = wells.chunks_exact(3).map(|c| ([c[0], c[1]], c[2])).collect();
        (self.been, self.press, self.water, self.violet) = (been, press, water, violet);
    }
    /// What a grain holds goes over into the water.
    fn solve(&mut self, ink: &mut Ink, i: usize) {
        let p = ink.at[i];
        if gone(p) {
            return;
        }
        let [x, y] = cell(p[0], p[1]);
        let (x, y) = ((x - 0.5).clamp(0.0, W as f32 - 1.01), (y - 0.5).clamp(0.0, H as f32 - 1.01));
        let (o, f, g) = (x as usize + W * y as usize, x.fract(), y.fract());
        let m = ink.mass[i] * ink.each / (CELL * CELL);
        for (o, part) in [(o, (1.0 - f) * (1.0 - g)), (o + 1, f * (1.0 - g)), (o + W, (1.0 - f) * g), (o + W + 1, f * g)] {
            self.water[o] += m * part;
            self.violet[o] += m * part * ink.violet[i];
        }
        ink.at[i] = GONE;
    }
    /// She leaves ink behind her: from her fins and her tail, so that she herself stays clear to see. `more` is how
    /// much darker all the water of the basin gets by it.
    pub fn leave(&mut self, ink: &mut Ink, k: &Koi, more: f32, clock: f32, f: usize) {
        if self.from == 0 {
            self.from = ink.at.len();
            ink.grow(self.per * STAY);
        }
        let mass = more * (W * H) as f32 * CELL * CELL / (self.per as f32 * ink.each);
        let ghost = Ghost::new(k, clock);
        // One side of her tail gives off more violet, the other more turquoise, and that wanders.
        let (end, last) = (k.spine[N - 1], k.spine[N - 8]);
        let back = [end[0] - last[0], end[1] - last[1]];
        let wander = 0.20 * (clock * 0.55).sin() + 0.10 * (clock * 1.3).sin();
        let mut id = f * 800_000 + 77;
        for _ in 0..self.per {
            let i = self.from + self.head;
            self.solve(ink, i);
            let p = loop {
                id += 1;
                let (p, m, _) = ghost.grain(id);
                let behind = (p[0] - k.spine[0][0]).hypot(p[1] - k.spine[0][1]) / k.long();
                if m > chance(id, 7) * 3.5 && behind > 0.45 + 0.9 * chance(id + (1 << 41), 0) {
                    break p;
                }
            };
            let off = |q: usize| 0.014 * (chance(id * 3 + 1, q) - 0.5);
            ink.at[i] = [p[0] + off(1), p[1] + off(2), (p[2] + off(3)).max(0.012)];
            ink.mass[i] = mass;
            let side = (back[0] * (p[1] - end[1]) - back[1] * (p[0] - end[0])) / back[0].hypot(back[1]) / k.long();
            ink.violet[i] = (smooth(-0.22, 0.22, side + wander) > chance(id, 9)) as u8 as f32;
            self.head = (self.head + 1) % (self.per * STAY);
        }
        for s in [0.5, 0.95] {
            let p = k.spine[(s * (N - 1) as f32) as usize];
            self.wells.push(([p[0], p[1]], clock));
        }
    }
    /// After some seconds a grain is one with the water. `old` is 1 once the ink of the drops may go that way too.
    pub fn dissolve(&mut self, ink: &mut Ink, dt: f32, old: f32, f: usize) {
        let ring = self.per * STAY;
        for i in (0..ink.at.len()).filter(|i| !ink.hers[*i]).collect::<Vec<_>>() {
            let ready = if i < self.from { old } else { smooth(50.0, 125.0, ((self.head + ring - 1 - (i - self.from)) % ring / self.per) as f32) };
            if ready > 0.0 && chance(i * 13 + f, 6) < dt / 3.0 * ready {
                self.solve(ink, i);
            }
        }
    }
    /// The ink runs out from where she was, and the dissolved ink goes where the water goes.
    pub fn run(&mut self, ink: &mut Ink, water: &Water, clock: f32, dt: f32, f: usize) {
        let own = self.from..self.from + self.per * STAY;
        let mut lies = vec![0.0f32; W * H];
        for p in ink.at[own.clone()].iter().step_by(4).filter(|p| !gone(**p)) {
            let [x, y] = cell(p[0], p[1]);
            if (x as usize) < W && (y as usize) < H {
                lies[x as usize + W * y as usize] += 4.0;
            }
        }
        blur(&mut lies, W, H, 1.0);
        for (b, l) in self.been.iter_mut().zip(&lies) {
            let l = l / self.per as f32 * 32.0;
            *b = (*b * (1.0 - dt / 6.0)).max(l / (l + 0.3));
        }
        let ease: Vec<f32> = (0..W * H).map(|o| self.ease[o] * mix(1.0 / RATIO, 1.0, self.been[o])).collect();
        self.wells.retain(|w| clock - w.1 < 4.5);
        let mut flow = vec![0.0f32; W * H];
        for (p, born) in &self.wells {
            let much = 0.00062 * (-(clock - born) / 1.3).exp() / 49.0;
            let [x, y] = cell(p[0], p[1]);
            for o in (0..49).map(|q| (x as usize + q % 7).clamp(4, W + 1) - 3 + W * ((y as usize + q / 7).clamp(4, H + 1) - 3)) {
                flow[o] += much;
            }
        }
        let p = &mut self.press;
        for round in 0..50 {
            for j in 1..H - 1 {
                for i in (1 + (round + j) % 2..W - 1).step_by(2) {
                    let o = i + W * j;
                    let (e, w, n, s) = (both(ease[o], ease[o + 1]), both(ease[o], ease[o - 1]), both(ease[o], ease[o + W]), both(ease[o], ease[o - W]));
                    // The ground takes up some of the push, so that a trail stays a trail.
                    let v = (e * p[o + 1] + w * p[o - 1] + n * p[o + W] + s * p[o - W] + flow[o]) / (e + w + n + s + 9e-4);
                    p[o] += 1.7 * (v - p[o]);
                }
            }
        }
        let [u, v] = &mut self.flow;
        for j in 1..H - 1 {
            for i in 1..W - 1 {
                let o = i + W * j;
                u[o] = -both(ease[o], ease[o - 1]) * (p[o] - p[o - 1]) / CELL;
                v[o] = -both(ease[o], ease[o - W]) * (p[o] - p[o - W]) / CELL;
            }
        }
        let (u, v) = (&*u, &*v);
        let raw = Raw(ink.at[own.clone()].as_mut_ptr());
        let raw = &raw;
        par(own.len(), |a, b| {
            for i in a..b {
                let q = unsafe { raw.get(i) };
                if gone(q) {
                    continue;
                }
                let [x, y] = cell(q[0], q[1]);
                let w = [at(u, x, y - 0.5), at(v, x - 0.5, y)];
                let lag = mix(0.25, 1.0, chance(i, 2).powf(0.6));
                let far = (1.6 * (0.3 + 2.5 * chance(i, 3).powi(4)) * (2e-5 + 0.0016 * w[0].hypot(w[1])) * dt).sqrt();
                let r = far * (-(1.0 - chance(i * 7 + f, 4)).max(1e-6).ln()).sqrt();
                let a = TAU * chance(i * 7 + f, 5);
                unsafe { raw.set(i, [q[0] + lag * w[0] * dt + r * a.cos(), q[1] + lag * w[1] * dt + r * a.sin(), q[2]]) };
            }
        });
        for field in [&mut self.water, &mut self.violet] {
            let old = field.clone();
            let raw = Raw(field.as_mut_ptr());
            let raw = &raw;
            par(H, |a, b| {
                for o in a * W..b * W {
                    let (i, j) = ((o % W) as f32, (o / W) as f32);
                    let m = water.at([CORNER[0] + (i + 0.5) * CELL, CORNER[1] + (j + 0.5) * CELL, 0.06]);
                    let (x, y) = (i - dt * (m[0] + 0.5 * u[o]) / CELL, j - dt * (m[1] + 0.5 * v[o]) / CELL);
                    unsafe { raw.set(o, at(&old, x, y)) };
                }
            });
        }
    }
    /// Evens the dissolved ink out, a little always and more by `even`; lets it grow into the clear water around it by
    /// `creep`, and everywhere by `all`.
    pub fn spread(&mut self, creep: f32, all: f32, even: f32) {
        let soft = |f: &[f32], wide: f32| {
            let mut f = f.to_vec();
            blur(&mut f, W, H, wide);
            f
        };
        let near = [soft(&self.water, 1.6), soft(&self.violet, 1.6)];
        let far = (creep > 0.0).then(|| [soft(&self.water, 34.0), soft(&self.violet, 34.0)]);
        for (o, (q, v)) in self.water.iter_mut().zip(&mut self.violet).enumerate() {
            *q = mix(*q, near[0][o], 0.06 + even);
            *v = mix(*v, near[1][o], 0.06 + even);
            // What comes from afar brings both its dyes.
            if let Some(far) = &far {
                let more = all + creep * far[0][o] * (1.0 - *q / 7.0).max(0.0);
                *q += more;
                *v += more * far[1][o] / far[0][o].max(1e-6);
            }
        }
    }
    /// Lays the dissolved ink over what is seen, and over the light that comes in.
    pub fn add(&self, v: &mut Veil, view: &View) {
        for (f, wide, k, ink) in [(&mut v.all, view.w, 1.0f32, &self.water), (&mut v.violet, view.w, 1.0, &self.violet), (&mut v.down, view.w / 2, 2.0, &self.water)] {
            let raw = Raw(f.as_mut_ptr());
            let raw = &raw;
            par(f.len(), |a, b| {
                for o in a..b {
                    let p = [(o % wide, view.w, view.mid[0]), (o / wide, view.h, view.mid[1])].map(|(i, n, m)| m + ((i as f32 + 0.5) * k - 0.5 * n as f32) / view.scale());
                    let [x, y] = cell(p[0], p[1]);
                    // The light comes in from a whole sky, so the shade of a mist is half as deep.
                    unsafe { raw.set(o, raw.get(o) + at(ink, x - 0.5, y - 0.5) / k) };
                }
            });
        }
    }
}
