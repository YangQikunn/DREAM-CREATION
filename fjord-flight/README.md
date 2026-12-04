# Fjord Flight

An endless seaplane flight through Norwegian fjords at sunrise, in the browser. Everything is made in code: the
plane and its cockpit, the cliffs, the water and waterfalls, the mist, the forest, the villages and the
ferry, the gulls, the sky and every sound. No image files, no model files and no audio files.


**Fly it:** [starknightt.github.io/fjord-flight](https://starknightt.github.io/fjord-flight/) (Chrome or Edge, needs WebGPU)

![cockpit](media/cockpit.webp)
![spray](media/spray.webp)
![village](media/village.webp)
![chase](media/chase.webp)

Built by Claude Sonnet Next in Claude Code. Made by [Prasenjit Nayak](https://prasen.dev) ([@prasenx](https://x.com/prasenx)). The pictures in `media/` are screenshots of the ride, not inputs to it.

## Watch it

Open **`index.html`** in a current Chrome or Edge with hardware acceleration on (it needs WebGPU). It is one
self-contained file and runs straight from disk, with no server.

| | |
|---|---|
| **C** | director mode: cuts between the five cameras every 6–10 s, no UI and no cursor |
| **1 – 5** | chase · skim · wide · cockpit · spray (manual mode) |
| **mouse** | click to look around (Esc releases), or drag |
| **W / S** | faster / slower |

Sound starts with your first key press or click (browsers do not allow it before).

### Recording

1. Open `index.html?director=1&hud=0`, make the window 1920×1080 at 100 % zoom and go full screen (F11).
2. Press any key once to start the sound.
3. Record with OBS (or any recorder) at 60 fps using NVENC.

A live screen recording is not as clean as the game itself. Measured on a 200 Hz display with Desktop Duplication
and NVENC at 60 fps, the game ran at about 90 to 100 fps, and about one recorded frame in five repeated the one
before (never more than two in a row), which shows as mild judder. The recorder also delivered only about 56 of
its 60 fps while sharing the GPU with a game that was using nearly all of it. Which of the two, the display
rate or the starved recorder, causes the repeats was not isolated; capping the frame rate while recording is
untried. For a clean 60 fps file use the film below.

Other URL options: `?cam=skim` starts on a camera, `?time=0.5` holds one hour (0 first light, 0.46 sunrise,
1 bright morning), `?dayspeed=300` makes first light to morning take 300 s (default 600), `?z=3000` starts
further down the fjord.

### The film

`pnpm video` renders `fjord-flight.mp4`: a 60 s director cut at 1920×1080, 60 fps, with sound. There is no size
limit: H.264 High, yuv420p, about 63 Mbit/s video and AAC 320k (a few hundred MB). It is not a screen recording.
Each frame is drawn on its own at 3840×2160, scaled down and kept as a lossless PNG, and one NVENC pass writes
the film from them. The soundtrack is rendered offline by the same sound engine. The shot list is in
`tools/film.json`. It needs an NVIDIA GPU, `ffmpeg` on the path and about 13 GB of free disk for the frames
while it runs, and takes well over ten minutes. Build first (`pnpm build`). `*.mp4` is gitignored.

## What is in it

- **The fjord** is generated from a seed as you fly. It bends, narrows and opens, sends off side arms, and
  places waterfalls, farms on grassy ledges, villages with a white church and ferry crossings along the way.
  Its noise has no practical period, so it does not repeat. The first few kilometres are composed by hand.
- **Walls** are built in web workers at three levels of detail: banded gneiss with water streaks, a forested
  apron, forest clinging to ledges and gullies, snow on the tops, and wet rock beside the falls.
- **Sunrise** moves from first light to bright morning. The cliffs cast their own shadows from angles baked
  per vertex, so the light creeps down the walls as the sun clears the far end of the fjord.
- **Water** is a planar mirror with breeze patches, sun glitter, foam under the falls and the ferry's wake.
- **Mist and spray** are ray-marched at half resolution and lit by the sun where the cliffs let it through.
- **Sound** is synthesised with Web Audio: a radial engine with Doppler, wind, waterfalls, gulls and the
  fjord's echo.

## Develop

```bash
pnpm install && pnpm exec playwright install chromium
pnpm dev                 # live reload
pnpm build               # writes the self-contained index.html
pnpm capture             # one still per camera on the GPU, next to refs/<camera>/ in stills/compare/
node tools/perf.mjs --seconds 120 [--headed]   # director mode frame and GPU times
node tools/soak.mjs --seconds 150              # tens of km at high speed: errors, memory, holes
```

Every tool that opens a browser asserts a hardware GPU and closes the browser on every exit path.

| Folder | What |
|---|---|
| `src/fjord/` | layout (`path.js`), cross-section and rock relief (`surface.js`), chunk worker, streaming, materials, water, waterfalls, mist and post |
| `src/plane.js`, `src/plane/` | the seaplane, cockpit and pilot |
| `src/settlements.js`, `src/settlements/` | village, church, farm, ferry |
| `src/cameras.js`, `src/flight.js` | the five cameras, director and manual modes, how the plane flies |
| `src/audio.js`, `src/birds.js` | sound and gulls |
| `src/lib/` | the world-taste kit (MIT) |

## How it was checked

Four rounds of a separate critic compared stills of every camera with real photographs side by side; each round's
major complaints were fixed. Round 4 was the last. Its four majors (the cockpit propeller, the plane beside rather
than in the spray, the cliff and fall in the spray shot, a late spray frame) were fixed afterwards, and those fixes
were checked by before/after renders and a read-only review, **not** judged again by the critic. That review found
two new defects in the spray frame (a hard round edge on a spray puff, folded facets in the fall's lower strands),
which were fixed and looked at again at 3x.

Measured on the RTX 4060 at 1920×1080 in director mode, 180 s:

| | frames | mean | worst 1 % of GPU time | slowest frame |
|---|---|---|---|---|
| headless | 16,767 | 10.7 ms (93 fps) | 12.3 ms | 25 ms (none over 34 ms) |
| visible full-screen window, 200 Hz display | 16,136 | 11.2 ms (89 fps) | 12.8 ms | 35 ms (two frames; none tied to a cut) |

The shaders compiled with no errors on the GPU, and the camera checks (no camera or wing inside rock, the plane in
frame, no camera move faster than the limit) pass at every place tried: 35 waterfalls over 60 km, and 27 to 37
places each for the chase, skim and wide cameras over 24 km.

### Still unlike the photographs

- The rock close to the cliff can look smeared, and some of the unchanged walls show a polygonal crack net or flat
  leaf cards at their edges. Real falls are thinner, braided cords on a brown-grey wall; ours are softer and wider.
- Spray reads a little like cotton wool in places, and the churn where a fall lands is soft.
- The cockpit propeller is a soft dark disc with a turning ghost blade and a warm tip band: faint across bright
  sky, and lost when the cockpit is inside spray.
- The low mist banks have a clean lower edge, and the plane's edges and its reflection are slightly stair-stepped.
- The sound was checked only by measurement (loudness, peaks, timing), not listened to.

## Credits

- Built with the [world-taste](https://github.com/StarKnightt/world-taste) skill by Prasenjit Nayak: its
  process, kit (`src/lib/`, MIT) and tools.
- [three.js](https://threejs.org) r187 (MIT).
- Reference photographs from Wikimedia Commons were used only to study light, colour and proportion. They
  are not shipped or committed. Their titles, authors and licences are in `refs/CREDITS.md`.
