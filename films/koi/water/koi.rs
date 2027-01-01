// The koi of ink. Nothing here is drawn by hand: drops fall in a white basin, they spread as ink does,
// and the stain they make draws together into a koi, grain by grain the same ink.
// rustc -O -C target-cpu=native koi.rs && ./koi out.mp4|out%.ppm [wide] [grains] [from] [to] [only every nth]
#[path = "../../../lib/rust/tools.rs"]
mod tools;
mod film;
mod fish;
mod fluid;
mod her;
mod light;
mod stain;
fn main() {
    film::run();
}
