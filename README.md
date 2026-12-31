# Matter Blooms

Vertical art films of at least a minute for YouTube Shorts, Instagram and TikTok (@matterblooms). A work comes into being from nothing, part by part, until it is beautiful. Every picture is drawn by our own code; the music is made with Codex Sound.

- `films/bloei.mjs`: the first film, a flower grown from one line (66 seconds).
- `concepts/<round>/`: the three proposals of each round, one script a work. `node concepts/01/whale.mjs out.png 1080` draws its telling moment, a fourth argument another second (`out.png 1080 2 3.6`), and `out.mp4 540` all ten seconds. `concepts/lib.mjs` is what they share.
- `films/whale.mjs`: the second film, birds that build a whale, from its tail to its eye (61 seconds). `films/whale.md`: what it is delivered with.
- `films/serie.mjs`: nine early sketches in the style of bloei: bloem, schelp, lint, inkt, veer, vlinder, kwal, varen, planeet.
- `films/film.sh bloei`: renders a film with its music into `films/out/`. `films/channel.sh`: the nine works side by side.
- `music/bloei.flac`: the finished music under bloei, without loss.
- `films/show.mjs`: the page with the finished films, to watch and to download; the preview of a thread opens it (`.wubbo/project.toml`).
- `AGENTS.md`: how a film is made, step by step.
- `docs/choices.md`: what the user chose. Read it before you make a film.
- `docs/guides/shorts.md`: what makes a film hold people, step by step, and how sure we are of it. `docs/video-evidence.md`: the findings and sources under it, and the channels' own rules.
- `docs/guides/delivery.md`: what a finished film is handed in with, and what goes in the public repo.
- `films/check.mjs`: looks at a film the way a stranger does, its opening, its height, its end and its still stretches.
- `docs/film-log.md`: every film and round of proposals, and what it taught.
- `docs/research/`: the notes on channels, art, movement, sound and AI labels.
- `docs/whale-moments.md`: the moments the music of the whale follows.
- `docs/bloei-moments.md`, `docs/bloei-music-measured.txt`: the moments the music follows, and how close it is.

Needs Node 20.15 or later and an ffmpeg with libx264 and libwebp; `FFMPEG=/path/to/ffmpeg` points to another one.

A picture of one moment: `STILL=1 node films/bloei.mjs out.png 1080 58` (second 58).

One rule for publishing: the music is made with AI, so the label for AI goes on.
