# Cat on a Fence — GLM-5.3-Flash vs qwen3.8-flash-next (spark)
Run: 2026-10-10 ~02:55-03:10 UTC · hosted: http://skynet (100.80.101.34 / 192.168.1.11):8095

## Endpoints used
- GLM-5.3-Flash — NVFP4 quant, vLLM on cyberdyne (192.168.1.13:8000), 368K ctx, via skynet llm-router (100.80.101.34:8081, no key needed on router).
- spark — model id `openai/qwen3.8-flash-next-spark` on https://api.zetan.cc/v1 (litellm on node, serves as `qwen3.8-flash-next`). Thinking model (reasoning_content field). Key: garage config.yaml model.api_key (local copy: .key, chmod 600 — delete when done).

## Prompts (Digital Spaceport — digitalspaceport.com/about/testing-local-llms/)
- Static (published set-1 verbatim): "create an svg of a cat walking on a fence. Make it excellent! You ONLY have 2K total tokens so do not spend much time thinking!!"
- Animated (his video wording, e.g. Bonsai 27B video): "create an animated svg of a cat walking on a fence. Make it excellent! ..."

## Results
| file | run | completion tok | reasoning tok | latency | anim | grade |
|---|---|---|---|---|---|---|
| glm53flash.svg/.png | static | 3,412 | — | 18.6s | none | 5/10 cat levitates over pickets |
| sparkqwen.svg/.png | static | 7,637 | 2,044 | 167.9s | CSS keyframes anyway | 7/10 BEST: paws on rail + contact shadow |
| glm53flash-anim.svg/.png | animated | 2,287 | — | 12.0s | SMIL 14 animate+8 aT | 6.5/10; obeyed 2K ★; cat clipped, no tail |
| sparkqwen-anim.svg/.png | animated | 10,490 | 7,165 | 251.2s | SMIL 14+13 | 6/10 floating post-caps, no hind legs |

Notes: first static pass capped max_tokens=2048 → both truncated mid-SVG (raw kept as sparkqwen.6k.raw.json etc). DSP's "2K" is a model instruction, not harness cap. Token budget obedience = standout GLM trait; spatial/visual quality = standout spark trait.

## Site
site/index.html = self-contained (SVGs inlined, animations play live, no JS fetch deps), served by python3 -m http.server 8095 on skynet (started ad-hoc via ssh nohup; NOT systemd-managed — dies on reboot).

## Repro
run.py in this dir re-issues both prompts (edit PROMPT/RUNS). render via .venv/bin/python cairosvg.

## Rerun 2026-10-11 — spark lane now DeepSeek-V4.1-Flash-TF (model swapped in for qwen3.8-flash-next)
Model id `openai/deepseek-v4.1-flash-tf-spark` on api.zetan.cc (TensorFold dual @ spark). Same prompts verbatim, streaming SSE harness (`run-ds41.py`), max_tokens 16K.

| file | run | completion tok | reasoning tok | latency | anim | grade |
|---|---|---|---|---|---|---|
| ds41.svg/.png | static | 4,276 | 9,116c (~4.3K tok) | 58.0s | none | 7.5/10 — BEST static: sunset backlight, paws reach rail, expressive tail; pointy no-paw legs, odd rear-leg bend |
| ds41-anim.svg + ds41-anim-f*.png | animated | 10,111 | 21,218c (~10.5K tok) | 129.6s | 6 CSS @keyframes: 4 legs ±17° (0.72s), tail sway ∓10°, head/body bob 1.2s, twinkle 2.6s, moon pulse 5s | 5.5/10 — charming head, real rails, no floating; legs too stubby for stride (≈1px lift vs 7px sweep), walks in place |

Notes: streaming path required (node nginx 504s non-streaming at 300s). Animated used CSS keyframes not SMIL — cairosvg can't freeze it; frames frozen in playwright chromium via negative animation-delay per selector (.leg/.tail/.head/.bodybob). Frozen-frame review (vision): all 4 legs + paws touch, no floating, but stride extremes barely read; walks in place (no translation/scroll). Token burn 2.1× (static) / 5× (anim) over the 2K ask. Comparison grid: ds41-grid.png. Freeze harness: shoot.js (playwright-core, /tmp/node_modules).

## Game shootout on DS41 (2026-10-11) — PROMPT.md verbatim, streaming SSE, 200K budget
`openai/deepseek-v4.1-flash-tf-spark`, native max thinking (no reasoning_effort knob). Harness: `run-ds41-game.py` + `soak-ds41.js` (shape-agnostic probe: DOM text + global introspection; validated against baseline game first).

| entry | tokens | wall | console errors | 150s autopilot soak | vision |
|---|---|---|---|---|---|
| baseline (hand-built) | — | — | 0 | 1,019 pts · stage 7 | — |
| GLM-5.3-Flash (Oct 10) | 97,373 | 605s | 0 | 2,400 pts · stage 6 | 7.5/10 |
| qwen3.8-flash-next (Oct 10) | ~100K | ~19min | **1 fatal** | **DNF — `ReferenceError: ai is not defined` at boot; game loop never runs** | 8/10 art (parallax, fireflies, serif title), 0 gameplay |
| **DS41 (this run)** | 86,000 | 984s | 0 | **2,256 pts · stage 7 · 8 kills** · lives exhausted → clean consistent GAME OVER | 7.5–8/10 (ginger tabby, in-canvas HUD; dup ⤓ hint) |

