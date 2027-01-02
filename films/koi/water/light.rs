// How it is seen: daylight from a window falls through water and ink on a white floor, and comes back up.
use crate::fluid::{gone, Ink};
use crate::tools::*;

pub const DEEP: f32 = 0.1875;
pub const SUN: [f32; 2] = [0.42, 0.50]; // how far light goes aside for each step down
pub const INK: V3 = [2.05, 1.38, 0.80]; // what ink takes of red, green and blue: thin it is blue, thick it is black
// It is a mixture of two dyes. Where it is thin and they have drifted apart, each shows its own colour.
const TURQUOISE: V3 = [2.10, 0.66, 0.60];
const VIOLET: V3 = [0.85, 1.75, 0.50];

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
/// Ink between the eye and the floor, and ink between the light and the floor.
pub struct Veil {
    pub all: Vec<f32>,
    pub violet: Vec<f32>, // how much of it is the violet dye
    pub down: Vec<f32>,
}
pub fn veil(ink: &Ink, view: &View) -> Veil {
    let (w, h) = (view.w, view.h);
    let s = view.scale();
    let (dw, dh) = (w / 2, h / 2);
    let chunk = ink.at.len().div_ceil(THREADS).max(1);
    let parts: Vec<[Vec<f32>; 3]> = std::thread::scope(|t| {
        ink.at.chunks(chunk)
            .enumerate()
            .map(|(part, c)| {
                t.spawn(move || {
                    let (mut all, mut violet, mut down) = (vec![0.0f32; w * h], vec![0.0f32; w * h], vec![0.0f32; dw * dh]);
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
                    for (i, p) in c.iter().enumerate().filter(|(_, p)| !gone(**p)) {
                        let m = ink.mass[part * chunk + i];
                        let q = view.to(p[0], p[1]);
                        drop(&mut all, w, h, q, m);
                        if ink.violet[part * chunk + i] > 0.0 {
                            drop(&mut violet, w, h, q, m);
                        }
                        let g = view.to(p[0] + SUN[0] * p[2], p[1] + SUN[1] * p[2]);
                        drop(&mut down, dw, dh, [g[0] * 0.5, g[1] * 0.5], m);
                    }
                    [all, violet, down]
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
                unsafe { raw.set(o, c * parts.iter().map(|p| p[k][o]).sum::<f32>()) };
            }
        });
        out
    };
    let c = ink.each * s * s;
    Veil { all: sum(0, w * h, c), violet: sum(1, w * h, c), down: sum(2, dw * dh, c * 0.25) }
}
/// The whole picture, in linear light.
pub fn picture(view: &View, mut v: Veil, rings: &[Ring], swell: f32) -> Vec<V3> {
    let (w, h) = (view.w, view.h);
    let s = view.scale();
    let px = w as f32 / 540.0;
    blur(&mut v.all, w, h, 0.55 * px);
    blur(&mut v.violet, w, h, 0.55 * px);
    let (dw, dh) = (w / 2, h / 2);
    blur(&mut v.down, dw, dh, 0.5 * px);
    for q in v.down.iter_mut() {
        *q = (-*q).exp();
    }
    let mut wideshade = v.down.clone();
    blur(&mut v.down, dw, dh, 0.005 * s * 0.5);
    blur(&mut wideshade, dw, dh, 0.055 * s * 0.5);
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
                let (d, soft) = (low(&v.down, x, y), low(&wideshade, x, y));
                let all = full(&v.all, x, y);
                let share = full(&v.violet, x, y) / all.max(1e-3);
                let (apart, whole) = ([smooth(0.42, 0.12, share), smooth(0.45, 0.85, share)], smooth(0.1, 2.0, all));
                let mut c = [0.0f32; 3];
                for e in 0..3 {
                    let dye = mix(mix(INK[e], TURQUOISE[e], apart[0]), VIOLET[e], apart[1]);
                    let t = (-mix(dye, INK[e], whole) * all).exp();
                    let sun = 0.62 * gather * d.max(1e-9).powf(INK[e]);
                    let sky = 0.38 * soft.max(1e-9).powf(INK[e]);
                    let floor = [0.930, 0.925, 0.905][e] * (sun + sky) * fall;
                    let own = [0.0022, 0.0062, 0.0200][e];
                    c[e] = floor * t + own * (1.0 - t);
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
    let foot = view.to(at[0] + SUN[0] * (up + 0.02), at[1] + SUN[1] * (up + 0.02));
    let haze = (0.10 * (up + 0.02) + 0.002) * s;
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
                    pic[o][e] = mix(pic[o][e], [0.0022, 0.0055, 0.0170][e] + m, on);
                }
            }
        }
    }
}
