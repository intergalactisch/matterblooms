// How glass in lime looks: light goes in, is coloured on its way, gathers on the far side and comes back;
// its skin mirrors the window.
use crate::face::Part;
use crate::lay::{dir, Piece, DIRS};
use crate::tools::*;

/// The light of an hour of the day.
#[derive(Clone, Copy)]
pub struct Day {
    pub from: V2,  // where the window stands: left and up are less than nothing
    pub sun: V3,
    pub sky: V3,
    pub glare: f32, // how bright the window is in the glass
}
pub struct Now<'a> {
    pub piece: &'a Piece,
    pub at: V2,
    pub turn: f32,
    pub up: f32,   // above the lime, in its own sizes; 0 lies
    pub rock: V2,  // how it still leans
    pub gold: f32,
}
pub struct View {
    pub mid: V2,
    pub wide: f32,
    pub w: usize,
    pub h: usize,
}
impl Day {
    /// What is seen in a mirror that looks this way.
    fn room(&self, d: V3) -> V3 {
        let z = d[2].max(0.06);
        let (x, y) = (d[0] / z - self.from[0], d[1] / z - self.from[1]);
        let window = smooth(0.44, 0.24, x.abs()) * smooth(0.56, 0.34, y.abs());
        let high = smooth(-0.2, 1.0, d[2]);
        [0, 1, 2].map(|k| self.sky[k] * mix(0.60, 0.11, high) + self.sun[k] * self.glare * window)
    }
}
fn mirror(n: V3) -> (f32, V3) {
    let c = n[2].clamp(0.0, 1.0);
    (0.043 + 0.957 * (1.0 - c).powi(5), [2.0 * c * n[0], 2.0 * c * n[1], 2.0 * c * c - 1.0])
}
/// How deep inside the piece a place lies, and which way its nearest side faces.
fn depth(p: &Piece, u: f32, v: f32) -> (f32, V2) {
    if p.round {
        let d = u.hypot(v).max(1e-4);
        return (p.cut[0] - d, [u / d, v / d]);
    }
    let soft = 3.4 / p.size;
    let (mut s, mut g, mut low) = (0.0f32, [0.0f32; 2], f32::MAX);
    let mut e = [0.0f32; DIRS];
    for k in 0..DIRS {
        let d = dir(k);
        e[k] = p.cut[k] - u * d[0] - v * d[1];
        low = low.min(e[k]);
    }
    for k in 0..DIRS {
        let w = (-(e[k] - low) * soft * 2.4).exp();
        let d = dir(k);
        s += w;
        g[0] += w * d[0];
        g[1] += w * d[1];
    }
    // Where two sides meet the corner is round.
    (low - (s.ln() - 0.0) / (soft * 2.4) * 0.55, [g[0] / s, g[1] / s])
}
fn piece_light(n: &Now, day: &Day, u: f32, v: f32, e: f32, side: V2) -> V3 {
    let p = n.piece;
    let (sn, cs) = n.turn.sin_cos();
    let wide = if p.round { p.cut[0] } else { p.size * 0.30 };
    let t = (e / wide).clamp(0.0, 1.0);
    let slope = if p.round { (1.0 - t) * 0.92 } else { 0.95 * (1.0 - t).powf(1.5) };
    // Every piece was pressed by hand: each leans a little its own way.
    let lean = if p.round { [0.0; 2] } else { [(p.chance[0] - 0.5) * 0.20, (p.chance[1] - 0.5) * 0.20] };
    let wave = if p.round { 0.0 } else { 0.035 * noise(u * 0.5 + p.chance[0] * 90.0, v * 0.5 + p.chance[1] * 90.0) };
    let g = [side[0] * cs - side[1] * sn, side[0] * sn + side[1] * cs];
    let nn = unit([g[0] * slope + lean[0] + n.rock[0] + wave, g[1] * slope + lean[1] + n.rock[1] - wave, 1.0]);
    let (f, r) = mirror(nn);
    let room = day.room(r);
    let q = [(u * cs - v * sn) / p.size, (u * sn + v * cs) / p.size];
    let l = day.from[0].hypot(day.from[1]).max(0.01);
    let to = [day.from[0] / l, day.from[1] / l];
    // Light that came in on the window's side gathers on the other side.
    let gather = smooth(-0.55, 0.62, -(q[0] * to[0] + q[1] * to[1]));
    let rim = smooth(0.0, 0.34, t);
    let mut c = [0.0f32; 3];
    let gold = n.gold;
    for k in 0..3 {
        let tint = p.rgb[k];
        let path = mix(1.35, 0.92, gather) + 0.35 * (1.0 - rim);
        let body = tint.powf(path);
        let inside = (day.sky[k] * 0.50 + day.sun[k] * mix(0.34, 0.86, gather)) * mix(0.60, 1.0, rim);
        c[k] = body * inside + f * room[k];
        if p.part == Part::Pupil {
            c[k] = tint * inside * (0.03 + 0.62 * gather.powi(3) * smooth(0.0, 0.5, 1.0 - t)) + f * room[k];
        }
        if gold > 0.0 {
            // Gold leaf: no colour of its own but what it mirrors.
            let leaf = [1.0, 0.70, 0.27][k];
            let rough = unit([nn[0] * 0.8 + 0.10 * noise(u * 1.3 + 40.0 * p.chance[2], v * 1.3), nn[1] * 0.8 + 0.10 * noise(u * 1.3, v * 1.3 + 40.0 * p.chance[1]), 1.0]);
            let (_, r) = mirror(rough);
            let wide = smooth(1.5, 0.1, (r[0] / r[2].max(0.1) - day.from[0]).hypot(r[1] / r[2].max(0.1) - day.from[1]));
            let m = leaf * (day.sky[k] * 0.42 + day.sun[k] * (0.16 + 1.25 * wide)) * mix(0.65, 1.0, rim) + f * room[k];
            c[k] = mix(c[k], m, gold);
        }
    }
    c
}
/// A crack in the dry lime, and the gold that runs into it. Each joint: place, half its width, how much gold.
pub struct Split {
    pub flood: f32, // how far from the crack the gold has run between the pieces
    pub line: Vec<(V2, f32, f32)>,
}
impl Split {
    fn far(&self, p: V2) -> f32 {
        self.line.windows(2).step_by(3).map(|w| (p[0] - w[0].0[0]).hypot(p[1] - w[0].0[1])).fold(f32::MAX, f32::min)
    }
    /// Where a place lies in the crack (0 the middle, 1 the edge), its half width, the gold there and the way to the edge.
    fn at(&self, p: V2) -> Option<(f32, f32, f32, V2)> {
        let mut best: Option<(f32, f32, f32, V2)> = None;
        for w in self.line.windows(2) {
            let (a, b) = (w[0].0, w[1].0);
            let (bx, by) = (b[0] - a[0], b[1] - a[1]);
            let t = (((p[0] - a[0]) * bx + (p[1] - a[1]) * by) / (bx * bx + by * by).max(1e-6)).clamp(0.0, 1.0);
            let d = [p[0] - a[0] - t * bx, p[1] - a[1] - t * by];
            let q = d[0].hypot(d[1]);
            let half = mix(w[0].1, w[1].1, t);
            if half > 0.05 && q < half * 1.5 + 1.0 && best.is_none_or(|b| q / half < b.0) {
                best = Some((q / half, half, mix(w[0].2, w[1].2, t), [d[0] / q.max(1e-3), d[1] / q.max(1e-3)]));
            }
        }
        best
    }
}
/// Lime: wet and smooth where it was just pressed, grainy when dry.
pub fn lime(x: f32, y: f32) -> (f32, V2) {
    let e = 0.9;
    let h = |x: f32, y: f32| 1.6 * fbm(x / 34.0 + 0.3 * y / 90.0, y / 20.0, 3) + 0.55 * noise(x / 2.3, y / 2.3) + 0.30 * noise(x / 0.9, y / 0.9);
    let a = h(x, y);
    let pore = smooth(0.62, 0.80, noise(x / 4.1 + 50.0, y / 4.1));
    (1.0 - 0.06 * pore, [(h(x + e, y) - a) / e * 0.22, (h(x, y + e) - a) / e * 0.22])
}
/// The picture, drawn `fine` times as fine and brought back.
pub fn picture(view: &View, day: &Day, all: &[Now], dry: f32, split: &Split, fine: usize) -> Vec<V3> {
    let (w, h) = (view.w * fine, view.h * fine);
    let s = w as f32 / view.wide;
    let to = |p: V2| [(p[0] - view.mid[0]) * s + w as f32 * 0.5, (p[1] - view.mid[1]) * s + h as f32 * 0.5];
    let from = |x: f32, y: f32| [(x - w as f32 * 0.5) / s + view.mid[0], (y - h as f32 * 0.5) / s + view.mid[1]];
    // Above the lime a piece stands nearer to us, and looks larger.
    let seen: Vec<(usize, V2, f32)> = all
        .iter()
        .enumerate()
        .filter_map(|(i, n)| {
            let k = 1.0 + 0.04 * n.up;
            let p = [0, 1].map(|a| view.mid[a] + (n.at[a] - view.mid[a]) * k);
            let c = to(p);
            let r = (n.piece.size * 1.2 * k + 4.0) * s;
            (c[0] > -r && c[1] > -r && c[0] < w as f32 + r && c[1] < h as f32 + r).then_some((i, p, k))
        })
        .collect();
    let mut full = vec![0.0f32; w * h];
    let mut shade = vec![0.0f32; w * h];
    let pic = vec![[-1.0f32; 3]; w * h];
    // In bands, so that threads never draw in the same row.
    let bands = THREADS * 3;
    let high = h.div_ceil(bands);
    let (rf, rs, rp) = (Raw(full.as_mut_ptr()), Raw(shade.as_mut_ptr()), Raw(pic.as_ptr() as *mut V3));
    let (rf, rs, rp) = (&rf, &rs, &rp);
    let l = day.from[0].hypot(day.from[1]).max(0.01);
    let draw = |(i, p, k): &(usize, V2, f32), y0: usize, y1: usize, mode: u8| {
        let n = &all[*i];
        let (sn, cs) = n.turn.sin_cos();
        let (mut c, mut k, mut haze) = (to(*p), *k * s, 0.5 / s);
        if mode == 1 {
            // Its shadow, away from the window; higher is further and softer.
            let d = (1.1 + n.up * n.piece.size * 0.32) * l.min(1.3);
            c = to([n.at[0] - day.from[0] / l * d, n.at[1] - day.from[1] / l * d]);
            k = s;
            haze = 0.5 + n.up * n.piece.size * 0.10;
        } else if n.up > 0.0 {
            haze += n.up * 0.16;
        }
        let r = n.piece.cut.iter().fold(0.0f32, |a, b| a.max(*b)) * 1.25 + haze;
        let lo = [c[0] - r * k, (c[1] - r * k).max(y0 as f32)].map(|v| v.max(0.0) as usize);
        let hi = [((c[0] + r * k).max(0.0) as usize + 1).min(w), ((c[1] + r * k).max(0.0) as usize + 1).min(y1)];
        for y in lo[1]..hi[1] {
            for x in lo[0]..hi[0] {
                let d = [(x as f32 + 0.5 - c[0]) / k, (y as f32 + 0.5 - c[1]) / k];
                let (u, v) = (d[0] * cs + d[1] * sn, d[1] * cs - d[0] * sn);
                let (e, side) = depth(n.piece, u, v);
                let on = ((e + haze) / (2.0 * haze)).clamp(0.0, 1.0);
                if on <= 0.0 {
                    continue;
                }
                let o = y * w + x;
                unsafe {
                    match mode {
                        0 => rf.set(o, rf.get(o).max(on)),
                        1 => rs.set(o, rs.get(o).max(on * on * (3.0 - 2.0 * on) / (1.0 + 0.10 * n.up))),
                        _ => {
                            let q = piece_light(n, day, u, v, e.max(0.0), side);
                            let b = rp.get(o);
                            let on = on * smooth(13.0, 9.0, n.up);
                            rp.set(o, [0, 1, 2].map(|e| mix(b[e], q[e], on)));
                        }
                    }
                }
            }
        }
    };
    let pass = |mode: u8, flying: Option<bool>| {
        par(bands, |a, b| {
            for band in a..b {
                let (y0, y1) = (band * high, ((band + 1) * high).min(h));
                for q in &seen {
                    if flying.is_none_or(|f| (all[q.0].up > 0.0) == f) {
                        draw(q, y0, y1, mode);
                    }
                }
            }
        });
    };
    pass(0, Some(false));
    pass(1, None);
    // The lime stands up a little round what was pressed into it.
    let mut rim = full.clone();
    blur(&mut rim, w, h, 1.5 * s);
    let mut wide = full.clone();
    blur(&mut wide, w, h, 3.6 * s);
    blur(&mut shade, w, h, 0.45 * s);
    let (rim, wide, shade, full) = (&rim, &wide, &shade, &full);
    let to_light = unit([day.from[0], day.from[1], 1.15]);
    par(h, |a, b| {
        for y in a..b {
            for x in 0..w {
                let o = y * w + x;
                // Under the glass nobody sees it.
                if full[o] > 0.998 {
                    continue;
                }
                let p = from(x as f32 + 0.5, y as f32 + 0.5);
                let (tone, g) = lime(p[0], p[1]);
                let grad = |f: &[f32]| {
                    let (x0, x1) = (o - (x > 0) as usize, o + (x + 1 < w) as usize);
                    let (y0, y1) = (o - if y > 0 { w } else { 0 }, o + if y + 1 < h { w } else { 0 });
                    [(f[x1] - f[x0]) * s * 0.5, (f[y1] - f[y0]) * s * 0.5]
                };
                let (ga, gb) = (grad(rim), grad(wide));
                let gap = if split.line.is_empty() { None } else { split.at(p) };
                let tear = gap.map_or(1.0, |g| mix(0.05, 1.0, smooth(0.72, 1.12, g.0 + 0.12 * noise(p[0] / 1.7, p[1] / 1.7))));
                let rough = mix(0.45, 1.0, dry);
                let n = unit([-(g[0] * rough + 1.6 * ga[0] + 1.6 * gb[0]), -(g[1] * rough + 1.6 * ga[1] + 1.6 * gb[1]), 1.0]);
                let key = (n[0] * to_light[0] + n[1] * to_light[1] + n[2] * to_light[2]).max(0.0);
                let close = 1.0 - 0.74 * smooth(0.30, 0.92, wide[o]);
                let (f, r) = mirror(n);
                let room = day.room(r);
                let c = [0, 1, 2].map(|k| {
                    let own = mix([0.70, 0.67, 0.62][k], [0.86, 0.83, 0.77][k], dry) * tone;
                    (own * (day.sky[k] * 0.50 * close + day.sun[k] * 0.72 * key * (1.0 - 0.80 * shade[o])) + f * room[k] * mix(0.5, 0.0, dry) * close) * tear
                });
                let mut c = c;
                if split.flood > 0.0 {
                    let d = split.far(p) + 16.0 * noise(p[0] / 21.0, p[1] / 21.0);
                    let on = smooth(split.flood, split.flood - 22.0, d) * smooth(0.02, 0.16, wide[o]);
                    if on > 0.0 {
                        // Between two pieces it hangs hollow, drawn up against the glass.
                        let n = unit([-(2.6 * ga[0] + 0.14 * noise(p[0] / 3.0, p[1] / 3.0)), -(2.6 * ga[1] + 0.14 * noise(p[0] / 3.0 + 40.0, p[1] / 3.0)), 1.0]);
                        let (_, r) = mirror(n);
                        let z = r[2].max(0.1);
                        let near = smooth(1.5, 0.1, (r[0] / z - day.from[0]).hypot(r[1] / z - day.from[1]));
                        // Where it runs, it is still glowing hot.
                        let hot = 0.7 * smooth(split.flood - 46.0, split.flood, d);
                        for e in 0..3 {
                            let leaf = [1.0, 0.66, 0.22][e];
                            let m = leaf * (day.sky[e] * 0.34 + day.sun[e] * (0.14 + 1.5 * near)) * mix(1.0, 0.72, shade[o]) + hot * [0.85, 0.30, 0.04][e];
                            c[e] = mix(c[e], m, on);
                        }
                    }
                }
                if let Some((q, half, gold, side)) = gap {
                    if gold > 0.0 {
                        // Liquid gold stands a little round in the crack, drawn up at its edges.
                        let on = smooth(1.12, 0.94, q / mix(0.5, 1.4, gold)) * smooth(0.0, 0.3, gold);
                        let k = (q / 1.3).min(1.0);
                        let wave = [0.10 * noise(p[0] / 5.0, p[1] / 5.0), 0.10 * noise(p[0] / 5.0 + 40.0, p[1] / 5.0)];
                        let n = unit([side[0] * k * k * 1.1 + wave[0], side[1] * k * k * 1.1 + wave[1], 1.0]);
                        let (_, r) = mirror(n);
                        let z = r[2].max(0.1);
                        let near = smooth(1.3, 0.1, (r[0] / z - day.from[0]).hypot(r[1] / z - day.from[1]));
                        for e in 0..3 {
                            let leaf = [1.0, 0.71, 0.28][e];
                            let hot = smooth(1.0, 0.6, gold);
                            let m = leaf * (day.sky[e] * 0.45 + day.sun[e] * (0.34 + 1.7 * near)) * mix(1.0, 0.62, k * k * k) + hot * [1.1, 0.42, 0.06][e];
                            c[e] = mix(c[e], m, on);
                        }
                        let _ = half;
                    }
                }
                unsafe { rp.set(o, c) };
            }
        }
    });
    pass(2, Some(false));
    pass(2, Some(true));
    let m = (fine * fine) as f32;
    (0..view.w * view.h)
        .map(|o| {
            let (x, y) = (o % view.w * fine, o / view.w * fine);
            let mut c = [0.0f32; 3];
            for j in 0..fine {
                for i in 0..fine {
                    for k in 0..3 {
                        c[k] += pic[(y + j) * w + x + i][k] / m;
                    }
                }
            }
            c
        })
        .collect()
}
