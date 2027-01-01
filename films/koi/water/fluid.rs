// Water in a box: an incompressible flow on a staggered grid, and ink as many small grains that it carries.
use crate::tools::*;

fn some(big: bool, n: usize, f: impl Fn(usize, usize) + Sync) {
    if big {
        par(n, f)
    } else {
        f(0, n)
    }
}
/// Grains of ink. The first drops are of fine grains, the later ones of heavier ones.
pub struct Ink {
    pub at: Vec<V3>,
    pub each: f32,
    pub fine: usize,
    pub free: usize, // the first grains that the water only carries: they pull it down no longer
}
pub const HEAVY: f32 = 8.0;
impl Ink {
    #[inline(always)]
    pub fn weight(&self, i: usize) -> f32 {
        if i < self.fine { 1.0 } else { HEAVY }
    }
}
struct Level {
    n: [usize; 3],
    p: Vec<f32>,
    b: Vec<f32>,
}

pub struct Water {
    pub n: [usize; 3],
    pub cell: f32,
    pub origin: V3,
    pub vel: [Vec<f32>; 3],
    old: [Vec<f32>; 3],
    tmp: [Vec<f32>; 3],
    levels: Vec<Level>,
    pub thick: Vec<f32>, // how much ink a cell holds
}

#[inline(always)]
fn sample(f: &[f32], n: [usize; 3], x: f32, y: f32, z: f32) -> f32 {
    let x = x.clamp(0.0, n[0] as f32 - 1.001);
    let y = y.clamp(0.0, n[1] as f32 - 1.001);
    let z = z.clamp(0.0, n[2] as f32 - 1.001);
    let (i, j, k) = (x as usize, y as usize, z as usize);
    let (u, v, w) = (x - i as f32, y - j as f32, z - k as f32);
    let a = i + n[0] * (j + n[1] * k);
    let (dy, dz) = (n[0], n[0] * n[1]);
    unsafe {
        let g = |o: usize| *f.get_unchecked(o);
        let l = |o: usize| g(o) + (g(o + 1) - g(o)) * u;
        let low = l(a) + (l(a + dy) - l(a)) * v;
        let high = l(a + dz) + (l(a + dz + dy) - l(a + dz)) * v;
        low + (high - low) * w
    }
}

