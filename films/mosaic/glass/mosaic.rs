// Her Eyes Were the First: one dark piece of glass in wet lime becomes an eye, a child, a girl, a woman.
// rustc --edition 2021 -O -C target-cpu=native mosaic.rs && ./mosaic out.mp4|out%.ppm [wide] [from] [to] [only every nth] [fine]
#[path = "../../../lib/rust/tools.rs"]
mod tools;
mod face;
mod glass;
mod lay;
use face::{Part, CX, EX, EY, GAZE};
use glass::*;
use lay::{Piece, STAGES};
use tools::*;

const RATE: f32 = 25.0;
const LONG: f32 = 62.0;
const GROW: V2 = [20.5, 33.0];
const CRACK: V2 = [40.2, 43.2];
const GOLD: V2 = [45.6, 49.4];
const FLOOD: V2 = [48.2, 55.2];

fn log(t: &[[f32; 2]], x: f32) -> f32 {
    let l: Vec<[f32; 2]> = t.iter().map(|p| [p[0], p[1].ln()]).collect();
    table(&l, x.clamp(t[0][0], t[t.len() - 1][0])).exp()
}
/// How far she has grown.
fn stage(t: f32) -> f32 {
    let x = ((t - GROW[0]) / (GROW[1] - GROW[0])).clamp(0.0, 1.0);
    STAGES as f32 * mix(x, x * x * (3.0 - 2.0 * x), 0.6)
}
fn when_stage(s: f32) -> f32 {
    let (mut a, mut b) = (GROW[0], GROW[1]);
    for _ in 0..30 {
        let m = 0.5 * (a + b);
        if stage(m) < s { a = m } else { b = m }
    }
    0.5 * (a + b)
}
/// The hour: morning while she is a child, noon as she grows, then evening, night, and morning again.
fn hour(t: f32) -> Day {
    let k = [0.0f32, 20.0, 32.0, 38.5, 42.0, 46.5, 50.5, 55.0, 61.0];
    let f = |v: [f32; 9]| table(&std::array::from_fn::<[f32; 2], 9, _>(|i| [k[i], v[i]]), t.clamp(0.0, 61.0));
    Day {
        from: [f([-0.62, -0.72, -0.30, 0.95, 0.75, 0.10, -1.25, -0.80, -0.62]), f([-0.66, -0.80, -1.00, -0.50, -0.90, -1.0, -0.42, -0.66, -0.66])],
        sun: [f([1.0, 1.0, 1.04, 1.02, 0.13, 0.13, 1.25, 1.12, 1.0]), f([0.96, 0.96, 1.00, 0.60, 0.20, 0.20, 0.80, 0.95, 0.96]), f([0.90, 0.90, 0.94, 0.30, 0.36, 0.36, 0.45, 0.78, 0.90])],
        sky: [f([0.84, 0.84, 0.86, 0.50, 0.06, 0.06, 0.48, 0.80, 0.84]), f([0.92, 0.92, 0.92, 0.42, 0.095, 0.095, 0.46, 0.84, 0.92]), f([1.0, 1.0, 1.0, 0.52, 0.19, 0.19, 0.54, 0.92, 1.0])],
        glare: f([9.0, 9.0, 9.0, 9.0, 20.0, 20.0, 9.0, 9.0, 9.0]),
    }
}
fn eye(s: f32) -> V2 {
    let m = face::grown([EX[0], EY], s / STAGES as f32);
    [m[0] + GAZE[0], m[1] + GAZE[1]]
}
fn look(t: f32) -> View {
    let wide = log(&[[0.0, 15.0], [0.5, 17.0], [2.2, 70.0], [4.5, 110.0], [7.5, 210.0], [11.5, 540.0], [16.5, 880.0], [20.5, 900.0], [33.0, 1080.0], [39.0, 1080.0], [45.0, 820.0], [47.5, 820.0], [53.0, 1080.0], [55.8, 1060.0], [61.0, 15.6], [62.0, 15.0]], t);
    let e = eye(stage(t));
    let k = smooth(0.0, 1.0, ((wide / 210.0).ln() / (880.0f32 / 210.0).ln()).clamp(0.0, 1.0));
    let whole = [CX, mix(850.0, 960.0, smooth(GROW[0], GROW[1], t))];
    let night = smooth(39.0, 45.0, t) * smooth(53.0, 48.0, t);
    let whole = [whole[0], mix(whole[1], 900.0, night)];
    View { mid: [mix(e[0], whole[0], k), mix(e[1], whole[1], k)], wide, w: 0, h: 0 }
}
/// When a piece is laid. Row by row, from her first eye outward.
fn laid(p: &Piece, f: &face::Face) -> f32 {
    let (c, at) = (p.chance, p.way[0].0);
    let first = eye(0.0);
    let front = |d: f32| 7.4 + 8.0 * ((d - 60.0).max(0.0) / 420.0).powf(0.72);
    if let Some(e) = p.eye {
        let m = face::grown([EX[e], EY], 0.0);
        let d = [at[0] - m[0] - GAZE[0], at[1] - m[1] - GAZE[1]];
        let a = ((d[0].atan2(-d[1])) / std::f32::consts::TAU).rem_euclid(1.0);
        let r = d[0].hypot(d[1]);
        let along = ((d[0] + 80.0) / 160.0).clamp(0.0, 1.0);
        let t = match p.part {
            Part::Pupil => -5.0,
            Part::Iris if r < 24.5 => 1.7 + 1.9 * a,
            Part::Iris => 3.5 + 1.5 * a,
            Part::White => 4.9 + 0.9 * ((r - 35.0) / 50.0).clamp(0.0, 1.0) + 0.2 * c[0],
            Part::Lash => 5.4 + 1.1 * along,
            Part::Low => 6.0 + 0.9 * (1.0 - along),
            _ => 6.5 + 0.9 * along,
        };
        return if e == 0 { t } else { front((m[0] - first[0]).abs() - 40.0) + if p.part == Part::Pupil { 0.0 } else { 0.3 + 0.42 * (t - 1.7) } };
    }
    if p.born == 0 {
        let d = [(at[0] - first[0]) * 0.9, at[1] - first[1]];
        let r = d[0].hypot(d[1]);
        let a = ((d[0].atan2(-d[1])) / std::f32::consts::TAU).rem_euclid(1.0);
        return match p.part {
            Part::Hair => front(r) + 0.5 + 0.35 * c[0],
            Part::Neck => 16.4 + 2.2 * ((at[1] - 1080.0) / 220.0).clamp(0.0, 1.0) + 0.3 * c[0],
            // A row goes round, and the next begins where it ended.
            _ => front((r / 11.5).floor() * 11.5 + 11.5 * a) + 0.06 * c[0],
        };
    }
    if matches!(p.part, Part::Ground | Part::Cloth | Part::Collar) {
        let h = p.home;
        return match p.part {
            Part::Collar => 31.6 + 1.2 * ((h[1] - 1400.0) / 260.0).clamp(0.0, 1.0),
            Part::Cloth => 32.2 + 2.9 * ((h[1] - 1400.0) / 560.0).clamp(0.0, 1.0) + 0.4 * c[0],
            _ => 32.6 + 5.0 * (f.beside(h[0], h[1]) / 620.0).clamp(0.0, 1.0).powf(0.8) + 0.25 * c[0],
        };
    }
    when_stage(p.born as f32 - 0.5) + 0.45 * c[0]
}
/// The line along which she breaks: past her eye, over her cheek, to her heart.
fn broken() -> Vec<V2> {
    let k = [[618.0f32, 470.0f32], [596.0, 560.0], [566.0, 650.0], [556.0, 740.0], [578.0, 850.0], [606.0, 950.0], [636.0, 1040.0], [612.0, 1140.0], [566.0, 1230.0], [560.0, 1340.0], [532.0, 1440.0], [548.0, 1560.0]];
    let mut out = vec![];
    for w in k.windows(2) {
        for i in 0..9 {
            let t = i as f32 / 9.0;
            let p = [mix(w[0][0], w[1][0], t), mix(w[0][1], w[1][1], t)];
            let j = out.len() as i32;
            out.push([p[0] + 9.0 * (hash(j, 31) - 0.5), p[1] + 5.0 * (hash(j, 32) - 0.5)]);
        }
    }
    out
}
fn split(t: f32, line: &[V2]) -> Split {
    if t < CRACK[0] || t > LONG {
        return Split { flood: 0.0, line: vec![] };
    }
    let n = line.len() as f32;
    let go = n * 1.15 * ((t - CRACK[0]) / (CRACK[1] - CRACK[0])).clamp(0.0, 1.0);
    // The gold comes from her heart and climbs.
    let g = n * 1.2 * smooth(0.0, 1.0, (t - GOLD[0]) / (GOLD[1] - GOLD[0]));
    Split {
        flood: 1150.0 * smooth(0.0, 1.0, (t - FLOOD[0]) / (FLOOD[1] - FLOOD[0])).powf(1.4),
        line: line.iter().enumerate().map(|(i, p)| {
            let x = i as f32;
            let w = (4.2 + 3.0 * hash(i as i32, 41)) * smooth(0.0, 9.0, go - x) * smooth(-1.0, 7.0, x.min(n - x));
            (*p, w, smooth(0.0, 5.0, g - (n - x)))
        }).collect(),
    }
}
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let arg = |i: usize, d: f32| a.get(i).map_or(d, |v| v.parse().unwrap());
    let (w, from, to, every, fine) = (arg(2, 540.0) as usize, arg(3, 0.0), arg(4, LONG), arg(5, 1.0) as usize, arg(6, 2.0) as usize);
    let h = (w * 16 / 9 + 1) / 2 * 2;
    let f = face::Face::new();
    let all = lay::lay(&f);
    let times: Vec<f32> = all.iter().map(|p| laid(p, &f)).collect();
    let line = broken();
    // How far each piece lies from the crack, on which side, and at which joint.
    let beside: Vec<(f32, V2, usize)> = all.iter().map(|p| {
        let mut b = (f32::MAX, [0.0; 2], 0);
        for (i, w) in line.windows(2).enumerate() {
            let (d, way) = face::near(w, p.home[0], p.home[1]);
            if d < b.0 {
                let n = [-way.sin(), way.cos()];
                let s = ((p.home[0] - w[0][0]) * n[0] + (p.home[1] - w[0][1]) * n[1]).signum();
                b = (d, [n[0] * s, n[1] * s], i);
            }
        }
        b
    }).collect();
    let started = std::time::Instant::now();
    let mut out = Out::new(&a[1], [w, h], RATE / every as f32);
    for n in (from * RATE).round() as usize..(to * RATE).round() as usize {
        if n % every != 0 {
            continue;
        }
        let t = n as f32 / RATE;
        let s = stage(t);
        let crack = split(t, &line);
        let mut now: Vec<Now> = all.iter().enumerate().filter_map(|(i, p)| {
            const FALL: f32 = 0.55;
            let age = t - times[i];
            if age < -FALL {
                return None;
            }
            let (mut at, turn) = p.when(s);
            // Lowered softly, pressed in, and a breath later it lies still.
            let high = if p.born > 0 { 3.2 } else { mix(11.0, 7.0, smooth(7.0, 12.0, times[i])) };
            let up = if age < 0.0 { high * (-age / FALL).powf(1.8) } else { 0.0 };
            let q = 0.30 * (-age.max(0.0) * 4.5).exp() * (age.max(0.0) * 13.0).cos();
            let b = p.chance[0] * 6.28;
            let mut rock = [q * b.cos(), q * b.sin()];
            if !crack.line.is_empty() && p.eye.is_none() {
                let (d, side, j) = beside[i];
                let half = crack.line[j].1;
                let push = (half + 0.6) * smooth(0.0, 1.0, half) * (-d / 110.0).exp();
                at = [at[0] + side[0] * push, at[1] + side[1] * push];
                // On the edge of the crack a piece loses its hold and leans over.
                let lean = 0.22 * smooth(15.0, 4.0, d) * smooth(0.5, 3.0, half);
                rock = [rock[0] - side[0] * lean, rock[1] - side[1] * lean];
            }
            Some(Now { piece: p, at, turn, up, rock, gold: if p.part == Part::Collar { 1.0 } else { 0.0 } })
        }).collect();
        // What is highest is drawn last.
        now.sort_by(|a, b| a.up.total_cmp(&b.up));
        let mut view = look(t);
        (view.w, view.h) = (w, h);
        let dry = smooth(3.0, 12.0, t) * 0.5 + smooth(36.0, 40.0, t) * 0.5;
        out.show(t, &picture(&view, &hour(t), &now, dry, &crack, fine));
        if n % 100 == 0 {
            eprintln!("{t:.1} after {:.0} s", started.elapsed().as_secs_f32());
        }
    }
    out.end();
}
