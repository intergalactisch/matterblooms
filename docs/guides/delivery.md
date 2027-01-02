# What a film is handed in with

A film is delivered when all of this is there and the user has seen it. Everything but the film files stands in one sheet, `films/<name>/sheet.md`, in English, ready to paste.

| Part | What it must be |
|---|---|
| Film | `<name>.upload.mp4`: 1080 x 1920, H.264 and AAC, a minute to three minutes, 8 Mbit/s or more at 30 frames a second, at most 300 MB, with its music and without any channel's watermark. One file serves all three channels. `tools/film.sh <name>` makes it, with the music from `music/<name>.flac`; check its length and ask the user to listen to it: no measurement hears whether it is beautiful. |
| Cover | A picture of its own, drawn by the film's code at 2160 x 3840: one idea that carries the whole work, also when the film never shows it in a single frame. It reads at 150 pixels wide, and its heart lies between 576 and 2496 from the top, where buttons and captions leave it free. No words on it. `films/out/<name>.cover.png`, and for the card a JPG of it under 2 MB. |
| Title | The name of a work of art, at most 60 characters, in two layers: at first it names something you can see, after the film it means more. Concrete words; the ending stays unsaid. |
| Description | First a few sentences that open a second way of looking: a thought the picture doesn't say, told through things that are in it. Then how it was made, in a line or two. Then the link to the code. Then the hashtags. |
| Link to the code | The line `The code: https://github.com/intergalactisch/matterblooms/tree/main/films/<name>` in every description: always the film's own folder, opened once without being signed in. YouTube makes links under a Short unclickable, so the front page, `https://github.com/intergalactisch/matterblooms`, stands among the links on the channel's page, where they can be clicked. |
| Hashtags | Three to five, the best three first: YouTube shows three, Instagram takes five. |
| Bet | One lesson from `docs/guides/shorts.md` this film tests, and the number that would speak for it. Written before the film is placed. |
| Label for AI | On, for the music, on every channel. The description says the music was made with AI and the pictures were drawn by code. |
| Made for kids | No, for every film: the user's standing answer (2 January 2027). Hand in `made_for_kids: false` and don't ask again. Only a film that is made for children on purpose is put to the user. |

**Three sets to choose from:** cover, title and description belong together and carry one reading of the film. Make three sets with three different readings, show them side by side in the conversation, and say which one you advise and why. The user picks; the card for the channel is made with that set.

**How the user gets it:** start the preview (`preview_start`). `tools/show.mjs` shows every film in `films/out/`, to watch, to download at full size, and with its title and description to copy. 

**Where the film stays:** in Project Files, from the moment the user approves it and before any merge. Save there, and check with `file_list` that they stand there:
- the film, `<name>.small.mp4` under its title: `<Title>.mp4`, 1080 x 1920 with its music, under the 25 MB a file may have; put its `markdown` line in your answer, so the user can play it;
- the cover;
- the music, as `<name>.flac`: it isn't in git, and `film.sh` needs it in `music/` to make the film again.

A merge archives the thread: `films/out/`, `music/` and `/files` are then empty and the preview stops. The film at full size is over 25 MB, too large for Project Files, so it is made after the merge (**Order**, below).

The sources of these rules, per channel: `docs/video-evidence.md`, "Facts per channel". A rule checked more than three months ago is checked again before a film goes up.

## The public folder of a film
This whole repo is public, `github.com/intergalactisch/matterblooms`, its history too: what is merged, strangers can read. Names, email addresses, keys and anything the user wouldn't say aloud stay out of every file and every commit.

A viewer lands on `README.md` and goes on to `films/<name>/`. That folder is done when a stranger who knows no code understands from its `README.md` what they look at, and a stranger who does can run it:
- the cover, one sentence, the link to the film;
- the film in eight moments, each a still with a caption;
- how it works: the idea that carries the code, in steps that name the functions;
- how to run it, every command tried in a fresh copy of the repo;
- what isn't there: the music.

The code is laid out with `tools/tidy.sh`; draw three moments before and after, they must be the same pictures. The film gets its row in the front page's table, on top.

**Order:**
1. The user picks the set of cover, title and description.
2. The film, the cover and the music stand in Project Files.
3. The film's folder is merged, and its page on GitHub opens without being signed in.
4. The work goes on in this thread once it is open again (`thread_unarchive`), or in a new one: put the music back as `music/<name>.flac`, or the film comes out silent, and make the film at full size with `tools/film.sh`.
5. The card for the channel, with the line to the code already in its description. The card keeps a copy of the film until 30 days after placing (said by Wubbo's own agent, 1 January 2027). Merge nothing more in this thread until the film is on every channel it goes to.
6. Once it is there: its link in the film's `README.md`, on the front page and in the sheet, merged as the last step.

## The sheet
```
# <name>
**Title:**
**Description:**
**Hashtags:**
**Cover:** <its idea, and the command that draws it>
**Code:**
**Bet:** <lesson: what we expect to see>
**Placed:** <channel, day, link>
**Numbers:** <after 3 and 28 days>
```