impl Water {
    pub fn new(n: [usize; 3], cell: f32, origin: V3) -> Self {
        let m = n[0] * n[1] * n[2];
        let z = || [vec![0.0; m], vec![0.0; m], vec![0.0; m]];
        let mut levels = vec![];
        let mut q = n;
        loop {
            let m = q[0] * q[1] * q[2];
            levels.push(Level { n: q, p: vec![0.0; m], b: vec![0.0; m] });
            if q.iter().any(|v| v % 2 == 1 || *v < 6) {
                break;
            }
            q = [q[0] / 2, q[1] / 2, q[2] / 2];
        }
        Water { n, cell, origin, vel: z(), old: z(), tmp: z(), levels, thick: vec![0.0; m] }
    }
    #[inline(always)]
    fn flow(f: &[Vec<f32>; 3], n: [usize; 3], g: V3) -> V3 {
        [
            sample(&f[0], n, g[0], g[1] - 0.5, g[2] - 0.5),
            sample(&f[1], n, g[0] - 0.5, g[1], g[2] - 0.5),
            sample(&f[2], n, g[0] - 0.5, g[1] - 0.5, g[2]),
        ]
    }
    /// How fast the water goes at a place.
    #[inline(always)]
    pub fn at(&self, p: V3) -> V3 {
        let g = [0, 1, 2].map(|a| (p[a] - self.origin[a]) / self.cell);
        Self::flow(&self.vel, self.n, g)
    }
    fn walls(&mut self) {
        let n = self.n;
        for (a, f) in self.vel.iter_mut().enumerate() {
            let d = [1, n[0], n[0] * n[1]];
            let (b, c) = ((a + 1) % 3, (a + 2) % 3);
            for q in 0..n[c] {
                for p in 0..n[b] {
                    f[p * d[b] + q * d[c]] = 0.0;
                }
            }
        }
    }
    /// The flow carries itself (MacCormack: there and back, and the fault taken off).
    fn carry(&mut self, dt: f32) {
        let n = self.n;
        let h = dt / self.cell;
        std::mem::swap(&mut self.vel, &mut self.old);
        let old = &self.old;
        for pass in 0..2 {
            {
                let outs = if pass == 0 { [0, 1, 2].map(|a| Raw(self.tmp[a].as_mut_ptr())) } else { [0, 1, 2].map(|a| Raw(self.vel[a].as_mut_ptr())) };
                let firsts = [0, 1, 2].map(|a| unsafe { std::slice::from_raw_parts(self.tmp[a].as_ptr(), self.tmp[a].len()) });
                let outs = &outs;
                par(n[2] * 3, |k0, k1| {
                    for ka in k0..k1 {
                        let (k, a) = (ka / 3, ka % 3);
                        let (out, first) = (&outs[a], firsts[a]);
                        for j in 0..n[1] {
                            for i in 0..n[0] {
                                let mut g = [i as f32 + 0.5, j as f32 + 0.5, k as f32 + 0.5];
                                g[a] -= 0.5;
                                let c = [i as f32, j as f32, k as f32];
                                let v = Self::flow(old, n, g);
                                let o = i + n[0] * (j + n[1] * k);
                                let b = [0, 1, 2].map(|q| c[q] - h * v[q]);
                                if pass == 0 {
                                    unsafe { out.set(o, sample(&old[a], n, b[0], b[1], b[2])) };
                                } else {
                                    let back = sample(first, n, c[0] + h * v[0], c[1] + h * v[1], c[2] + h * v[2]);
                                    let mut r = first[o] + 0.5 * (old[a][o] - back);
                                    // Never more than what lay around the place it came from.
                                    let (mut lo, mut hi) = (f32::MAX, f32::MIN);
                                    let q = [0, 1, 2].map(|q| (b[q].max(0.0) as usize).min(n[q] - 2));
                                    for e in 0..8 {
                                        let s = old[a][q[0] + (e & 1) + n[0] * (q[1] + (e >> 1 & 1) + n[1] * (q[2] + (e >> 2)))];
                                        lo = lo.min(s);
                                        hi = hi.max(s);
                                    }
                                    r = r.clamp(lo, hi);
                                    unsafe { out.set(o, r) };
                                }
                            }
                        }
                    }
                });
            }
        }
    }
    /// Stickiness: small eddies come to rest first, and on the floor water sticks.
    fn stick(&mut self, dt: f32, nu: f32) {
        let n = self.n;
        let c = (nu * dt / (self.cell * self.cell)).min(0.15);
        for a in 0..3 {
            std::mem::swap(&mut self.tmp[a], &mut self.vel[a]);
        }
        let outs = [0, 1, 2].map(|a| Raw(self.vel[a].as_mut_ptr()));
        let (outs, from) = (&outs, &self.tmp);
        let (sy, sz) = (n[0], n[0] * n[1]);
        par(n[2] * 3, |k0, k1| {
            for ka in k0..k1 {
                let (k, a) = (ka / 3, ka % 3);
                let s = &from[a];
                for j in 0..n[1] {
                    for i in 0..n[0] {
                        let o = i + sy * j + sz * k;
                        let v = s[o];
                        let mut r = -6.0 * v;
                        r += if i > 0 { s[o - 1] } else { v };
                        r += if i + 1 < n[0] { s[o + 1] } else { v };
                        r += if j > 0 { s[o - sy] } else { v };
                        r += if j + 1 < n[1] { s[o + sy] } else { v };
                        r += if k > 0 { s[o - sz] } else { -v };
                        r += if k + 1 < n[2] { s[o + sz] } else { v };
                        unsafe { outs[a].set(o, v + c * r) };
                    }
                }
            }
        });
    }
    /// Water can't be pressed together: whatever would pile up is pushed aside.
    pub fn press(&mut self, rounds: usize) {
        self.walls();
        let n = self.n;
        let (dy, dz) = (n[0], n[0] * n[1]);
        {
            let [u, v, w] = &self.vel;
            let out = Raw(self.levels[0].b.as_mut_ptr());
            let out = &out;
            par(n[2], |k0, k1| {
                for k in k0..k1 {
                    for j in 0..n[1] {
                        for i in 0..n[0] {
                            let o = i + dy * j + dz * k;
                            let r = if i + 1 < n[0] { u[o + 1] } else { 0.0 } - u[o]
                                + if j + 1 < n[1] { v[o + dy] } else { 0.0 } - v[o]
                                + if k + 1 < n[2] { w[o + dz] } else { 0.0 } - w[o];
                            unsafe { out.set(o, r) };
                        }
                    }
                }
            });
        }
        for _ in 0..rounds {
            self.cycle(0);
        }
        let p = &self.levels[0].p;
        for a in 0..3 {
            let out = Raw(self.vel[a].as_mut_ptr());
            let out = &out;
            let d = [1, dy, dz][a];
            par(n[2], |k0, k1| {
                for k in k0..k1 {
                    for j in 0..n[1] {
                        for i in 0..n[0] {
                            if [i, j, k][a] == 0 {
                                continue;
                            }
                            let o = i + dy * j + dz * k;
                            unsafe { out.set(o, out.get(o) - (p[o] - p[o - d])) };
                        }
                    }
                }
            });
        }
    }
    fn relax(l: &mut Level, times: usize) {
        let n = l.n;
        let (dy, dz) = (n[0], n[0] * n[1]);
        let b = &l.b;
        let p = Raw(l.p.as_mut_ptr());
        let p = &p;
        let work = |k0: usize, k1: usize, colour: usize| {
            for k in k0..k1 {
                for j in 0..n[1] {
                    let mut i = (j + k + colour) & 1;
                    while i < n[0] {
                        let o = i + dy * j + dz * k;
                        let (mut s, mut c) = (0.0, 0.0);
                        unsafe {
                            if i > 0 { s += p.get(o - 1); c += 1.0 }
                            if i + 1 < n[0] { s += p.get(o + 1); c += 1.0 }
                            if j > 0 { s += p.get(o - dy); c += 1.0 }
                            if j + 1 < n[1] { s += p.get(o + dy); c += 1.0 }
                            if k > 0 { s += p.get(o - dz); c += 1.0 }
                            if k + 1 < n[2] { s += p.get(o + dz); c += 1.0 }
                            p.set(o, (s - b[o]) / c);
                        }
                        i += 2;
                    }
                }
            }
        };
        // Every thread sweeps its own slab; where two slabs meet, the newest value there is does.
        let sweep = |a: usize, b: usize| {
            for _ in 0..times {
                work(a, b, 0);
                work(a, b, 1);
            }
        };
        if n[0] * n[1] * n[2] > 90000 {
            par(n[2], sweep);
        } else {
            sweep(0, n[2]);
        }
    }
    fn cycle(&mut self, at: usize) {
        if at + 1 == self.levels.len() {
            Self::relax(&mut self.levels[at], 30);
            return;
        }
        Self::relax(&mut self.levels[at], 2);
        {
            let (fine, coarse) = self.levels.split_at_mut(at + 1);
            let (f, c) = (&fine[at], &mut coarse[0]);
            let (n, m) = (f.n, c.n);
            let (dy, dz) = (n[0], n[0] * n[1]);
            let out = Raw(c.b.as_mut_ptr());
            let out = &out;
            c.p.fill(0.0);
            some(m[2] > 9, m[2], |k0, k1| {
                for k in k0..k1 {
                    for j in 0..m[1] {
                        for i in 0..m[0] {
                            let mut s = 0.0;
                            for e in 0..8 {
                                let (x, y, z) = (2 * i + (e & 1), 2 * j + (e >> 1 & 1), 2 * k + (e >> 2));
                                let o = x + dy * y + dz * z;
                                let v = f.p[o];
                                let mut r = f.b[o];
                                if x > 0 { r -= f.p[o - 1] - v }
                                if x + 1 < n[0] { r -= f.p[o + 1] - v }
                                if y > 0 { r -= f.p[o - dy] - v }
                                if y + 1 < n[1] { r -= f.p[o + dy] - v }
                                if z > 0 { r -= f.p[o - dz] - v }
                                if z + 1 < n[2] { r -= f.p[o + dz] - v }
                                s += r;
                            }
                            unsafe { out.set(i + m[0] * (j + m[1] * k), s * 0.5) };
                        }
                    }
                }
            });
        }
        self.cycle(at + 1);
        {
            let (fine, coarse) = self.levels.split_at_mut(at + 1);
            let (f, c) = (&mut fine[at], &coarse[0]);
            let (n, m) = (f.n, c.n);
            let out = Raw(f.p.as_mut_ptr());
            let out = &out;
            some(n[2] > 18, n[2], |k0, k1| {
                for k in k0..k1 {
                    for j in 0..n[1] {
                        for i in 0..n[0] {
                            let g = [i, j, k].map(|v| v as f32 * 0.5 - 0.25);
                            let o = i + n[0] * (j + n[1] * k);
                            unsafe { out.set(o, out.get(o) + sample(&c.p, m, g[0], g[1], g[2])) };
                        }
                    }
                }
            });
        }
        Self::relax(&mut self.levels[at], 2);
    }
    /// How much ink lies in every cell; it is a little heavier than water.
    fn weigh(&mut self, ink: &Ink, pull: f32) {
        self.thick.fill(0.0);
        if pull == 0.0 {
            return;
        }
        let n = self.n;
        let m = self.thick.len();
        let (cell, origin) = (self.cell, self.origin);
        let volume = cell * cell * cell;
        let count: Vec<std::sync::atomic::AtomicU32> = Vec::from_iter((0..m).map(|_| Default::default()));
        let each = ink.each;
        let from = ink.free / 2;
        par(ink.at.len() / 2 - from, |a, b| {
            for i in from + a..from + b {
                let p = ink.at[i * 2];
                let g = [0, 1, 2].map(|a| ((p[a] - origin[a]) / cell) as isize);
                if (0..3).all(|a| g[a] >= 0 && g[a] < n[a] as isize) {
                    count[g[0] as usize + n[0] * (g[1] as usize + n[1] * g[2] as usize)].fetch_add(2 * ink.weight(i * 2) as u32, std::sync::atomic::Ordering::Relaxed);
                }
            }
        });
        // Grains are a few where real ink has millions: spread over the cells around, so they don't stir by chance.
        let scale = each / volume;
        let mut f: Vec<f32> = vec![0.0; m];
        let d = [1, n[0], n[0] * n[1]];
        for a in 0..3 {
            let src = &f;
            let out = Raw(self.thick.as_mut_ptr());
            let out = &out;
            let count = &count;
            par(n[2], |k0, k1| {
                for k in k0..k1 {
                    for j in 0..n[1] {
                        for i in 0..n[0] {
                            let o = i + d[1] * j + d[2] * k;
                            let g = |o: usize| if a == 0 { count[o].load(std::sync::atomic::Ordering::Relaxed) as f32 * scale } else { src[o] };
                            let at = [i, j, k][a];
                            let low = if at > 0 { g(o - d[a]) } else { g(o) };
                            let high = if at + 1 < n[a] { g(o + d[a]) } else { g(o) };
                            unsafe { out.set(o, 0.25 * low + 0.5 * g(o) + 0.25 * high) };
                        }
                    }
                }
            });
            if a < 2 {
                std::mem::swap(&mut f, &mut self.thick);
            }
        }
    }
    /// One step of the water.
    pub fn step(&mut self, dt: f32, nu: f32, ink: &Ink, pull: f32, skin: f32, full: f32, push: impl Fn(&mut Water)) {
        self.carry(dt);
        self.stick(dt, nu);
        self.weigh(ink, pull);
        let dz = self.n[0] * self.n[1];
        for o in dz..self.thick.len() {
            let t = 0.5 * (self.thick[o] + self.thick[o - dz]);
            self.vel[2][o] -= dt * pull * (t / full).min(1.0);
        }
        // Ink lowers the tension of the surface: the clean water around it pulls it outward.
        let [nx, ny, nz] = self.n;
        for deep in 0..2 {
            let top = dz * (nz - 1 - deep);
            let soft = |i: usize, j: usize| {
                let mut s = 0.0;
                for b in j.saturating_sub(1)..(j + 2).min(ny) {
                    for a in i.saturating_sub(1)..(i + 2).min(nx) {
                        s += self.thick[top + a + nx * b];
                    }
                }
                let c = s / 9.0 / full;
                c / (c + 0.08)
            };
            let all: Vec<f32> = (0..dz).map(|o| soft(o % nx, o / nx)).collect();
            let g = skin * dt / self.cell * if deep == 0 { 1.0 } else { 0.5 };
            for j in 1..ny {
                for i in 1..nx {
                    let o = i + nx * j;
                    self.vel[0][top + o] -= g * (all[o] - all[o - 1]);
                    self.vel[1][top + o] -= g * (all[o] - all[o - nx]);
                }
            }
        }
        push(self);
        self.press(2);
    }
    /// The water takes the grains along.
    pub fn take(&self, ink: &mut [V3], dt: f32, spread: f32, seed: u32) {
        let n = ink.len();
        let raw = Raw(ink.as_mut_ptr());
        let raw = &raw;
        let top = self.origin[2] + self.n[2] as f32 * self.cell;
        par(n, |a, b| {
            let mut r = (a as u32).wrapping_mul(747796405) ^ seed | 1;
            for i in a..b {
                let p = unsafe { raw.get(i) };
                let v = self.at(p);
                let m = [0, 1, 2].map(|q| p[q] + 0.5 * dt * v[q]);
                let v = self.at(m);
                let mut e = [0, 1, 2].map(|q| {
                    r ^= r << 13;
                    r ^= r >> 17;
                    r ^= r << 5;
                    p[q] + dt * v[q] + spread * (r as f32 / 4294967296.0 - 0.5)
                });
                e[2] = e[2].clamp(self.origin[2] + 1e-4, top - 1e-4);
                unsafe { raw.set(i, e) };
            }
        });
    }
}
