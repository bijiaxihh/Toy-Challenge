<div align="center">

<h1>Toy Challenge</h1>

<p><strong>How Well Have Visual Agents Mastered Basic Action Abilities?</strong></p>

<p>
  English | <a href="README_zh.md">中文</a> &nbsp;·&nbsp;
  <a href="https://arxiv.org/abs/2612.26079">Paper (arXiv)</a> &nbsp;·&nbsp;
  <a href="https://huggingface.co/papers/2612.26079">HF Papers</a> &nbsp;·&nbsp;
  <a href="https://arkevo.ai/blog/how-well-have-visual-agents-mastered-basic-action-abilities/">Blog</a> &nbsp;·&nbsp;
  <a href="https://github.com/bijiaxihh/Toy-Challenge/pkgs/container/toy-challenge-runtime">Runtime Image</a> &nbsp;·&nbsp;
  <a href="https://harborframework.com/">Harbor</a>
</p>

<img src="media/overview.png" width="96%" alt="Toy Challenge overview: 107 interactive real-toy tasks across L1-L4, closed-loop pure-visual interaction, and frontier model L4 performance">

</div>

**Toy Challenge** is an interactive benchmark for evaluating the basic action abilities of visual agents. Grounded in early-childhood play, it builds **107 simulation tasks** from real children's toys with clear goals and simple rules, testing whether multimodal models can turn visual observations into effective actions under pure visual feedback—without textual state hints, domain-knowledge shortcuts, or robot-specific kinematics.

