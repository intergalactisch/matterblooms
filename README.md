# Matter Blooms

Vertical art films of at least a minute for YouTube Shorts, Instagram and TikTok (@matterblooms). A work comes into being from nothing, part by part, until it is beautiful. Every picture is drawn by our own code; the music is made with Codex Sound.

- `films/bloei.mjs`: the first film, a flower grown from one line (66 seconds).
- `films/serie.mjs`: nine shapes for the series: bloem, schelp, lint, inkt, veer, vlinder, kwal, varen, planeet. The ground for the next films, each with its own story.
- `films/film.sh bloei`: renders a film with its music into `films/out/`. `films/channel.sh`: the nine works side by side.
- `music/bloei.flac`: the finished music under bloei, without loss.
- `docs/choices.md`: what the user chose. Read it before you make a film.
- `docs/video-lessons.md`, `docs/video-evidence.md`: what makes a short work, and why; all still assumptions.
- `docs/channels.md`, `docs/research/`: what the channels ask, and the notes on art, movement, sound and AI labels.
- `docs/bloei-moments.md`, `docs/bloei-music-measured.txt`: the moments the music follows, and how close it is.

Needs Node 20 and an ffmpeg with libx264 and libwebp; `FFMPEG=/path/to/ffmpeg` points to another one.

A picture of one moment: `STILL=1 node films/bloei.mjs out.png 1080 58` (second 58).

One rule for publishing: the music is made with AI, so the label for AI goes on.
