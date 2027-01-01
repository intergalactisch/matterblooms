# More organic movement for the growing flower (31-12-2026)

[S] = from a source I opened. [J] = my judgement. [M] = measured on our script. Timings are for PACE=0.72, the 67.3 s film.

## What holds the film back now [M]
- **Nothing carries weight.** Finished petals only breathe by 0.01–0.02 rad. Stem and hub never move.
- **Petals open backwards in time.** `exp(-dt/4.2)` is fastest at birth and then only slows. There is no slow start.
- **The hand is nearly a motor.** The smoothing flattens the pace: 90% of the line runs at 702–880 px/s. The speed–curvature exponent is -0.04; a human ellipse gives about -0.33.
- **Phrases are equal.** The six large petals take 5.6–6.2 s each.
- **The delivered file is thin:** 2.5 Mbit/s.

## What the sources say
**Plants**
- Growing tips trace an ellipse most often, also circles, pendulum swings or irregular paths. *Phaseolus* overlays this with short, small "micronutations" [S1].
- A lily takes 4.5 days, but opens rapidly only at the end, once stress overcomes a lock. The midrib grows 10%, the edges 20–50%. Ripples of about 1.5 cm form on a bud about 10 cm long. In outer sepals the ripple comes last, in inner petals first [S2].
- Cut roses open in daily bursts, not at constant speed [S3].
- Gompertz: slow start, fastest at 37% of the final size, long settling [S4]. I found no published curve of petal angle against time, so its use for opening is [J].

**The hand and the phrase**
- Speed = g·curvature^(-1/3) for ellipses, and minimum jerk predicts nearly the same [S5]. For other shapes the exponent runs from 0 to -2/3 [S6, abstract only].
- Loose parts drag behind the leading part and settle later. Slow in/out is continuity of motion. Secondary action stays subordinate [S7].
- A held pose in 3D "dies immediately"; keep some part moving [S8, a blog quoting Lasseter].
- Performed music is modelled with arch-shaped tempo over each phrase [S9]. Pianists followed smoother (low-jerk) cue gestures better [S10]. One choreographer builds very slow movement without rhythmic breaks from slowed breathing [S11].
- McLaren: what happens between frames matters more than what is on them [S12].

**Rendering**
- Absorption is exp(-thickness·sigma); wrapped light softens the dark side [S13]. Petal colour is scattered light filtered by pigment [S14].
- A line thinner than a pixel should stay one pixel wide and fade instead [S15]. Our `stroke` already does this (minimum radius 0.55).
- Grain is "very difficult to compress" [S16].
- YouTube advises 8 Mbit/s at 1080p30, 12 at 1080p60, with BT.709 tags [S17].
- Viewers preferred 48/60 over 24 fps; shutter angle mattered little [S18]. This was 3D live action, and 30 fps was not tested.

**Camera**
- Bordwell finds slow slider drift over static action the most distracting enhancement [S19]. That is criticism, not an experiment.
- [J] Keep the frame fixed. The canvas is the background, and a zoom would resample every fine line and add shimmer. Let the flower move instead. No depth of field: blur destroys the strands that make the work.

## Plan, by effect per effort
**1. Give the stem weight and sway. TRIED.** Around `const hue`, and after `use.spot(...)` in `shot`.
- h = (1470-y)/730; bend b = h²(3-h)/2, above the hub 1+1.5(h-1); dx = A·b; dy = A·b'/730·(x-545).
- A = lean + 9·sin(2πt/11) + 1.5·sin(2πt/2.7), faded in from 5 to 14 s. Vertical: 3.2·cos(2πt/11).
- Lean: a damped spring (period 3.4 s, damping 0.42), driven by 9 px × the sum of petal weights (large 1, small 0.35) × direction, plus the pen's own position × 0.7. Precompute at 120 Hz so parallel parts agree.
- Outer parts lag by up to about 0.35 s.
- Rests on S1, S7, S8. Amplitudes [J]. Cost: not measurable.

**2. Open on a growth curve, edge last. TRIED.** In `pose` and `put` of the petals.
- G(x) = (exp(-4e^(-x/τ)) - e^-4)/(1 - e^-4). Lift: 1-G(dt), τ 2.2 s. Curl: 1.4 s later, τ 2.4.
- Ruffle grows from 0.012 to 0.045 with G(dt-2.5), plus an edge ripple 0.013·s⁵·u·sin(10n + r1 + 0.35t).
- Rests on S2, S4. Cost: none.

**3. Light through the silk. TRIED.** In the triangle loop of `shot`.
- way = min(4, 1/|nz|) - 1; alpha = 1 - 0.46^(1+0.45·way); green × e^(-0.42·way), blue × e^(-0.20·way).
- Heart light 0.55·e^(-r/190), growing from 8 to 58 s: colour over time, with a cause.
- Shade under the small ring: up to -62% between 300 and 170 px from the hub.
- Rests on S13, S14; values [J]. Cost: none.

**4. A human hand. CALCULATED, not rendered.** Replace the `pace` lines.
- pace = clamp(curvature, 1/300, 1/25)^(-1/3); per petal × (0.80 + 0.35·sin(π·x^0.85)).
- Then three rounds of: scale each part to its present duration, smooth both ways at 0.18.
- Result: 616–1044 px/s, exponent -0.13, never more than 0.26 s off the present clock, so the music roughly keeps its place.
- Rests on S5, S9. Cost: none.

