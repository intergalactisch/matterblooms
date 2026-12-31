# Film log

One entry a film or round of proposals, newest first: what was tried, what the user said, what it cost, what the next one does with it.

## whale, December 2026
**What:** birds burst from a bare tree and open like a flower around one golden bird; they become a whale, which wakes when that bird becomes its eye; it dives and bursts into birds, which come home to the tree at night. 62 seconds, `films/whale.mjs`.

**State:** second version, small and silent. The first (70 seconds, commit `0aabbde`) began with eight seconds of one small bird. The user asked whether that is enough to win people on Shorts; the research said no (`docs/video-evidence.md`, 20-25). The user hasn't judged the second yet.

**Learned while making it**
- Follow one figure from the first second to the last. The golden bird gives thirty thousand others a reason.
- Let the end answer the beginning: the birds leave the tree in the first second and are home in the last, so the film can start again.
- Look for the blooming in the opening itself. The birds bursting from the tree were first a dark swarm, like bees; ordered in petals, with light from the heart, the same birds became the strongest picture of the film.
- Many birds on one spot are a blot. Keep sky between them, and light on some.
- Show something as soon as there is something to show. The user asked "how do I know it will be beautiful?" after half an hour of only text; stills of the real film come before any long render.

**To watch:** seconds 6 to 11, where the flower lets go and the flock is a dark patch without a shape; seconds 45 to 47, the empty sky before the dive; and whether people who came for the flower stay for the whale.

**Departs from the guide:** shown with the dark patch still in it (6 to 11 s) and the whole whale late (26 s), because the user first had to see whether the new opening is the film; the patch is repaired next. On purpose: the flower starts below the free part of the screen, since it comes out of the tree, and is inside it by second 1; the sky is empty from 45 to 47 s, a silence before the dive; the last birds come home to the tree, low in the picture.

**Checked** with `films/check.mjs`: no still stretch in the first half (the first version stood still from 0 to 13 s), strongest change at 52 of 62 s. The tail is there at 14 s, the whole whale at 26 s.

**Cost:** a minute at 540 wide, 25 a second: about 4 minutes with eight or nine workers.

## Round 01 of proposals, 31 December 2026
**Shown**, all in `concepts/01/`:

| Work | Technique | Ground | Feeling |
|---|---|---|---|
| `peacock.mjs` | marbling: drops of ink that push each other aside, then a needle drawn through | ivory | splendour |
| `bowl.mjs` | a solid object in light; it broke, and gold holds it together | near black | comfort |
| `whale.mjs` | 31,000 birds, each drawn, that together are one animal | sky at dusk | awe |

**The user said:** picked the whale, while the ten seconds of the bowl were still being drawn.

**Learned while making them**
- Show the moment that asks a question: the bowl became a story once the last shard hung above its gap.
- Give the eye a scale. One small figure on the shore makes the whale vast.
- Let the rule of the matter draw. Real marbling mathematics (each drop moves every other) gave shapes nobody would think of drawing.
- Large shapes first: silhouette and place in the frame, at 540 wide with one sample a pixel (about 10 seconds). Detail after that.

- Movement comes from the same rule as the picture: a drop swells and pushes the older ones outward, a shard slows as it nears its place, a bird leaves the tree and finds its own spot on the animal. Nothing fades in.
- Order carries the surprise. The whale's tail is there first, so for a moment nobody knows what it will be.
- An animal keeps moving once it is whole: a slow wave from head to tail for the whale, a trembling fan and a blink for the peacock.

**Speed.** `Math.hypot` is many times slower than a plain root in Node; `lib.mjs` has its own. In a film `lib.mjs` takes one point a pixel and three more only where the picture changes quickly. Ten seconds on a busy server: the whale 1 minute (720 wide), the peacock 12 minutes (540 wide), the bowl not finished after 16. A whole film of the peacock or the bowl first needs a faster way to draw it.

## bloei, December 2026
**What:** a flower grown from one line, 66 seconds, dark violet ground. `films/bloei.mjs`.

**The user said:** a pace that was too quick went back. The blooming is right and is what every film shares; the look is not to be repeated.

**Learned:** the first version gave half its time to one repeated event and had no height. A hesitation before the last petal, petals that gather speed, and light that runs out from the heart repaired that. The whole judgement: `docs/research/kunst.md`, part 5.

**Numbers:** not placed yet.
