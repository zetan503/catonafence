# Task: recreate the "Cat on a Fence" side-scroller

> **Rev 2 (2026-12-03):** adds the **swat** (`F`) and **meow** (`V`) commands (see "Dec-3 addendum" under *The cat*) and the always-visible on-canvas control-hint line (see *Controls summary*). Everything else is the original one-shot prompt given verbatim to the models on 2026-10-10/11.
>
> **Rev 3 (2026-12-05):** replaces the god-mode demo behind the menu — the cat sits still and stares at the viewer until the game is started with a command (see *Rev 3 addendum* under *Autopilot*). Everything else unchanged; October entries ran rev 1, the Dec-3/Dec-5 one-shots ran rev 2.

Build a faithful recreation of a single-file HTML5 canvas arcade game called **Cat on a Fence** — a night-time side-scroller in which a cat walks, jumps, and pounces along a fence rail while a horde of pests (mice, rats, squirrels, birds, hawks) scurries and dives at it. The finished artifact is ONE self-contained `game.html` created in the current working directory: inline `<style>` + one `<script>` with `"use strict"`, zero external dependencies, no build step, no network calls. It must work both from `file://` and under any static file server.

## Canvas & UI shell
- Internal canvas resolution **1280×720**; letterboxed via CSS: wrapper `width: min(96vw, 1100px)`, `aspect-ratio: 16/9`, `max-height: 92vh`; canvas fills the wrapper, `image-rendering: pixelated`.
- Dark monospace UI (ui-monospace stack). Palette: page bg `#0d0d13`, ink `#e8e8f0`, dim `#8a91a8`, gold `#ffd75e`, red `#ff6b7d`, green `#7dffa8`, canvas bg `#151527`.

## Scene — night fence line, 5 parallax layers
1. **Sky**: vertical gradient `#0e0e1c → #1a1630 (55%) → #3a2450 (80%) → #5a3060`.
2. **Stars**: ~70 twinkling (sine) 1–2px dots, parallax 0.1, wrapping.
3. **Moon**: warm `#f2e6b8` disc r≈62 near (W−190, 130) with 3 craters and a faint glow halo; static.
4. **Hills**: ~9 dark-purple `#241a38` half-ellipse ridges, parallax 0.35, wrapping horizontally.
5. **Ground + fence**: dark ground band `#101018` below rail+64; wooden posts (`#3a2a20`, 15×148, 172px spacing) scrolling at world speed (parallax 1); two horizontal rails (`#6a4a30` 13px + bright top strip `#8a6440` 4px, plus lower rail `#54381f` 10px at rail+30); ~60 grass tufts (`#1c2a18`) at parallax 1.15.
- The fence rail top is at **y = 470** — the "feet line" the cat walks on.

## The cat (player)
- Pure canvas-path sprite (no images): rounded body ellipse, S-curve tail swaying on a sine, circular head, two triangular ears with lighter inner-ear fills, eye + pupil, whisker strokes, 4-leg walk cycle (two front legs tuck while airborne), 3 tabby stripes across the body; legs stretch when airborne; a soft gold trail ellipse during pounces.
- **3 selectable skins**: red (`#c8502e`/stripe `#9c3a20`/eye `#ffd75e`), black (`#23232e`/`#3a3a4a`/`#b8ff6e`), gray (`#7f8595`/`#565c6c`/`#b8ff6e`). Picked in the menu via buttons and keys 1/2/3; persist the choice in localStorage; show a badge in the HUD.
- Physics: gravity **2400 px/s²**, jump impulse **−940**, ground move speed **260 px/s**, x clamped to `[90, W−140]`, cat starts anchored near **x = 240** (the world scrolls beneath it).
- Actions: **jump** (Space/↑/W), **pounce** (X/J — a forward-down dash while airborne: +640 forward / 520 down), **duck** (↓/S — hitbox height 52 → 24).
- **Dec-3 addendum — two extra commands:**
  - **Swat** (F): grounded forward paw smack — hits a ~54×48 box in front of the cat, one-shots rodents/birds and chip-damages hawks (they take 2 hits either way); 0.45 s cooldown; the front leg visibly extends through the swing; whiffs get a soft thwip.
  - **Meow** (V): flavor only — a synthesized yowl from the same WebAudio synth (sawtooth ~480→760→360 Hz through a lowpass, ~0.4 s, plus a sine fifth partial for edge) and a short "Meow!" speech popup above the cat's head; ~0.8 s cooldown; no gameplay effect.
