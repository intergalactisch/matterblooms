// The story, second by second: where the drops fall, what she wants, where we look.
use crate::fish::Koi;
use crate::fluid::{Ink, Water, HEAVY};
use crate::her::Her;
use crate::light::*;
use crate::stain::*;
use crate::tools::*;
use std::f32::consts::TAU;
use std::io::{Read, Write};

pub const RATE: f32 = 25.0;
pub const LONG: f32 = 30.0; // as far as the story goes by now
const FIRST: f32 = 0.4; // the first drop touches the water
const CALL: f32 = 3.0; // something in the stain begins to draw together
const WAKE: f32 = 4.7; // her first stroke
const MEAL: f32 = 0.07; // what she grows by a stain
const HERS: f32 = 0.76; // how much of the first drop becomes her; the rest stays behind as the stain it was
const AFTER: f32 = 3.0; // the later drops fall where she was so many seconds before
/// When the drops fall, how large they are, and where. The first few make the stain she comes from.
const BIRTH: usize = 4;
const DROPS: [[f32; 4]; BIRTH] = [[FIRST, 0.0175, 0.495, 0.850], [1.25, 0.0105, 0.545, 0.885], [1.70, 0.0135, 0.462, 0.898], [2.05, 0.0085, 0.520, 0.812]];
/// And later, each where she has just been.
const LATER: [[f32; 2]; 7] = [[10.4, 0.022], [13.6, 0.025], [16.8, 0.024], [19.8, 0.028], [22.8, 0.026], [25.6, 0.030], [28.2, 0.027]];
const START: [f32; 2] = [0.50, 0.86];
/// A drop, and the stain it becomes: these grains of the ink.
struct Stain {
    when: f32,
    born: f32, // by the clock of the water
    size: f32,
    at: [f32; 2],
    from: usize,
    to: usize,
    drunk: bool,
}
/// What has happened so far.
struct Tale {
    goal: usize,
    grown: f32, // what she drank, in size
    size: f32,
    trail: Vec<[f32; 2]>,
    stains: Vec<Stain>,
}
impl Tale {
    fn save(&self) -> Vec<f32> {
        let mut o = vec![self.goal as f32, self.grown, self.size, self.stains.len() as f32];
        for s in &self.stains {
            o.extend([s.when, s.born, s.size, s.at[0], s.at[1], f32::from_bits(s.from as u32), f32::from_bits(s.to as u32), s.drunk as u8 as f32]);
        }
        o.extend(self.trail.iter().flatten());
        o
    }
    fn load(v: &[f32]) -> Self {
        let (s, trail) = v[4..].split_at(v[3] as usize * 8);
        let stain = |q: &[f32]| Stain { when: q[0], born: q[1], size: q[2], at: [q[3], q[4]], from: q[5].to_bits() as usize, to: q[6].to_bits() as usize, drunk: q[7] > 0.5 };
        Tale { goal: v[0] as usize, grown: v[1], size: v[2], stains: s.chunks_exact(8).map(stain).collect(), trail: trail.chunks_exact(2).map(|p| [p[0], p[1]]).collect() }
    }
}
const DARK: f32 = 760.0; // how much light the ink of a drop takes
const THICK: f32 = DARK; // ink as heavy as it is in a drop
/// How fast time goes: the first drop falls slowly, as we would see it with our breath held.
fn pace(t: f32) -> f32 {
    mix(0.35, 1.0, smooth(0.3, 1.8, t))
}
/// Where she wants to go when no stain calls her.
const PATH: [[f32; 2]; 6] = [[0.44, 0.70], [0.60, 0.72], [0.62, 0.96], [0.40, 1.06], [0.36, 0.80], [0.60, 0.60]];
/// How hard to beat, how quickly to turn, how high to swim.
fn wish(tale: &mut Tale, t: f32, clock: f32, k: &Koi) -> (f32, f32, f32) {
    if t < WAKE {
        // Not a fish yet: what will be her stirs, no more.
        return (0.05 * smooth(CALL + 1.0, WAKE, t) * (1.0 + (clock * 2.0).sin()), 0.55, k.z);
    }
    // A stain that has opened draws her back.
    let stain = tale.stains.iter().find(|s| !s.drunk && t > s.when + 2.4);
    let g = stain.map_or(PATH[tale.goal % PATH.len()], |s| s.at);
    let d = [g[0] - k.at[0], g[1] - k.at[1]];
    // A small fish comes closer.
    if stain.is_none() && d[0].hypot(d[1]) < 0.17 * mix(0.55, 1.0, k.size) {
        tale.goal += 1;
    }
    let mut e = d[1].atan2(d[0]) - k.way;
    e -= (e / TAU).round() * TAU;
    // A few strokes, then she glides.
    let stroke = smooth(-0.25, 0.35, ((t - WAKE) * 1.15).sin() + 0.25);
    let z = mix(0.066, 0.100, 0.5 + 0.5 * (clock * 0.45).sin());
    (smooth(WAKE, WAKE + 0.9, t) * (0.20 + 0.42 * stroke) * mix(0.72, 1.0, smooth(0.45, 0.8, k.size)) + 0.05, (1.5 * e).clamp(-1.2, 1.2), z)
}
/// How old she is: in the beginning it comes by itself, then she grows by what she drinks.
fn age(t: f32, dt: f32, tale: &mut Tale, k: &mut Koi) {
    tale.size += (tale.grown - tale.size) * (1.0 - (-dt / 1.8).exp());
    k.size = table(&[[CALL, 0.38], [WAKE, 0.48], [10.0, 0.62]], t) + tale.size;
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
    let wide = table(&[[0.0, 0.066], [FIRST, 0.072], [1.1, 0.145], [2.0, 0.235], [3.2, 0.31], [5.6, 0.41], [10.0, 0.54], [20.0, 0.76], [30.0, 0.88]], t);
    let k = 0.45 * smooth(WAKE, WAKE + 3.0, t) + 0.15 * smooth(10.0, 16.0, t);
    // Close by we look at the drop itself.
    let to = smooth(FIRST, 2.0, t);
    let mid = [0, 1].map(|a| mix(DROPS[0][2 + a], START[a], to));
    let x = mix(mid[0], koi.at[0], k).clamp(0.5 * wide - 0.02, 1.02 - 0.5 * wide);
    View { mid: [x, mix(mid[1], koi.at[1], k)], wide, w: 0, h: 0 }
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
fn keep(name: &str, clock: f32, tale: &Tale, rings: &[Ring], koi: &Koi, her: &Her, water: &Water, ink: &Ink) {
    let mut o = std::fs::File::create(name).unwrap();
    let (k, l) = (koi.save(), tale.save());
    o.write_all(bytes(&[clock, l.len() as f32, 0.0, rings.len() as f32, k.len() as f32])).unwrap();
    o.write_all(&(ink.at.len() as u64).to_le_bytes()).unwrap();
    for r in rings {
        o.write_all(bytes(&[r.at[0], r.at[1], r.size, r.age, r.tall])).unwrap();
    }
    o.write_all(bytes(&k)).unwrap();
    o.write_all(bytes(&l)).unwrap();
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
    // The first drops are of the finest grains: she will be made of them.
    let total: f32 = DROPS.iter().map(|d| d[1].powi(3)).sum();
    let mut ink = Ink { at: vec![], each: DARK * 4.19 * total / grains, fine: usize::MAX, hers: vec![] };
    let mut koi = Koi::new(START, 0.06, -1.9, 0.0);
    let mut her = Her::nobody();
    let mut clock = 0.0f32;
    let birth = DROPS.map(|d| Stain { when: d[0], born: 0.0, size: d[1], at: [d[2], d[3]], from: 0, to: 0, drunk: true });
    let mut tale = Tale { goal: 0, grown: 0.0, size: 0.0, trail: vec![], stains: birth.into() };
    let mut rings: Vec<Ring> = vec![];
    // STATE: a folder where the water is kept at some moments; GO: go on from one of them.
    let (state, go) = (env("STATE"), env("GO").map(|v| v.parse::<usize>().unwrap()));
    let name = |f: usize| format!("{}/{deep}-{f}.water", state.as_deref().unwrap_or("."));
    let keeps = [5.0, 10.0, 20.0, 30.0].map(|t| (t * RATE) as usize);
    if let Some(f) = go {
        let mut i = std::fs::File::open(name(f)).unwrap();
        let q = floats(&mut i, 5);
        let mut many = [0u8; 8];
        i.read_exact(&mut many).unwrap();
        clock = q[0];
        for _ in 0..q[3] as usize {
            let r = floats(&mut i, 5);
            rings.push(Ring { at: [r[0], r[1]], size: r[2], age: r[3], tall: r[4] });
        }
        koi.load(&floats(&mut i, q[4] as usize));
        tale = Tale::load(&floats(&mut i, q[1] as usize));
        for v in water.vel.iter_mut() {
            *v = floats(&mut i, n[0] * n[1] * n[2]);
        }
        ink.at = floats(&mut i, u64::from_le_bytes(many) as usize * 3).chunks_exact(3).map(|p| [p[0], p[1], p[2]]).collect();
        her = Her::load(&mut i);
        ink.hers = her.mark(ink.at.len());
    }
    let mut out = Out::new(&a[1], [w, h], RATE / every as f32);
    let set = |n: &str, d: f32| env(n).map_or(d, |v| v.parse().unwrap());
    let (pull, skin, loose, shed, sip) = (set("PULL", 0.0), set("SKIN", 0.0), set("LOOSE", 0.0005), set("SHED", 0.2), set("SIP", 0.4));
    let mut ground = Ground::new(START);
    let full = grains * DROPS[0][1].powi(3) / total / (3.14 * (DROPS[0][1] / 0.0015).powi(2));
    let started = std::time::Instant::now();
    for f in go.unwrap_or(0)..(to * RATE).round() as usize {
        if state.is_some() && go != Some(f) && keeps.contains(&f) {
            keep(&name(f), clock, &tale, &rings, &koi, &her, &water, &ink);
        }
        let t = f as f32 / RATE;
        let dt = pace(t) / RATE;
        clock += dt;
        for r in rings.iter_mut() {
            r.age += dt;
        }
        tale.trail.push(koi.at);
        // A moment before it falls a drop knows its place: where she was a while ago.
        if let Some(d) = LATER.get(tale.stains.len() - BIRTH).filter(|d| t >= d[0] - 0.45) {
            let p = tale.trail[tale.trail.len() - (AFTER * RATE) as usize];
            tale.stains.push(Stain { when: d[0], born: 0.0, size: d[1], at: p, from: 0, to: 0, drunk: false });
        }
        for (fallen, d) in tale.stains.iter_mut().enumerate().filter(|(_, d)| d.to == 0 && t >= d.when) {
            d.from = ink.at.len();
            d.born = clock;
            if fallen == BIRTH {
                ink.fine = d.from;
            }
            // The basin is shallow: a drop spreads over its floor.
            let mid = [d.at[0], d.at[1], 0.030];
            let many = (grains * d.size.powi(3) / total / if fallen < BIRTH { 1.0 } else { HEAVY }) as usize;
            let (mut i, mut got) = (0u64, 0);
            while got < many {
                i += 1;
                let id = d.from + i as usize;
                let (r, a) = (d.size * (chance(id, 1).sqrt() * 0.72 + 0.09 * (chance(id, 2) + chance(id, 3) - 1.0)), TAU * chance(id, 4));
                ink.at.push([mid[0] + r * a.cos(), mid[1] + r * a.sin(), mid[2] + 0.02 * (chance(id, 5) - 0.5)]);
                got += 1;
            }
            d.to = ink.at.len();
            ink.hers.resize(d.to, false);
            rings.push(Ring { at: d.at, size: d.size * 0.8, age: 0.04, tall: d.size * 0.9 });
        }
        age(t, dt, &mut tale, &mut koi);
        let (power, turn, z) = wish(&mut tale, t, clock, &koi);
        koi.swim(dt, power, turn, z, &water);
        if t >= CALL && !her.is_there() {
            koi.at = heart(&ink.at);
            koi.swim(1e-3, 0.0, 0.55, z, &water);
            let all = ink.at.len();
            her.drink(&mut ink, 0, (all as f32 * HERS) as usize, all, &koi, t, clock);
        }
        for s in tale.stains.iter_mut().filter(|s| !s.drunk && t > s.when + 2.4 && (s.at[0] - koi.at[0]).hypot(s.at[1] - koi.at[1]) < 0.05) {
            her.drink(&mut ink, s.from, ((s.to - s.from) as f32 * sip) as usize, s.to, &koi, t, clock);
            s.drunk = true;
            tale.grown += MEAL;
            eprintln!("{t:.1} drinks");
        }
        water.step(dt, 1e-5, &ink, pull, skin, THICK, |w| koi.stir(w, dt));
        water.take(&mut ink.at, dt, loose, f as u32 * 7919 + 1);
        let springs: Vec<Spring> = tale.stains[..BIRTH].iter().filter(|s| s.to > 0 && clock - s.born < 6.0)
            .map(|s| Spring { at: s.at, size: s.size, age: clock - s.born, from: s.from, to: s.to }).collect();
        if !springs.is_empty() {
            ground.run(&mut ink.at, &ink.hers, &springs, full, dt, f);
        }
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
        for d in tale.stains.iter().filter(|d| t < d.when) {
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
