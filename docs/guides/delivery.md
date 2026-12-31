# What a film is handed in with

A film is delivered when all of this is there and the user has seen it. Everything but the film files stands in one sheet, `films/<name>.md`, in English, ready to paste.

| Part | What it must be |
|---|---|
| Film | `<name>.upload.mp4`: 1080 x 1920, H.264 and AAC, a minute to three minutes, 8 Mbit/s or more at 30 frames a second, at most 300 MB, with its music and without any channel's watermark. In Project Files. One file serves all three channels. `films/film.sh <name>` makes it, with the music from `music/<name>.flac`; check its length and listen to it before you hand it in. |
| Cover | One moment of the film that holds up at the size of a thumb, its heart between 288 and 1248 from the top, where buttons and captions leave it free. No words on it. |
| Title | One plain, true line, at most 60 characters. It fits the feeling and leaves the ending unsaid. |
| Description | First line: one true sentence that adds something to the picture. Then how it was made, in a line or two. Then the link to the code. Then the hashtags. |
| Link to the code | The film's own folder in the public GitHub repo, opened once without being signed in. |
| Hashtags | Three to five, the best three first: YouTube shows three, Instagram takes five. |
| Bet | One lesson from `docs/guides/shorts.md` this film tests, and the number that would speak for it. Written before the film is placed. |
| Label for AI | On, for the music, on every channel. The description says the music was made with AI and the pictures were drawn by code. |

The sources of these rules, per channel: `docs/video-evidence.md`, "Facts per channel". A rule checked more than three months ago is checked again before a film goes up.

## The public repo
It holds what a viewer wants to see: per film a folder with its code, a picture, and a README that says in plain words how the work comes into being and how to run it. `concepts/lib.mjs` goes along.

It starts with a history of its own and receives a film when that film goes public. This project's notes, its history, names and email addresses stay here.

**Still to settle with the user:** under which GitHub account, and what others may do with the code (advised: read and learn from it, not republish the films).

## The sheet
```
# <name>
**Title:**
**Description:**
**Hashtags:**
**Cover:** second ...
**Code:**
**Bet:** <lesson: what we expect to see>
**Placed:** <channel, day, link>
**Numbers:** <after 3 and 28 days>
```
