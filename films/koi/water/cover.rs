// The cover: a picture of its own, of the same ink at one moment of the film, but seen as the film never shows it.
// She rises, and all below her is what she gave.
use crate::fish::Koi;
use crate::fluid::Ink;
use crate::light::*;
use crate::tools::*;
use crate::trail::Trail;

pub fn draw(ink: &Ink, trail: &Trail, koi: &Koi, clock: f32, w: usize, h: usize) -> Vec<V3> {
    let mid = koi.spine[koi.spine.len() / 2];
    let view = View { mid: [mid[0] - 0.05, mid[1] + 0.25], wide: 0.66, w, h };
    let mut v = veil(ink, &view);
    trail.add(&mut v, &view);
    picture(&view, v, &[], clock)
}
