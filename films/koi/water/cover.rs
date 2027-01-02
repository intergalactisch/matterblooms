// The cover: a picture of its own, of the same ink at one moment of the film, but seen as the film never shows it.
use crate::fish::Koi;
use crate::fluid::Ink;
use crate::light::*;
use crate::tools::*;
use crate::trail::Trail;

/// Only her own grains, or only all the others.
fn part(ink: &mut Ink, hers: bool, view: &View) -> Veil {
    let whole = ink.mass.clone();
    ink.mass.iter_mut().zip(&ink.hers).for_each(|(m, h)| if *h != hers { *m = 0.0 });
    let v = veil(ink, view);
    ink.mass = whole;
    v
}
/// Ink that fills what is empty: `much` at a place of the picture, of the dyes that are there already.
fn fill(v: &mut Veil, w: usize, much: impl Fn(f32, f32) -> f32) {
    for (o, (a, q)) in v.all.iter_mut().zip(&mut v.violet).enumerate() {
        let m = much((o % w) as f32 + 0.5, (o / w) as f32 + 0.5);
        *q += m * (*q + 0.02) / (*a + 0.05);
        *a += m;
    }
}
pub fn draw(kind: &str, ink: &mut Ink, trail: &Trail, koi: &Koi, clock: f32, w: usize, h: usize) -> Vec<V3> {
    let mid = koi.spine[koi.spine.len() / 2];
    match kind {
        // The drop before it falls, and in its dark she swims already.
        "drop" => {
            let view = View { mid: [0.0, 0.0], wide: 2.7, w, h };
            let at = [0.0, -0.36];
            let bare = Veil { all: vec![0.0; w * h], violet: vec![0.0; w * h], down: vec![0.0; (w / 2) * (h / 2)] };
            let mut pic = picture(&view, bare, &[], clock);
            ball(&mut pic, &view, at, 1.0, 0.9, 0.0);
            let side = (view.scale() * 2.0) as usize / 2 * 2;
            let inner = View { mid: [mid[0] + 0.03, mid[1] + 0.05], wide: 1.0, w: side, h: side };
            let mut v = veil(ink, &inner);
            trail.add(&mut v, &inner);
            let half = side as f32 * 0.5;
            fill(&mut v, side, |x, y| 5.0 * smooth(0.50, 1.04, (x - half).hypot(y - half) / half).powf(2.4));
            let seen = picture(&inner, v, &[], clock);
            let c = view.to(at[0], at[1]);
            for (o, p) in pic.iter_mut().enumerate() {
                let (a, b) = (((o % w) as f32 + 0.5 - c[0]) / half, ((o / w) as f32 + 0.5 - c[1]) / half);
                let r = a.hypot(b);
                if r < 1.0 {
                    // A drop is a lens: what lies near its edge is seen from aside.
                    let k = mix(0.80, 1.0, r.powi(3));
                    let (i, j) = ((half * (1.0 + a * k)) as usize, (half * (1.0 + b * k)) as usize);
                    let m = shine([a, b, (1.0 - r * r).sqrt()]);
                    let on = ((1.0 - r) * half).min(1.0);
                    let q = seen[i.min(side - 1) + side * j.min(side - 1)];
                    *p = [0, 1, 2].map(|e| mix(p[e], q[e] + 0.6 * m, on));
                }
            }
            pic
        }
        // All is ink, and only where she was it is light.
        "light" => {
            let view = View { mid: [mid[0] + 0.04, mid[1] + 0.10], wide: 0.74, w, h };
            let her = part(ink, true, &view);
            let mut v = part(ink, false, &view);
            trail.add(&mut v, &view);
            fill(&mut v, w, |_, y| 2.3 + 1.0 * smooth(0.5, 1.0, y / h as f32));
            // Her light goes a little way into the ink around her, and there its dyes show.
            let mut glow = her.all.clone();
            blur(&mut glow, w, h, 0.045 * w as f32);
            for (o, m) in her.all.iter().enumerate() {
                let clear = (-1.5 * m - 0.9 * glow[o]).exp();
                v.all[o] *= clear;
                v.violet[o] *= clear;
            }
            v.down.fill(0.0);
            picture(&view, v, &[], clock)
        }
        // She rises, and all below her is what she gave.
        _ => {
            let view = View { mid: [mid[0] - 0.05, mid[1] + 0.25], wide: 0.66, w, h };
            let mut v = veil(ink, &view);
            trail.add(&mut v, &view);
            picture(&view, v, &[], clock)
        }
    }
}