**5. Strands arrive as a wave.** `spread` in `shot`: delay 0.06k → 0.14k s, OPEN 2.6 → 3.0, ease 10t³-15t⁴+6t⁵ (minimum jerk; textbook form, original paper not opened). For the last leaf use 0.08k and 2.2, or it is unfinished at 67.3 s. Rests on S5, S7. Cost: none.

**6. A separate upload master.** `stik.sh`: CRF 14, maxrate 20M, bufsize 40M, preset slow, aq-mode 3, tags bt709 for primaries, transfer and matrix. Keep the 2.6M file for the conversation. Rests on S17. Cost: some extra encoding, not timed for the full film.

**7. Calm the crosshatch.** Strand loop: d = distance to the next strand in px; alpha × smooth(1.2, 3.5, d); add the lost cover to the silk: + 0.62·min(1, 1.2/d)·(1 - smooth). More useful once the flower sways. Rests on S15; the silk part is [J]. Cost: small.

**8. Lighter grain.** `noise` 2.0 → 1.2. Keep some: it hides banding in the dark ground. Rests on S16; value [J]. Cost: none.

**9. A small glow at the pen.** At `dot`: add colour·0.10·e^(-r²/2·18²) within 55 px. Pure [J]. Cost: negligible.

**10. 60 fps, last.** The tip jumps up to 30 px a frame now, 38 after change 4. `RATE` = 60, and the closing `+ 48` (also in `stik.sh`) → 96. Rests on S18, partly. Cost: about double, so roughly 4 minutes: at the limit. First compare 5 seconds.

## What I tried
The trial script (no longer kept; what worked is in films/bloei/bloei.mjs) (ON=A sway, B opening, C light; combine freely).
- `proef-beweging-oud-nieuw.mp4`: 23–26 s, old left, new right, all three changes.
- `proef-60s-nu-A-B-C.png`: now, A / B, C. Here B still has a stronger ripple (0.020); it pinched one petal, so I lowered it to 0.013. C had shade 50%, now 62%.
- `proef-9s-48s-oud-nieuw.png`: old and new, final values.

Results:
- **Sway:** the hub travels from -24 to +11 px, at most 12 px/s. It leans left while the left petals are heavy and comes back as the ring closes.
- **Opening:** petal 4's tip gains 14 px in its first second instead of 66, then catches up around 8 s.
- **Light:** subtle at full size. At phone size the rims are less brown and the small ring glows. The shade remains modest.
- **Time:** 15 late frames took 7.9 s with all three and 9.3 s without. The server was busy, so read that as "no visible extra".
- **Upload:** after a simulated 2.1 Mbit/s recompression, similarity (SSIM) was 0.989 from the better master and 0.987 from the present settings. Real, but small.

## Uncertain
- I judged stills and numbers, not the clip at full speed. Sway amplitude needs the owner's eye.
- Sway makes fine lines move: frame-to-frame change in a finished petal rose from 1.1 to 1.9 grey levels. Real platforms may smear more than my simulation.
- The present frames hold dark single pixels (188 at 60 s, 52 with the changes). Probably gaps between strand segments in bends; not confirmed.
- Changes 5 and 7–10 are untested. Change 4 needs a check against the music.

## Sources
S1 Stolarz 2009, europepmc.org/api/getPdf?pmcid=PMC2676747 · S2 Liang & Mahadevan 2011, softmath.seas.harvard.edu/wp-content/uploads/2019/10/2011-03.pdf · S3 jstage.jst.go.jp/article/jjshs1/83/4/83_CH-101/_html/-char/en · S4 en.wikipedia.org/wiki/Gompertz_function · S5 Richardson & Flash 2002, jneurosci.org/content/22/18/8201 · S6 Huh & Sejnowski 2015, doi 10.1073/pnas.1510208112 · S7 Lasseter 1987, courses.cs.washington.edu/courses/cse458/26au/resources/lasseter.pdf · S8 pozervision.wordpress.com/2025/01/07/john-lasseters-animation-tricks-and-trade-secrets-from-pixar/ · S9 KTH rules, continuum-hypothesis.com/music/kth.pdf · S10 PMC6132635 · S11 PMC5836007 · S12 beatbit.org/research/the-definition-of-animation-a-letter-from-norman-mclaren/ · S13 GPU Gems ch. 16, developer.nvidia.com/gpugems/gpugems/part-iii-materials/chapter-16-real-time-approximations-subsurface-scattering · S14 frontiersin.org/journals/ecology-and-evolution/articles/10.3389/fevo.2021.731626/full · S15 geeks3d.com/20120626/phone-wire-anti-aliasing-dx10-demo/ · S16 arxiv.org/pdf/2008.06091 · S17 support.google.com/youtube/answer/1722171 · S18 eecs.yorku.ca/~rallison/papers/expert%20HFR.pdf · S19 davidbordwell.net/blog/2023/04/30/calm-that-camera/

**Could not open:** full text of S6; Persson's own slides and Golus on grid moiré; Friberg & Sundberg on final slowing; a velocity–curvature review (PMC11968483); a maize-leaf growth-curve paper. Read through a page summary, not word for word: S3–S5, S8, S12–S15, S17, S19. S1, S2, S7, S9–S11, S16, S18: read in the text itself, in parts except S2.
