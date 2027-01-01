// Who she is: the lines of her face, how its landscape takes the light, what glass each place asks for,
// and how she grows. All in the measures of the woman she becomes; a child's face is that face drawn together
// round her eyes, for eyes hardly grow.
use crate::tools::*;

pub const CX: f32 = 540.0;
pub const EY: f32 = 802.0;
pub const EX: [f32; 2] = [428.0, 652.0];
pub const EW: f32 = 80.0;
pub const IRIS: f32 = 35.0;
pub const PUPIL: f32 = 15.5;
pub const GAZE: V2 = [1.5, -4.0]; // where she looks: the middle of the iris from the middle of the eye

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Part {
    None,
    Skin,
    Lip,
    Mouth,
    Brow,
    Crease,
    Lash,
    Low,
    White,
    Iris,
    Pupil,
    Hair,
    Neck,
    Cloth,
    Collar,
    Ground,
}
type Line = Vec<V2>;
fn bez(p: &[V2]) -> Line {
    let mut out = vec![];
    let mut k = 0;
    while k + 3 < p.len() {
        for i in 0..=24 {
            let t = i as f32 / 24.0;
            let q = 1.0 - t;
            out.push([0, 1].map(|a| q * q * q * p[k][a] + 3.0 * q * q * t * p[k + 1][a] + 3.0 * q * t * t * p[k + 2][a] + t * t * t * p[k + 3][a]));
        }
        k += 3;
    }
    out
}
fn flip(l: &Line) -> Line {
    l.iter().map(|p| [2.0 * CX - p[0], p[1]]).collect()
}
fn inside(poly: &[V2], x: f32, y: f32) -> bool {
    let mut c = false;
    let mut j = poly.len() - 1;
    for i in 0..poly.len() {
        let (a, b) = (poly[i], poly[j]);
        if (a[1] > y) != (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] {
            c = !c;
        }
        j = i;
    }
    c
}
/// How far to a line, and which way the line runs there.
pub fn near(l: &[V2], x: f32, y: f32) -> (f32, f32) {
    let (mut best, mut way) = (f32::MAX, 0.0);
    for w in l.windows(2) {
        let (ax, ay) = (w[0][0], w[0][1]);
        let (bx, by) = (w[1][0] - ax, w[1][1] - ay);
        let t = (((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by).max(1e-9)).clamp(0.0, 1.0);
        let (dx, dy) = (x - ax - t * bx, y - ay - t * by);
        let d = dx * dx + dy * dy;
        if d < best {
            best = d;
            way = by.atan2(bx);
        }
    }
    (best.sqrt(), way)
}
pub struct Face {
    oval: Line,
    front: Line, // what the hair leaves free
    hairline: [Line; 2],
    hair: Line,
    locks: Vec<Line>,
    neck: Line,
    open: Line,
    collar: [Line; 2],
    cloth: Line,
    shoulder: [Line; 2],
    lips: Line,
    mouth: Line,
    lip_top: Line,
    lip_low: Line,
    brow: [Line; 2],
}
/// The opening of an eye at x: top, bottom, and how far from its middle, nose to temple.
pub fn lid(x: f32, e: usize) -> Option<V3> {
    let u = (x - EX[e]) * if e == 1 { 1.0 } else { -1.0 } / EW;
    if u.abs() >= 1.0 {
        return None;
    }
    let k = 1.0 - u.abs().powf(2.2);
    Some([EY + 4.0 - 7.0 * u - 36.0 * k.powf(0.80) * (1.0 - 0.10 * u), EY + 4.0 - 7.0 * u + 23.0 * (1.0 - u * u).powf(0.9) * (1.0 + 0.16 * u), u])
}
fn bump(x: f32, y: f32, a: f32, b: f32, w: f32, h: f32) -> f32 {
    (-((x - a) / w).powi(2) - ((y - b) / h).powi(2)).exp()
}
/// Her face as a landscape: how far each place comes forward.
fn height(x: f32, y: f32) -> f32 {
    let (xx, yy) = (x - CX, y - 838.0);
    let mut z = 205.0 * (1.05 - (xx / 246.0).powi(2) - (yy / if yy < 0.0 { 455.0 } else { 420.0 }).powi(2)).max(0.0).sqrt();
    let down = smooth(715.0, 800.0, y) * smooth(1002.0, 962.0, y);
    let w = mix(17.0, 30.0, smooth(780.0, 960.0, y));
    z += down * mix(11.0, 50.0, smooth(740.0, 955.0, y)) * (-(xx.abs() / w).powf(2.1)).exp();
    z += 13.0 * bump(x, y, CX, 957.0, 21.0, 19.0);
    for s in [-1.0f32, 1.0] {
        let e = CX + s * 112.0;
        z += 12.0 * bump(x, y, CX + s * 30.0, 967.0, 15.0, 16.0);
        z -= 20.0 * bump(x, y, e - s * 16.0, 770.0, 70.0, 34.0);
        z += 15.0 * bump(x, y, e, EY, 64.0, 38.0);
        z += 7.0 * bump(x, y, e + s * 8.0, 706.0, 84.0, 24.0);
        z += 16.0 * bump(x, y, CX + s * 136.0, 918.0, 66.0, 56.0);
        z -= 5.0 * bump(x, y, CX + s * 134.0, 1034.0, 56.0, 66.0);
        z -= 4.0 * bump(x, y, CX + s * 84.0, 1082.0, 20.0, 22.0);
        z += 4.0 * bump(x, y, CX + s * 104.0, 1072.0, 18.0, 26.0);
    }
    z += 9.0 * bump(x, y, CX, 1066.0, 50.0, 15.0) + 14.0 * bump(x, y, CX, 1106.0, 46.0, 17.0);
    z -= 3.0 * bump(x, y, CX, 1032.0, 9.0, 20.0);
    z -= 9.0 * bump(x, y, CX, 1148.0, 58.0, 15.0) - 15.0 * bump(x, y, CX, 1192.0, 48.0, 32.0);
    z
}
/// How light her skin is, and how rosy.
pub fn skin(x: f32, y: f32) -> V2 {
    let e = 4.0;
    let gx = (height(x + e, y) - height(x - e, y)) / (2.0 * e);
    let gy = (height(x, y + e) - height(x, y - e)) / (2.0 * e);
    let n = unit([-gx, -gy, 1.0]);
    let key = n[0] * -0.46 + n[1] * -0.50 + n[2] * 0.73;
    let fill = (n[0] * 0.8 + 0.15 * n[2]).clamp(0.0, 1.0);
    let mut t = 0.20 + 0.78 * ((key + 0.3) / 1.3).clamp(0.0, 1.0).powf(1.15) + 0.10 * fill;
    t -= 0.20 * bump(x, y, 546.0, 1004.0, 38.0, 10.0) + 0.09 * bump(x, y, 540.0, 1146.0, 40.0, 9.0);
    for s in [-1.0f32, 1.0] {
        let ex = CX + s * 112.0;
        t -= 0.10 * bump(x, y, ex - s * 84.0, 792.0, 22.0, 34.0) + 0.06 * bump(x, y, ex, 846.0, 70.0, 11.0);
        t -= 0.10 * bump(x, y, ex, 764.0, 76.0, 9.0);
        t -= 0.30 * bump(x, y, CX + s * 16.0, 992.0, 10.0, 6.0);
    }
    t += 0.09 * bump(x, y, 533.0, 948.0, 9.0, 11.0) + 0.05 * bump(x, y, 531.0, 880.0, 6.0, 60.0);
    let red = 0.95 * bump(x, y, 392.0, 944.0, 62.0, 46.0) + 0.95 * bump(x, y, 688.0, 944.0, 62.0, 46.0) + 0.45 * bump(x, y, 540.0, 960.0, 34.0, 20.0) + 0.3 * bump(x, y, 540.0, 1190.0, 40.0, 24.0);
    [t.clamp(0.0, 1.0), red.clamp(0.0, 1.0)]
}
pub fn hex(h: u32) -> V3 {
    [16, 8, 0].map(|s| ((h >> s & 255) as f32 / 255.0).powf(2.2))
}
fn ramp(h: &[u32], t: f32) -> V3 {
    let x = t.clamp(0.0, 0.9999) * (h.len() - 1) as f32;
    let (i, f) = (x as usize, x.fract());
    let (a, b) = (hex(h[i]), hex(h[i + 1]));
    [0, 1, 2].map(|k| mix(a[k], b[k], f))
}
fn blend(a: V3, b: V3, t: f32) -> V3 {
    [0, 1, 2].map(|k| mix(a[k], b[k], t))
}
const SKIN: [u32; 7] = [0x4a2630, 0x84433f, 0xb96d55, 0xdc9a78, 0xefbd9c, 0xf9dabd, 0xfff1df];
const ROSE: [u32; 7] = [0x5a1e30, 0x94404a, 0xcc6a62, 0xee9a86, 0xfbbfa8, 0xffd9c6, 0xffeee2];
const LIP: [u32; 5] = [0x5e1426, 0x9a2c3a, 0xc94d55, 0xe27c76, 0xf4ada0];
const HAIR: [u32; 6] = [0x2a0f12, 0x5a2218, 0x92401f, 0xc8682c, 0xe89a4a, 0xf8cf86];
const CLOTH: [u32; 5] = [0x05302f, 0x0c5350, 0x1b8076, 0x58b39c, 0xb4dcc4];

impl Face {
    pub fn new() -> Self {
        let b = |p: &[V2]| bez(p);
        let half = b(&[[540.0, 452.0], [668.0, 452.0], [752.0, 556.0], [762.0, 740.0], [769.0, 880.0], [748.0, 996.0], [684.0, 1106.0], [640.0, 1186.0], [588.0, 1236.0], [540.0, 1236.0]]);
        let mut oval = half.clone();
        oval.extend(flip(&half).into_iter().rev());
        // The hair falls from a parting, a little to one side, in a soft arch over her brow.
        let line_r = b(&[[524.0, 486.0], [610.0, 480.0], [712.0, 560.0], [742.0, 690.0], [756.0, 760.0], [770.0, 850.0], [764.0, 930.0], [756.0, 1040.0], [724.0, 1100.0], [690.0, 1190.0]]);
        let line_l = b(&[[524.0, 486.0], [452.0, 486.0], [364.0, 566.0], [338.0, 690.0], [322.0, 760.0], [310.0, 850.0], [316.0, 930.0], [324.0, 1040.0], [356.0, 1100.0], [390.0, 1190.0]]);
        let right = b(&[[524.0, 330.0], [734.0, 312.0], [864.0, 440.0], [886.0, 690.0], [900.0, 850.0], [962.0, 950.0], [960.0, 1110.0], [958.0, 1270.0], [900.0, 1350.0], [926.0, 1500.0], [952.0, 1640.0], [1006.0, 1730.0], [990.0, 2000.0]]);
        let left = b(&[[524.0, 330.0], [330.0, 318.0], [212.0, 446.0], [194.0, 700.0], [182.0, 860.0], [122.0, 960.0], [126.0, 1120.0], [130.0, 1280.0], [186.0, 1350.0], [160.0, 1500.0], [136.0, 1640.0], [78.0, 1740.0], [94.0, 2000.0]]);
        let in_r = b(&[[690.0, 1190.0], [668.0, 1270.0], [700.0, 1340.0], [734.0, 1420.0], [770.0, 1510.0], [716.0, 1610.0], [738.0, 1730.0], [752.0, 1810.0], [790.0, 1880.0], [784.0, 2000.0]]);
        let in_l = b(&[[390.0, 1190.0], [412.0, 1280.0], [382.0, 1350.0], [346.0, 1430.0], [306.0, 1520.0], [364.0, 1620.0], [340.0, 1740.0], [324.0, 1820.0], [290.0, 1880.0], [296.0, 2000.0]]);
        let mut inner_r = line_r.clone();
        inner_r.extend(&in_r);
        let mut inner_l = line_l.clone();
        inner_l.extend(&in_l);
        let mut front = inner_r.clone();
        front.extend(inner_l.iter().rev());
        let mut hair = right.clone();
        hair.extend(left.iter().rev());
        // Locks between the outer and the inner line: how the strands run.
        let pick = |l: &Line, t: f32| {
            let x = t * (l.len() - 1) as f32;
            let i = (x as usize).min(l.len() - 2);
            [0, 1].map(|a| mix(l[i][a], l[i + 1][a], x - i as f32))
        };
        let mut locks = vec![];
        for (o, i) in [(&right, &inner_r), (&left, &inner_l)] {
            for q in 0..=14 {
                let k = q as f32 / 14.0;
                locks.push((0..=120).map(|s| { let t = s as f32 / 120.0; let (a, b) = (pick(o, t), pick(i, t)); [mix(a[0], b[0], k), mix(a[1], b[1], k)] }).collect());
            }
        }
        let nr = b(&[[640.0, 1150.0], [634.0, 1270.0], [640.0, 1350.0], [714.0, 1424.0]]);
        let nl = flip(&nr);
        let mut neck = nr.clone();
        neck.extend(nl.iter().rev());
        let cr = b(&[[714.0, 1418.0], [694.0, 1550.0], [622.0, 1622.0], [540.0, 1638.0]]);
        let cl = flip(&cr);
        let mut open = vec![[540.0, 1380.0]];
        open.extend(&cr);
        open.extend(cl.iter().rev());
        let sr = b(&[[700.0, 1408.0], [850.0, 1450.0], [1010.0, 1490.0], [1110.0, 1690.0]]);
        let sl = flip(&sr);
        let mut cloth = sr.clone();
        cloth.extend([[1200.0, 2100.0], [-120.0, 2100.0]]);
        cloth.extend(sl.iter().rev());
        let mouth = b(&[[466.0, 1083.0], [492.0, 1091.0], [518.0, 1081.0], [540.0, 1087.0], [562.0, 1081.0], [588.0, 1091.0], [614.0, 1083.0]]);
        let lip_top = b(&[[466.0, 1083.0], [490.0, 1066.0], [516.0, 1051.0], [540.0, 1061.0], [564.0, 1051.0], [590.0, 1066.0], [614.0, 1083.0]]);
        let lip_low = b(&[[466.0, 1083.0], [488.0, 1116.0], [514.0, 1129.0], [540.0, 1129.0], [566.0, 1129.0], [592.0, 1116.0], [614.0, 1083.0]]);
        let mut lips = lip_top.clone();
        lips.extend(lip_low.iter().rev());
        let brow_r = b(&[[584.0, 724.0], [626.0, 694.0], [690.0, 682.0], [750.0, 724.0]]);
        let brow_l = flip(&brow_r);
        Face { oval, front, hairline: [inner_l, inner_r], hair, locks, neck, open, collar: [cl, cr], cloth, shoulder: [sl, sr], lips, mouth, lip_top, lip_low, brow: [brow_l, brow_r] }
    }
    /// What lies at a place, which way the pieces run there, and how large they are.
    pub fn at(&self, x: f32, y: f32) -> (Part, f32, f32) {
        let front = inside(&self.front, x, y);
        if front && inside(&self.oval, x, y) {
            for e in 0..2 {
                if let Some([top, low, _]) = lid(x, e) {
                    let a = lid((x + 2.0).min(EX[e] + EW * 0.999), e).unwrap();
                    if y > top && y < low {
                        let d = (x - EX[e] - GAZE[0]).hypot(y - EY - GAZE[1]);
                        if d < IRIS {
                            return (if d < PUPIL { Part::Pupil } else { Part::Iris }, 0.0, 7.0);
                        }
                        return (Part::White, (a[0] - top).atan2(2.0) * 0.5, 7.5);
                    }
                    if y <= top && y > top - 8.0 {
                        return (Part::Lash, (a[0] - top).atan2(2.0), 8.0);
                    }
                    if y >= low && y < low + 6.0 {
                        return (Part::Low, (a[1] - low).atan2(2.0), 6.0);
                    }
                    if y <= top - 17.0 && y > top - 23.0 {
                        return (Part::Crease, (a[0] - top).atan2(2.0), 6.5);
                    }
                }
            }
            for b in &self.brow {
                let (d, w) = near(b, x, y);
                let u = (x - CX).abs();
                if d < mix(9.0, 4.0, smooth(130.0, 208.0, u)) * smooth(36.0, 60.0, u) {
                    return (Part::Brow, w, 7.5);
                }
            }
            if inside(&self.lips, x, y) {
                let (m, wm) = near(&self.mouth, x, y);
                if m < 3.7 {
                    return (Part::Mouth, wm, 7.6);
                }
                let (t, wt) = near(if y < 1086.0 { &self.lip_top } else { &self.lip_low }, x, y);
                return (Part::Lip, if t < m { wt } else { wm }, 8.5);
            }
            return (Part::Skin, self.flow(x, y), 11.5);
        }
        let neck = inside(&self.neck, x, y) || inside(&self.open, x, y);
        if !(front && y > 1000.0) && inside(&self.hair, x, y) {
            let mut best = (f32::MAX, 0.0);
            for l in &self.locks {
                let d = near(l, x, y);
                if d.0 < best.0 {
                    best = d;
                }
            }
            return (Part::Hair, best.1, 12.5);
        }
        if neck {
            let (c, w) = self.collar.iter().map(|l| near(l, x, y)).fold((f32::MAX, 0.0), |a, b| if b.0 < a.0 { b } else { a });
            let (o, v) = near(&self.oval, x, y);
            return (Part::Neck, if c < o { w } else { v }, 12.5);
        }
        if inside(&self.cloth, x, y) {
            let (c, w) = self.collar.iter().map(|l| near(l, x, y)).fold((f32::MAX, 0.0), |a, b| if b.0 < a.0 { b } else { a });
            if c < 15.0 {
                return (Part::Collar, w, 14.5);
            }
            let (s, v) = self.shoulder.iter().map(|l| near(l, x, y)).fold((f32::MAX, 0.0), |a, b| if b.0 < a.0 { b } else { a });
            return (Part::Cloth, if c < s { w } else { v }, 15.0);
        }
        // The ground runs in rings round her, as water round a stone.
        let (d, w) = near(&self.hair, x, y);
        let (e, v) = self.shoulder.iter().map(|l| near(l, x, y)).fold((f32::MAX, 0.0), |a, b| if b.0 < a.0 { b } else { a });
        (Part::Ground, if d < e { w } else { v }, 16.0)
    }
    /// How far a place on the ground lies from her.
    pub fn beside(&self, x: f32, y: f32) -> f32 {
        self.shoulder.iter().map(|l| near(l, x, y).0).fold(near(&self.hair, x, y).0, f32::min)
    }
    /// Which way the rows of her skin run: round her eyes, along her nose, along the edge of her face.
    fn flow(&self, x: f32, y: f32) -> f32 {
        let (mut s, mut c) = (0.0, 0.0);
        let mut add = |w: f32, a: f32| {
            s += w * (2.0 * a).sin();
            c += w * (2.0 * a).cos();
        };
        let (d, a) = near(&self.oval, x, y);
        add(1.0 / (d + 14.0).powi(2), a);
        for e in 0..2 {
            let (u, v) = ((x - EX[e]) / 1.55, y - EY);
            let r = u.hypot(v);
            add(1.5 / ((r - 34.0).max(0.0) + 12.0).powi(2), (u / 1.55).atan2(-v * 1.0) + 0.0);
        }
        for l in [&self.lip_top, &self.lip_low, &self.brow[0], &self.brow[1]] {
            let (d, a) = near(l, x, y);
            add(0.8 / (d + 12.0).powi(2), a);
        }
        if y > 760.0 && y < 1000.0 {
            let d = (x - CX).abs();
            add(1.6 / (d + 12.0).powi(2), std::f32::consts::FRAC_PI_2);
        }
        for l in &self.hairline {
            let (d, a) = near(l, x, y);
            add(1.0 / (d + 14.0).powi(2), a);
        }
        0.5 * s.atan2(c)
    }
    /// The glass chosen for a place. r is this piece's own chance: no two are the same.
    pub fn glass(&self, p: Part, x: f32, y: f32, r: [f32; 3]) -> V3 {
        let [t, red] = skin(x, y);
        let j = (r[0] - 0.5) * 0.10;
        let c = match p {
            Part::Skin => blend(ramp(&SKIN, t + j), ramp(&ROSE, t + j), red),
            Part::Lip => ramp(&LIP, 0.14 + 0.55 * t + if y > 1087.0 { 0.16 } else { 0.0 } + 0.22 * bump(x, y, 522.0, 1106.0, 28.0, 9.0) + j),
            Part::Mouth => hex(0x4a1020),
            Part::Brow => ramp(&[0x2a1210, 0x4a2418, 0x6a3a22], r[0]),
            Part::Crease => blend(ramp(&SKIN, 0.30), hex(0x8a4a40), 0.5),
            Part::Lash => hex(0x160a0c),
            Part::Low => ramp(&SKIN, 0.36 + j),
            Part::White => {
                let e = (x > CX) as usize;
                let top = lid(x, e).map_or(0.0, |l| smooth(20.0, 2.0, y - l[0]));
                blend(blend(hex(0xf6f1e6), hex(0xdfe8ea), r[1] * 0.5), hex(0x9a9aa4), 0.55 * top)
            }
            Part::Iris | Part::Pupil => hex(0x050407),
            Part::Hair => {
                // Strands: dark and light run on along the locks; the light lies over them in a band.
                let mut best = (f32::MAX, 0usize);
                for (i, l) in self.locks.iter().enumerate() {
                    let d = near(l, x, y).0;
                    if d < best.0 {
                        best = (d, i);
                    }
                }
                let strand = hash(best.1 as i32, 3) * 0.6 + 0.4 * (0.5 + 0.5 * (best.1 as f32 * 2.1 + y / 210.0).sin());
                let crown = (-((y - 430.0 - 0.0010 * (x - 500.0).powi(2)) / 60.0).powi(2)).exp();
                let band = (0.5 + 0.5 * (y / 150.0 + if x > CX { 1.4 } else { 0.0 }).sin()).powi(2);
                let side = smooth(1050.0, 300.0, x);
                ramp(&HAIR, 0.12 + 0.42 * strand + 0.30 * crown + 0.26 * band * mix(0.5, 1.0, side) + j * 1.5)
            }
            Part::Neck => {
                let u = (x - 528.0) / 150.0;
                let t = 0.78 - 0.34 * smooth(1345.0, 1236.0, y) * smooth(170.0, 60.0, (x - 555.0).abs()) - 0.24 * u * u - 0.14 * u + 0.08 * bump(x, y, 486.0, 1436.0, 46.0, 28.0) + 0.06 * bump(x, y, 600.0, 1442.0, 46.0, 24.0);
                ramp(&SKIN, t + j)
            }
            Part::Collar => hex(0xe8b64a),
            Part::Cloth => {
                let fold = 0.5 + 0.5 * ((x - CX).abs() / 52.0 + 1.3 * (y / 170.0).sin() + if x < CX { 0.0 } else { 1.1 }).sin();
                ramp(&CLOTH, 0.10 + 0.66 * fold.powf(1.5) + 0.10 * smooth(700.0, 100.0, x) + j)
            }
            // Behind her neck lies the shadow of her hair.
            Part::Ground if y < 1500.0 && inside(&self.front, x, y) => ramp(&HAIR, 0.10 + 0.14 * r[1]),
            Part::Ground | Part::None => {
                let (d, _) = near(&self.hair, x, y);
                let wave = 0.5 + 0.5 * (d / 46.0 + 0.8 * fbm(x / 260.0, y / 260.0, 2)).sin();
                let c = blend(hex(0xe9efe6), hex(0xa9cfd4), wave * 0.75 + 0.25 * r[1]);
                blend(c, hex(0xf7efdc), 0.55 * r[2] * r[2])
            }
        };
        let m = 1.0 + 0.16 * (r[2] - 0.5);
        c.map(|v| (v * m).clamp(0.002, 0.97))
    }
}
// ---- How she grows.
const SMALL: f32 = 0.80;
const DOWN: [[f32; 2]; 11] = [[-60.0, 20.0], [326.0, 436.0], [452.0, 556.0], [712.0, 766.0], [802.0, 862.0], [985.0, 994.0], [1087.0, 1070.0], [1236.0, 1176.0], [1420.0, 1318.0], [1638.0, 1470.0], [2000.0, 1800.0]];
const WIDTH: [[f32; 2]; 10] = [[0.0, 1.0], [326.0, 0.95], [600.0, 0.98], [802.0, 0.97], [960.0, 1.03], [1087.0, 1.07], [1180.0, 1.04], [1290.0, 0.80], [1420.0, 0.76], [2000.0, 0.90]];
/// Where a place on the woman lies on the child. Round her eyes nothing changes but where they are.
pub fn young(x: f32, y: f32) -> V2 {
    let mut a = CX + (x - CX) * table(&WIDTH, y) * SMALL;
    let mut b = EY + 24.0 + (table(&DOWN, y) - 862.0) * SMALL;
    let m = (-(((x - CX) / 110.0).powi(2) + ((y - 1087.0) / 42.0).powi(2)).powf(1.5)).exp();
    a -= (x - CX) * 0.18 * m;
    for e in 0..2 {
        let (dx, dy) = (x - EX[e], y - EY);
        let g = smooth(1.55, 0.95, ((dx / (EW + 14.0)).powi(2) + (dy / 52.0).powi(2)).sqrt());
        let mid = [CX + (EX[e] - CX) * table(&WIDTH, EY) * SMALL * 1.06, EY + 24.0];
        a = mix(a, mid[0] + dx, g);
        b = mix(b, mid[1] + dy, g);
    }
    [a, b]
}
pub fn grown(p: V2, g: f32) -> V2 {
    let q = young(p[0], p[1]);
    [mix(q[0], p[0], g), mix(q[1], p[1], g)]
}
