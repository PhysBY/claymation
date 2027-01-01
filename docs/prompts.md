# Eight prompts to copy

Install the skill (see [the README](../README.md#what-it-is)), copy a prompt into your coding agent and change what you like. Each one says what you get, which settings the agent renders it with, and how long that took.

| You want | Prompt | Settings | Render | File |
| --- | --- | --- | --- | --- |
| A still for a card | [Birthday cake](#a-still-for-a-card) | `--still 0.6 --size square` | 4 s | 2 MB |
| A short loop for a message or a README | [Cup of tea](#a-short-loop-for-a-message-or-a-readme) | `--webp --width 640` | 7 s | 0.2 MB |
| A vertical clip for Reels, TikTok or Shorts | [Frog in the rain](#a-vertical-clip-for-reels-tiktok-or-shorts) | `--mp4 --size reel --fps 15 --mp4-fps 30` | 9 s | 8 MB |
| A wide film for the top of a web page | [Sailing boat](#a-wide-film-for-the-top-of-a-web-page) | `--mp4 --size fullhd` | 7 s | 9 MB |
| A sticker with nothing behind it | [Waving cactus](#a-sticker-with-nothing-behind-it) | `--clear --webp --size square --width 512` | 4 s | 0.3 MB |
| A picture for a post | [Cabin at night](#a-picture-for-a-post) | `--still 0.6 --size post` | 10 s | 3 MB |
| A transparent web hero with bubbles | [Pearly bubbles](#a-transparent-web-hero-with-bubbles) | `--clear --webp --width 640` | 9.8 s | 1.17 MB |
| An animated 4:5 post | [Paper boat](#an-animated-45-post) | `--webp --size post --width 640` | 21.4 s | 0.27 MB |

The render times are the last step only, start to finish, on a Windows PC with an RTX 2060 Super. Without a graphics card it takes longer. Most of your wait is the agent sculpting the scene and looking at its own stills: 3 to 21 minutes in our [test runs](../evals/README.md).

The two new render times are wall-clock measurements of the full render and encode on this Windows machine; times vary by hardware. The 4:5 post rendered at 640 × 800.

The pictures below come from scenes that Claude Code wrote for these prompts, over two or three rounds of fixing. Yours will look different.

## A still for a card

<img src="images/prompt-cake.jpg" width="280" alt="A round clay cake with pink icing, cherries and one lit candle, in the dark">

> A round clay birthday cake with pink icing that drips down the side, a ring of cherries and one striped candle. The room is dark and the candle lights it. Make a square still picture for a card.

```bash
node scripts/render.mjs cake.js --still 0.6 --size square
```

Light: `candle`. It turns every colour warmer, so pink icing comes out orange. Ask for a paler pink than you want to see, or for the `golden` light.

## A short loop for a message or a README

<img src="images/prompt-teacup.jpg" width="360" alt="A cream clay teacup with a blue stripe on a blue saucer, with round puffs of steam above it">

> A cream clay teacup with a blue stripe, on a blue saucer, full of tea. Puffs of clay steam rise from it. Morning light. Make a 3 second loop that closes, as a WebP 640 pixels wide.

```bash
node scripts/render.mjs teacup.js --webp --width 640
```

Light: `morning`. GitHub plays an animated WebP in a README like any other picture. If an app does not take WebP, ask for `--gif`.

## A vertical clip for Reels, TikTok or Shorts

<img src="images/prompt-frog.jpg" width="200" alt="A clay frog sits under a big leaf while rain falls round it, a puddle in front">

> A clay frog sits under one big leaf while it rains. Drops land on the leaf and make rings in a puddle in front of it. It breathes and blinks once. Make a 4 second vertical clip that loops, for Reels, 9:16. Keep the frog in the middle, away from the top and the bottom.

```bash
node scripts/render.mjs frog.js --mp4 --size reel --fps 15 --mp4-fps 30
```

Light: `rainy`. The apps lay their buttons and text over the edges of the picture, so keep what matters in the middle. The clip has no sound.

## A wide film for the top of a web page

<img src="images/prompt-boat.jpg" width="360" alt="A small clay boat with a yellow and a cream sail on rolling clay waves, with empty sky on the left">

> A small clay sailing boat with a red hull rides rolling clay waves on a clear morning. Put the boat on the right and leave the sky on the left empty, because a headline goes there. Make a 4 second loop that closes, as a wide full HD MP4.

```bash
node scripts/render.mjs boat.js --mp4 --size fullhd
```

Light: `morning`. The MP4 is saved in high quality, which is a lot for a web page. This made ours 0.7 MB instead of 9:

```bash
ffmpeg -i boat.mp4 -an -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p -movflags +faststart boat-web.mp4
```

## A sticker with nothing behind it

<img src="images/prompt-cactus.jpg" width="280" alt="A smiling clay cactus with a pink flower waves from a terracotta pot, on a plain blue page">

> A smiling clay cactus in a terracotta pot, with a pink flower on its head, waves one arm. Make a 2 second loop with a see-through background, as a square WebP 512 pixels wide.

```bash
node scripts/render.mjs cactus.js --clear --webp --size square --width 512
```

Light: `studio`. The picture above has a blue page behind the cactus to show that it is see-through. There is no shadow on the floor, because there is no floor. An MP4 cannot be see-through.

## A picture for a post

<img src="images/prompt-cabin.jpg" width="260" alt="A clay log cabin with lit windows in the snow at night, with fir trees, smoke and a full moon">

> A little clay log cabin in the snow at night, its windows glowing yellow. Smoke comes from the chimney, there are fir trees round it, a full moon and falling snow. Make a tall 4:5 still picture for a post.

```bash
node scripts/render.mjs cabin.js --still 0.6 --size post
```

Light: `night`. The warm windows against the blue snow do the work here, so say which things should glow.

## A transparent web hero with bubbles

<img src="images/prompt-bubble-hero.webp" width="360" alt="Pearly teal, lilac and pale blue bubbles rising on a transparent background">

> A loose cluster of pearly bubbles rises in three staggered streams, drifting side to side with teal, lilac and pale blue reflections. Make a seamless 4 second loop with a transparent background as a WebP 640 pixels wide for a web page hero.

```bash
node scripts/render.mjs bubbles.js --clear --webp --width 640
```

Light: `morning`. `--clear` leaves the background transparent, so the bubbles can sit over any page colour.

## An animated 4:5 post

<img src="images/prompt-paper-boat.webp" width="260" alt="A folded cream paper boat bobbing over gentle blue-green ripples">

> A small folded paper boat bobs on a blue pond; its creases catch the morning light and gentle rings spread from its hull. Make a seamless 4 second loop as an animated WebP for a 4:5 post, 640 × 800.

```bash
node scripts/render.mjs paper-boat.js --webp --size post --width 640
```

Light: `morning`. `--size post --width 640` renders at 640 × 800.

## Change them

- **Another shape:** `--size` takes `hd` (1280 × 720), `fullhd`, `4k`, `square`, `post` (4:5), `reel` (9:16), `small`, or your own, such as `1200x630`.
- **Another mood:** ask for a light by name: `studio`, `morning`, `golden`, `dusk`, `overcast`, `rainy`, `underwater`, `night`, `candle` or `snow`.
- **Something looks wrong:** say what and where, such as "the boat floats above the water". That works better than "make it nicer".
- **Another moment:** the number after `--still` is the second of the film that you get.

The commands are what the agent runs in the skill's folder. You don't need to type them, but you can: the picture or film lands in `out/`.
