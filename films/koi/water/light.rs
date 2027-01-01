// How it is seen: daylight from a window falls through water and ink on a white floor, and comes back up.
use crate::fish::{Koi, N};
use crate::fluid::Ink;
use crate::tools::*;
use std::f32::consts::{PI, TAU};

pub const DEEP: f32 = 0.1875;
pub const SUN: [f32; 2] = [0.42, 0.50]; // how far light goes aside for each step down
pub const INK: V3 = [2.05, 1.38, 0.80]; // what ink takes of red, green and blue: thin it is blue, thick it is black

pub struct View {
    pub mid: [f32; 2],
    pub wide: f32,
    pub w: usize,
    pub h: usize,
}
impl View {
    pub fn scale(&self) -> f32 {
        self.w as f32 / self.wide
    }
    pub fn to(&self, x: f32, y: f32) -> [f32; 2] {
        let s = self.scale();
        [(x - self.mid[0]) * s + self.w as f32 * 0.5, (y - self.mid[1]) * s + self.h as f32 * 0.5]
    }
}
// ---- Rings on the water: every length of wave runs at its own pace.
fn j0(x: f32) -> f32 {
    let x = x.abs();
    if x < 8.0 {
        let y = (x * x) as f64;
        let a = 57568490574.0 + y * (-13362590354.0 + y * (651619640.7 + y * (-11214424.18 + y * (77392.33017 - y * 184.9052456))));
        let b = 57568490411.0 + y * (1029532985.0 + y * (9494680.718 + y * (59272.64853 + y * (267.8532712 + y))));
        (a / b) as f32
    } else {
        let z = 8.0 / x;
        let y = z * z;
        let q = x - 0.785398164;
        let a = 1.0 + y * (-0.1098628627e-2 + y * 0.2734510407e-4);
        let b = -0.1562499995e-1 + y * 0.1430488765e-3;
        (0.636619772 / x).sqrt() * (q.cos() * a - z * q.sin() * b)
    }
}
pub struct Ring {
    pub at: [f32; 2],
    pub size: f32,
    pub age: f32,
    pub tall: f32,
}
const FAR: f32 = 1.5;
const STEPS: usize = 1500;
impl Ring {
    fn table(&self) -> Vec<f32> {
        let (top, n) = (6.5 / self.size, 220);
        let dk = top / n as f32;
        let waves: Vec<[f32; 2]> = (0..n)
            .map(|i| {
                let k = (i as f32 + 0.5) * dk;
                let w = (1.3 * k + 3.2e-5 * k * k * k).sqrt();
                let r = self.size;
                [k, 0.5 * r * r * (-(k * r).powi(2) / 4.0).exp() * (w * self.age).cos() * (-4e-5 * k * k * self.age - 0.35 * self.age).exp() * k * dk]
            })
            .collect();
        let reach = (self.age * 0.9 + 0.1).min(FAR);
        let out: Vec<f32> = vec![0.0; STEPS];
        let raw = Raw(out.as_ptr() as *mut f32);
        let raw = &raw;
        par(STEPS, |a, b| {
            for i in a..b {
                let r = i as f32 * FAR / STEPS as f32;
                if r < reach {
                    unsafe { raw.set(i, self.tall * waves.iter().map(|w| w[1] * j0(w[0] * r)).sum::<f32>()) };
                }
            }
        });
        out
    }
}
/// What a smooth thing mirrors: a tall window to the upper left, a white floor below.
pub fn room(d: V3) -> f32 {
    let (x, y) = (d[0] / d[2].max(0.05), d[1] / d[2].max(0.05));
    let window = smooth(0.62, 0.45, (x + 0.85).abs()) * smooth(0.85, 0.65, (y + 1.0).abs());
    mix(0.10 + 9.0 * window * smooth(0.0, 0.2, d[2]), 0.85, smooth(0.55, -0.45, d[2]))
}
/// How a mirroring dome of water or ink looks from above; n is the way its skin faces.
pub fn shine(n: V3) -> f32 {
    let c = n[2].clamp(0.0, 1.0);
    let f = 0.02 + 0.98 * (1.0 - c).powi(5);
    f * room([2.0 * c * n[0], 2.0 * c * n[1], 2.0 * c * c - 1.0])
}
// ---- Her skin, drawn twice as fine as the picture.
#[derive(Clone, Copy)]
struct Spot {
    z: f32,
    u: f32,
    v: f32,
    n: V3,
}
const NONE: Spot = Spot { z: -1.0, u: 0.0, v: 0.0, n: [0.0; 3] };
fn triangle(w: usize, h: usize, p: [[f32; 2]; 3], mut f: impl FnMut(usize, [f32; 3])) {
    let area = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]);
    if area.abs() < 1e-9 {
        return;
    }
    let lo = [0, 1].map(|a| (p[0][a].min(p[1][a]).min(p[2][a]) - 0.5).ceil().max(0.0) as usize);
    let hi = [(0, w), (1, h)].map(|(a, n)| ((p[0][a].max(p[1][a]).max(p[2][a]) + 0.5).floor().max(0.0) as usize).min(n));
    for j in lo[1]..hi[1] {
        for i in lo[0]..hi[0] {
            let (x, y) = (i as f32 + 0.5, j as f32 + 0.5);
            let e = |a: usize, b: usize| ((p[b][0] - p[a][0]) * (y - p[a][1]) - (p[b][1] - p[a][1]) * (x - p[a][0])) / area;
            let (c, a) = (e(0, 1), e(1, 2));
            let b = 1.0 - a - c;
            if a >= 0.0 && b >= 0.0 && c >= 0.0 {
                f(j * w + i, [a, b, c]);
            }
        }
    }
}
fn cross(a: V3, b: V3) -> V3 {
    [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
/// Colour and relief of her skin: u from snout to tail, v round her body from the middle of her back.
fn hide(u: f32, v: f32, red_sun: f32) -> (V3, [f32; 2], f32) {
    let mut c = [0.90f32, 0.875, 0.83];
    let mut tilt = [0.0f32; 2];
    let mut dark = 1.0f32;
    // Scales: each lies over the one behind it, with a thin dark rim where it ends.
    let on = smooth(0.205, 0.235, u - 0.03 * (v * 1.4).cos()) * smooth(1.0, 0.94, u);
    let (p, q) = (u * 30.0, v * 2.9);
    let r0 = p.floor() as i32;
    for r in r0 - 1..=r0 + 1 {
        let off = if r & 1 == 0 { 0.0 } else { 0.5 };
        let m = (q - off).round() + off;
        let a = (q - m) / 0.58;
        if a.abs() >= 1.0 {
            continue;
        }
        let end = r as f32 + 0.95 * (1.0 - a * a).sqrt().powf(0.8);
        if p < end {
            let e = end - p;
            let rim = (-(e / 0.13) * (e / 0.13)).exp();
            let under = (-(e - 1.0).max(0.0) * 4.0).exp();
            dark *= 1.0 - on * (0.50 * rim + 0.14 * (1.0 - under)) * smooth(1.75, 0.9, v.abs());
            tilt = [on * 0.16 * (e - 0.5).clamp(-0.6, 0.6), on * 0.22 * a];
            let pearl = on * 0.05 * (1.0 - smooth(0.15, 0.6, e));
            c = c.map(|x| x + pearl);
            break;
        }
    }
    // The ridge of her back, and the smooth bones of her head.
    dark *= 1.0 - 0.07 * on * (-(v / 0.10).powi(2)).exp();
    let head = 1.0 - smooth(0.19, 0.24, u);
    c = [c[0] + 0.02 * head, c[1] - 0.005 * head, c[2] - 0.045 * head];
    let gill = u - (0.192 + 0.018 * (v * 1.5).cos());
    dark *= 1.0 - 0.34 * (-(gill / 0.0045).powi(2)).exp() * smooth(0.30, 0.75, v.abs());
    dark *= 1.0 - 0.10 * (-((gill + 0.006) / 0.012).powi(2)).exp() * smooth(0.2, 0.9, v.abs());
    for s in [-1.0f32, 1.0] {
        let d = (((u - 0.046) / 0.006).powi(2) + ((v - s * 0.62) / 0.13).powi(2)).sqrt();
        dark *= 1.0 - 0.55 * smooth(1.25, 0.6, d);
    }
    // One red sun on her crown.
    let w = 0.75 * 0.073 + 0.02;
    let d = (((u - 0.126) / 0.049).powi(2) + (v * w / 0.040).powi(2)).sqrt() + 0.05 * noise(u * 90.0, v * 6.0);
    let red = smooth(1.05, 0.93, d) * red_sun;
    let sun = [0.70 + 0.05 * noise(u * 160.0, v * 12.0), 0.040, 0.016];
    c = [0, 1, 2].map(|k| mix(c[k], sun[k], red));
    (c, tilt, dark)
}
pub struct Seen {
    pub colour: Vec<[f32; 4]>, // what of her is seen, and how much she covers
    pub z: Vec<f32>,
    pub shade: Vec<f32>, // the light she keeps from the floor
}
pub fn portrait(k: &Koi, view: &View) -> Seen {
    let (w, h) = (view.w * 2, view.h * 2);
    let fine = View { mid: view.mid, wide: view.wide, w, h };
    let mut body = vec![NONE; w * h];
    const A: usize = 40;
    let rows = N * 2 - 1;
    let mut net: Vec<(V3, V3)> = Vec::with_capacity(rows * (A + 1));
    for r in 0..rows {
        let (i, half) = (r / 2, r % 2 == 1);
        let j = (i + half as usize).min(N - 1);
        let p = [0, 1, 2].map(|a| 0.5 * (k.spine[i][a] + k.spine[j][a]));
        let n = [0, 1].map(|a| 0.5 * (k.side[i][a] + k.side[j][a]));
        let s = r as f32 / (rows - 1) as f32;
        let (rw, rh) = (k.wide(s), k.high(s));
        for a in 0..=A {
            let v = PI * (a as f32 / A as f32 - 0.5);
            let (sn, cs) = v.sin_cos();
            let sn = sn.signum() * sn.abs().powf(0.92);
            net.push(([p[0] + n[0] * rw * sn, p[1] + n[1] * rw * sn, p[2] + rh * cs.max(0.0).powf(0.9)], [0.0, 0.0, v]));
        }
    }
    for r in 0..rows {
        for a in 0..=A {
            let at = |r: usize, a: usize| net[r * (A + 1) + a].0;
            let (b, c) = (at((r + 1).min(rows - 1), a), at(r.saturating_sub(1), a));
            let (d, e) = (at(r, (a + 1).min(A)), at(r, a.saturating_sub(1)));
            let n = unit(cross([d[0] - e[0], d[1] - e[1], d[2] - e[2]], [b[0] - c[0], b[1] - c[1], b[2] - c[2]]));
            let n = if n[2] < 0.0 { n.map(|q| -q) } else { n };
            let n = unit([n[0], n[1], n[2].max(0.06)]);
            net[r * (A + 1) + a].1 = n;
        }
    }
    for r in 0..rows - 1 {
        for a in 0..A {
            let o = r * (A + 1) + a;
            for t in [[o, o + 1, o + A + 1], [o + 1, o + A + 2, o + A + 1]] {
                let q = t.map(|i| fine.to(net[i].0[0], net[i].0[1]));
                triangle(w, h, q, |at, b| {
                    let f = |g: &dyn Fn(usize) -> f32| b[0] * g(t[0]) + b[1] * g(t[1]) + b[2] * g(t[2]);
                    let z = f(&|i| net[i].0[2]);
                    if z > body[at].z {
                        let n = [0, 1, 2].map(|c| f(&|i| net[i].1[c]));
                        body[at] = Spot { z, u: f(&|i| (i / (A + 1)) as f32 / (rows - 1) as f32), v: f(&|i| PI * ((i % (A + 1)) as f32 / A as f32 - 0.5)), n };
                    }
                });
            }
        }
    }
    // Her fins: thin skin on fine rays; light goes through them.
    let mut silk = vec![[0.0f32, 1.0, -1.0]; w * h * 2]; // light given, light let through, height; below her and above her
    for f in &k.fins {
        let (fu, fv) = (6usize, 4usize);
        let (nr, nm) = ((f.rays - 1) * fu + 1, (f.nodes - 1) * fv + 1);
        let at = |r: isize, m: isize| f.at[r.clamp(0, f.rays as isize - 1) as usize * f.nodes + m.clamp(0, f.nodes as isize - 1) as usize];
        let cr = |t: f32| [-0.5 * t + t * t - 0.5 * t * t * t, 1.0 - 2.5 * t * t + 1.5 * t * t * t, 0.5 * t + 2.0 * t * t - 1.5 * t * t * t, -0.5 * t * t + 0.5 * t * t * t];
        let mut net: Vec<V3> = Vec::with_capacity(nr * nm);
        for r in 0..nr {
            let a = cr((r % fu) as f32 / fu as f32);
            for m in 0..nm {
                let b = cr((m % fv) as f32 / fv as f32);
                let mut p = [0.0; 3];
                for i in 0..4 {
                    for j in 0..4 {
                        let q = at((r / fu) as isize + i as isize - 1, (m / fv) as isize + j as isize - 1);
                        for c in 0..3 {
                            p[c] += a[i] * b[j] * q[c];
                        }
                    }
                }
                net.push(p);
            }
        }
        let layer = if f.kind == 1 || f.kind == 0 { w * h } else { 0 };
        for r in 0..nr - 1 {
            for m in 0..nm - 1 {
                let o = r * nm + m;
                let (a, b, c) = (net[o], net[o + nm], net[o + 1]);
                let n = unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
                let lit = (n[0] * -0.35 + n[1] * -0.42 + n[2] * 0.84).abs();
                for t in [[o, o + nm, o + 1], [o + nm, o + nm + 1, o + 1]] {
                    let q = t.map(|i| fine.to(net[i][0], net[i][1]));
                    triangle(w, h, q, |at, b| {
                        let f2 = |g: &dyn Fn(usize) -> f32| b[0] * g(t[0]) + b[1] * g(t[1]) + b[2] * g(t[2]);
                        let u = f2(&|i| (i / nm) as f32 / fu as f32);
                        let v = f2(&|i| (i % nm) as f32 / (nm - 1) as f32);
                        // Rays fork toward the tip.
                        let line = |n: f32| (0.5 + 0.5 * (TAU * u * n).cos()).powf(3.0);
                        let ray = mix(mix(line(1.0), line(2.0), smooth(0.05, 0.40, v)), line(4.0), 0.6 * smooth(0.40, 0.85, v));
                        let edge = smooth(1.0, 0.93, v + 0.03 * (u * 5.1).sin());
                        // Seen on its side it is thicker.
                        let thick = (0.60 - 0.34 * v + (0.30 - 0.12 * v) * ray) * edge / n[2].abs().max(0.3).powf(0.7);
                        let root = smooth(0.14, 0.0, v);
                        let keep = (1.0 - thick.min(0.9)) * (1.0 - 0.7 * root);
                        let s = &mut silk[layer + at];
                        let z = f2(&|i| net[i][2]);
                        s[0] = s[0] * keep + (1.0 - keep) * (0.58 + 0.32 * lit + 0.12 * ray);
                        s[1] *= keep;
                        s[2] = s[2].max(z);
                    });
                }
            }
        }
    }
    let m = view.w * view.h;
    let mut out = Seen { colour: vec![[0.0; 4]; m], z: vec![-1.0; m], shade: vec![0.0; m] };
    let (rc, rz, rs) = (Raw(out.colour.as_mut_ptr()), Raw(out.z.as_mut_ptr()), Raw(out.shade.as_mut_ptr()));
    let (rc, rz, rs) = (&rc, &rz, &rs);
    let (body, silk) = (&body, &silk);
    let eyes: Vec<[f32; 2]> = {
        let i = (0.082 * (N - 1) as f32) as usize;
        [-1.0f32, 1.0].iter().map(|s| { let e = k.wide(0.082) * 0.93 * s; fine.to(k.spine[i][0] + k.side[i][0] * e, k.spine[i][1] + k.side[i][1] * e) }).collect()
    };
    // The younger, the larger her eyes.
    let eye = 0.0105 * k.long() * mix(1.7, 1.0, k.size) * fine.scale();
    par(view.h, |a, b| {
        for j in a..b {
            for i in 0..view.w {
                let (mut c, mut z) = ([0.0f32; 4], -1.0f32);
                for q in 0..4 {
                    let (x, y) = (2 * i + (q & 1), 2 * j + (q >> 1));
                    let o = y * w + x;
                    let (s, lo, hi) = (body[o], silk[o], silk[w * h + o]);
                    let mut g = [0.0f32; 4];
                    if lo[1] < 1.0 {
                        for e in 0..3 {
                            g[e] = lo[0] * [1.0, 0.985, 0.955][e];
                        }
                        g[3] = 1.0 - lo[1];
                        z = z.max(lo[2]);
                    }
                    if s.z > 0.0 {
                        let (col, tilt, dark) = hide(s.u, s.v, k.sun);
                        let t = unit([s.n[0], s.n[1], s.n[2]]);
                        let i = ((s.u * (N - 1) as f32) as usize).min(N - 1);
                        let sd = k.side[i];
                        let n = unit([t[0] + sd[0] * tilt[1] - sd[1] * tilt[0], t[1] + sd[1] * tilt[1] + sd[0] * tilt[0], t[2]]);
                        let key = (n[0] * -0.42 + n[1] * -0.50 + n[2] * 0.76).max(0.0);
                        let sky = 0.5 + 0.5 * n[2];
                        // Light goes a little into her, so her shadows are warm.
                        let wrap = ((n[0] * -0.42 + n[1] * -0.50 + n[2] * 0.76 + 0.35) / 1.35).max(0.0);
                        for e in 0..3 {
                            g[e] = col[e] * dark * (0.58 * mix(key, wrap, [0.75, 0.5, 0.35][e]) + 0.50 * sky * sky + 0.02);
                        }
                        g[3] = 1.0;
                        for p in &eyes {
                            let d = ((x as f32 + 0.5 - p[0]).powi(2) + (y as f32 + 0.5 - p[1]).powi(2)).sqrt() / eye;
                            let m = smooth(1.15, 0.85, d);
                            for e in 0..3 {
                                g[e] = mix(g[e], [0.012, 0.010, 0.012][e], m);
                            }
                        }
                        z = z.max(s.z);
                    }
                    if hi[1] < 1.0 && (s.z < 0.0 || hi[2] > s.z - 0.004) {
                        for e in 0..3 {
                            g[e] = g[e] * hi[1] + hi[0] * [1.0, 0.985, 0.955][e];
                        }
                        g[3] = 1.0 - (1.0 - g[3]) * hi[1];
                        z = z.max(hi[2]);
                    }
                    for e in 0..4 {
                        c[e] += 0.25 * g[e];
                    }
                }
                let o = j * view.w + i;
                unsafe {
                    rc.set(o, c);
                    rz.set(o, z);
                    rs.set(o, c[3]);
                }
            }
        }
    });
    out
}
/// Ink between the eye and the thing seen, all ink, and ink between the light and the floor.
pub struct Veil {
    pub above: Vec<f32>,
    pub all: Vec<f32>,
    pub down: Vec<f32>,
}
pub fn veil(ink: &Ink, view: &View, z: Option<&[f32]>) -> Veil {
    let (w, h) = (view.w, view.h);
    let s = view.scale();
    let (dw, dh) = (w / 2, h / 2);
    let chunk = ink.at.len().div_ceil(THREADS).max(1);
    let parts: Vec<[Vec<f32>; 3]> = std::thread::scope(|t| {
        ink.at.chunks(chunk)
            .enumerate()
            .map(|(part, c)| {
                t.spawn(move || {
                    let (mut above, mut below, mut down) = (vec![0.0f32; if z.is_some() { w * h } else { 0 }], vec![0.0f32; w * h], vec![0.0f32; dw * dh]);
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
                    for (i, p) in c.iter().enumerate() {
                        let m = ink.weight(part * chunk + i);
                        let q = view.to(p[0], p[1]);
                        let mut over = false;
                        if let Some(z) = z {
                            if q[0] >= 0.0 && q[1] >= 0.0 && q[0] < w as f32 && q[1] < h as f32 {
                                let d = z[q[1] as usize * w + q[0] as usize];
                                over = d >= 0.0 && p[2] > d;
                            }
                        }
                        drop(if over { &mut above } else { &mut below }, w, h, q, m);
                        let g = view.to(p[0] + SUN[0] * p[2], p[1] + SUN[1] * p[2]);
                        drop(&mut down, dw, dh, [g[0] * 0.5, g[1] * 0.5], m);
                    }
                    [above, below, down]
                })
            })
            .collect::<Vec<_>>()
            .into_iter()
            .map(|h| h.join().unwrap())
            .collect()
    });
    let sum = |k: usize, n: usize, c: f32| {
        let mut out = vec![0.0f32; n];
        let raw = Raw(out.as_mut_ptr());
        let raw = &raw;
        par(n, |a, b| {
            for o in a..b {
                unsafe { raw.set(o, c * parts.iter().map(|p| if p[k].is_empty() { 0.0 } else { p[k][o] }).sum::<f32>()) };
            }
        });
        out
    };
    let c = ink.each * s * s;
    let (above, below, down) = (sum(0, w * h, c), sum(1, w * h, c), sum(2, dw * dh, c * 0.25));
    Veil { above, all: below, down }
}
/// The whole picture, in linear light.
pub fn picture(view: &View, seen: Option<&Seen>, mut v: Veil, rings: &[Ring], swell: f32) -> Vec<V3> {
    let (w, h) = (view.w, view.h);
    let s = view.scale();
    let px = w as f32 / 540.0;
    blur(&mut v.all, w, h, 0.55 * px);
    blur(&mut v.above, w, h, 0.9 * px);
    let (dw, dh) = (w / 2, h / 2);
    blur(&mut v.down, dw, dh, 0.5 * px);
    for q in v.down.iter_mut() {
        *q = (-*q).exp();
    }
    let mut wideshade = v.down.clone();
    blur(&mut v.down, dw, dh, 0.005 * s * 0.5);
    blur(&mut wideshade, dw, dh, 0.055 * s * 0.5);
    // Her shadow on the floor: sharp where she is near it, soft where she swims high.
    let (mut near, mut round) = (vec![0.0f32; w * h], vec![0.0f32; w * h]);
    if let Some(k) = seen {
        for j in 0..h {
            for i in 0..w {
                let o = j * w + i;
                if k.shade[o] > 0.0 {
                    let z = k.z[o].max(0.0) * 0.72;
                    let (x, y) = ((i as f32 + SUN[0] * z * s) as usize, (j as f32 + SUN[1] * z * s) as usize);
                    if x < w && y < h {
                        near[y * w + x] = near[y * w + x].max(k.shade[o]);
                    }
                }
            }
        }
        round.copy_from_slice(&k.shade);
        blur(&mut near, w, h, 0.007 * s);
        blur(&mut round, w, h, 0.028 * s);
    }
    let tables: Vec<(&Ring, Vec<f32>)> = rings.iter().filter(|r| r.age < 14.0).map(|r| (r, r.table())).collect();
    // The skin of the water: how it leans, and how it gathers the light.
    let skin = |x: f32, y: f32| {
        let (mut g, mut lap) = ([0.0f32; 2], 0.0f32);
        for (r, t) in &tables {
            let d = [x - r.at[0], y - r.at[1]];
            let q = (d[0] * d[0] + d[1] * d[1]).sqrt().max(1e-5);
            let dr = FAR / STEPS as f32;
            let f = q / dr;
            let i = f as usize;
            if i + 3 > STEPS || i < 1 {
                continue;
            }
            let u = f - i as f32;
            let s0 = (t[i + 1] - t[i - 1]) / (2.0 * dr);
            let s1 = (t[i + 2] - t[i]) / (2.0 * dr);
            let c0 = (t[i + 1] - 2.0 * t[i] + t[i - 1]) / (dr * dr);
            let c1 = (t[i + 2] - 2.0 * t[i + 1] + t[i]) / (dr * dr);
            let slope = mix(s0, s1, u);
            g[0] += slope * d[0] / q;
            g[1] += slope * d[1] / q;
            lap += mix(c0, c1, u) + slope / q;
        }
        // A skin of water never stands steeper than this.
        let steep = 1.0 / (1.0 + g[0].hypot(g[1]) / 0.30);
        g = [g[0] * steep, g[1] * steep];
        // A breath of wind, hardly there.
        let (a, b) = (x * 5.0 + swell * 0.35, y * 5.0 - swell * 0.28);
        g[0] += 0.006 * noise(a, b);
        g[1] += 0.006 * noise(a + 31.0, b + 7.0);
        (g, lap)
    };
    let low = |f: &[f32], x: f32, y: f32| {
        let (x, y) = ((x * 0.5 - 0.5).clamp(0.0, dw as f32 - 1.01), (y * 0.5 - 0.5).clamp(0.0, dh as f32 - 1.01));
        let (i, j) = (x as usize, y as usize);
        let (u, v) = (x - i as f32, y - j as f32);
        let o = j * dw + i;
        mix(mix(f[o], f[o + 1], u), mix(f[o + dw], f[o + dw + 1], u), v)
    };
    let full = |f: &[f32], x: f32, y: f32| {
        let (x, y) = ((x - 0.5).clamp(0.0, w as f32 - 1.01), (y - 0.5).clamp(0.0, h as f32 - 1.01));
        let (i, j) = (x as usize, y as usize);
        let (u, v) = (x - i as f32, y - j as f32);
        let o = j * w + i;
        mix(mix(f[o], f[o + 1], u), mix(f[o + w], f[o + w + 1], u), v)
    };
    let out = vec![[0.0f32; 3]; w * h];
    let raw = Raw(out.as_ptr() as *mut V3);
    let raw = &raw;
    par(h, |ja, jb| {
        for j in ja..jb {
            for i in 0..w {
                let (wx, wy) = (view.mid[0] + (i as f32 + 0.5 - w as f32 * 0.5) / s, view.mid[1] + (j as f32 + 0.5 - h as f32 * 0.5) / s);
                let (g, lap) = skin(wx, wy);
                // Water bends the sight: the floor shifts with the slope of its skin.
                let bend = 0.25 * DEEP * s;
                let (x, y) = (i as f32 + 0.5 - g[0] * bend, j as f32 + 0.5 - g[1] * bend);
                let gather = (1.0 / (1.0 + (0.11 * DEEP * lap).clamp(-0.25, 0.6))).min(1.30);
                let fall = 1.0 - 0.10 * smooth(0.2, 1.5, ((wx - 0.25).powi(2) + (wy - 0.45).powi(2)).sqrt());
                let (near, round) = (full(&near, x, y), full(&round, x, y));
                let (d, soft) = (low(&v.down, x, y), low(&wideshade, x, y));
                let (all, above) = (full(&v.all, x, y), full(&v.above, x, y));
                let mut c = [0.0f32; 3];
                let body = if let Some(k) = seen {
                    let (a, b) = ((x - 0.5).clamp(0.0, w as f32 - 1.01), (y - 0.5).clamp(0.0, h as f32 - 1.01));
                    let (p, q) = (a as usize, b as usize);
                    let (a, b) = (a - p as f32, b - q as f32);
                    let o = q * w + p;
                    [0, 1, 2, 3].map(|e| mix(mix(k.colour[o][e], k.colour[o + 1][e], a), mix(k.colour[o + w][e], k.colour[o + w + 1][e], a), b))
                } else {
                    [0.0; 4]
                };
                for e in 0..3 {
                    let t = |q: f32| (-INK[e] * q).exp();
                    let sun = 0.62 * (1.0 - 0.80 * near) * gather * d.max(1e-9).powf(INK[e]);
                    let sky = 0.38 * (1.0 - 0.55 * round) * soft.max(1e-9).powf(INK[e]);
                    let floor = [0.930, 0.925, 0.905][e] * (sun + sky) * fall;
                    let own = [0.0022, 0.0062, 0.0200][e];
                    let mut r = floor * t(all) + own * (1.0 - t(all));
                    // What lies over her dims the light on its way down and on its way up.
                    let lit = body[e] * fall * (0.6 * t(above * 1.25) * mix(1.0, gather, 0.6) + 0.4 * t(above)) * t(above);
                    r = r * (1.0 - body[3]) + lit + own * (1.0 - t(above)) * body[3];
                    c[e] = r;
                }
                let n = unit([-g[0], -g[1], 1.0]);
                let m = shine(n) - shine([0.0, 0.0, 1.0]);
                for q in c.iter_mut() {
                    *q += m;
                }
                unsafe { raw.set(j * w + i, c) };
            }
        }
    });
    out
}
/// A drop in the air, seen from above: a black ball that mirrors the room, and its shadow.
pub fn ball(pic: &mut [V3], view: &View, at: [f32; 2], r: f32, up: f32, wobble: f32) {
    let s = view.scale();
    let (w, h) = (view.w, view.h);
    let foot = view.to(at[0] + SUN[0] * (up + DEEP * 0.75), at[1] + SUN[1] * (up + DEEP * 0.75));
    let haze = (0.10 * (up + DEEP * 0.75) + 0.002) * s;
    let c = view.to(at[0], at[1]);
    let (rx, ry) = (r * (1.0 + wobble) * s, r * (1.0 - wobble) * s);
    for j in 0..h {
        for i in 0..w {
            let o = j * w + i;
            let (x, y) = (i as f32 + 0.5, j as f32 + 0.5);
            let d = (x - foot[0]).hypot(y - foot[1]);
            let q = 1.0 - 0.60 * smooth(r * s + haze, r * s - haze, d);
            for e in 0..3 {
                pic[o][e] *= q;
            }
            let (a, b) = ((x - c[0]) / rx, (y - c[1]) / ry);
            let d = (a * a + b * b).sqrt();
            let on = ((1.0 - d) * rx + 0.5).clamp(0.0, 1.0);
            if on > 0.0 {
                let q = d.min(0.999);
                let n = [a / d.max(1e-4) * q, b / d.max(1e-4) * q, (1.0 - q * q).sqrt()];
                let m = shine(n);
                for e in 0..3 {
                    pic[o][e] = mix(pic[o][e], [0.0022, 0.0035, 0.0085][e] + m, on);
                }
            }
        }
    }
}
