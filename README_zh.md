<div align="center">

<h1>Toy Challenge</h1>

<p><strong>视觉智能体究竟掌握了多少基础动作能力？</strong></p>

<p>
  <a href="README.md">English</a> | 中文 &nbsp;·&nbsp;
  <a href="https://arxiv.org/abs/2612.26079">论文 (arXiv)</a> &nbsp;·&nbsp;
  <a href="https://huggingface.co/papers/2612.26079">HF Papers</a> &nbsp;·&nbsp;
  <a href="https://arkevo.ai/blog/how-well-have-visual-agents-mastered-basic-action-abilities/">官方博客</a> &nbsp;·&nbsp;
  <a href="https://github.com/bijiaxihh/Toy-Challenge/pkgs/container/toy-challenge-runtime">运行镜像</a> &nbsp;·&nbsp;
  <a href="https://harborframework.com/">Harbor</a>
</p>

<img src="media/overview.png" width="96%" alt="Toy Challenge 概览：L1-L4 107 道真实玩具交互任务、闭环纯视觉交互与前沿模型 L4 表现">

</div>

**Toy Challenge** 是一个评测多模态模型基础动作能力的玩具交互基准。受婴幼儿玩具操作启发，它以真实玩具为原型构建了 **107 道**目标明确、规则简单的仿真任务，在纯视觉反馈（无文字状态、无奖励提示）下考察模型能否将视觉判断转化为有效动作，尽量剥离领域知识与特定机器人构型的影响。

