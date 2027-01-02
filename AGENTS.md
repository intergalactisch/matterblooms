# Matter Blooms

Vertical art films for YouTube Shorts, Instagram and TikTok. A work comes into being from nothing until it is astonishing. The user judges the art; you make it, and make the next one better. Talk Dutch to the user, in plain words.

`README.md` is the front page for strangers and maps the files. The repo is public: no names, email addresses or keys in any file or commit. `docs/choices.md` holds what the user chose: it leads over every other note here. Two guides hold the rest: `docs/guides/shorts.md`, what makes strangers stay, read by section in the steps below; `docs/guides/delivery.md`, what a film is handed in with.

## Making a film

Every film goes through these steps, in this order.

1. **Read what the last films taught.** `docs/film-log.md`, `docs/choices.md` and `docs/guides/shorts.md`, all whole. Done when you can name what this film does better than the last, and which lesson it puts to the test.
2. **Concept: three works in pictures.** `concepts/<round>/`, one script a work, drawn at 1080 x 1920. The three differ from each other *and* from every film in the log in all of: subject, technique, ground, light and feeling. Of each three or four pictures: the seed, a step on the way, and the most telling moment, in the material it will really have. Once one is picked, its whole story in eight pictures side by side, from the seed to the last second: a picture that adds nothing to the one before goes out, and the user decides the film from these. With each: the story from nothing to its height in a few sentences that pass the check of `one-thing-grows` in `docs/guides/shorts.md`, the seed it begins from (`begin-at-the-seed`), what a stranger sees in the first second (the guide's Opening), and a title. Look at every picture at full size and redraw it until you would hang it on a wall. Done when the user has said yes to the eight pictures of one film.
3. **Build the chosen one piece by piece; the user sees every piece before you make the next.** One film at a time: the next one waits until this one is delivered or put aside. `films/<name>/`, one minute or more: `<name>.mjs` when every second can be drawn by itself, Rust on `lib/rust/tools.rs` when one moment follows from the one before (water, as in `films/koi/water/`) or there is much to calculate. Calculate the material and its forces, don't draw what they look like. Its growth follows from its own matter: ink spreads, birds gather, gold flows. Each piece is small (540 wide), silent, and plays in the conversation (`file_add`); end your turn after it, and go on only once the user has said yes to it:
   1. **The first ten seconds.** Material, light and movement are settled here. First its seconds 0, 1, 2 and 3 as stills, second 0 with nothing but the seed.
   2. **The first thirty seconds,** with what the user said of the ten worked in.
   3. **The whole film.**

   A piece that takes long to get right is shown unfinished: a few stills with what is wrong and what you do about it, rather than hours of silence. Before the whole film: the guide's "Check before you show it", all five points; before a shorter piece, those of its points that fall within it. Done when the user approves the whole film; the full-size render is for step 5.
4. **Music** with Codex Sound on the film's own moments, written down first as in `docs/bloei-moments.md`. Done when the onsets are measured against the moments.
5. **Deliver it for YouTube** with everything `docs/guides/delivery.md` asks. The user signs in, and says yes to each film, and to its code, before it goes public. Done when every line of `films/<name>/sheet.md` is filled in and the film is up, or ready for the user to place it.
6. **Learn.** Add the film to `docs/film-log.md`: what was tried, what the user said, what it cost, what the next film should do. After placing, the guide's "Measure and learn", all six points. A remark of the user that holds for every film goes into `docs/choices.md`; a step that went differently and better goes into this file or the guide it belongs to, in place of the old one. Done when a new agent could avoid this film's mistakes from these files alone.
