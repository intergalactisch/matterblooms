// The story, second by second: where the drops fall, what she wants, where we look.
use crate::fish::Koi;
use crate::fluid::{Ink, Water};
use crate::cover::draw;
use crate::her::Her;
use crate::light::*;
use crate::stain::*;
use crate::trail::Trail;
use crate::tools::*;
use std::f32::consts::TAU;

pub const RATE: f32 = 25.0;
pub const LONG: f32 = 60.0;
const FIRST: f32 = 0.4; // the first drop touches the water
const CALL: f32 = 3.0; // something in the stain begins to draw together
const WAKE: f32 = 4.7; // her first stroke
const HERS: f32 = 0.76; // how much of the first drop becomes her; the rest stays behind as the stain it was
/// When the drops fall, how large they are, and where. Together they make the stain she comes from.
const DROPS: [[f32; 4]; 4] = [
    [FIRST, 0.0175, 0.495, 0.850], [1.25, 0.0105, 0.545, 0.885], [1.70, 0.0135, 0.462, 0.898], [2.05, 0.0085, 0.520, 0.812],
];
const START: [f32; 2] = [0.50, 0.86];
const TRAIL: f32 = 5.6; // she begins to colour the water
const LAST: [f32; 2] = [43.0, 49.0]; // she lets go, and is one with the water
const BACK: [f32; 2] = [46.7, 58.6]; // we draw back out of the dark, and it is a drop
const FADE: f32 = 1.6; // so long one dark takes to become the other
const DARK: f32 = 760.0; // how much light the ink of a drop takes
/// How fast time goes: the first drop falls slowly, as we would see it with our breath held.
fn pace(t: f32) -> f32 {
    mix(0.35, 1.0, smooth(0.3, 1.8, t))
}
/// Where she wants to go: all over the basin, and over her own trail again.
const PATH: [[f32; 2]; 20] = [
    [0.44, 0.70], [0.66, 0.72], [0.76, 1.00], [0.58, 1.30], [0.28, 1.36], [0.18, 1.06], [0.40, 0.86],
    [0.70, 0.66], [0.66, 0.34], [0.36, 0.26], [0.20, 0.50], [0.44, 0.78], [0.66, 1.06],
    [0.46, 1.34], [0.20, 1.20], [0.34, 0.86], [0.62, 0.62], [0.74, 0.92], [0.50, 1.24], [0.24, 0.90],
];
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
    let stroke = smooth(-0.25, 0.35, ((t - WAKE) * 1.15 + 0.5 * (t - 10.0).max(0.0)).sin() + 0.25);
    let z = mix(0.066, 0.100, 0.5 + 0.5 * (clock * 0.45).sin());
    (smooth(WAKE, WAKE + 0.9, t) * (0.20 + 0.42 * stroke) * mix(0.72, 1.0, smooth(0.45, 0.8, k.size)) + 0.05, (1.5 * e).clamp(-1.2, 1.2), z)
}
/// How old she is.
fn age(t: f32, k: &mut Koi) {
    k.size = table(&[[CALL, 0.38], [WAKE, 0.48], [10.0, 0.62]], t.min(10.0)) + 0.26 * smooth(10.0, 40.0, t);
    k.silk = 2.0;
    k.firm = smooth(WAKE - 1.6, WAKE, t);
}
/// Where the stain is darkest: the middle of its ink, leaving out what lies far from it.
fn heart(ink: &[V3]) -> [f32; 2] {
    let mut c = START;
    for _ in 0..8 {
        let near = ink.iter().filter(|p| (p[0] - c[0]).hypot(p[1] - c[1]) < 0.06);
        let s = near.fold([0.0f64; 3], |s, p| [s[0] + p[0] as f64, s[1] + p[1] as f64, s[2] + 1.0]);
        c = [(s[0] / s[2]) as f32, (s[1] / s[2]) as f32];
    }
    c
}
fn look(t: f32, koi: &Koi) -> View {
    let wide = table(&[[0.0, 0.066], [FIRST, 0.072], [1.1, 0.145], [2.0, 0.235], [3.2, 0.31], [5.6, 0.41], [10.0, 0.54], [18.0, 0.78], [28.0, 0.94], [40.0, 1.0]], t);
    // We follow her, until all of the basin is in view.
    let k = (0.45 * smooth(WAKE, WAKE + 3.0, t) + 0.15 * smooth(10.0, 16.0, t)) * smooth(30.0, 14.0, t);
    // Close by we look at the drop itself.
    let to = smooth(FIRST, 2.0, t);
    let mid = [0, 1].map(|a| mix(DROPS[0][2 + a], START[a], to));
    let x = mix(mid[0], koi.at[0], k).clamp((0.5 * wide - 0.03).min(0.5), (1.03 - 0.5 * wide).max(0.5));
    View { mid: [x, mix(mid[1], koi.at[1], k)], wide, w: 0, h: 0 }
}
/// How much ink the eye would look through by then, were it spread evenly.
fn dark(t: f32) -> f32 {
    0.060 * ((t - 10.0) / 12.5).exp()
}
/// The last of the film: out of the dark, which was the inside of a drop, to the very first picture.
fn back(pic: &mut [V3], t: f32, w: usize, h: usize, clock: f32) {
    let q = ((t - BACK[0]) / (BACK[1] - BACK[0])).clamp(0.0, 1.0);
    let q = q * q * (3.0 - 2.0 * q);
    let [_, size, x, y] = DROPS[0];
    let aside = 0.15 * size * (1.0 - q);
    let view = View { mid: [x + aside, y + aside], wide: 0.010 * (0.066f32 / 0.010).powf(q), w, h };
    let none = Ink { at: vec![], mass: vec![], violet: vec![], hers: vec![], each: 1.0 };
    let mut out = picture(&view, veil(&none, &view), &[], clock);
    let up = hangs(FIRST);
    ball(&mut out, &view, [x, y], size * (1.0 + 0.5 * up), up, 0.02 * ((t - LONG) * 7.0 - 7.0 * FIRST).sin());
    let on = smooth(BACK[0], BACK[0] + FADE, t);
    for (a, b) in pic.iter_mut().zip(&out) {
        *a = [0, 1, 2].map(|e| mix(a[e], b[e], on));
    }
}
/// How high the first drop hangs so long before it falls.
fn hangs(left: f32) -> f32 {
    let left = left * 0.35;
    0.055 * left / 0.42 + 0.3 * left * left
}
/// Rows of numbers in a file, and back: the water at one moment, to go on from there another time.
fn keep(name: &str, rows: &[&[f32]]) {
    use std::io::Write;
    let mut o = std::fs::File::create(name).unwrap();
    for r in rows {
        o.write_all(&(r.len() as u64).to_le_bytes()).unwrap();
        o.write_all(unsafe { std::slice::from_raw_parts(r.as_ptr() as *const u8, r.len() * 4) }).unwrap();
    }
}
fn kept(name: &str) -> impl FnMut() -> Vec<f32> {
    use std::io::Read;
    let mut i = std::fs::File::open(name).unwrap();
    move || {
        let mut n = [0u8; 8];
        i.read_exact(&mut n).unwrap();
        let mut v = vec![0.0f32; u64::from_le_bytes(n) as usize];
        i.read_exact(unsafe { std::slice::from_raw_parts_mut(v.as_mut_ptr() as *mut u8, v.len() * 4) }).unwrap();
        v
    }
}
pub fn run() {
    let a: Vec<String> = std::env::args().collect();
    let arg = |i: usize, d: f32| a.get(i).map_or(d, |v| v.parse().unwrap());
    let env = |n: &str| std::env::var(n).ok();
    let w = arg(2, 540.0) as usize;
    // A picture twice as wide needs twice the grains: it is softened over as large a part of the basin.
    let (grains, from, to, every) = (arg(3, 3e6 * w as f32 / 540.0), arg(4, 0.0), arg(5, LONG), arg(6, 1.0) as usize);
    let h = (w * 16 / 9 + 1) / 2 * 2;
    // GRID: how many cells deep the water is; 32 for the film, 24 to try something.
    let deep: usize = env("GRID").map_or(32, |v| v.parse().unwrap());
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
    // The first drops are of the finest grains: she will be made of them.
    let total: f32 = DROPS.iter().map(|d| d[1].powi(3)).sum();
    let mut ink = Ink { at: vec![], each: DARK * 4.19 * total / grains, mass: vec![], violet: vec![], hers: vec![] };
    let mut koi = Koi::new(START, 0.06, -1.9, 0.0);
    let mut her = Her::nobody();
    let mut clock = 0.0f32;
    let mut goal = 0;
    let mut springs: Vec<Spring> = vec![];
    let mut ground = Ground::new(START);
    let full = grains * DROPS[0][1].powi(3) / total / (3.14 * (DROPS[0][1] / 0.0015).powi(2));
    let mut trail = Trail::new((grains * 0.011) as usize);
    let mut rings: Vec<Ring> = vec![];
    // STATE: a folder where the water is kept at some moments; GO: go on from one of them.
    // COVER: drop, light or rise, the cover instead of the film, of the moment `to`.
    let cover = env("COVER");
    let (state, go) = (env("STATE"), env("GO").map(|v| v.parse::<usize>().unwrap()));
    let name = |f: usize| format!("{}/{deep}-{f}.water", state.as_deref().unwrap_or("."));
    let keeps = [9.6, 20.0, 30.0, 40.0, 49.0].map(|t| (t * RATE) as usize);
    if let Some(f) = go {
        let mut next = kept(&name(f));
        let q = next();
        (clock, goal) = (q[0], q[1] as usize);
        koi.load(&next());
        her = Her::load(&next());
        water.vel = [next(), next(), next()];
        ink.at = next().chunks_exact(3).map(|p| [p[0], p[1], p[2]]).collect();
        ink.mass = next();
        ink.violet = next();
        ink.hers = her.mark(ink.at.len());
        trail.load([next(), next(), next(), next(), next(), next()]);
    }
    let mut out = Out::new(&a[1], [w, h], RATE / every as f32);
    let started = std::time::Instant::now();
    for f in go.unwrap_or(0)..(to * RATE).round() as usize {
        if state.is_some() && go != Some(f) && keeps.contains(&f) {
            let [a, b, c] = &water.vel;
            let t = trail.save();
            keep(&name(f), &[&[clock, goal as f32], &koi.save(), &her.save(), a, b, c, ink.at.as_flattened(), &ink.mass, &ink.violet, &t[0], &t[1], &t[2], &t[3], &t[4], &t[5]]);
        }
        let t = f as f32 / RATE;
        let dt = pace(t) / RATE;
        clock += dt;
        for r in rings.iter_mut() {
            r.age += dt;
        }
        for s in springs.iter_mut() {
            s.age += dt;
        }
        // After a start from a kept moment the drops have long fallen.
        while let Some([_, size, x, y]) = DROPS.get(springs.len()).filter(|d| go.is_none() && t >= d[0]) {
            let from = ink.at.len();
            let many = (grains * size.powi(3) / total) as usize;
            ink.grow(many);
            for i in from..from + many {
                // Not its own number: by that one the drop lets its grains go, and its middle would run out first.
                let id = i + 1;
                let (r, a) = (size * (chance(id, 1).sqrt() * 0.72 + 0.09 * (chance(id, 2) + chance(id, 3) - 1.0)), TAU * chance(id, 4));
                // The basin is shallow: a drop spreads over its floor.
                ink.at[i] = [x + r * a.cos(), y + r * a.sin(), 0.02 + 0.02 * chance(id, 5)];
                ink.mass[i] = 1.0;
                // Its finest grains, which run ahead, are of the violet dye.
                ink.violet[i] = (chance(i, 3) > 0.62) as u8 as f32;
            }
            springs.push(Spring { at: [*x, *y], size: *size, age: 0.0, from, to: ink.at.len() });
            rings.push(Ring { at: [*x, *y], size: size * 0.8, age: 0.04, tall: size * 0.9 });
        }
        if t > BACK[0] + FADE {
            // From here only the drop is seen: the water may rest.
            if t >= from && f % every == 0 {
                let mut pic = vec![[0.0; 3]; w * h];
                back(&mut pic, t, w, h, clock);
                out.show(t, &pic);
            }
            continue;
        }
        age(t, &mut koi);
        let (power, turn, z) = wish(&mut goal, t, clock, &koi);
        koi.swim(dt, power, turn, z, &water);
        if t >= CALL && t < WAKE && !her.is_there() {
            koi.at = heart(&ink.at);
            koi.swim(1e-3, 0.0, 0.55, z, &water);
            her.call(&mut ink, HERS, &koi, t, clock);
        }
        water.step(dt, 1e-5, |w| koi.stir(w, dt));
        water.take(&mut ink.at, dt, 0.0005, f as u32 * 7919 + 1);
        if springs.first().is_some_and(|s| s.age < 6.0) {
            ground.run(&mut ink.at, &ink.hers, &springs, full, dt, f);
        }
        if t >= TRAIL {
            let alive = smooth(TRAIL, TRAIL + 2.4, t) * smooth(LAST[1], LAST[1] - 2.0, t);
            let more = (dark(t) - dark(t - dt)) * (koi.speed / 0.16).clamp(0.3, 1.7) * alive;
            trail.leave(&mut ink, &koi, more, clock, f);
            trail.dissolve(&mut ink, dt, smooth(7.0, 10.0, t), f);
            trail.run(&mut ink, &water, clock, dt, f);
            // In the end it creeps out to every side, and the last clear water takes her colour too.
            trail.spread(dt * 0.42 * smooth(30.0, 44.0, t), dt * 1.1 * smooth(43.0, 48.0, t), 0.5 * smooth(36.0, 46.0, t));
            her.deepen(&mut ink, 1.0 + dt * 0.030 * smooth(11.0, 14.0, t) * smooth(44.0, 40.0, t));
        }
        her.pull(&mut ink.at, &koi, t, clock, dt);
        her.shed(&mut ink, 0.08 * koi.speed * dt + 0.9 * dt * smooth(LAST[0], LAST[1] - 2.0, t), f);
        if f % 50 == 1 {
            eprintln!("{t:.1} after {:.0} s, speed {:.2} at {:.2} {:.2}", started.elapsed().as_secs_f32(), koi.speed, koi.at[0], koi.at[1]);
        }
        if let Some(kind) = &cover {
            if f + 1 == (to * RATE).round() as usize {
                out.show(t, &draw(kind, &mut ink, &trail, &koi, clock, w, h));
            }
            continue;
        }
        if t < from || f % every != 0 {
            continue;
        }
        let mut view = look(t, &koi);
        (view.w, view.h) = (w, h);
        let mut v = veil(&ink, &view);
        trail.add(&mut v, &view);
        let mut pic = picture(&view, v, &rings, clock);
        for [when, size, x, y] in DROPS.iter().filter(|d| t < d[0]) {
            let up = if *when == FIRST { hangs(when - t) } else { 1.6 * (when - t) };
            if up < 0.6 {
                ball(&mut pic, &view, [*x, *y], size * (1.0 + 0.5 * up), up, 0.02 * (t * 7.0 + when - FIRST).sin());
            }
        }
        if t > BACK[0] {
            back(&mut pic, t, w, h, clock);
        }
        out.show(t, &pic);
    }
    out.end();
}
