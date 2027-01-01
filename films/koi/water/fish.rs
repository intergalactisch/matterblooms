// A koi that swims as a carp does: a wave runs down her body, her tail pushes the water away, and only that
// drives her on. Her fins are limp silk, fixed at the root and carried by the water.
use crate::fluid::Water;
use crate::tools::*;
use std::f32::consts::{PI, TAU};

const FULL: f32 = 0.43; // from her snout to the root of her tail, grown up
pub const N: usize = 72;

const WIDE: [[f32; 2]; 11] = [[0.0, 0.004], [0.012, 0.026], [0.04, 0.047], [0.1, 0.073], [0.2, 0.096], [0.32, 0.106], [0.46, 0.101], [0.62, 0.079], [0.78, 0.047], [0.9, 0.027], [1.0, 0.019]];
const HIGH: [[f32; 2]; 9] = [[0.0, 0.006], [0.02, 0.026], [0.1, 0.07], [0.3, 0.118], [0.5, 0.114], [0.7, 0.08], [0.86, 0.05], [0.95, 0.045], [1.0, 0.05]];

pub struct Fin {
    pub rays: usize,
    pub nodes: usize,
    pub at: Vec<V3>,
    was: Vec<V3>,
    pub kind: u8, // 0 tail, 1 back, 2 breast, 3 belly
    side: f32,
}
pub struct Koi {
    pub at: [f32; 2],
    pub z: f32,
    pub way: f32,   // where she heads
    pub speed: f32, // along her heading
    pub beat: f32,  // where the wave is
    pub power: f32, // how wide she beats, 0 to 1
    pub rate: f32,  // beats a second
    pub turn: f32,  // how quickly she turns
    pub spine: Vec<V3>,
    pub side: Vec<[f32; 2]>, // to her right, seen from above
    pub flow: Vec<[f32; 2]>, // how fast each part of her goes
    pub fins: Vec<Fin>,
    pub open: f32, // her breast fins: 1 spread, 0 along her body
    // How old she is; the story sets these.
    pub size: f32, // 1 is grown up
    pub curl: f32, // 1 as she lay in the drop, round as in an egg; 0 stretched
    pub silk: f32, // how long her fins are, for her size
    pub sun: f32,  // the red on her crown
    pub egg: f32,  // how well the egg holds the ink that falls past it
    pub firm: f32, // 0: she drifts with the water; 1: it has to go round her
    clock: f32,
}
fn add(a: V3, b: V3, k: f32) -> V3 {
    [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
}
fn sub(a: V3, b: V3) -> V3 {
    add(a, b, -1.0)
}
fn len(a: V3) -> f32 {
    (a[0] * a[0] + a[1] * a[1] + a[2] * a[2]).sqrt().max(1e-9)
}
impl Koi {
    /// From her snout to the root of her tail.
    pub fn long(&self) -> f32 {
        FULL * self.size
    }
    pub fn wide(&self, s: f32) -> f32 {
        self.long() * table(&WIDE, s)
    }
    pub fn high(&self, s: f32) -> f32 {
        self.long() * table(&HIGH, s)
    }
    /// Everything she is at this moment, as a row of numbers, and back.
    pub fn save(&self) -> Vec<f32> {
        let mut o = vec![self.at[0], self.at[1], self.z, self.way, self.speed, self.beat, self.power, self.rate, self.turn, self.open, self.clock];
        o.extend(self.spine.iter().flatten());
        for f in &self.fins {
            o.extend(f.at.iter().chain(&f.was).flatten());
        }
        o
    }
    pub fn load(&mut self, v: &[f32]) {
        let mut v = v.iter().copied();
        let mut next = || v.next().unwrap();
        self.at[0] = next();
        self.at[1] = next();
        for a in [&mut self.z, &mut self.way, &mut self.speed, &mut self.beat, &mut self.power, &mut self.rate, &mut self.turn, &mut self.open, &mut self.clock] {
            *a = next();
        }
        for p in self.spine.iter_mut().flatten() {
            *p = next();
        }
        for f in self.fins.iter_mut() {
            for p in f.at.iter_mut().chain(f.was.iter_mut()).flatten() {
                *p = next();
            }
        }
    }
    pub fn new(at: [f32; 2], z: f32, way: f32, turn: f32) -> Self {
        let fin = |kind: u8, side: f32, rays: usize, nodes: usize| Fin { rays, nodes, at: vec![], was: vec![], kind, side };
        let mut k = Koi {
            at, z, way, speed: 0.0, beat: 0.0, power: 0.0, rate: 0.5, turn,
            spine: vec![], side: vec![], flow: vec![], open: 1.0, clock: 0.0, size: 1.0, curl: 0.0, silk: 1.0, sun: 1.0, egg: 0.0, firm: 1.0,
            fins: vec![fin(3, -1.0, 7, 7), fin(3, 1.0, 7, 7), fin(2, -1.0, 11, 9), fin(2, 1.0, 11, 9), fin(0, 0.0, 19, 15), fin(1, 0.0, 15, 7)],
        };
        k.shape(1.0);
        k.flow = vec![[0.0; 2]; N];
        k.silk(0.01, None);
        k
    }
    /// The line of her back, now: the bend of her turn and the wave that runs down it.
    fn shape(&mut self, dt: f32) {
        let old = std::mem::take(&mut self.spine);
        let arc = (self.turn / self.speed.max(0.16)).clamp(-4.2, 4.2);
        let ds = self.long() / (N - 1) as f32;
        let run = |wave: bool| {
            let mut p = vec![[0.0f32; 2]];
            for i in 1..N {
                let s = (i as f32 - 0.5) / (N - 1) as f32;
                let mut a = -arc * self.long() * (s - 0.35) * (0.55 + 0.6 * s) - self.curl * 6.0 * (s - 0.35) * (0.7 + 0.45 * s);
                if wave {
                    a += self.power * (0.05 + 0.16 * s + 0.5 * s * s) * (TAU * (s / 1.05 - self.beat)).cos();
                }
                let q = p[i - 1];
                p.push([q[0] - ds * a.cos(), q[1] - ds * a.sin()]);
            }
            p
        };
        let (calm, mut live) = (run(false), run(true));
        // Her own weight can't be moved by her own muscles: where her tail goes, her head gives way.
        let mass: Vec<f32> = (0..N).map(|i| { let s = i as f32 / (N - 1) as f32; self.wide(s) * self.high(s) }).collect();
        let all: f32 = mass.iter().sum();
        let mid = |p: &[[f32; 2]]| [0, 1].map(|a| p.iter().zip(&mass).map(|(q, m)| q[a] * m).sum::<f32>() / all);
        let (c0, c1) = (mid(&calm), mid(&live));
        let (mut up, mut down) = (0.0, 0.0);
        for i in 0..N {
            let (a, b) = ([calm[i][0] - c0[0], calm[i][1] - c0[1]], [live[i][0] - c1[0], live[i][1] - c1[1]]);
            up += mass[i] * (b[0] * a[1] - b[1] * a[0]);
            down += mass[i] * (b[0] * a[0] + b[1] * a[1]);
        }
        let back = (up / down).atan() * 0.85;
        let (sn, cs) = (back + self.way).sin_cos();
        for p in live.iter_mut() {
            let q = [p[0] - c1[0], p[1] - c1[1]];
            *p = [self.at[0] + q[0] * cs - q[1] * sn, self.at[1] + q[0] * sn + q[1] * cs];
        }
        self.spine = live.iter().map(|p| [p[0], p[1], self.z]).collect();
        self.side = (0..N)
            .map(|i| {
                let (a, b) = (self.spine[i.saturating_sub(1)], self.spine[(i + 1).min(N - 1)]);
                let t = unit([a[0] - b[0], a[1] - b[1], 0.0]);
                [-t[1], t[0]]
            })
            .collect();
        if old.len() == N {
            self.flow = (0..N).map(|i| [0, 1].map(|a| (self.spine[i][a] - old[i][a]) / dt)).collect();
        }
    }
    /// What she wants: how hard to beat, how quickly to turn. What becomes of it is up to the water.
    pub fn swim(&mut self, dt: f32, power: f32, turn: f32, z: f32, water: &Water) {
        self.clock += dt;
        let soft = |a: &mut f32, b: f32, s: f32| *a += (b - *a) * (1.0 - (-dt / s).exp());
        soft(&mut self.power, power, 0.35);
        soft(&mut self.turn, turn, 0.4);
        soft(&mut self.z, z, 1.6);
        // The smaller a fish, the quicker her beat.
        soft(&mut self.rate, (0.45 + 0.95 * power) * mix(2.1, 1.0, self.size), 0.5);
        self.beat += self.rate * dt;
        // Push and drag: both grow with the square of a speed.
        let push = 0.95 * self.rate * self.power * self.long();
        self.speed += dt * (1.5 / self.long()) * (push * push - self.speed * self.speed * (1.0 + 0.10 * self.turn * self.turn));
        // Without way on her she can't turn.
        self.way += self.turn * dt * (self.speed / 0.08).min(1.0);
        self.at[0] += dt * self.speed * self.way.cos();
        self.at[1] += dt * self.speed * self.way.sin();
        let want = (1.0 - self.speed / 0.16).clamp(0.0, 1.0).max((self.turn.abs() * 0.5).min(0.55));
        soft(&mut self.open, want, 0.7);
        self.shape(dt);
        for _ in 0..2 {
            self.silk(dt * 0.5, Some(water));
        }
    }
    /// Root, direction at the root and length of a ray of a fin: a bud while she is curled.
    fn ray(&self, f: &Fin, r: usize) -> (V3, V3, f32) {
        let (root, d, l) = self.grown(f, r);
        (root, d, l * mix(1.0, 0.2, smooth(0.0, 0.8, self.curl)) * [self.silk, 1.0, 0.45 + 0.55 * self.silk, 0.2 + 0.8 * self.silk][f.kind as usize])
    }
    fn grown(&self, f: &Fin, r: usize) -> (V3, V3, f32) {
        let u = r as f32 / (f.rays - 1) as f32;
        let place = |s: f32| {
            let x = s * (N - 1) as f32;
            let i = (x as usize).min(N - 2);
            let k = x - i as f32;
            let p = add(self.spine[i], sub(self.spine[i + 1], self.spine[i]), k);
            let t = unit(sub(self.spine[i + 1], self.spine[i])); // to her tail
            let n = self.side[i];
            (p, t, [n[0], n[1], 0.0])
        };
        match f.kind {
            0 => {
                let v = 2.0 * u - 1.0;
                let (p, t, n) = place(0.955);
                let root = add(p, [0.0, 0.0, 1.0], v * 0.042 * self.long());
                let d = add(add(t.map(|q| q * (0.85 * v).cos()), [0.0, 0.0, 1.0], 0.5 * v), n, (0.40 + 0.22 * self.silk) * v);
                (root, unit(d), self.long() * (0.33 + 0.24 * v.abs().powf(1.4) - 0.04 * v))
            }
            1 => {
                let s = 0.33 + 0.36 * u;
                let (p, t, n) = place(s);
                let sway = 0.30 * (1.0 - u);
                let d = add(add(t, [0.0, 0.0, 1.0], 0.75 * (1.0 - 0.5 * u)), n, sway);
                (add(p, [0.0, 0.0, 1.0], self.high(s) * 0.97), unit(d), self.long() * (0.145 - 0.06 * u))
            }
            2 => {
                let (p, t, n) = place(0.225 + 0.022 * u);
                let scull = 0.16 * (self.clock * 2.1 + if f.side > 0.0 { 0.0 } else { 2.4 }).sin() * self.open;
                let a = (0.30 + 1.0 * self.open + scull) * (1.0 - u) + (0.10 + 0.18 * self.open + scull) * u;
                let d = add(add(t.map(|q| q * a.cos()), n, f.side * a.sin()), [0.0, 0.0, 1.0], -0.14 + 0.1 * scull);
                let root = add(add(p, n, f.side * self.wide(0.235) * 0.86), [0.0, 0.0, 1.0], -0.022 * self.long());
                (root, unit(d), self.long() * (0.235 - 0.11 * u * u + 0.03 * (PI * u).sin()))
            }
            _ => {
                let (p, t, n) = place(0.5 + 0.02 * u);
                let a = (0.25 + 0.5 * self.open) * (1.0 - u) + 0.12 * u;
                let d = add(add(t.map(|q| q * a.cos()), n, f.side * a.sin()), [0.0, 0.0, 1.0], -0.2);
                (add(add(p, n, f.side * self.wide(0.5) * 0.7), [0.0, 0.0, 1.0], -0.05 * self.long()), unit(d), self.long() * (0.15 - 0.05 * u))
            }
        }
    }
    fn silk(&mut self, dt: f32, water: Option<&Water>) {
        let mut fins = std::mem::take(&mut self.fins);
        for f in fins.iter_mut() {
            let (rays, nodes) = (f.rays, f.nodes);
            let fresh = f.at.is_empty();
            if fresh {
                f.at = vec![[0.0; 3]; rays * nodes];
            }
            let roots: Vec<(V3, V3, f32)> = (0..rays).map(|r| self.ray(f, r)).collect();
            if fresh {
                for r in 0..rays {
                    for m in 0..nodes {
                        f.at[r * nodes + m] = add(roots[r].0, roots[r].1, roots[r].2 * m as f32 / (nodes - 1) as f32);
                    }
                }
                f.was = f.at.clone();
            }
            let stiff = [0.50, 0.55, 0.62, 0.50][f.kind as usize];
            for r in 0..rays {
                for m in 0..nodes {
                    let o = r * nodes + m;
                    let p = f.at[o];
                    let v = sub(p, f.was[o]).map(|q| q / dt);
                    let w = water.map_or([0.0; 3], |w| w.at(p));
                    let k = 1.0 - (-dt * 14.0f32).exp();
                    let mut v = add(v, sub(w, v), k);
                    v[2] -= 0.006;
                    f.was[o] = p;
                    f.at[o] = add(p, v, dt);
                }
            }
            for round in 0..6 {
                for r in 0..rays {
                    let (root, d, l) = roots[r];
                    let l = l / (nodes - 1) as f32;
                    let o = r * nodes;
                    f.at[o] = root;
                    let mut before = d;
                    for m in 1..nodes {
                        let a = f.at[o + m - 1];
                        let now = unit(sub(f.at[o + m], a));
                        let u = m as f32 / nodes as f32;
                        // Firm at the root, limp at the tip.
                        let k = if m == 1 { 0.9 } else { stiff * (1.0 - u).powf(1.2) + 0.05 } * if round == 0 { 1.0 } else { 0.35 };
                        let dir = unit(add(now, sub(before, now), k));
                        let mut q = add(a, dir, l);
                        q[2] = q[2].clamp(0.004, 0.182);
                        f.at[o + m] = q;
                        before = dir;
                    }
                }
                // The skin between two rays gives, but doesn't tear.
                for m in 1..nodes {
                    let u = m as f32 / (nodes - 1) as f32;
                    for r in 1..rays {
                        let (a, b) = (r * nodes - nodes + m, r * nodes + m);
                        let (ra, rb) = (&roots[r - 1], &roots[r]);
                        let room = len(sub(add(ra.0, ra.1, ra.2 * u), add(rb.0, rb.1, rb.2 * u))) * 1.1 + 1e-4;
                        let g = sub(f.at[b], f.at[a]);
                        let d = len(g);
                        if d > room {
                            let k = 0.4 * (1.0 - room / d);
                            f.at[a] = add(f.at[a], g, k);
                            f.at[b] = add(f.at[b], g, -k);
                        }
                    }
                }
            }
        }
        self.fins = fins;
    }
    /// Her body takes the water along; what it can't pass through, goes round.
    pub fn stir(&self, w: &mut Water, dt: f32) {
        let (n, c, o) = (w.n, w.cell, w.origin);
        let hard = 0.8 * self.firm;
        // Curled up she lies in an egg: round, and the ink slips past it.
        let egg = self.egg * smooth(0.45, 0.75, self.curl);
        if egg > 0.0 {
            let mid = [self.at[0], self.at[1], self.z];
            let r = 0.085 * self.size + c;
            let span = [0, 1, 2].map(|a| ((((mid[a] - r - o[a]) / c).floor().max(1.0)) as usize, (((mid[a] + r - o[a]) / c).ceil().max(1.0) as usize).min(n[a] - 1)));
            for k in span[2].0..span[2].1 {
                for j in span[1].0..span[1].1 {
                    for q in span[0].0..span[0].1 {
                        let d = len([o[0] + (q as f32 + 0.5) * c - mid[0], o[1] + (j as f32 + 0.5) * c - mid[1], (k as f32 + 0.5) * c - mid[2]]);
                        let m = egg * ((r - d) / c).clamp(0.0, 1.0);
                        for a in 0..3 {
                            w.vel[a][q + n[0] * (j + n[1] * k)] *= 1.0 - m;
                        }
                    }
                }
            }
        }
        for i in 0..N {
            let s = i as f32 / (N - 1) as f32;
            let (rw, rh) = (self.wide(s).max(c * 0.9), self.high(s).max(c));
            let p = self.spine[i];
            let (side, flow) = (self.side[i], self.flow[i]);
            let reach = rw + c;
            let lo = [0, 1].map(|a| (((p[a] - reach - o[a]) / c).floor().max(1.0)) as usize);
            let hi = [0, 1].map(|a| (((p[a] + reach - o[a]) / c).ceil().max(0.0) as usize).min(n[a] - 1));
            let (z0, z1) = ((((p[2] - rh - c) / c).floor().max(1.0)) as usize, (((p[2] + rh + c) / c).ceil() as usize).min(n[2] - 1));
            for k in z0..z1 {
                for j in lo[1]..hi[1] {
                    for q in lo[0]..hi[0] {
                        let at = q + n[0] * (j + n[1] * k);
                        for a in 0..3 {
                            let mut g = [o[0] + (q as f32 + 0.5) * c - p[0], o[1] + (j as f32 + 0.5) * c - p[1], (k as f32 + 0.5) * c - p[2]];
                            g[a] -= 0.5 * c;
                            let along = (g[0] * side[1] - g[1] * side[0]).abs();
                            if along > 0.6 * self.long() / N as f32 + 0.5 * c {
                                continue;
                            }
                            let across = g[0] * side[0] + g[1] * side[1];
                            let d = ((across / rw).powi(2) + (g[2] / rh).powi(2)).sqrt();
                            let m = ((1.0 - d) * rw / c + 0.6).clamp(0.0, 1.0);
                            if m > 0.0 {
                                let v = [flow[0], flow[1], 0.0][a];
                                let x = &mut w.vel[a][at];
                                *x += (v - *x) * m * hard;
                            }
                        }
                    }
                }
            }
        }
        for f in &self.fins {
            let hold = [0.5, 0.25, 0.3, 0.15][f.kind as usize] * hard / 0.8;
            for (p, q) in f.at.iter().zip(&f.was) {
                let v = sub(*p, *q).map(|x| x / dt);
                for a in 0..3 {
                    let mut g = [0, 1, 2].map(|b| (p[b] - o[b]) / c - 0.5);
                    g[a] += 0.5;
                    let b = g.map(|x| x.floor());
                    if (0..3).any(|e| b[e] < 1.0 || b[e] as usize + 2 > n[e]) {
                        continue;
                    }
                    for e in 0..8usize {
                        let d = [e & 1, e >> 1 & 1, e >> 2];
                        let m: f32 = (0..3).map(|t| if d[t] == 1 { g[t] - b[t] } else { 1.0 - g[t] + b[t] }).product();
                        let at = b[0] as usize + d[0] + n[0] * (b[1] as usize + d[1] + n[1] * (b[2] as usize + d[2]));
                        let x = &mut w.vel[a][at];
                        *x += (v[a] - *x) * m * hold;
                    }
                }
            }
        }
    }
}
