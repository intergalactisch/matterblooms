// The koi of ink. Nothing here is drawn by hand: drops fall in a white basin and run out, the stain draws together
// into a koi, grain by grain the same ink, and wherever she swims she colours the water, until she is lost in it.
// rustc --edition 2021 -O -C target-cpu=native koi.rs && ./koi out.mp4|out%.ppm [wide] [grains] [from] [to] [only every nth]
#[path = "../../../lib/rust/tools.rs"]
mod tools;
mod cover;
mod film;
mod fish;
mod fluid;
mod her;
mod light;
mod stain;
mod trail;
fn main() {
    film::run();
}