本仓库以标准 [Harbor](https://harborframework.com/) 格式提供全部 **107 道任务**、参考解（`oracle`）、客观裁判、纯依赖运行镜像，以及配套的纯视觉无工具代理 **`ToyChallengeAgent`**（`toy_challenge.agent:ToyChallengeAgent`）。

## 评测结果

我们在全部 **107 道任务**上评测了 **10 个前沿模型、22 组思考强度配置**。每组配置每题独立运行 3 次，每局共享 **40 轮**预算，单轮输出上限 **64K tokens**。下表报告 **avg@3 成功率（%）**（先对每题 3 次结果取均值，再按 107 题等权平均）及单步中位输出长度（**Tokens / Step**），每列最高分以**粗体**标出。

| 模型 | 思考强度 | Overall | L1 | L2 | L3 | L4 | Tokens / Step |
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

**主要发现：**

- **多数前沿模型仍面临明显断层，且更长推理不等于更强动作能力**：**GPT-6.2 Astra** 以每步仅 126 tokens 取得 **80.4%** 总分（L4 **60.5%**），而 10 个模型中有 6 个在 L4 上低于 **15%**；单纯拉长输出无法替代有效的视觉动作落地。
- **“使用信息”显著强于“获取信息”**：全部 10 个模型从 L1 基础感知到 L4 规律归纳均出现大幅回落（即使是最强的 GPT-6.2 Astra 也从 L1 **100.0%** 降至 L4 **60.5%**），主动发现信息成为核心瓶颈。
- **提高思考强度对“使用信息”的收益远大于“获取信息”**：在全部 6 个支持多档思考强度的模型中，从 Low 升至 High 在 L1–L2（使用信息，平均降低 **30.2%** 失败率）上消除的失败比例均显著高于 L3–L4（获取信息，平均 **18.5%**）。

<p align="center">
  <img src="media/reasoning_scaling.png" width="92%" alt="多档思考强度下的性能扩展：信息使用（L1-L2）与信息获取（L3-L4）的失败率下降对比">
</p>

## 基准概览

Toy Challenge 将基础动作能力划分为**信息使用（Information Use）**与**信息获取（Information Acquisition）**两大阶段、四个均衡的能力层级：

| 信息范式 | 主能力层级 | 测量内容 | 题数 |
| :--- | :--- | :--- | ---: |
| 信息使用 | **L1 · Perception · 基础感知** | 从观察中识别与操作相关的物体外观、空间关系和运动状态。 | 26 |
| 信息使用 | **L2 · Control · 身体控制** | 调节动作的位置、姿态、强度和时序，完成操作并保持稳定。 | 27 |
| 信息获取 | **L3 · Exploration · 主动探索** | 主动观察或操作，揭示当前场景中不可直接观察的状态或结构。 | 27 |
| 信息获取 | **L4 · Induction · 规律归纳** | 从观察和反馈中发现可复用的关系，用于预测和操作尚未直接尝试过的状态。 | 27 |
| **合计** | **全部四级能力** | 每局共享 **40 轮**交互预算 | **107** |

### 纯视觉交互协议

模型在初始化时获得任务说明和动作格式；每轮仅观测一张场景图及四个交互管理字段（不提供任何 bash、文件读写或函数调用工具）：

```json
{"attempt": 1, "step": 7, "step_budget": 40, "steps_remaining": 34}
```

- **共享 40 轮预算与双时钟机制**：每局共享 **40 轮**，重置不补充预算。`action` 时钟题目每轮可提交 1–3 个动作；`fixed = 0.25 s` 题目每轮提交一个动作。模型思考与网络传输期间仿真暂停；fixed 模式提交后推进一个固定间隔，进行中的动作和环境继续演化。
- **被动结算**：预算耗尽或代理结束操作后，环境保持原控制与抓持，每 0.25 秒被动推进，直到环境成功、失败或达到结算上限（默认 30 秒；较长过程在任务元数据 `settlement_seconds` 中声明）。结算不调用模型、不增加 Step / Action，也不替模型松手、停止或重置。

### 任务构建与质量审计

每道任务均从真实玩具原型出发，经由 Three.js / Canvas + Rapier 物理实现、严格限域的参考解与负例门禁、开发阶段模型压力测试，以及逐帧人工 Dashboard 复核后锁定发布：

<p align="center">
  <img src="media/pipeline.png" width="94%" alt="五阶段任务构建与质量审计流水线：最终锁定 107 道任务">
</p>

### 仓库结构

```text
tasks/                      107 道标准 Harbor 任务（task.toml、instruction.md、environment/env/、solution/、tests/test.sh）
src/toy_challenge/          纯视觉无工具 ToyChallengeAgent、仿真服务端、协议与模型适配层
toychest/                   仿真外壳与无头 Chromium 浏览器宿主
docker/runtime.Dockerfile   纯依赖运行镜像定义（Playwright + Chromium + 仿真引擎，不含题目）
configs/models.yaml         模型与接口配置示例
```

## 快速开始

### 1. 拉取运行镜像与安装 Harbor

需要 Python 3.11+ 与 Docker。

```bash
# 拉取默认纯依赖运行镜像（不含题目；也可从 docker/runtime.Dockerfile 自建镜像，
# 并通过 `--build-arg BASE_IMAGE=<your-image>` 或 adapter 的 `--runtime-image` 替换为自己的镜像地址）
docker pull ghcr.io/bijiaxihh/toy-challenge-runtime:v1

# 安装 Harbor 与 ToyChallengeAgent
uv tool install --with . harbor
```

### 2. 运行参考解（Oracle，无需模型 API）

```bash
# 运行单题参考解（如钓鱼题）
harbor trial start -p tasks/induction-goliath-fishing -a oracle

# 运行全部 107 题参考解
harbor run -p tasks/ -a oracle -n 4
```

### 3. 运行模型评测（纯视觉、无工具）

支持 `responses`、`messages`、`chat` 和 `gemini` 四种模型协议，单轮输出上限默认 64K（`max_tokens = 65536`）：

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

常用 `--ak` 参数：
- `protocol`：`responses` / `chat` / `messages` / `gemini`
- `effort`：思考强度（如 `low` / `medium` / `high`）
- `max_tokens`：单轮输出上限（默认 `65536`）
- `base_url`：自定义接口地址
- `api_key_env`：读取 API Key 的环境变量名
- `api_model`：可选中转站路由模型名

每局评测在 `verifier/reward.txt` 写入客观 `0 / 1` 得分，在 `verifier/result.json` 保存完整的 `steps`、`actions`、`termination` 与 `settlement` 明细，并在 `agent/trajectory.json`（ATIF-v1.8）与 `agent/frames/` 保存完整视觉交互轨迹。

## 任务列表（107 题）

<details>
<summary><strong>L1 · Perception · 基础感知</strong>（26 题）</summary>

| 题目 | 任务 ID | 时钟 |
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
<summary><strong>L2 · Control · 身体控制</strong>（27 题）</summary>

| 题目 | 任务 ID | 时钟 |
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
<summary><strong>L3 · Exploration · 主动探索</strong>（27 题）</summary>

| 题目 | 任务 ID | 时钟 |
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
<summary><strong>L4 · Induction · 规律归纳</strong>（27 题）</summary>

| 题目 | 任务 ID | 时钟 |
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

## 引用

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