- Invulnerability after a hit: 1.3s, sprite blinking at ~14Hz.

## Combat rules (important — get these right)
- **An airborne cat has NO defensive hitbox** — the cat can only be hurt while standing on the rail. This is what makes hawks (diving over the cat) and ducking work sensibly.
- **An airborne cat has an offensive kill-box** (x±34, y−58..y+4): falling stomps and pounces both damage enemies overlapping it.
- **Stomp bounce**: killing (or passing through) an enemy while falling bounces the cat up (vy = jump × 0.62).
- Enemies flash white for 0.12s when hit; hawks take 2 hits.
- On kill: 10-particle burst (gravity ~900), a floating score popup `"+N ×C"`, and a combo increment.
- **Combo**: max ×9, 2.4s window; kill score = enemy points × combo. Score also trickles +1/s while playing.

## Enemies
| type | size w×h | hp | pts | lane | approach speed px/s |
|---|---|---|---|---|---|
| mouse | 26×16 | 1 | 10 | rail | 110–170 |
| rat | 40×24 | 1 | 15 | rail | 160–240 |
| squirrel | 36×32 | 1 | 25 | rail | 220–320 |
| bird | 38×26 | 1 | 20 | flying, y≈375–410, sine bob | 170–260 |
| hawk | 74×44 | 2 | 50 | flying, y 250–400 | 380–480 |

- All enemy speeds scaled by `(0.9 + 0.055 × min(stage, 10))`.
- Rail rodents: canvas-path sprites — body ellipse, head, ear, eye, tail (squirrels get a thick, bushy up-curling tail; others a thin curve), tiny legs with a walk wobble. Colors: mouse `#9a9ab0`, rat `#7a7a88`, squirrel `#b06a3a`.
- Flyers: flapping wings (fast sine), white eye dot, orange beak; hawks are larger and brown (`#6b4a3a`) with a yellow eye.
- **Hawk AI state machine** (must be readable by the player): cruise → (within ~160px of the cat, after 1s) **aim/lock for 0.55–0.85s** — telegraphed by a pulsing red ring and a shadow ellipse on the rail → **homing dive** down to the rail line → **recover** (climb back up until y<140) → cruise.
- **Spawn director**: weighted per-stage table — stage 1: mouse 30; +bird 26 (stage 2); +rat 22 (stage 3); +squirrel 16 (stage 4); +hawk 9 (stage 5); at stage 6 the mouse weight drops to 22; from stage 6, 35% chance to double-spawn. Spawn interval **2.2s → 0.95s** as stages rise (−0.16/stage) with ±30% jitter. Enemies spawn just off the right edge; cull them when they pass the left edge.

## Progression & lives
- Stages last **18s** each. On stage-up: center banner "STAGE N", world speed +34 px/s (capped at 520; base 220), music tempo +6 BPM (96 → capped 168).
- **3 hearts (hp) + 3 lives**. Hit: hp−1, screen shake (~12px, decaying), red flash overlay. hp 0: life−1, banner "LIFE LOST — N LEFT", full heal, 2.2s invulnerability. Lives 0 → game over.
- Game-over overlay: final score, stage reached, all-time best; "Run it back (R)" restarts keeping the current autopilot/manual mode.
- High score persists in localStorage; HUD shows live `max(hi, score)`.

## Autopilot (attract mode)
- A built-in cat AI plays the game; **autopilot is the default** (menu offers "Play (keep autopilot)" and "Play with control"), and a **live god-mode demo runs behind the menu** while it is open.
- Threat scan every ~0.10–0.20s: nearest enemy within 320px ahead.
- Rail enemy → hop over it (airborne cat takes no damage; the falling stomp picks it up).
- Hawk in aim state → jump. Bird mid-dive → duck. Low-flying bird (y > 340, within 230px) → pounce.
- No threat: mostly idle, ~10% short wander; opportunistic stomp on anything directly under the cat while falling.
- **Q** toggles autopilot; pressing a gameplay key or clicking the canvas takes manual control (banner "MANUAL CONTROL").
- The AI must be robust: it should keep score climbing and stages advancing for minutes without crashing or getting stuck.

