// How the pieces find their place. Each asks for as much room as its neighbours (every place belongs to the
// piece nearest to it, and each piece moves to the middle of what is its own), turned along the lines of her
// face. When she grows, the lime between them widens: the pieces move apart and a new one goes into the gap.
// A piece keeps the shape it was cut to.
use crate::face::*;
use crate::tools::*;

pub const STAGES: usize = 36;
pub const DIRS: usize = 8;

#[derive(Clone)]
pub struct Piece {
    pub part: Part,
    pub size: f32,
    pub cut: [f32; DIRS], // how far each side lies from the middle; round ones have only the first
    pub round: bool,
    pub rgb: V3,
    pub chance: [f32; 3],
    pub born: usize,            // at which stage of her growing
    pub way: Vec<(V2, f32)>,    // from there on: place and turn, stage by stage
    pub home: V2,               // the place on the woman
    pub eye: Option<usize>,
}
#[derive(Clone, Copy)]
struct Spot {
    part: Part,
    turn: f32,
    size: f32,
    home: V2,
}
struct Map {
    from: V2,
    res: f32,
    n: [usize; 2],
    spots: Vec<Spot>,
}
impl Map {
    fn index(&self, p: V2) -> Option<usize> {
        let g = [0, 1].map(|a| (p[a] - self.from[a]) / self.res);
        (g[0] >= 0.0 && g[1] >= 0.0 && (g[0] as usize) < self.n[0] && (g[1] as usize) < self.n[1]).then(|| g[1] as usize * self.n[0] + g[0] as usize)
    }
    fn place(&self, o: usize) -> V2 {
        [self.from[0] + ((o % self.n[0]) as f32 + 0.5) * self.res, self.from[1] + ((o / self.n[0]) as f32 + 0.5) * self.res]
    }
    fn make(from: V2, to: V2, res: f32, f: impl Fn(V2) -> Spot + Sync) -> Map {
        let n = [0, 1].map(|a| ((to[a] - from[a]) / res) as usize);
        let mut m = Map { from, res, n, spots: vec![Spot { part: Part::None, turn: 0.0, size: 1.0, home: [0.0; 2] }; n[0] * n[1]] };
        let raw = Raw(m.spots.as_mut_ptr());
        let raw = &raw;
        let me = &m;
        par(n[1], |a, b| {
            for o in a * n[0]..b * n[0] {
                unsafe { raw.set(o, f(me.place(o))) };
            }
        });
        m
    }
}
#[derive(Clone)]
struct Seed {
    p: V2,
    turn: f32,
    size: f32,
    part: Part,
    born: usize,
    home: V2,
    cut: Option<[f32; DIRS]>,
    way: Vec<(V2, f32)>,
}
pub fn dir(k: usize) -> V2 {
    let a = k as f32 * std::f32::consts::TAU / DIRS as f32;
    [a.cos(), a.sin()]
}
/// Which piece owns each place.
fn share(m: &Map, s: &[Seed], own: &mut Vec<u32>, far: &mut Vec<f32>) {
    own.clear();
    own.resize(m.spots.len(), u32::MAX);
    far.clear();
    far.resize(m.spots.len(), f32::MAX);
    for (i, q) in s.iter().enumerate() {
        let r = q.size * 1.7;
        let lo = [0, 1].map(|a| (((q.p[a] - r - m.from[a]) / m.res).max(0.0)) as usize);
        let hi = [0, 1].map(|a| (((q.p[a] + r - m.from[a]) / m.res).max(0.0) as usize + 1).min(m.n[a]));
        let (sn, cs) = q.turn.sin_cos();
        for y in lo[1]..hi[1] {
            for x in lo[0]..hi[0] {
                let o = y * m.n[0] + x;
                if m.spots[o].part != q.part {
                    continue;
                }
                let d = [m.from[0] + (x as f32 + 0.5) * m.res - q.p[0], m.from[1] + (y as f32 + 0.5) * m.res - q.p[1]];
                let (u, v) = ((d[0] * cs + d[1] * sn).abs(), (d[1] * cs - d[0] * sn).abs());
                let d = (u.max(v) + 0.07 * (u + v)) / q.size;
                if d < far[o] {
                    far[o] = d;
                    own[o] = i as u32;
                }
            }
        }
    }
}
fn settle(m: &Map, s: &mut Vec<Seed>, times: usize, gain: f32, grow: Option<usize>, chance: &mut u32) {
    let (mut own, mut far) = (vec![], vec![]);
    for round in 0..times {
        share(m, s, &mut own, &mut far);
        let mut sum = vec![[0.0f32; 3]; s.len()];
        let mut worst = vec![(0.0f32, 0usize); s.len()];
        for (o, i) in own.iter().enumerate() {
            if *i != u32::MAX {
                let p = m.place(o);
                let q = &mut sum[*i as usize];
                q[0] += p[0];
                q[1] += p[1];
                q[2] += 1.0;
                let w = &mut worst[*i as usize];
                if far[o] > w.0 {
                    *w = (far[o], o);
                }
            }
        }
        for (q, c) in s.iter_mut().zip(&sum) {
            if c[2] > 0.0 {
                for a in 0..2 {
                    q.p[a] += gain * (c[a] / c[2] - q.p[a]);
                }
            }
            if let Some(o) = m.index(q.p) {
                let t = m.spots[o];
                if t.part == q.part {
                    let mut d = t.turn - q.turn;
                    // A square looks the same after a quarter turn.
                    let quarter = std::f32::consts::FRAC_PI_2;
                    d -= (d / quarter).round() * quarter;
                    q.turn += d * gain;
                    q.home = t.home;
                }
            }
        }
        if let Some(stage) = grow {
            if round % 2 == 0 && round + 2 < times {
                let a = m.res * m.res;
                let mut more = vec![];
                for (i, q) in s.iter().enumerate() {
                    if q.size > 7.0 && sum[i][2] * a > 1.24 * q.size * q.size {
                        *chance = chance.wrapping_mul(747796405).wrapping_add(2891336453);
                        let p = m.place(worst[i].1);
                        let t = m.spots[worst[i].1];
                        let p = [0, 1].map(|a| mix(q.p[a], p[a], 0.8));
                        more.push(Seed { p, turn: t.turn, size: t.size, part: q.part, born: stage, home: t.home, cut: None, way: vec![] });
                    }
                }
                s.extend(more);
                // What nobody reached.
                for o in (0..own.len()).step_by(7) {
                    let t = m.spots[o];
                    if own[o] == u32::MAX && t.part != Part::None && hash(o as i32, round as i32 + 77) < 7.0 * a / (t.size * t.size) {
                        s.push(Seed { p: m.place(o), turn: t.turn, size: t.size, part: t.part, born: stage, home: t.home, cut: None, way: vec![] });
                    }
                }
            }
            // And what has no room to lie.
            if stage == 0 || round + 1 == times {
                share(m, s, &mut own, &mut far);
                let mut n = vec![0usize; s.len()];
                own.iter().filter(|i| **i != u32::MAX).for_each(|i| n[*i as usize] += 1);
                let a = m.res * m.res;
                let mut i = 0;
                s.retain(|q| {
                    i += 1;
                    q.cut.is_some() || n[i - 1] as f32 * a > 0.34 * q.size * q.size
                });
            }
        }
    }
}
/// Cuts every new piece to the room it has.
fn cut(m: &Map, s: &mut [Seed]) {
    let (mut own, mut far) = (vec![], vec![]);
    share(m, s, &mut own, &mut far);
    let mut reach: Vec<[Vec<f32>; DIRS]> = vec![Default::default(); s.len()];
    for (o, i) in own.iter().enumerate() {
        if *i == u32::MAX || s[*i as usize].cut.is_some() {
            continue;
        }
        let q = &s[*i as usize];
        let p = m.place(o);
        let (sn, cs) = q.turn.sin_cos();
        let d = [p[0] - q.p[0], p[1] - q.p[1]];
        let (u, v) = (d[0] * cs + d[1] * sn, d[1] * cs - d[0] * sn);
        for k in 0..DIRS {
            let e = dir(k);
            reach[*i as usize][k].push(u * e[0] + v * e[1]);
        }
    }
    for (q, r) in s.iter_mut().zip(reach.iter_mut()) {
        if q.cut.is_some() {
            continue;
        }
        let mut c = [0.0; DIRS];
        for k in 0..DIRS {
            let l = &mut r[k];
            l.sort_by(|a, b| b.total_cmp(a));
            let far = l.get(l.len() / 45).copied().unwrap_or(0.0) + 0.4 * m.res;
            let most = q.size * if k % 2 == 0 { 0.64 } else { 0.88 };
            c[k] = (far.min(most) - 0.025 * q.size - 0.25 + if k % 2 == 1 { 0.04 * q.size } else { 0.0 }).max(0.8);
        }
        q.cut = Some(c);
    }
}
fn eye_pieces(face: &Face, e: usize, out: &mut Vec<Piece>) {
    use std::f32::consts::{PI, TAU};
    let c = [EX[e] + GAZE[0], EY + GAZE[1]];
    let mut r = {
        let mut i = e as i32 * 1000;
        move || { i += 1; [hash(i, 1), hash(i, 2), hash(i, 3)] }
    };
    let piece = |part: Part, size: f32, p: V2, turn: f32, cut: [f32; DIRS], round: bool, rgb: V3, chance: [f32; 3]| Piece { part, size, cut, round, rgb, chance, born: 0, way: vec![(p, turn)], home: p, eye: Some(e) };
    out.push(piece(Part::Pupil, PUPIL * 2.0, c, 0.0, [PUPIL - 0.5; DIRS], true, hex(0x8a4210), [0.5; 3]));
    // Two rings of iris, cut off where the lids lie over them.
    for (ring, (r0, r1, n)) in [(PUPIL, 24.5, 15usize), (24.5, IRIS, 22)].into_iter().enumerate() {
        for k in 0..n {
            let (a0, a1) = (k as f32 / n as f32 * TAU, (k + 1) as f32 / n as f32 * TAU);
            let mut pts = vec![];
            for i in 0..=8 {
                for j in 0..=8 {
                    let (a, q) = (mix(a0, a1, i as f32 / 8.0), mix(r0, r1, j as f32 / 8.0));
                    let p = [c[0] + q * a.cos(), c[1] + q * a.sin()];
                    if let Some([t, l, _]) = lid(p[0], e) {
                        if p[1] > t && p[1] < l {
                            pts.push(p);
                        }
                    }
                }
            }
            if pts.len() < 14 {
                continue;
            }
            let m = [0, 1].map(|a| pts.iter().map(|p| p[a]).sum::<f32>() / pts.len() as f32);
            let turn = 0.5 * (a0 + a1);
            let (sn, cs) = turn.sin_cos();
            let mut cut = [0.0f32; DIRS];
            for (k, c) in cut.iter_mut().enumerate() {
                let d = dir(k);
                *c = pts.iter().map(|p| { let q = [p[0] - m[0], p[1] - m[1]]; (q[0] * cs + q[1] * sn) * d[0] + (q[1] * cs - q[0] * sn) * d[1] }).fold(f32::MIN, f32::max) - 0.45;
            }
            let ch = r();
            // Amber: light comes in above and gathers below.
            let low = 0.5 + 0.5 * turn.sin();
            let col = if ring == 0 { [0x7a3c0c, 0xd08a24] } else { [0x35180a, 0x8a4c14] };
            let (a, b) = (hex(col[0]), hex(col[1]));
            let t = (0.15 + 0.7 * low + 0.3 * (ch[0] - 0.5)).clamp(0.0, 1.0);
            out.push(piece(Part::Iris, 9.0, m, turn, cut, false, [0, 1, 2].map(|i| mix(a[i], b[i], t)), ch));
        }
    }
    // The white, the row of lashes, the fold and the lower edge.
    let map = Map::make([EX[e] - 100.0, EY - 80.0], [EX[e] + 100.0, EY + 50.0], 0.5, |p| {
        let (part, turn, size) = face.at(p[0], p[1]);
        let part = if matches!(part, Part::White | Part::Lash | Part::Low | Part::Crease) { part } else { Part::None };
        Spot { part, turn, size, home: p }
    });
    let mut s = scatter(&map);
    let mut luck = 1;
    settle(&map, &mut s, 50, 0.9, Some(0), &mut luck);
    settle(&map, &mut s, 10, 0.9, None, &mut luck);
    cut(&map, &mut s);
    for q in s {
        let ch = r();
        out.push(piece(q.part, q.size, q.p, q.turn, q.cut.unwrap(), false, face.glass(q.part, q.home[0], q.home[1], ch), ch));
    }
    let _ = PI;
}
fn scatter(m: &Map) -> Vec<Seed> {
    let a = m.res * m.res;
    (0..m.spots.len())
        .filter(|o| m.spots[*o].part != Part::None && hash(*o as i32, 9) < a / m.spots[*o].size.powi(2))
        .map(|o| { let t = m.spots[o]; Seed { p: m.place(o), turn: t.turn, size: t.size, part: t.part, born: 0, home: t.home, cut: None, way: vec![] } })
        .collect()
}
/// Little pieces for the gaps that stay, the widest gap first.
fn chips(m: &Map, s: &mut Vec<Seed>, stage: usize) {
    let mut room = vec![6.0f32; m.spots.len()];
    let take = |room: &mut [f32], p: V2, turn: f32, c: &[f32; DIRS]| {
        let r = c.iter().fold(0.0f32, |a, b| a.max(*b)) * 1.3 + 6.0;
        let (sn, cs) = turn.sin_cos();
        let lo = [0, 1].map(|a| (((p[a] - r - m.from[a]) / m.res).max(0.0)) as usize);
        let hi = [0, 1].map(|a| (((p[a] + r - m.from[a]) / m.res).max(0.0) as usize + 1).min(m.n[a]));
        for y in lo[1]..hi[1] {
            for x in lo[0]..hi[0] {
                let d = [m.from[0] + (x as f32 + 0.5) * m.res - p[0], m.from[1] + (y as f32 + 0.5) * m.res - p[1]];
                let (u, v) = (d[0] * cs + d[1] * sn, d[1] * cs - d[0] * sn);
                let out = (0..DIRS).map(|k| { let e = dir(k); u * e[0] + v * e[1] - c[k] }).fold(f32::MIN, f32::max);
                let o = y * m.n[0] + x;
                room[o] = room[o].min(out);
            }
        }
    };
    for q in s.iter() {
        take(&mut room, q.p, q.turn, &q.cut.unwrap());
    }
    let mut order: Vec<usize> = (0..room.len()).filter(|o| m.spots[*o].part != Part::None && room[*o] > 1.9).collect();
    order.sort_by(|a, b| room[*b].total_cmp(&room[*a]));
    for o in order {
        let r = room[o];
        if r > 1.9 {
            let t = m.spots[o];
            let c = [(r - 0.35).min(t.size * 0.5); DIRS];
            let p = m.place(o);
            take(&mut room, p, t.turn, &c);
            s.push(Seed { p, turn: t.turn, size: 2.0 * c[0] + 0.8, part: t.part, born: stage, home: t.home, cut: Some(c), way: vec![] });
        }
    }
}
/// All pieces there will ever be, the child's first.
pub fn lay(face: &Face) -> Vec<Piece> {
    let whole = Map::make([-60.0, -60.0], [1140.0, 1980.0], 1.5, |p| {
        let (part, turn, size) = face.at(p[0], p[1]);
        Spot { part, turn, size, home: p }
    });
    let mut out = vec![];
    for e in 0..2 {
        eye_pieces(face, e, &mut out);
    }
    for p in out.iter_mut() {
        let e = p.eye.unwrap();
        let (at, turn) = p.way[0];
        p.way = (0..=STAGES).map(|s| { let m = grown([EX[e], EY], s as f32 / STAGES as f32); ([m[0] + at[0] - EX[e], m[1] + at[1] - EY], turn) }).collect();
    }
    let mut seeds: Vec<Seed> = vec![];
    let mut luck = 7;
    for stage in 0..=STAGES {
        let g = stage as f32 / STAGES as f32;
        let map = Map::make([-60.0, 200.0], [1140.0, 1980.0], 2.0, |p| {
            // Where on the woman does this place lie?
            let mut q = p;
            for _ in 0..9 {
                let r = grown(q, g);
                q = [q[0] + p[0] - r[0], q[1] + p[1] - r[1]];
            }
            let none = Spot { part: Part::None, turn: 0.0, size: 1.0, home: q };
            let Some(o) = whole.index(q) else { return none };
            let t = whole.spots[o];
            let long = mix(1130.0, 2100.0, g) + 46.0 * noise(q[0] / 30.0, 5.0);
            let here = match t.part {
                Part::Skin | Part::Lip | Part::Mouth | Part::Brow => true,
                Part::Neck => q[1] < mix(1420.0, 1700.0, smooth(0.0, 0.5, g)),
                Part::Hair => q[1] < long,
                _ => false,
            };
            if !here {
                return none;
            }
            let (sn, cs) = t.turn.sin_cos();
            let (a, b) = (grown(q, g), grown([q[0] + cs, q[1] + sn], g));
            Spot { turn: (b[1] - a[1]).atan2(b[0] - a[0]), home: q, ..t }
        });
        if stage == 0 {
            seeds = scatter(&map);
            settle(&map, &mut seeds, 60, 0.9, Some(0), &mut luck);
            settle(&map, &mut seeds, 16, 0.9, None, &mut luck);
        } else {
            let before = (stage - 1) as f32 / STAGES as f32;
            for s in seeds.iter_mut() {
                let (a, b) = (grown(s.home, before), grown(s.home, g));
                s.p = [s.p[0] + b[0] - a[0], s.p[1] + b[1] - a[1]];
            }
            settle(&map, &mut seeds, 7, 0.35, Some(stage), &mut luck);
            if stage % 5 == 1 || stage == STAGES {
                cut(&map, &mut seeds);
                chips(&map, &mut seeds, stage);
            }
        }
        cut(&map, &mut seeds);
        for s in seeds.iter_mut() {
            s.way.push((s.p, s.turn));
        }
    }
    // Her clothes and the ground come last, round the woman she is by then.
    let map = Map::make([-60.0, -60.0], [1140.0, 1980.0], 2.0, |p| {
        let t = whole.spots[whole.index(p).unwrap_or(0)];
        Spot { part: if matches!(t.part, Part::Cloth | Part::Collar | Part::Ground) { t.part } else { Part::None }, ..t }
    });
    let mut rest = scatter(&map);
    settle(&map, &mut rest, 50, 0.9, Some(0), &mut luck);
    settle(&map, &mut rest, 12, 0.9, None, &mut luck);
    cut(&map, &mut rest);
    for s in rest.iter_mut() {
        s.born = STAGES;
        s.way = vec![(s.p, s.turn)];
    }
    seeds.extend(rest);
    for (i, s) in seeds.into_iter().enumerate() {
        let chance = [hash(i as i32, 11), hash(i as i32, 12), hash(i as i32, 13)];
        out.push(Piece { part: s.part, size: s.size, cut: s.cut.unwrap(), round: false, rgb: face.glass(s.part, s.home[0], s.home[1], chance), chance, born: s.born, way: s.way, home: s.home, eye: None });
    }
    out
}
impl Piece {
    /// Place and turn when she has grown this far (0 to STAGES); before it is born it waits where it will come.
    pub fn when(&self, stage: f32) -> (V2, f32) {
        let x = (stage - self.born as f32).clamp(0.0, (self.way.len() - 1) as f32);
        let i = (x as usize).min(self.way.len().saturating_sub(2));
        if self.way.len() == 1 {
            return self.way[0];
        }
        let (a, b) = (self.way[i], self.way[i + 1]);
        let f = x - i as f32;
        ([mix(a.0[0], b.0[0], f), mix(a.0[1], b.0[1], f)], mix(a.1, b.1, f))
    }
}