Notes: DS41 thought for 183,295 chars (~11.5 min) before emitting any HTML — 86K total tokens, finish=stop, no truncation. It's the only spark-lane entry that is complete AND playable; beat GLM on stage depth (7 vs 6), slightly behind on points (2,256 vs 2,400), 12% fewer tokens but 63% slower than GLM. Backfilled the missing qwen soak: spark-game.html renders ~90–95% but dies at boot (ai undefined) — beautiful broken game. Published in site/game-compare.html (RERUN 2026-10-11 section); entries at ds41-game.html and spark-game.html on :8095.

## Fleet state found en route
- llm-router alias `qwen3627b` (QuantTrio/Qwen3.6-27B-AWQ @ kreator:8000) is DOWN: jitsi-whisper-bridge container squatted host port 8000 at kreator's 10:46 reboot; the AWQ compose uses network_mode:host so its "8001:8000" port map is inert; AWQ weights were hf-cache-rm'd (Qwen3.6-27B bf16/fp8/nvfp4 still cached, ~18-55GB loads). Router health: 1/2 backends.

## Game shootout on qwen4-35b-a3b (2026-12-05) — new board-top
Endpoint: https://api.zetan.cc/v1 (agentgateway), model `qwen4-35b-a3b` → kreator-qwen4 lane (FP8 vLLM, RTX PRO 6000, :8671). PROMPT-recreate.md rev 2 verbatim, streaming SSE, native thinking on (delta.reasoning), 200K budget. Harness rebuilt after the Oct-11 originals went missing: `harness/run-game.py` (runner) + `harness/soak.js` (shape-agnostic probe, re-validated on the hand-built baseline first).

| metric | value |
|---|---|
| finish | stop, no truncation |
| wall | 227.6 s (~218 tok/s aggregate decode) |
| tokens | 53,099 total = 3,425 prompt + 49,674 completion (35,825 reasoning; 101,478 reasoning chars) |
| artifact | 33,166 B single file, `node --check` clean, ships a `window.__cof()` probe hook |
| 160 s autopilot soak | **9,465 pts · stage 9 · ×7 combo · 2 lives left** · 0 console + 0 page errors (mid-soak: 1,105 pts · stage 5 at 80 s) |
| manual path | Enter starts; gameplay keys take manual control; Q toggles autopilot; 2 → BLACK skin; P pause — zero errors |

Read: cheapest, fastest, and highest-scoring entry of the shootout — half of GLM's tokens, 2.7× GLM / 4.3× DS41 wall, 2× the previous board-top score (4,585), first try. Published at site/qwen4-game.html + qwen4-menu.png / qwen4-final.png.

### Dec-5 post-soak patch (user-reported swat whiffs + rev-3 menu request)
User report: "swat doesn't work." Repro: kill path fine (F-spam kills), but airborne presses were silent no-ops, the overlap check was one-shot at press instant, and the box missed birds' lane (spec: swat one-shots rodents/birds). Patch (labeled, in `qwen4-game.html`): `swatBuf` 0.15 s buffer firing on landing; `swatSweep()` re-checks every frame of the 0.22 s swing with per-enemy `hitCd` 0.25 s; second 54×48 box at y−100..−52 reaches birds across 361..424; whiff thwip deferred to swing end. Rev-3 menu behavior (spec addendum in PROMPT-recreate.md): sim frozen while menu open, cat sits upright and stares (front-facing eyes, ~3.4 s blink, idle breathing); menu copy no longer claims a demo.
Verification: `node --check` clean; menu frozen (score/enemies identical 1.5 s vs 7.5 s, screenshot); buffered jump+F fires on landing; F-spam 24 s → 285 pts (pre-patch 164); 160 s re-soak → 8,040 pts · stage 9 · 1 life · 0 console + 0 page errors. Raw one-shot preserved as `qwen4-game-oneshot.html`.

### Dec-5 patch round 2 (user reports: mice moonwalk, touchstart intervention, "most commands don't work")
- **Rodent gait:** rail rodents moved in screen space at their own `sp` (105–237 px/s) while the rail scrolls at `worldSpeed` (220→520) — relative to the fence they stood on they drifted backwards. Fix: `e.x -= (sp+ws)*dt` for on-rail rodents. Verified with fixed-clip captures: rodent ~600 px/s vs fence 220 px/s.
- **Touch command gap:** coarse-pointer UI had only ◀/POUNCE/JUMP/▶, so swat/meow/duck were unreachable on touch. Added SWAT/MEOW/DUCK buttons; media query now `(pointer:coarse),(any-pointer:coarse)` for touchscreen hybrids.
- **`[Intervention]` touchstart cancelable=false:** `preventDefault` now guarded by `e.cancelable`.
- **favicon 404:** inline SVG data-URI icon.
- **New harness `harness/commands.js`:** command matrix (menu start, move/jump/pounce/swat/meow/duck, Q/M/P, skins, retry, canvas takeover, synthetic + real touch buttons, page-error and intervention capture). 27/27 pass on the fixed build.
- **Re-soak after round 2: 3,390 pts · stage 9 · 1 life · 0 console + 0 page errors.** Rodents now close at fence-scroll + own speed, so the autopilot takes more hits than the pre-physics-fix 8,040 run; the spec's enemy-speed table and a scrolling rail are only consistent with fence-relative gait.
