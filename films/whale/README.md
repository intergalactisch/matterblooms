# A Bare Tree Dreams of the Sea

<img src="cover.jpg" width="360" alt="A bare tree on the shore of a lake at dusk; in the water below it swims a whale made of birds">

It has no leaves left to give, so it gives its birds.

**[Watch the film](https://www.youtube.com/watch?v=xT0TY7R0nBk)** (61 seconds) · **[Read the code](whale.mjs)**

*This page tells how the film ends. Watch it first.*

## The film in eight moments

| | | | |
|---|---|---|---|
| ![](1.jpg) | ![](2.jpg) | ![](3.jpg) | ![](4.jpg) |
| A few birds in a bare tree. One is gold. | It has drawn a line; the others follow. | The body grows, from the tail up. | Everything is there but the eye. |
| ![](5.jpg) | ![](6.jpg) | ![](7.jpg) | ![](8.jpg) |
| The golden bird becomes the eye. | The whale leaps. | The lake gives the birds back. | Night, and some are home. |

## How it works

**The whale is never drawn.** There is no outline and no model of a whale, only more than 64,000 places where a bird may belong.

1. **A spine.** A curve runs from the head to the tail (`B`, `WAY`, `spine`). Three short lists say how thick the animal is above, below and beside it at 13 points (`TOP`, `LOW`, `SIDE`).
2. **A place for every bird.** Each bird gets a spot on that body (`member`), and the fins and the tail are flat sheets of spots (`plate`, `fin`). Chance decides who is shown: many birds where the whale is dark, few where the evening light falls on it. So the birds make the shading themselves.
3. **A moment to leave.** `DONE` says when each part of the body must be finished, from the tail to the head. Every bird counts back from there to the moment it has to leave its twig.
4. **A way there.** The golden bird draws one line from the tree along the spine (`line`). The others wind up around it (`wind`), swing out at the growing edge, and fold into their place (`fly`).
5. **The eye.** One small spot on the head stays almost empty. The golden bird flies once around the whale and lands in it (`goldAt`), and only then does the whale begin to swim.
6. **The leap.** The body follows the same curve on, up and over, until the head meets the water (`come`). From that moment every bird is free again.
7. **The lake.** The water holds no second drawing. It is the finished picture above it, mirrored and bent by waves (the end of `shot`).

The cover is drawn by the same code, from closer by and over calmer water. There the sky stays empty, and the whale is only in the mirror.

## Run it yourself

You need Node.js 20.15 or later. From the top folder of this repository:

One picture, of second 26:
```
node films/whale/whale.mjs whale.png 1080 1 26
```
The cover:
```
COVER=1 node films/whale/whale.mjs cover.png 1080
```
The whole film, small (this one needs ffmpeg):
```
node films/whale/whale.mjs whale.mp4 360
```

The number after the file is the width in pixels. A picture takes seconds, a film minutes: each of its 1,525 pictures is drawn bird by bird. `JOBS=4` uses four processor cores instead of eight, and `FFMPEG=/path/to/ffmpeg` points to ffmpeg if it can't be found.

**Try this:** near the top of the code stand the moments of the film. Change `EYE`, or the colours in `DAY`, and draw a picture again.

## Not here

The music, which is made with AI. The film you draw yourself is silent.

[All films](../..)
