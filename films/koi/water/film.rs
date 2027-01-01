// The story, second by second: where the drops fall, what she wants, where we look.
use crate::fish::Koi;
use crate::fluid::{Ink, Water, HEAVY};
use crate::light::*;
use crate::tools::*;
use std::f32::consts::TAU;
use std::io::{Read, Write};

pub const RATE: f32 = 25.0;
pub const LONG: f32 = 62.0;
const FIRST: f32 = 0.8; // the first drop touches the water, with her in it
const STRETCH: [f32; 2] = [3.5, 5.9]; // she unrolls
const WAKE: f32 = 5.3; // her first stroke
const ROUND: f32 = 47.0; // she starts to go round
const REST: f32 = 52.0; // she lets herself glide
const BACK: [f32; 2] = [55.4, 60.6]; // we draw back, and the pond turns out to be a drop
const POND: [f32; 2] = [0.5, 0.889];
const ROOMY: f32 = 1.06 / 0.03; // how much larger the pond is than the drop it is
struct Drop {
    when: f32,
    at: [f32; 2],
    size: f32,
}
const fn drop_at(when: f32, x: f32, y: f32, size: f32) -> Drop {
    Drop { when, at: [x, y], size }
}
const FINE: usize = 4; // the first four, one by one; the others are a rain
const DROPS: [Drop; 28] = [
    drop_at(FIRST, 0.50, 0.86, 0.033),
    drop_at(10.8, 0.76, 1.10, 0.026),
    drop_at(12.6, 0.25, 1.24, 0.028),
    drop_at(14.0, 0.66, 1.50, 0.025),
    drop_at(36.0, 0.72, 0.42, 0.030),
    drop_at(37.8, 0.24, 0.86, 0.034),
    drop_at(39.4, 0.80, 1.22, 0.031),
    drop_at(40.8, 0.44, 1.56, 0.036),
    drop_at(42.0, 0.50, 0.20, 0.033),
    drop_at(43.0, 0.86, 0.74, 0.037),
    drop_at(43.8, 0.16, 1.40, 0.032),
    drop_at(44.5, 0.18, 0.42, 0.038),
    drop_at(45.1, 0.60, 1.30, 0.034),
    drop_at(45.6, 0.90, 1.58, 0.038),
    drop_at(46.1, 0.46, 0.90, 0.032),
    drop_at(46.5, 0.84, 0.22, 0.037),
    drop_at(46.9, 0.12, 1.66, 0.036),
    drop_at(47.3, 0.34, 0.64, 0.034),
    drop_at(47.7, 0.40, 1.38, 0.036),
    drop_at(48.2, 0.30, 1.14, 0.034),
    // Into the clear hearts of the flowers before them.
    drop_at(48.6, 0.50, 0.20, 0.034),
    drop_at(48.9, 0.80, 1.22, 0.036),
    drop_at(49.2, 0.24, 0.86, 0.036),
    drop_at(49.5, 0.86, 0.74, 0.034),
    drop_at(49.8, 0.44, 1.56, 0.037),
    drop_at(50.1, 0.72, 0.42, 0.036),
    drop_at(50.4, 0.16, 1.40, 0.034),
    drop_at(50.7, 0.18, 0.42, 0.036),
];
const THICK: f32 = 2000.0; // ink in a cube of a drop
/// How fast time goes: the first drop falls slowly, as we would see it with our breath held.
fn pace(t: f32) -> f32 {
    mix(0.35, 1.0, smooth(0.7, 2.2, t))
}
/// Where she wants to go, until the ink rains.
const PATH: [[f32; 2]; 12] = [
    [0.47, 0.70], [0.62, 0.76], [0.60, 0.98], [0.58, 1.02], [0.26, 1.24], [0.36, 1.56],
    [0.72, 1.44], [0.74, 1.00], [0.40, 0.74], [0.28, 0.36], [0.68, 0.34], [0.72, 0.80],
];
/// How near is near enough: a small fish comes closer.
fn near(k: &Koi) -> f32 {
    mix(0.55, 1.0, k.size)
}
struct Mind {
    goal: usize,
}
impl Mind {
    /// How hard to beat, how quickly to turn, how high to swim.
    fn wish(&mut self, t: f32, clock: f32, k: &Koi, wake: f32) -> (f32, f32, f32) {
        if t < wake {
            return (0.02 + 0.02 * (clock * 0.7).sin(), 0.10 + 0.012 * (clock * 0.5).sin(), 0.056);
        }
        let round = t > ROUND;
        let g = if round {
            let d = [k.at[0] - POND[0], k.at[1] - POND[1]];
            let a = d[1].atan2(d[0]) + 0.95;
            let r = mix(0.30, 0.16, smooth(ROUND, REST, t));
            [POND[0] + r * a.cos(), POND[1] + r * a.sin()]
        } else {
            PATH[self.goal % PATH.len()]
        };
        let d = [g[0] - k.at[0], g[1] - k.at[1]];
        if !round && d[0].hypot(d[1]) < 0.17 * near(k) {
            self.goal += 1;
        }
        let mut e = d[1].atan2(d[0]) - k.way;
        e -= (e / TAU).round() * TAU;
        let most = if round { 1.7 } else { 1.2 };
        let calm = smooth(REST + 1.5, REST, t);
        // A few strokes, then she glides.
        let stroke = smooth(-0.25, 0.35, (clock * 1.15).sin() + 0.25);
        let beat = mix(0.20 + 0.42 * stroke, 0.62, smooth(ROUND - 1.0, ROUND + 1.0, t));
        let z = mix(0.066, 0.100, 0.5 + 0.5 * (clock * 0.45).sin());
        let z = mix(z, 0.130, smooth(ROUND, ROUND + 2.0, t));
        (smooth(wake, wake + 2.0, t) * beat * calm * mix(0.72, 1.0, smooth(0.45, 0.8, k.size)) + 0.03, (1.5 * e).clamp(-most, most) * mix(0.15, 1.0, calm), z)
    }
}
/// How old she is: small and round in the drop, then a little longer with every stretch of water.
fn age(t: f32, k: &mut Koi) {
    k.size = table(&[[FIRST, 0.24], [1.8, 0.26], [STRETCH[0], 0.33], [7.0, 0.42], [10.0, 0.46]], t);
    // Before she unrolls she stirs, twice, as anything does that lies in an egg.
    let start = |at: f32| (-((t - at) / 0.16).powi(2)).exp();
    let q = ((t - STRETCH[0]) / (STRETCH[1] - STRETCH[0])).clamp(0.0, 1.0);
    k.curl = 0.86 * (1.0 - q * q * (3.0 - 2.0 * q)) - 0.10 * start(2.55) - 0.14 * start(3.10);
    k.silk = 1.35;
    // The ink that falls past her egg breaks up into petals, with her at the heart.
    k.egg = 0.15;
    k.firm = mix(0.0, 1.0, smooth(STRETCH[0], STRETCH[0] + 1.2, t));
    k.sun = 0.0;
}
fn look(t: f32, koi: &Koi) -> View {
    let wide = table(&[[0.0, 0.21], [1.5, 0.22], [3.5, 0.30], [6.0, 0.42], [10.0, 0.56]], t.min(55.4));
    let first = DROPS[0].at;
    let k = 0.35 * smooth(WAKE, WAKE + 3.0, t);
    let mid = [mix(first[0], koi.at[0], k), mix(first[1], koi.at[1], k)];
    let s = ((t - BACK[0]) / (BACK[1] - BACK[0])).clamp(0.0, 1.0);
    let s = s * s * s * (s * (6.0 * s - 15.0) + 10.0);
    let wide = wide * (0.25 * ROOMY / wide).powf(s);
    let mid = [0, 1].map(|a| mix(mid[a], POND[a], smooth(0.0, 0.5, s)));
    View { mid, wide, w: 0, h: 0 }
}
/// The pond from so far that its rim shows: a drop of ink, hanging over white.
fn outside(pic: &mut [V3], view: &View, t: f32, cells: [f32; 2]) {
    let near = View { mid: [DROPS[0].at[0] + (view.mid[0] - POND[0]) / ROOMY, DROPS[0].at[1] + (view.mid[1] - POND[1]) / ROOMY], wide: view.wide / ROOMY, w: view.w, h: view.h };
    let s = view.w as f32 / view.wide;
    let bare = picture(&near, None, veil(&Ink { at: vec![], each: 1.0, fine: 0 }, &near, None), &[], 0.0);
    let inner = pic.to_vec();
    pic.copy_from_slice(&bare);
    let size = DROPS[0].size;
    ball(pic, &near, DROPS[0].at, size * (1.0 + 0.5 * START_UP), START_UP, 0.02 * ((t - LONG) * 7.0).sin());
    let on = smooth(BACK[0], BACK[0] + 2.4, t);
    // The further we are, the more of the drop's own depth lies between: what is clear close by is black from here.
    let clear = smooth(BACK[0] + 3.6, BACK[0] + 1.0, t);
    for j in 0..view.h {
        for i in 0..view.w {
            let o = j * view.w + i;
            let p = [view.mid[0] + (i as f32 + 0.5 - view.w as f32 * 0.5) / s - POND[0], view.mid[1] + (j as f32 + 0.5 - view.h as f32 * 0.5) / s - POND[1]];
            let edge = smooth(cells[0], cells[0] - 0.14, p[0].abs()) * smooth(cells[1], cells[1] - 0.14, p[1].abs());
            // Inside we still look into the water; its mirror comes up as the dome comes in sight.
            let far = smooth(1.0, 0.72, p[0].hypot(p[1]) / 1.06);
            for e in 0..3 {
                let dome = pic[o][e];
                let water = inner[o][e] * edge * clear + 0.004 * (1.0 - edge * clear);
                pic[o][e] = mix(dome, water + (dome - 0.0055).max(0.0) * on, far);
            }
        }
    }
}
const START_UP: f32 = 0.055 + 0.3 * 0.42 * 0.42;
fn bytes(v: &[f32]) -> &[u8] {
    unsafe { std::slice::from_raw_parts(v.as_ptr() as *const u8, v.len() * 4) }
}
fn floats(f: &mut std::fs::File, n: usize) -> Vec<f32> {
    let mut v = vec![0.0f32; n];
    f.read_exact(unsafe { std::slice::from_raw_parts_mut(v.as_mut_ptr() as *mut u8, n * 4) }).unwrap();
    v
}
/// The water as it is at one moment, to go on from there another time.
fn keep(name: &str, clock: f32, goal: usize, fallen: usize, rings: &[Ring], koi: &Koi, water: &Water, ink: &Ink) {
    let mut o = std::fs::File::create(name).unwrap();
    let k = koi.save();
    o.write_all(bytes(&[clock, goal as f32, fallen as f32, rings.len() as f32, k.len() as f32])).unwrap();
    o.write_all(&(ink.at.len() as u64).to_le_bytes()).unwrap();
    for r in rings {
        o.write_all(bytes(&[r.at[0], r.at[1], r.size, r.age, r.tall])).unwrap();
    }
    o.write_all(bytes(&k)).unwrap();
    for v in &water.vel {
        o.write_all(bytes(v)).unwrap();
    }
    o.write_all(bytes(ink.at.as_flattened())).unwrap();
}
pub fn run() {
    let a: Vec<String> = std::env::args().collect();
    let arg = |i: usize, d: f32| a.get(i).map_or(d, |v| v.parse().unwrap());
    let env = |n: &str| std::env::var(n).ok();
    let (w, grains, from, to, every) = (arg(2, 540.0) as usize, arg(3, 3e6), arg(4, 0.0), arg(5, LONG), arg(6, 1.0) as usize);
    let h = (w * 16 / 9 + 1) / 2 * 2;
    // GRID: how many cells deep the water is; 40 for the film, 24 to try something.
    let deep: usize = env("GRID").map_or(40, |v| v.parse().unwrap());
    let cell = DEEP / deep as f32;
    let n = [(1.06 / cell / 32.0).round() as usize * 32, (1.84 / cell / 32.0).round() as usize * 32, deep];
    let origin = [0.5 - 0.5 * n[0] as f32 * cell, 0.8889 - 0.5 * n[1] as f32 * cell, 0.0];
    let half = [0.5 * n[0] as f32 * cell, 0.5 * n[1] as f32 * cell];
    let mut water = Water::new(n, cell, origin);
    // Water is never wholly still.
    for a in 0..2 {
        for k in 1..n[2] {
            for j in 1..n[1] {
                for i in 1..n[0] {
                    let p = [i as f32 * cell * 13.0 + 40.0 * a as f32, j as f32 * cell * 13.0 + 9.0 * (k as f32 * cell * 16.0).floor()];
                    let q = k as f32 * cell * 16.0;
                    let f = q.fract();
                    water.vel[a][i + n[0] * (j + n[1] * k)] = 0.022 * mix(noise(p[0], p[1]), noise(p[0], p[1] + 9.0), f * f * (3.0 - 2.0 * f));
                }
            }
        }
    }
    water.press(8);
    let total: f32 = DROPS[..FINE].iter().map(|d| d.size.powi(3)).sum();
    let mut ink = Ink { at: vec![], each: THICK * 4.19 * total / grains, fine: usize::MAX };
    let mut koi = Koi::new(DROPS[0].at, DEEP - 1.1 * DROPS[0].size, -1.9, 0.0);
    let (mut clock, mut fallen, mut mind) = (0.0f32, 0, Mind { goal: 0 });
    let mut rings: Vec<Ring> = vec![];
    // STATE: a folder where the water is kept at some moments; GO: go on from one of them.
    let (state, go) = (env("STATE"), env("GO").map(|v| v.parse::<usize>().unwrap()));
    let name = |f: usize| format!("{}/{deep}-{f}.water", state.as_deref().unwrap_or("."));
    let keeps = [48.0, 49.0, 50.2, 2.4, 4.6, 9.2, 17.0, 30.0, 35.5, 47.0, 54.0].map(|t| (t * RATE) as usize);
    if let Some(f) = go {
        let mut i = std::fs::File::open(name(f)).unwrap();
        let q = floats(&mut i, 5);
        let mut many = [0u8; 8];
        i.read_exact(&mut many).unwrap();
        (clock, mind.goal, fallen) = (q[0], q[1] as usize, q[2] as usize);
        for _ in 0..q[3] as usize {
            let r = floats(&mut i, 5);
            rings.push(Ring { at: [r[0], r[1]], size: r[2], age: r[3], tall: r[4] });
        }
        koi.load(&floats(&mut i, q[4] as usize));
        for v in water.vel.iter_mut() {
            *v = floats(&mut i, n[0] * n[1] * n[2]);
        }
        ink.at = floats(&mut i, u64::from_le_bytes(many) as usize * 3).chunks_exact(3).map(|p| [p[0], p[1], p[2]]).collect();
        ink.fine = (0..FINE).map(|d| (grains * DROPS[d].size.powi(3) / total) as usize).sum();
    }
    let mut out = Out::new(&a[1], [w, h], RATE / every as f32);
    let started = std::time::Instant::now();
    for f in go.unwrap_or(0)..(to * RATE).round() as usize {
        if state.is_some() && go != Some(f) && keeps.contains(&f) {
            keep(&name(f), clock, mind.goal, fallen, &rings, &koi, &water, &ink);
        }
        let t = f as f32 / RATE;
        let dt = pace(t) / RATE;
        clock += dt;
        for r in rings.iter_mut() {
            r.age += dt;
        }
        while fallen < DROPS.len() && t >= DROPS[fallen].when {
            let d = &DROPS[fallen];
            if fallen == FINE {
                ink.fine = ink.at.len();
            }
            let mid = [d.at[0], d.at[1], DEEP - d.size * 1.02];
            let many = (grains * d.size.powi(3) / total / if fallen < FINE { 1.0 } else { HEAVY }) as usize;
            let (mut i, mut got) = (0u64, 0);
            while got < many {
                i += 1;
                let q = [0.8191725134f64, 0.6710436067, 0.5497004779].map(|g| (((i as f64 * g).fract() * 2.0 - 1.0) * d.size as f64) as f32);
                if q[0] * q[0] + q[1] * q[1] + q[2] * q[2] < d.size * d.size {
                    ink.at.push([mid[0] + q[0], mid[1] + q[1], mid[2] + q[2]]);
                    got += 1;
                }
            }
            for k in 1..n[2] {
                for j in 0..n[1] {
                    for i in 0..n[0] {
                        let p = [origin[0] + (i as f32 + 0.5) * cell - mid[0], origin[1] + (j as f32 + 0.5) * cell - mid[1], k as f32 * cell - mid[2]];
                        let far = (p[0] * p[0] + p[1] * p[1] + p[2] * p[2]).sqrt();
                        if far > d.size * 1.5 {
                            continue;
                        }
                        let th = p[1].atan2(p[0]);
                        let e = 1.0 + (2..11).map(|m| 0.034 * (m as f32 * th + 2.4 * (m * m + fallen) as f32).cos()).sum::<f32>();
                        water.vel[2][i + n[0] * (j + n[1] * k)] -= 0.13 * ((d.size * e - far) / cell * 0.5 + 0.5).clamp(0.0, 1.0);
                    }
                }
            }
            rings.push(Ring { at: d.at, size: d.size * 0.8, age: 0.04, tall: d.size * 0.9 });
            fallen += 1;
        }
        age(t, &mut koi);
        let pose = env("POSE").is_some();
        if pose {
            (koi.size, koi.curl, koi.silk, koi.firm) = (1.0, 0.0, 1.9, 1.0);
            if go == Some(f) {
                ink.at.clear();
            }
            rings.clear();
            fallen = DROPS.len();
        }
        let (power, turn, mut z) = mind.wish(t, clock, &koi, WAKE);
        if t < FIRST {
            z = koi.z;
        } else if t < STRETCH[0] {
            // She sinks with the ink she lies in.
            koi.z = (koi.z + dt * (water.at([koi.at[0], koi.at[1], koi.z])[2].min(0.0) - 0.010)).max(0.050);
            z = koi.z;
        }
        koi.swim(dt, power, turn, z, &water);
        if t > STRETCH[0] {
            let much = koi.speed * koi.size * env("SHED").map_or(6000.0, |v| v.parse().unwrap());
            ink.at.extend(crate::blot::Ghost::new(&koi, clock).shed(much as usize, f));
        }
        // Thinned, the ink weighs hardly more than water.
        let pull = mix(1.1, 0.35, smooth(12.0, 18.0, t) * (1.0 - smooth(35.0, 36.0, t)));
        water.step(dt, mix(0.7e-5, 2.2e-5, smooth(13.0, 20.0, t)), &ink, pull, 0.02, THICK, |w| koi.stir(w, dt));
        water.take(&mut ink.at, dt, mix(0.0002, 0.0006, smooth(6.0, 16.0, t)), f as u32 * 7919 + 1);
        if f % 50 == 1 {
            eprintln!("{t:.1} after {:.0} s, speed {:.2} at {:.2} {:.2}", started.elapsed().as_secs_f32(), koi.speed, koi.at[0], koi.at[1]);
        }
        if t < from || f % every != 0 {
            continue;
        }
        let mut view = look(t, &koi);
        (view.w, view.h) = (w, h);
        if pose {
            let m = koi.spine[crate::fish::N * 3 / 4];
            (view.mid, view.wide) = ([m[0], m[1]], 0.72);
        }
        // Until the drop falls, nobody can know she is in it.
        let mut v = veil(&ink, &view, None);
        if t >= FIRST {
            let (seen, down) = crate::blot::blot(&koi, &view, clock);
            let clear = env("CLEAR").is_some();
            for (a, b) in v.all.iter_mut().zip(&seen).chain(v.down.iter_mut().zip(&down)) {
                *a = if clear { *a * (-*b * 1.6).exp() } else { *a + *b };
            }
        }
        let mut pic = picture(&view, None, v, &rings, clock);
        for d in DROPS.iter().filter(|d| !pose && t < d.when) {
            let left = (d.when - t) * 0.35;
            let up = if d.when == FIRST { 0.055 * left / 0.42 + 0.3 * left * left } else { 3.0 * (d.when - t) };
            if up < 1.2 {
                ball(&mut pic, &view, d.at, d.size * (1.0 + 0.5 * up), up, 0.02 * (t * 7.0 + d.when - FIRST).sin());
            }
        }
        if t > BACK[0] {
            outside(&mut pic, &view, t, half);
        }
        out.show(t, &pic);
    }
    out.end();
}
