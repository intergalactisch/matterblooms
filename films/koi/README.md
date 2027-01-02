# She Leaves Her Colour in the Water

<img src="cover.jpg" width="360" alt="A koi made of dark ink rises through pale water; below her hang the clouds of turquoise and violet she left">

Nobody crosses clear water without changing it. She is made of ink, so you can see it happen.

**[Watch the film](https://www.youtube.com/watch?v=HxECUR-WnJY)** (60 seconds) · **[Read the code](water/film.rs)**

*This page tells how the film ends. Watch it first.*

## The film in eight moments

| | | | |
|---|---|---|---|
| ![](1.jpg) | ![](2.jpg) | ![](3.jpg) | ![](4.jpg) |
| One drop of ink, about to fall. | It runs out over the floor of the basin. | Something in the stain draws together. | She swims, and ink leaves her. |
| ![](5.jpg) | ![](6.jpg) | ![](7.jpg) | ![](8.jpg) |
| Where it thins, its colours come apart. | Bend after bend the water grows darker. | She is lost in what she gave. | The dark was the inside of the drop. |

## How it works

**The koi is never drawn.** There is no outline and no picture of a fish, only grains of ink in water: three million in a small film, six million in a large one.

1. **The drop.** Ink on a wet floor runs more easily where ink has been already. So every small lead grows into an arm, and the stain gets its feathered edge by itself (`Ground::run` in `stain.rs`).
2. **She is called out of the stain.** Three quarters of its grains each get a place on a koi that isn't there yet, and they are drawn to it, hardly at first (`Her::call` and `Her::pull` in `her.rs`). She is the same ink as the stain.
3. **The water.** A basin of water is calculated in three dimensions (`fluid.rs`). Nothing else carries the ink.
4. **She swims as a carp does.** A wave runs down her body, her tail pushes water away, and only that moves her (`Koi::swim` in `fish.rs`). Her fins are limp silk.
5. **The trail.** Ink leaves her tail and fins, first as grains, and after some seconds dissolved, as colour the water takes along (`leave`, `dissolve` and `run` in `trail.rs`). Nothing of it fades.
6. **The colours.** Her ink is a mixture of two dyes, turquoise and violet. Every grain is of one of them. Together they are dark blue; where the trail thins they drift apart (`TURQUOISE` and `VIOLET` in `light.rs`).
7. **The light.** Daylight falls through water and ink on a white floor and comes back up. That is all the picture is (`picture` in `light.rs`).
8. **The dark.** When the last clear water has her colour, we draw back out of it: it is the drop of the first picture (`back` in `film.rs`).

The cover is made of the same ink, at second 22, from closer by than the film ever goes there (`cover.rs`).

## Run it yourself

You need [Rust](https://www.rust-lang.org/tools/install), and nothing else for pictures. From the top folder of this repository:
```
rustc --edition 2021 -O -C target-cpu=native films/koi/water/koi.rs -o koi
```
Pictures of the first five seconds, one a second (the % becomes the moment, in hundredths of a second):
```
GRID=24 ./koi koi-%.ppm 360 600000 0 5 25
```
The whole film, small (this one needs ffmpeg):
```
GRID=24 ./koi koi.mp4 360 600000
```
The cover, small:
```
GRID=24 COVER=1 ./koi cover-%.ppm 540 1200000 0 22.2
```

After the file come the width in pixels, the number of grains, the first and last second, and how many pictures to go on for each one that is kept. Every moment follows from the one before, so a picture of second 22 takes all 22 seconds before it. `GRID=24` calculates the water coarser than the film does, which is a lot quicker. `FFMPEG=/path/to/ffmpeg` points to ffmpeg if it can't be found.

**Try this:** at the top of `film.rs` stand the drops (`DROPS`) and the way she swims (`PATH`). Change them, and everything after changes with them.

## Not here

The music, which is made with AI. The film you draw yourself is silent.

[All films](../..)
