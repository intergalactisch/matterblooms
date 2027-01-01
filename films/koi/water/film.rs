// The story, second by second: where the drops fall, what she wants, where we look.
use crate::fish::Koi;
use crate::fluid::{Ink, Water, HEAVY};
use crate::her::Her;
use crate::light::*;
use crate::tools::*;
use std::f32::consts::TAU;
use std::io::{Read, Write};

pub const RATE: f32 = 25.0;
pub const LONG: f32 = 10.0; // as far as the story goes by now
const FIRST: f32 = 0.8; // the first drop touches the water
const CALL: f32 = 2.5; // something in the stain begins to draw together
const WAKE: f32 = 4.7; // her first stroke
const HERS: f32 = 0.76; // how much of the first drop becomes her; the rest stays behind as the stain it was
struct Drop {
    when: f32,
    at: [f32; 2],
    size: f32,
}
const DROPS: [Drop; 1] = [Drop { when: FIRST, at: [0.50, 0.86], size: 0.020 }];
const DARK: f32 = 760.0; // how much light the ink of a drop takes
const THICK: f32 = DARK; // ink as heavy as it is in a drop
/// How fast time goes: the first drop falls slowly, as we would see it with our breath held.
fn pace(t: f32) -> f32 {
    mix(0.35, 1.0, smooth(0.7, 2.2, t))
}
/// Where she wants to go.
const PATH: [[f32; 2]; 6] = [[0.44, 0.70], [0.60, 0.72], [0.62, 0.96], [0.40, 1.06], [0.36, 0.80], [0.60, 0.60]];
/// How hard to beat, how quickly to turn, how high to swim.
fn wish(goal: &mut usize, t: f32, clock: f32, k: &Koi) -> (f32, f32, f32) {
    if t < WAKE {
        // Not a fish yet: what will be her stirs, no more.
        return (0.05 * smooth(CALL + 1.0, WAKE, t) * (1.0 + (clock * 2.0).sin()), 0.55, k.z);
    }
    let g = PATH[*goal % PATH.len()];
    let d = [g[0] - k.at[0], g[1] - k.at[1]];
    // A small fish comes closer.
    if d[0].hypot(d[1]) < 0.17 * mix(0.55, 1.0, k.size) {
        *goal += 1;
    }
    let mut e = d[1].atan2(d[0]) - k.way;
    e -= (e / TAU).round() * TAU;
    // A few strokes, then she glides.
    let stroke = smooth(-0.25, 0.35, ((t - WAKE) * 1.15).sin() + 0.25);
    let z = mix(0.066, 0.100, 0.5 + 0.5 * (clock * 0.45).sin());
    (smooth(WAKE, WAKE + 0.9, t) * (0.20 + 0.42 * stroke) * mix(0.72, 1.0, smooth(0.45, 0.8, k.size)) + 0.05, (1.5 * e).clamp(-1.2, 1.2), z)
}
/// How old she is.
fn age(t: f32, k: &mut Koi) {
    k.size = table(&[[CALL, 0.34], [WAKE, 0.43], [LONG, 0.56]], t);
    k.silk = 2.0;
    k.firm = smooth(WAKE - 1.6, WAKE, t);
}
/// Where the stain is darkest: the middle of its ink, leaving out what lies far from it.
fn heart(ink: &[V3]) -> [f32; 2] {
    let mut c = DROPS[0].at;
    for _ in 0..8 {
        let near = ink.iter().filter(|p| (p[0] - c[0]).hypot(p[1] - c[1]) < 2.0 * DROPS[0].size);
        let s = near.fold([0.0f64; 3], |s, p| [s[0] + p[0] as f64, s[1] + p[1] as f64, s[2] + 1.0]);
        c = [(s[0] / s[2]) as f32, (s[1] / s[2]) as f32];
    }
    c
}
fn look(t: f32, koi: &Koi) -> View {
    let wide = table(&[[0.0, 0.20], [1.5, 0.21], [3.5, 0.30], [6.0, 0.42], [LONG, 0.60]], t);
    let first = DROPS[0].at;
    let k = 0.45 * smooth(WAKE, WAKE + 3.0, t);
    View { mid: [mix(first[0], koi.at[0], k), mix(first[1], koi.at[1], k)], wide, w: 0, h: 0 }
}
fn bytes(v: &[f32]) -> &[u8] {
    unsafe { std::slice::from_raw_parts(v.as_ptr() as *const u8, v.len() * 4) }
}
fn floats(f: &mut std::fs::File, n: usize) -> Vec<f32> {
    let mut v = vec![0.0f32; n];
    f.read_exact(unsafe { std::slice::from_raw_parts_mut(v.as_mut_ptr() as *mut u8, n * 4) }).unwrap();
    v
}
/// The water as it is at one moment, to go on from there another time.
fn keep(name: &str, clock: f32, goal: usize, fallen: usize, rings: &[Ring], koi: &Koi, her: &Her, water: &Water, ink: &Ink) {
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
    o.write_all(&her.save()).unwrap();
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
    // The first drop is of the finest grains: she will be made of them.
    let total = DROPS[0].size.powi(3);
    let mut ink = Ink { at: vec![], each: DARK * 4.19 * total / grains, fine: grains as usize, free: 0 };
    let mut koi = Koi::new(DROPS[0].at, 0.06, -1.9, 0.0);
    let mut her = Her::nobody();
    let (mut clock, mut fallen, mut goal) = (0.0f32, 0, 0);
    let mut rings: Vec<Ring> = vec![];
    // STATE: a folder where the water is kept at some moments; GO: go on from one of them.
    let (state, go) = (env("STATE"), env("GO").map(|v| v.parse::<usize>().unwrap()));
    let name = |f: usize| format!("{}/{deep}-{f}.water", state.as_deref().unwrap_or("."));
    let keeps = [2.4, 5.0].map(|t| (t * RATE) as usize);
    if let Some(f) = go {
        let mut i = std::fs::File::open(name(f)).unwrap();
        let q = floats(&mut i, 5);
        let mut many = [0u8; 8];
        i.read_exact(&mut many).unwrap();
        (clock, goal, fallen) = (q[0], q[1] as usize, q[2] as usize);
        for _ in 0..q[3] as usize {
            let r = floats(&mut i, 5);
            rings.push(Ring { at: [r[0], r[1]], size: r[2], age: r[3], tall: r[4] });
        }
        koi.load(&floats(&mut i, q[4] as usize));
        for v in water.vel.iter_mut() {
            *v = floats(&mut i, n[0] * n[1] * n[2]);
        }
        ink.at = floats(&mut i, u64::from_le_bytes(many) as usize * 3).chunks_exact(3).map(|p| [p[0], p[1], p[2]]).collect();
        her = Her::load(&mut i);
    }
    let mut out = Out::new(&a[1], [w, h], RATE / every as f32);
    let set = |n: &str, d: f32| env(n).map_or(d, |v| v.parse().unwrap());
    let (seed, kick, pull, skin, tumble, loose, shed) = (set("SEED", 1.0), set("KICK", 0.05), set("PULL", 0.3), set("SKIN", 0.02), set("TUMBLE", 0.18), set("LOOSE", 0.0008), set("SHED", 0.3));
    let started = std::time::Instant::now();
    for f in go.unwrap_or(0)..(to * RATE).round() as usize {
        if state.is_some() && go != Some(f) && keeps.contains(&f) {
            keep(&name(f), clock, goal, fallen, &rings, &koi, &her, &water, &ink);
        }
        let t = f as f32 / RATE;
        let dt = pace(t) / RATE;
        clock += dt;
        for r in rings.iter_mut() {
            r.age += dt;
        }
        while fallen < DROPS.len() && t >= DROPS[fallen].when {
            let d = &DROPS[fallen];
            let mid = [d.at[0], d.at[1], DEEP - d.size * 1.02];
            let many = (grains * d.size.powi(3) / total / if fallen == 0 { 1.0 } else { HEAVY }) as usize;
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
                        water.vel[2][i + n[0] * (j + n[1] * k)] -= kick * ((d.size * e - far) / cell * 0.5 + 0.5).clamp(0.0, 1.0);
                        // A falling drop tumbles inside: that tears its edge as it goes in.
                        let whirl = smooth(1.5, 0.9, far / d.size);
                        for a in 0..3 {
                            let g = |f: f32| noise((p[0] + p[2] * 0.6) / d.size * f + 31.0 * a as f32 + 7.0 * (fallen as f32 + seed) + 50.0, (p[1] - p[2] * 0.7) / d.size * f + 19.0 * a as f32 + 50.0);
                            water.vel[a][i + n[0] * (j + n[1] * k)] += tumble * whirl * (0.8 * g(1.5) + 0.6 * g(2.6));
                        }
                    }
                }
            }
            rings.push(Ring { at: d.at, size: d.size * 0.8, age: 0.04, tall: d.size * 0.9 });
            fallen += 1;
        }
        age(t, &mut koi);
        let (power, turn, z) = wish(&mut goal, t, clock, &koi);
        koi.swim(dt, power, turn, z, &water);
        if t >= CALL && !her.is_there() {
            koi.at = heart(&ink.at);
            koi.swim(1e-3, 0.0, 0.55, z, &water);
            her = Her::call(&mut ink.at, (grains * HERS) as usize, &koi, t, clock);
            ink.free = her.many();
        }
        water.step(dt, 1e-5, &ink, pull, skin, THICK, |w| koi.stir(w, dt));
        water.take(&mut ink.at, dt, loose, f as u32 * 7919 + 1);
        her.pull(&mut ink.at, &koi, t, clock, dt);
        her.shed(shed * koi.speed * dt, f);
        if f % 50 == 1 {
            eprintln!("{t:.1} after {:.0} s, speed {:.2} at {:.2} {:.2}", started.elapsed().as_secs_f32(), koi.speed, koi.at[0], koi.at[1]);
        }
        if t < from || f % every != 0 {
            continue;
        }
        let mut view = look(t, &koi);
        (view.w, view.h) = (w, h);
        let mut pic = picture(&view, veil(&ink, &view), &rings, clock);
        for d in DROPS.iter().filter(|d| t < d.when) {
            let left = (d.when - t) * 0.35;
            let up = if d.when == FIRST { 0.055 * left / 0.42 + 0.3 * left * left } else { 3.0 * (d.when - t) };
            if up < 1.2 {
                ball(&mut pic, &view, d.at, d.size * (1.0 + 0.5 * up), up, 0.02 * (t * 7.0 + d.when - FIRST).sin());
            }
        }
        out.show(t, &pic);
    }
    out.end();
}