**Rev 3 addendum (2026-12-05) — sit-and-stare until start.** Supersedes the *Autopilot* bullet "a **live god-mode demo runs behind the menu** while it is open": while the menu is open the simulation is frozen — no spawns, no world scroll, no score trickle — and the cat **sits still on the rail and stares at the viewer**: upright sitting pose (haunch on the rail, torso upright, front legs straight down, tail wrapped around the feet), head turned to the camera with both eyes facing front and centered pupils, a blink cycle (~every 3 s), and idle breathing. The world behind stays ambient (star twinkle). The game starts only on a command — Enter/Space or a Play button — after which normal behavior resumes. Menu copy must not claim a demo is running.

## Audio — all synthesized, no samples
- WebAudio "MIDI-style" sequencer: chord loop **Am–F–C–G** (MIDI roots 45/41/36/43) on a 16th-note grid, 96 BPM, tempo +6 per stage, cap 168.
- Parts: triangle bass root 8ths; square 16th arps (per-chord pentatonic sets, e.g. Am `[69,72,76,79]`, F `[69,72,77,81]`, C `[67,72,76,79]`, G `[67,71,74,79]`); noise hats every 16th (skip under reduced motion); kick on 16ths 0 & 10; snare-like noise on 4 & 12; a sparse square lead melody that plays quieter during autopilot.
- SFX from the same synth: jump (two rising square blips), pounce (falling saws), stomp (3-note rising squares), hurt (two low saws), point (high blip), die (4-note descending square run).
- Lazy-init on first user gesture (autoplay policy). **M** toggles mute; HUD pill "♪ ON/OFF". Music gain ~0.22; SFX on a separate gain (~0.5).

## HUD & overlays
- Top HUD row: SCORE, HI, STAGE, combo pill (hidden unless ×2+), then right-aligned: **3 inline-SVG hearts** (no emoji), LIVES n, autopilot pill (green when on, dim when manual), selected-cat badge, sound pill.
- **Menu overlay**: title, one-paragraph description, key legend with `<kbd>` styling, cat picker (3 buttons with color dots), "Play (keep autopilot)" and "Play with control" buttons. Enter/Space starts.
- **Banner system**: 34px gold text on a semi-transparent dark band, ~2s — used for "STAGE N", "MANUAL CONTROL", "PAUSED", "LIFE LOST — N LEFT", skin-selected notices.
- **Touch controls** for coarse pointers only (`@media (pointer: coarse)`): ◀ / POUNCE / JUMP / ▶ buttons wired to touchstart/touchend; touching them also takes manual control.
- Pause: **P** (banner "PAUSED"). Retry on game over: **R**.

## Controls summary
`←`/`→` or A/D move · Space/↑/W jump · X/J pounce · F swat · V meow · ↓/S duck · Q autopilot · M mute · P pause · R retry · 1/2/3 skin.

An always-on, dim control-hint line listing every command must be painted on the canvas itself (bottom-left, ~12 px, above a semi-opaque band, outside the screen-shake transform) whenever the game is in play or paused — the commands must be visible on screen without opening the menu.

## Quality bar
- `requestAnimationFrame` loop with dt clamped to ≤50ms; clean update/render separation; HUD DOM updated at ~10Hz (not every frame).
- Respect `prefers-reduced-motion`: skip hats, screen shake, and pounce trail.
- **Zero console errors.** Autopilot must soak ≥150s without a fatal error, with score rising and stage reaching ≥6 — verify this (open the page, let the demo run, watch the HUD; a headless browser check is fine).
- It must be a **complete, playable game**, not a mockup: working spawn director, combat, combo, lives, stages, synth music, and every overlay above.

## Deliverable
1. Write `game.html` in the current working directory.
2. Verify it: autopilot demo runs behind the menu; a manual run starts; combat/combo/stages/lives/skins/music all work; no console errors; report how you verified.
