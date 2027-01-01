// The koi of ink. Nothing here is drawn by hand: a drop falls in a white basin, the ink runs as ink does,
// and round her, who lay there all along.
// rustc -O -C target-cpu=native koi.rs && ./koi out.mp4|out%.ppm [wide] [grains] [from] [to] [only every nth]
#[path = "../../../lib/rust/tools.rs"]
mod tools;
mod blot;
mod film;
mod fish;
mod fluid;
mod light;
fn main() {
    film::run();
}
