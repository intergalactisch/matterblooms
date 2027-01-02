# Matter Blooms

Short films in which a work of art comes into being from nothing. Here is the code that draws them.

No image generator made any of this. Each film is one program: it decides where every line, drop or bird belongs, and draws the film picture by picture. To run it you need [Node.js](https://nodejs.org) or [Rust](https://www.rust-lang.org), and [ffmpeg](https://ffmpeg.org) to turn the pictures into a film.

Watch them on YouTube: [@matterblooms](https://www.youtube.com/@matterblooms)

## The films

| | Film | |
|---|---|---|
| <a href="films/koi"><img src="films/koi/cover.jpg" width="200" alt="A koi made of dark ink rises through pale water; below her hang the clouds of turquoise and violet she left"></a> | **[She Leaves Her Colour in the Water](films/koi)**<br>A drop of ink becomes a koi, and she gives herself to the water. | [Watch](https://www.youtube.com/watch?v=HxECUR-WnJY)<br>[How it works](films/koi)<br>[The code](films/koi/water/film.rs) |
| <a href="films/whale"><img src="films/whale/cover.jpg" width="200" alt="A bare tree on the shore of a lake at dusk; in the water below it swims a whale made of birds"></a> | **[A Bare Tree Dreams of the Sea](films/whale)**<br>A bare tree gives its birds to the evening, and together they become something larger. | [Watch](https://www.youtube.com/watch?v=xT0TY7R0nBk)<br>[How it works](films/whale)<br>[The code](films/whale/whale.mjs) |

Every film has a folder of its own, with its code, its cover and how it works.

## How they are made

The code is written together with an AI coding agent. The music is made with AI and isn't in this repository.

## What you may do with it

Read it, run it, change it and learn from it. Please don't publish the films, their pictures or their music as your own. The [licence](LICENSE) says it in full.

## What else is here

This is also the workshop, partly in Dutch.

- `films/<name>/`: a film. `<name>.mjs` draws it, `README.md` explains it, `sheet.md` holds what it was placed with. `films/bloei/` is the first film, a flower grown from one line, not placed yet.
- `films/mosaic/glass/`: a film in the making, of hard glass in soft lime. Like the koi it is written in Rust without anything added: `rustc --edition 2021 -O -C target-cpu=native films/mosaic/glass/mosaic.rs -o mosaic`, then `./mosaic out.mp4 540`.
- `lib/draw.mjs`: what the films share: colour, noise, and turning numbers into a picture or a film. `lib/rust/tools.rs` is the same for the films in Rust.
- `concepts/<round>/`: the three proposals of each round, one script a work. `node concepts/01/whale.mjs out.png 1080` draws its telling moment, a fourth argument another second (`out.png 1080 2 3.6`), and `out.mp4 540` all ten seconds.
- `tools/`: `film.sh <name>` renders a film with its music into `films/out/`; `check.mjs` looks at a film the way a stranger does; `show.mjs` is the page with the finished films, to watch and to download; `tidy.sh` lays code out to be read; `serie.mjs` holds nine early sketches, and `channel.sh` shows them side by side.
- `AGENTS.md`: how a film is made, step by step.
- `docs/choices.md`: what was chosen for the films, and leads over every other note. `docs/film-log.md`: every film and round of proposals, and what it taught.
- `docs/guides/shorts.md`: what makes a film hold people, and how sure we are of it. `docs/video-evidence.md`: the findings and sources under it, and the channels' own rules. `docs/guides/delivery.md`: what a finished film is handed in with.
- `docs/research/`: notes on channels, art, movement, sound and AI labels. `docs/whale-moments.md`, `docs/bloei-moments.md`, `docs/bloei-music-measured.txt`: the moments the music follows.

Needs Node 20.15 or later and an ffmpeg with libx264 and libwebp; `FFMPEG=/path/to/ffmpeg` points to another one.
