# Cat on a Fence

One prompt, four LLMs, one complete HTML5 arcade game — plus a Digital Spaceport SVG round for dessert. This repo is the whole bake-off: the prompts, every raw output, and the games, playable as-is in any browser.

## The prompts

### Round 1 — the Digital Spaceport cat ([live comparison](site/index.html))

Verbatim from [digitalspaceport.com/about/testing-local-llms](https://www.digitalspaceport.com/about/testing-local-llms/):

> create an svg of a cat walking on a fence. Make it excellent! You ONLY have 2K total tokens so do not spend much time thinking!!

and the animated variant:

> create an **animated** svg of a cat walking on a fence. Make it excellent! You ONLY have 2K total tokens so do not spend much time thinking!!

"2K tokens" is a model instruction, not a harness cap — token-budget obedience vs visual quality turned out to be the trade-off this round measures.

### Round 2 — the full game ([PROMPT-recreate.md](PROMPT-recreate.md))

A ~9 KB single-shot spec for a self-contained `game.html`: 1280×720 canvas night side-scroller, 5 parallax layers, stomp/pounce/duck combat with an airborne-attackable/grounded-hittable hitbox rule, 5 enemy types, hawk state machine, spawn director, stages, combos, 3 skins, synthesized WebAudio MIDI-style soundtrack, and an autopilot attract-mode AI that must soak ≥150 s error-free to stage ≥6. Zero dependencies, `file://`-runnable.

Models were run one-shot, streaming, with their full native thinking on.

**Rev 2 (2026-12-03)** added two commands — **swat** (`F`, grounded forward paw smack) and **meow** (`V`, synthesized yowl + speech popup) — plus an always-visible on-canvas control-hint line. Implemented in the December rerun; October entries ran rev 1.

## Example output

Static SVG entries (2K-budget prompt):

| | GLM-5.3-Flash | qwen3.8-flash-next | DeepSeek-V4.1-Flash-TF |
|---|---|---|---|
| ![glm](site/glm53flash.png) | ![sparkqwen](site/sparkqwen.png) | ![ds41](site/ds41.png) |

Full comparison grid (static + animated, frozen animation frames):

![grid](site/ds41-grid.png)

The winning game build (October round) — DeepSeek-V4.1-Flash-TF's `ds41-game.html`, one shot, zero console errors over a 150 s autopilot soak (see [game comparison](site/game-compare.html)):

Play it live: **[site/ds41-game.html](https://zetan503.github.io/catonafence/ds41-game.html)** or any of the entries below.

December high-score build — qwen3.8-flash-next rerun of the same prompt, [game.html](game.html):

![qwen-dec menu](site/qwen-dec-menu.png) ![qwen-dec play](site/qwen-dec-play.png)

New board-top (Dec 5): qwen4-35b-a3b one-shot rerun of the same spec — 9,465 pts · stage 9 · 0 errors, [play](site/qwen4-game.html):

![qwen4 menu](site/qwen4-menu.png) ![qwen4 play](site/qwen4-final.png)

The shipped `qwen4-game.html` carries labeled post-soak patches (two rounds): swat buffered on airborne presses, lingering hitbox through the swing, high-swipe box for birds, rev-3 menu behavior (sim frozen; the cat sits and stares until you start); then fence-relative rodent gait (mice were moonwalking relative to the scrolling rail), SWAT/MEOW/DUCK touch buttons, cancelable-guarded touch handlers, inline favicon. Command matrix (`harness/commands.js`): 27/27. Its re-soak: 3,390 pts · stage 9 · 0 errors. The raw one-shot build is preserved unpatched as [qwen4-game-oneshot.html](site/qwen4-game-oneshot.html).

## Results

### SVG round

| run | model | completion tok | latency | grade |
|---|---|---|---|---|
| static | GLM-5.3-Flash | 3,412 | 18.6 s | 5/10 — cat levitates over pickets |
| static | qwen3.8-flash-next | 7,637 (+2,044 reasoning) | 167.9 s | 7/10 — paws on rail + contact shadow |
| static | DeepSeek-V4.1-Flash-TF | 4,276 (~4.3K reasoning) | 58.0 s | **7.5/10 best** — sunset backlight, expressive tail |
| animated | GLM-5.3-Flash | 2,287 | 12.0 s | 6.5/10 — obeyed the 2K ask; cat clipped, no tail |
| animated | qwen3.8-flash-next | 10,490 (+7,165 reasoning) | 251.2 s | 6/10 — floating post-caps, no hind legs |
| animated | DeepSeek-V4.1-Flash-TF | 10,111 (~10.5K reasoning) | 129.6 s | 5.5/10 — walks in place, stubby stride |

Token-budget obedience was GLM's standout trait; spatial/visual quality was the thinking models'.

### Game round

Soak protocol: headless Chromium, autopilot on, 150 s, shape-agnostic DOM + global-introspection probe, validated against the hand-built baseline first.

| entry | completion tok | wall | console errors | final | verdict |
|---|---|---|---|---|---|
| hand-built baseline | — | — | 0 | 1,019 pts · stage 7 | reference |
| GLM-5.3-Flash ([play](site/glm-game.html)) | 97,373 | 605 s | 0 | 2,400 pts · stage 6 | complete, playable |
| qwen3.8-flash-next ([play](site/spark-game.html)) | — | — | fatal at boot | DNF | ~90% rendered, 8/10 art, `ReferenceError: ai is not defined` kills the loop |
| DeepSeek-V4.1-Flash-TF ([play](site/ds41-game.html)) | 86,000 | 984 s | 0 | 2,256 pts · stage 7 | complete + playable, survived soak to stage 7 — October winner |
| qwen3.8-flash-next, Dec 3 rerun, rev 2 + art pass ([play](https://zetan503.github.io/catonafence/game.html)) | —¹ | —¹ | 0 | 3,090 pts · stage 9 · 2 lives left | former board-top (rev-2 build peaked at 4,585); first try, manual path (move/jump/pounce/swat/meow/duck/pause/skin/game-over/`R`) verified separately |
| qwen4-35b-a3b, Dec 5 rerun, rev 2 ([play](site/qwen4-game.html)) | 49,674 (35,825 thinking) | 227.6 s | 0 | 9,465 pts · stage 9 · 2 lives left | **new board-top** — 2× the Dec-3 score, first try, 2.7× faster than GLM; shipped build carries two labeled patch rounds, re-soak 3,390 pts · 0 errors |

¹ In-session agent run — the one-shot token/wall harness wasn't attached.

**2026-12-03 rerun.** The model that DNF'd in October (`spark-game.html`) got the identical prompt verbatim, second attempt: first-try clean build; rev-1 soak 3,280 pts, rev-2 soak (spec +swat/meow +hint bar) 4,585 pts · stage 9, 0 errors. Swat/meow verified separately by a 45 s manual swat-spam run — swat kills with zero jumps pressed — plus a screenshot of the live hint bar, speech popup, and combo popup. The render layer was then regenerated as an art pass — directional moonlight with rim-lighting and contact shadows, Milky Way + shooting stars, drifting fog, pine-crested ridgelines, wood-grain fence, wind-blown weeds, fireflies, dust puffs, expressive cat (breathing, ear twitch, threat-tracking pupils), refined HUD/menu typography — and re-soaked clean: 0 errors, stage 9.

![swat](site/qwen-dec-swat.png)

## Play

Every game is a single self-contained HTML file — no server, no build:

```
open site/ds41-game.html   # or glm-game.html / spark-game.html / game.html (baseline)
```

Controls: `←→`/`AD` move · `Space`/`↑`/`W` jump · `X`/`J` pounce · `F` swat · `V` meow · `↓`/`S` duck · `Q` autopilot · `M` mute · `P` pause · `R` retry · `1/2/3` cat skin. Autopilot is the default; a god-mode demo runs behind the menu; the full command list is also painted on-canvas during play.

## Hosting the site

Every page and game is a single self-contained HTML file — no build step, no assets to bundle, no network calls.

**Live site (GitHub Pages):** <https://zetan503.github.io/catonafence/> — comparison page at `/`, games at `/ds41-game.html`, `/glm-game.html`, `/spark-game.html`, `/game.html`.

**Serve locally** (needed only for the comparison page's niceties; games run from `file://` too):

```bash
cd site
python3 -m http.server 8095     # any static server works
# open http://localhost:8095            -> comparison page
#      http://localhost:8095/ds41-game.html -> the winning game
```

Or just double-click `site/ds41-game.html` — `file://` is fully supported.

**Updating the live site:** Pages serves the `gh-pages` branch, which is a snapshot of `site/` at its root. After changing anything in `site/` on `main`, republish with:

```bash
git push --force origin "$(git commit-tree "$(git rev-parse HEAD:site)" -m "Pages: site/")":refs/heads/gh-pages
```
(`--force` is required: the snapshot commit is parentless, so every republish is a non-fast-forward over the previous one.)

The snapshot must be self-consistent: the headline Play URL `/game.html` **is** `site/game.html` (the Dec-3 build; the hand-built baseline lives at `site/baseline-game.html`). Do not rely on hidden tree overrides at republish time — on 2026-12-05 two plain republishes silently reverted `/game.html` to the baseline until `site/` was restructured this way.

Deploy takes ~30–60 s; no `.nojekyll` needed (no underscores in filenames).

## Repo layout

```
PROMPT-recreate.md   the full game spec (rev 2, Dec-3: +F swat, +V meow, on-canvas
                     control hint; October entries ran the original)
README.md            this file
game.html            qwen3.8-flash-next Dec-3 rerun — former board-top entry, playable
harness/             run-game.py (streaming SSE one-shot runner) + soak.js (probe), rebuilt Dec 5
site/
  index.html         self-contained SVG bake-off page (inlined SVGs, live anims)
  game-compare.html  game shootout scoreboard
  baseline-game.html hand-built reference game
  game.html          Dec-3 build — what Pages serves at /game.html
  glm-game.html      GLM-5.3-Flash one-shot
  spark-game.html    qwen3.8-flash-next one-shot, Oct 10 (DNF, kept for the autopsy)
  ds41-game.html     DeepSeek-V4.1-Flash-TF one-shot — October winner
  qwen-dec-game.html Dec-3 rerun, copy of ../game.html for the Pages URL
  qwen4-game.html   qwen4-35b-a3b Dec-5 rerun — new board-top, playable
  qwen4-game-oneshot.html raw one-shot build, unpatched (9,465-pt soak)
  *.svg / *.png      raw SVG entries + rendered/frozen screenshots
  README.md          run log: endpoints, harnesses, rerun notes
```

## Provenance

- **GLM-5.3-Flash** — NVFP4 quant, vLLM, 368K ctx, served on the local fleet.
- **qwen3.8-flash-next** — spark lane, served via api.zetan.cc (litellm).
- **DeepSeek-V4.1-Flash-TF** — spark lane (TensorFold dual), swapped in for the 2026-10-11 rerun; streaming SSE required (edge nginx 504s non-streaming at 300 s).
- **qwen4-35b-a3b** — kreator lane (FP8 vLLM, RTX PRO 6000), via agentgateway (api.zetan.cc); streaming SSE, native thinking on.

Runs: 2026-10-10 / 2026-10-11 / 2026-12-03 / 2026-12-05. Full harness and endpoint notes in [site/README.md](site/README.md).