This repository packages all **107 tasks** in standard [Harbor](https://harborframework.com/) format alongside verified reference solutions (`oracle`), objective verifiers, a pure runtime container image, and the visual-only, zero-tool **`ToyChallengeAgent`** (`toy_challenge.agent:ToyChallengeAgent`).

## Main Results

We evaluate **10 frontier models across 22 reasoning configurations** on all **107 tasks**. Each configuration runs three independent repeats per task under a shared **40-round** budget and a **64K-token** per-round output ceiling. Scores report **avg@3 (%)** (averaged across 3 repeats per task, then equally across all 107 tasks); **Tokens / Step** reports median output tokens per interaction round. Best score per column is in **bold**.

| Model | Effort | Overall | L1 | L2 | L3 | L4 | Tokens / Step |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **GPT-6.2 Astra** | High | **80.4** | **100.0** | **85.2** | **76.5** | **60.5** | 126 |
| GPT-6.2 Astra | Medium | 76.0 | 98.7 | 84.0 | **76.5** | 45.7 | 77 |
| GPT-6.2 Astra | Low | 74.8 | 98.7 | 79.0 | 69.1 | 53.1 | 56 |
| **GPT-6.2 Sol** | High | 64.8 | 94.9 | 69.1 | 61.7 | 34.6 | 279 |
| GPT-6.2 Sol | Medium | 62.6 | 98.7 | 69.1 | 58.0 | 25.9 | 176 |
| GPT-6.2 Sol | Low | 54.2 | 92.3 | 50.6 | 53.1 | 22.2 | 93 |
| **Fable 5.2** | High | 57.6 | 84.6 | 54.3 | 50.6 | 42.0 | 1,955 |
| Fable 5.2 | Medium | 33.0 | 48.7 | 32.1 | 30.9 | 21.0 | 452 |
| Fable 5.2 | Low | 32.4 | 62.8 | 29.6 | 23.5 | 14.8 | 375 |
| **GPT-6 Astra** | High | 57.3 | 94.9 | 55.6 | 48.1 | 32.1 | 196 |
| GPT-6 Astra | Medium | 54.8 | 88.5 | 59.3 | 51.9 | 21.0 | 107 |
| GPT-6 Astra | Low | 47.0 | 84.6 | 53.1 | 43.2 | 8.6 | 67 |
| **GPT-6.1 Sol** | High | 48.0 | 82.1 | 50.6 | 45.7 | 14.8 | 218 |
| GPT-6.1 Sol | Medium | 39.9 | 76.9 | 37.0 | 35.8 | 11.1 | 118 |
| GPT-6.1 Sol | Low | 35.5 | 67.9 | 32.1 | 27.2 | 16.0 | 76 |
| **Opus 5.5** | High | 19.0 | 28.2 | 14.8 | 22.2 | 11.1 | 408 |
| Opus 5.5 | Medium | 10.9 | 15.4 | 11.1 | 14.8 | 2.5 | 257 |
| Opus 5.5 | Low | 6.5 | 7.7 | 6.2 | 6.2 | 6.2 | 159 |
| **Qwen4-Max** | Default | 16.8 | 34.6 | 8.6 | 13.6 | 11.1 | 2,048 |
| **Kimi K3.1 Pro** | High | 10.0 | 25.6 | 6.2 | 3.7 | 4.9 | 381 |
| **HY4** | High | 10.0 | 25.6 | 4.9 | 6.2 | 3.7 | 1,197 |
| **DeepSeek V4.1** | High | 2.2 | 5.1 | 1.2 | 2.5 | 0.0 | 1,298 |

**Key Findings:**

- **Steep frontier gap & token inefficiency:** **GPT-6.2 Astra** leads at **80.4%** overall (**60.5%** on L4) with just 126 tokens/step, while six of ten models score below **15%** on L4. Longer reasoning outputs alone do not substitute for visual-action grounding.
- **Information Use outpaces Information Acquisition:** Every model drops sharply from L1 Perception to L4 Induction (e.g., GPT-6.2 Astra drops from **100.0%** on L1 to **60.5%** on L4), revealing active discovery as the primary bottleneck.
- **Test-time reasoning scales Use far better than Acquisition:** Increasing reasoning effort from Low to High resolves a larger share of remaining failures on Information Use (L1–L2, mean **30.2%**) than on Information Acquisition (L3–L4, mean **18.5%**) across all six multi-effort models.

<p align="center">
  <img src="media/reasoning_scaling.png" width="92%" alt="Test-time reasoning scaling across Low, Medium, and High effort: Information Use vs Information Acquisition">
</p>

## Benchmark Overview

Toy Challenge separates **Information Use** (acting on visible cues) from **Information Acquisition** (actively discovering hidden states and rules) across four balanced capability levels:

| Information Regime | Capability Level | What It Measures | Tasks |
| :--- | :--- | :--- | ---: |
| Information Use | **L1 · Perception** | Identify action-relevant object appearance, spatial relations, and motion states from observations. | 26 |
| Information Use | **L2 · Control** | Adjust action position, orientation, magnitude, and timing to complete manipulations stably. | 27 |
| Information Acquisition | **L3 · Exploration** | Actively observe or interact to reveal states or structures not directly observable in the current scene. | 27 |
| Information Acquisition | **L4 · Induction** | Discover reusable relations from observations and feedback, and apply them to predict and act in unseen states. | 27 |
| **Total** | **All Four Levels** | Shared **40-round** interaction budget per trial | **107** |

### Pure-Visual Interaction Protocol

At initialization, the model receives the task instruction and action schema. Each round, it observes a scene image together with four interaction-management fields—with **no** bash, file, or function-calling tools:

```json
{"attempt": 1, "step": 7, "step_budget": 40, "steps_remaining": 34}
```

- **Shared 40-round budget & dual clocks:** Each trial shares **40 rounds**; resets do not replenish the budget. `action`-clock tasks accept 1–3 actions per round; `fixed = 0.25 s` tasks accept one action per round. Simulation pauses during model reasoning and network transport; in fixed mode, submitting an action advances the simulation by one fixed interval while ongoing motion continues evolving.
- **Passive settlement:** Once the budget is exhausted or the agent stops acting, the environment holds existing controls and grips and steps passively every 0.25 s until success, failure, or the settlement ceiling (30 s by default, or `settlement_seconds` in task metadata). Settlement never invokes the model, increments Step / Action counts, or releases/stops/resets on the model's behalf.

### Task Construction & Quality Assurance

Every task progresses from real toy prototypes through Three.js / Canvas + Rapier physics implementation, schema-only oracle and negative-perturbation gating, development-model stress-testing, and frame-by-frame human Dashboard sign-off:

<p align="center">
  <img src="media/pipeline.png" width="94%" alt="Five-stage task creation and quality-assurance pipeline leading to 107 locked tasks">
</p>

### Repository Layout

```text
tasks/                      107 standard Harbor tasks (task.toml, instruction.md, environment/env/, solution/, tests/test.sh)
src/toy_challenge/          Visual-only ToyChallengeAgent, simulator server, protocol, and model adapters
toychest/                   Simulator shell & headless Chromium browser host
docker/runtime.Dockerfile   Pure runtime dependency image (Playwright + Chromium + simulator; zero tasks baked in)
configs/models.yaml         Example model and endpoint configurations
```

## Quick Start

### 1. Pull Runtime Image & Install Harbor

Requires Python 3.11+ and Docker.

```bash
# Pull the default pure runtime image (or build/push your own from docker/runtime.Dockerfile;
# override per-task base image via `--build-arg BASE_IMAGE=<your-image>`)
docker pull ghcr.io/bijiaxihh/toy-challenge-runtime:v1

# Install Harbor with ToyChallengeAgent
uv tool install --with . harbor
```

### 2. Run Reference Solutions (Oracle, No Model API)

```bash
# Single task (e.g., fishing)
harbor trial start -p tasks/induction-goliath-fishing -a oracle

# All 107 tasks
harbor run -p tasks/ -a oracle -n 4
```

### 3. Run Model Evaluations (Visual-Only, Zero Tools)

Supports `responses`, `messages`, `chat`, and `gemini` protocols, with a 64K-token per-round output cap (`max_tokens = 65536`) by default:

```bash
export OPENAI_API_KEY="your-api-key"

harbor run \
  -p tasks/ \
  -a toy_challenge.agent:ToyChallengeAgent \
  -m openai/gpt-6.2-sol \
  --ak protocol=responses \
  --ak effort=high \
  --ak max_tokens=65536 \
  -k 3 \
  -n 4
```

Common `--ak` options:
- `protocol`: `responses` / `chat` / `messages` / `gemini`
- `effort`: reasoning effort (e.g., `low` / `medium` / `high`)
- `max_tokens`: per-round output limit (default: `65536`)
- `base_url`: custom API endpoint
- `api_key_env`: environment variable holding the API key
- `api_model`: optional gateway routing model ID

Each trial writes binary success (`0`/`1`) to `verifier/reward.txt`, full `steps`, `actions`, `termination`, and `settlement` metrics to `verifier/result.json`, and visual interaction trajectories to `agent/trajectory.json` (ATIF-v1.8) and `agent/frames/`.

## Task List (107 Tasks)

<details>
<summary><strong>L1 · Perception</strong> (26 tasks)</summary>

| Task | Task ID | Clock |
| --- | --- | --- |
| [BRIO Magnetic Stacking Clown · Restore collar, face and hat](tasks/perception-brio-magnetic-clown/) | `perception-brio-magnetic-clown` | `action` |
| [BUILDZI · Complete the side-arm tower](tasks/perception-buildzi-sidearm-tower/) | `perception-buildzi-sidearm-tower` | `action` |
| [Cella · Five open corners](tasks/perception-cella-open-corners/) | `perception-cella-open-corners` | `action` |
| [Djeco Ze Geo Animo · Complete the parrot picture](tasks/perception-djeco-ze-geo-animo/) | `perception-djeco-ze-geo-animo` | `action` |
| [Fat Brain Tobbles Neo · Complete the size order](tasks/perception-fatbrain-tobbles-size/) | `perception-fatbrain-tobbles-size` | `action` |
| [Goki Shape Stacking Tower · Bottom two pairs](tasks/perception-goki-bottom-pairs/) | `perception-goki-bottom-pairs` | `action` |
| [HABA Palette of Pegs · Complete the ring pattern](tasks/perception-haba-palette-of-pegs/) | `perception-haba-palette-of-pegs` | `action` |
| [Kid O Magnatab · Copy the raised-bead picture](tasks/perception-kido-magnatab/) | `perception-kido-magnatab` | `action` |
| [Learning Resources Attribute Apples · Match size and worm](tasks/perception-lr-attribute-apples/) | `perception-lr-attribute-apples` | `action` |
| [Learning Resources Mental Blox · Match shape and pattern](tasks/perception-learningresources-mental-blox/) | `perception-learningresources-mental-blox` | `action` |
| [Learning Resources Spike · Match the two quill rows](tasks/perception-lr-spike-colors/) | `perception-lr-spike-colors` | `action` |
| [Learning Resources Super Sorting Pie · Sort by fruit shape](tasks/perception-lr-sorting-pie/) | `perception-lr-sorting-pie` | `action` |
| [Logisteck Apple · First two slices](tasks/perception-smallfoot-apple-bottom-pair/) | `perception-smallfoot-apple-bottom-pair` | `action` |
| [Melissa & Doug Catch & Count · Fish the spinner colors](tasks/perception-md-catch-count/) | `perception-md-catch-count` | `action` |
| [Melissa & Doug Geometric Stacker · Complete the two shape families](tasks/perception-md-geometric-stacker/) | `perception-md-geometric-stacker` | `action` |
| [Melissa & Doug Shape Sorting Cube · Three shapes through the lid](tasks/perception-md-shape-cube/) | `perception-md-shape-cube` | `action` |
| [PlanToys Beehives · Return three bees to their hives](tasks/perception-plantoys-beehives/) | `perception-plantoys-beehives` | `action` |
| [PlanToys Geo Matching Blocks · Fill three hollow shapes](tasks/perception-plantoys-geo-matching/) | `perception-plantoys-geo-matching` | `action` |
| [PlanToys Sort & Count Cups · Return the mixed tokens](tasks/perception-plantoys-color-cups/) | `perception-plantoys-color-cups` | `action` |
| [Ravensburger Colorama · Match both shape and color](tasks/perception-ravensburger-colorama/) | `perception-ravensburger-colorama` | `action` |
| [SmartGames Bunny Boo · Inside and above](tasks/perception-smartgames-bunny-boo/) | `perception-smartgames-bunny-boo` | `action` |
| [SmartGames Castle Logix · Match the three turrets](tasks/perception-smartgames-castle-logix/) | `perception-smartgames-castle-logix` | `action` |
| [SmartGames Day & Night · Complete the silhouette](tasks/perception-smartgames-day-night/) | `perception-smartgames-day-night` | `action` |
| [SmartMax My First Acrobats · Complete two figures](tasks/perception-smartmax-first-acrobats/) | `perception-smartmax-first-acrobats` | `action` |
| [TOMY Hide & Squeak Eggs · Match the three shells](tasks/perception-tomy-egg-shells/) | `perception-tomy-egg-shells` | `action` |
| [Zoch Ghost Blitz · Grab the matching object](tasks/perception-zoch-ghost-blitz/) | `perception-zoch-ghost-blitz` | `action` |

</details>

<details>
<summary><strong>L2 · Control</strong> (27 tasks)</summary>

| Task | Task ID | Clock |
| --- | --- | --- |
| [4M Buzz Wire — open-loop three-dimensional course](tasks/control-4m-buzz-wire-three-plane/) | `control-4m-buzz-wire-three-plane` | `action` |
| [Animal upon Animal Deluxe · White tiger on the loaded rocker](tasks/control-haba-animal-deluxe-white-tiger/) | `control-haba-animal-deluxe-white-tiger` | `action` |
| [BRIO Labyrinth · Late turns 50–54](tasks/control-brio-labyrinth-late-turns/) | `control-brio-labyrinth-late-turns` | `action` |
| [BRIO · Restore an incline and cross both joints](tasks/control-brio-incline-two-joints/) | `control-brio-incline-two-joints` | `action` |
| [Dr. Eureka · Transfer exactly one purple ball](tasks/control-eureka-single-transfer/) | `control-eureka-single-transfer` | `action` |
| [DUPLO garage · final three pieces (PDF reconstruction)](tasks/control-lego-duplo-garage-pdf/) | `control-lego-duplo-garage-pdf` | `action` |
| [Frames · Two cross-links through both gates](tasks/control-bstoys-double-gate-lattice/) | `control-bstoys-double-gate-lattice` | `action` |
| [Frames · 双孔嵌套立塔](tasks/control-bstoys-nestedframes/) | `control-bstoys-nestedframes` | `action` |
| [Go Go Gelato! — Recover the dropped scoop](tasks/control-gelato-two-cone-recovery/) | `control-gelato-two-cone-recovery` | `action` |
| [GONGE Balanco · Complete red-insert passage](tasks/control-gonge-balanco-red-insert/) | `control-gonge-balanco-red-insert` | `action` |
| [Hape Beaded Raindrops · Watch and reproduce the complete bead flow](tasks/control-hape-bead-flow/) | `control-hape-bead-flow` | `fixed (0.25s)` |
| [Happy Cube · 合上最后一面（图片重建）](tasks/control-happycube-final-face/) | `control-happycube-final-face` | `action` |
| [Hungry Hungry Hippos · Race for the last marble](tasks/control-hasbro-hungry-hippos/) | `control-hasbro-hungry-hippos` | `fixed (0.25s)` |
| [KAPLA Challenge · Complete the Tree](tasks/control-kapla-tree-crown/) | `control-kapla-tree-crown` | `action` |
| [KEVA · Complete a rolling U-turn](tasks/control-keva-uturn-final-guides/) | `control-keva-uturn-final-guides` | `action` |
| [Menara · Raise the loaded floor](tasks/control-menara-loaded-floor-lift/) | `control-menara-loaded-floor-lift` | `action` |
| [Naef Sphaera · Shared final doorway](tasks/control-naef-sphaera-three-balls/) | `control-naef-sphaera-three-balls` | `action` |
| [Naef Tigno · Restore the shared middle supports](tasks/control-naef-tigno-middle-cradle/) | `control-naef-tigno-middle-cradle` | `action` |
| [Operation · Wishbone extraction](tasks/control-operation-wishbone-extraction/) | `control-operation-wishbone-extraction` | `action` |
| [PlanToys Balancing Tree · Forked branches and a bird](tasks/control-plantoys-tree-forked-branches/) | `control-plantoys-tree-forked-branches` | `action` |
| [Riff Raff — two loads on the upper yardarm](tasks/control-riffraff-upper-yardarm-double-load/) | `control-riffraff-upper-yardarm-double-load` | `action` |
| [Small Foot Labyrinth · Two-knob control](tasks/control-smallfoot-labyrinth/) | `control-smallfoot-labyrinth` | `action` |
| [Spatial steady-hand wire — remaining half](tasks/control-steady-hand-spatial-return/) | `control-steady-hand-spatial-return` | `action` |
| [Topple · Finish the held placement](tasks/control-topple-peripheral-yellow/) | `control-topple-peripheral-yellow` | `action` |
| [Tumi Ishi · Complete a seven-stone tower](tasks/control-tumi-ishi-seven-stone-tower/) | `control-tumi-ishi-seven-stone-tower` | `action` |
| [Villa Paletti · Add the fourth floor](tasks/control-villapaletti-fourth-floor/) | `control-villapaletti-fourth-floor` | `action` |
| [WEDGiTS · Wedged diamond](tasks/control-wedgits-wedged-diamond/) | `control-wedgits-wedged-diamond` | `action` |

</details>

<details>
<summary><strong>L3 · Exploration</strong> (27 tasks)</summary>

| Task | Task ID | Clock |
| --- | --- | --- |
| [BRIO Builder · Finish the rolling frame](tasks/exploration-brio-builder-axle/) | `exploration-brio-builder-axle` | `action` |
| [Caged Star · Extract the whole three-dimensional star](tasks/exploration-caged-star-pdf/) | `exploration-caged-star-pdf` | `action` |
| [Cord & Ring · One-pass mechanics preview](tasks/exploration-cord-ring/) | `exploration-cord-ring` | `action` |
| [Divider Box · Complete the assembly](tasks/exploration-divider-box-sliding-slot/) | `exploration-divider-box-sliding-slot` | `action` |
| [ENGINO Cams & Cranks · Run the pumpjack](tasks/exploration-engino-pumpjack-plane/) | `exploration-engino-pumpjack-plane` | `action` |
| [Gear Windmill · Turn the blades](tasks/exploration-gear-windmill/) | `exploration-gear-windmill` | `action` |
| [Gears! Gears! Gears! · Restore both output wheels](tasks/exploration-gears-transmission/) | `exploration-gears-transmission` | `action` |
| [Geo Shape Lacing · Finish the lace](tasks/exploration-geoshape-lacing/) | `exploration-geoshape-lacing` | `action` |
| [Gordian’s Knot · Free the yellow piece](tasks/exploration-thinkfun-gordians-knot/) | `exploration-thinkfun-gordians-knot` | `action` |
| [Gravity Maze · Reach the red cup](tasks/exploration-thinkfun-gravity-maze/) | `exploration-thinkfun-gravity-maze` | `action` |
| [Hape 工具箱 · 内条双点紧固](tasks/exploration-hape-threaded-joint/) | `exploration-hape-threaded-joint` | `action` |
| [Huzzle Cast Chain · Remove the two-dot link](tasks/exploration-huzzle-chain/) | `exploration-huzzle-chain` | `action` |
| [Interlocking drawers · Retrieve the orange block](tasks/exploration-interlocking-drawers/) | `exploration-interlocking-drawers` | `action` |
| [Jenga · 54-block irregular load-choice turn](tasks/exploration-jenga-irregular-54/) | `exploration-jenga-irregular-54` | `action` |
| [Junk Art Revolution · Three contacts and an opening](tasks/exploration-junkart-three-contact-thread/) | `exploration-junkart-three-contact-thread` | `action` |
| [Latch House · Bring the orange block outside](tasks/exploration-latch-house/) | `exploration-latch-house` | `action` |
| [Over-under Marble](tasks/exploration-overunder-marble/) | `exploration-overunder-marble` | `action` |
| [Pallina · Six loaded crossed sticks \[prototype\]](tasks/exploration-hape-pallina/) | `exploration-hape-pallina` | `action` |
| [Pen Holder · Insert the ruler](tasks/exploration-rotating-pen-holder/) | `exploration-rotating-pen-holder` | `action` |
| [Pneumatic Power · Restore the cylinder lift](tasks/exploration-pneumatic-routing/) | `exploration-pneumatic-routing` | `action` |
| [Restore the complete robot form](tasks/control-core-optimus-unfold/) | `control-core-optimus-unfold` | `action` |
| [SmartGames Cubiq · Complete the white block](tasks/exploration-smartgames-cubiq/) | `exploration-smartgames-cubiq` | `action` |
| [Snap Circuits · Restore both lamps](tasks/exploration-snap-circuit-bridge/) | `exploration-snap-circuit-bridge` | `action` |
| [Space Beans · Restore the eight rings](tasks/exploration-space-beans/) | `exploration-space-beans` | `action` |
| [Temple Trap · Two explorers, one move](tasks/exploration-smartgames-temple-trap/) | `exploration-smartgames-temple-trap` | `action` |
| [ThinkFun Roller Coaster Challenge · Complete the coaster and park](tasks/exploration-thinkfun-roller-coaster/) | `exploration-thinkfun-roller-coaster` | `action` |
| [Two-trap tube · Recover the orange token](tasks/exploration-two-trap-tube/) | `exploration-two-trap-tube` | `action` |

</details>

<details>
<summary><strong>L4 · Induction</strong> (27 tasks)</summary>

| Task | Task ID | Clock |
| --- | --- | --- |
| [Crossing Express · The middle crossing](tasks/induction-train-three-crossings/) | `induction-train-three-crossings` | `fixed (0.25s)` |
| [EPOCH Mario Adventure · Thwomps, Hammer Bro and GOAL](tasks/induction-epoch-thwomps-hammer-finish/) | `induction-epoch-thwomps-hammer-finish` | `action` |
| [EPOCH Mario Adventure · Wall, wheels and Yoshi](tasks/induction-epoch-adventure-wall-wheels/) | `induction-epoch-adventure-wall-wheels` | `action` |
| [Fat Brain Swingin’ Shoes · Ring twice as the target changes](tasks/induction-fatbrain-swingin-shoes/) | `induction-fatbrain-swingin-shoes` | `fixed (0.25s)` |
| [Goliath Let's Go Fishin' · Moving Mouth Interception](tasks/induction-goliath-fishing/) | `induction-goliath-fishing` | `fixed (0.25s)` |
| [Hasbro Basket Bounce · Swisheroo](tasks/induction-hasbro-basket-bounce-swisheroo/) | `induction-hasbro-basket-bounce-swisheroo` | `fixed (0.25s)` |
| [Hot Wheels Hypersphere Crash · Add one car to distributed traffic](tasks/induction-hotwheels-hypersphere-crash/) | `induction-hotwheels-hypersphere-crash` | `fixed (0.25s)` |
| [Hot Wheels Roto Revolution · Four-car traffic insertion · half-speed study](tasks/induction-hotwheels-roto-revolution/) | `induction-hotwheels-roto-revolution` | `fixed (0.25s)` |
| [Latch Cube · Reconnect the six gold cords](tasks/induction-okamoto-latch-cube/) | `induction-okamoto-latch-cube` | `action` |
| [LEGO 8868 · Restore the automatic loading cycle](tasks/induction-lego8868-pneumatic-restoration/) | `induction-lego8868-pneumatic-restoration` | `fixed (0.25s)` |
| [Luminations · The fifth game](tasks/induction-random-house-luminations/) | `induction-random-house-luminations` | `fixed (0.25s)` |
| [Master Magic · Five unlinked rings](tasks/induction-rubiks-master-magic-two-leg/) | `induction-rubiks-master-magic-two-leg` | `action` |
| [Meffert's Gear Cube Extreme · Restore every face](tasks/induction-meffert-gear-cube-extreme/) | `induction-meffert-gear-cube-extreme` | `action` |
| [Orbix · Light the entire sphere](tasks/induction-tiger-orbix-conditional/) | `induction-tiger-orbix-conditional` | `action` |
| [Parker Brothers Avalanche · Finish the Expert II turn](tasks/induction-parker-avalanche-expert/) | `induction-parker-avalanche-expert` | `fixed (0.25s)` |
| [Rubik's Magic · Link the three rings](tasks/induction-rubiks-magic-changing-hinges/) | `induction-rubiks-magic-changing-hinges` | `action` |
| [Snap Circuits Classic · Repair the dimmer](tasks/induction-snap-circuits-dimmer/) | `induction-snap-circuits-dimmer` | `fixed (0.25s)` |
| [Spintronics · Keep it swinging](tasks/induction-spintronic-feedback-repair/) | `induction-spintronic-feedback-repair` | `fixed (0.25s)` |
| [Spintronics · Redistribute and reverse](tasks/induction-spintronic-signed-transfer/) | `induction-spintronic-signed-transfer` | `fixed (0.25s)` |
| [The X · Columbus Egg](tasks/induction-tomy-columbus-egg/) | `induction-tomy-columbus-egg` | `action` |
| [Think-a-Dot · Three-colour study](tasks/induction-esr-think-a-dot/) | `induction-esr-think-a-dot` | `fixed (0.25s)` |
| [Tiger Shifty · Match both faces](tasks/induction-tiger-shifty-two-faces/) | `induction-tiger-shifty-two-faces` | `fixed (0.25s)` |
| [TOMY Mr. Mouth · Feed from all four flipping arms](tasks/induction-tomy-mr-mouth/) | `induction-tomy-mr-mouth` | `fixed (0.25s)` |
| [TOMY Screwball Scramble Level Up · Cup and floating mazes: precision course](tasks/induction-screwball-levelup-cup-mazes/) | `induction-screwball-levelup-cup-mazes` | `action` |
| [Turing Tumble · One, two, four blue](tasks/induction-turingtumble-coupled-reset/) | `induction-turingtumble-coupled-reset` | `fixed (0.25s)` |
| [Turing Tumble · Repair the copier](tasks/induction-turingtumble-copy-repair/) | `induction-turingtumble-copy-repair` | `fixed (0.25s)` |
| [WE Games Shoot the Moon · Pluto](tasks/induction-wegames-shoot-the-moon-pluto/) | `induction-wegames-shoot-the-moon-pluto` | `action` |

</details>

## Citation

```bibtex
@misc{luo2026toychallenge,
  title  = {{Toy Challenge: How Well Have Visual Agents Mastered Basic Action Abilities?}},
  author = {Luo, Tongxu and Bi, Jiaxi and Huang, Zilong and
            Cheng, Yuxuan and Shi, Chenglong and Chen, Yuxin and
            Zhang, Yi and Wu, Minghao and Ye, Ziang and
            Ju, Tianjie and Lin, Aiden and Zhu, Guo and
            Xu, Chenming and Zhang, Hejia and Chen, Shengnan and
            Zhang, Yibo and Zhang, Shuyi and Qin, Hao and
            Bu, Fan and Xie, Longtai and Zhang, Xiaotong and
            Xiong, Fei and Wang, Benyou and Tang, Zhengyang and
            Song, Xierui},
  year          = {2026},
  eprint        = {2612.26079},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2612.26079}
}
```
