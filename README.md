# 第N种可能 · 湾畔律所

## 项目介绍

**第N种可能 · 湾畔律所**（Orbit 律所 Demo）是面向大学生的 AI 职业陪伴与沉浸式体验网页应用，以法学生为首个垂直场景。

传统职业测评往往停留在静态问卷，学生很难提前感受真实岗位的日常消耗与价值取舍。本项目通过 AI 伙伴「小饼（Orbi）」把职业探索做成可体验、可复盘的闭环：

- **先认识自己**：通过语音或文字开场对话与偏好小记，整理个人背景、兴趣与工作偏好。
- **再试玩工作**：进入 3D 湾畔街区与律所，亲历诉讼《那笔十万块》或非诉《今天，我是一名并购律师》两条完整业务线，阅读证据与合同材料、做出职业抉择并记录真实体感。
- **后复盘与行动**：生成四页个人来信与五力记录，支持保存本机并跨月回访更新；接入本机服务后，可继续使用实时语音、八维长期档案、公开岗位检索与 EigenFlux 交接。

核心设计原则（均已按实际功能落地）：

- **固定剧本，真实法律案例**：案件剧情、NPC 对话、模拟材料与结局规则均由团队预先编写并编译，AI 不在游戏内擅自改写案件事实。
- **观察不贴签**：四页来信与五力记录基于真实选择与自述，区分事实、偏好与待验证项，不做人格评分或职业淘汰结论。
- **隐私与数据可控**：默认双击离线运行、无需密钥；联网对话、游戏事件上报与长期记忆均需单独授权，支持随时查看、导出或清空。

**[双击 index.html 立即试玩](index.html)** · 桌面 Chrome / Edge。首页循环、3D 场景、剧本、工作纸、小饼指引和片尾短片均已内嵌；开启「减少动态」可省去移动和拆信动画。

## 功能说明

### 能力总览

| 模块 | 离线单文件（`index.html`） | 接入本机服务（`start.py`） |
| --- | --- | --- |
| 小饼形象与 3D 探索 | 八款小饼形象、家/街区/律所/栈桥 3D 漫游、时间尺跳转与撤销 | 完整支持 |
| 开场访谈与偏好小记 | 文字、本机录音（最长 90 秒）及十题偏好选择 | 增加 **MOSS Live 1.1** 全双工实时语音访谈与双端字幕 |
| 双线律所职业剧情 | 诉讼《那笔十万块》/ 非诉《今天，我是一名并购律师》、材料近读与摘录 | 完整支持，授权后同步结构化游戏事件 |
| 个人报告与跨月回访 | 四页来信、五力记录、7 类法学延伸路径参考、本机报告库与 TXT 导出 | 增加 **DeepSeek** 流式复盘与八维长期职业档案 |
| 求职与外部衔接 | 展示延伸方向与自主小实验建议 | 增加公开岗位合规检索（`job-intelligence-cn/`）与 **EigenFlux** 交接发布 |

### 小饼和你的工作日

1. **选小饼**：点「开始体验」，第一次会先出现 60% 黑色蒙版。拖动形象、按 ← → 或点两侧切换八个形象。确认后进入开场对话，录音、打字或跳过都可以。首页左上「小饼形象」可随时换；「直接进游戏」使用已选形象或原味小饼。
2. **去律所**：点手机拆 Offer，带上钥匙出门，到律所选诉讼《那笔十万块》或非诉《今天，我是一名并购律师》。两线各有八次选择，不混用旧剧本或旧进度。
3. **换时间和地点**：按 T 或点时钟打开时间尺，点时刻跳转，按 ↶ 撤销。08:50 可以重新选组。G 临时离座，2 去街道、3 回办公室，WASD 移动，拖动环视，再按 G 回现场。Home 回首页，「继续旅程」可接着玩。C 问小饼，F1 看提示。
4. **读信和回访**：下班后复盘，短片结束打开来信。在任一页点「和小饼聊聊 · 更新报告」，说说新经历，也能打字。先核对转写和建议，右侧可以改近况、建议和下一步。点「确认更新报告」才换版；退出不改旧报告。新版会保留当时的选择和体感，更新最近的发现、探索方向、下一步、寄语和 TXT。
5. **下个月接着聊**：第一次读信点「保存到本机，日后继续」并确认，或者在回访时勾选「同步保存到本机报告库」。下次用**同一浏览器和同一入口**打开，点首页「我的报告」即可，不需要重玩或加载三维场景。保存和清除报告独立于保存游戏。更换浏览器、移动入口、隐私窗口或清理网站数据可能丢失存档，需要长期留底可以下载 TXT。

在家也可点击「开场录音」。录音留在当前页面，每次最长 90 秒；本机已有中文识别包时附上可编辑转写。录音结束可回听、重录，未建档也能直接玩。实时通话与本机录音分开，不同时采集。开启「和小饼实时通话」时通过原有服务显示双方字幕。

**查原文。** 点「看桌面」或「现场记录」，选纸张或纸签近读；选中一段文字可摘进底稿。点「回到工作」继续写。点「工作记录」→「看原段」能回到当时的材料。导出的见习手记含本人选择、来源和便签；报告库不带原件或便签。

### 开场小记、长期档案与求职衔接

- **开场小记**：在家里或报到前，可以告诉小饼「我叫小南，是一名大三的计算机专业学生，想试试法律科技」。可用文字、语音或直接编辑小记，按最终转写和校对提取称呼、学习或工作、兴趣、是否有两年全职经历。点「核对小记」修正内容并确认；游戏里可从 **F1** 查看或清除。
- **偏好访谈**：十题偏好访谈可跳过。有访谈服务时按问题回答，小记接收听清的选择，可展开「核对偏好」补答或修改；也可选游戏内十道选择题。确认的小记仅保存在当前标签页，开始新一局时清除。报告在浏览器里生成，读取确认过的小记、亲自作出的选择、自评和已确认回访，不用停留时长判断能力。
- **实时语音**：运行本机服务后，「语音与服务」可调音色、语速和接话节奏。首屏「和小饼实时通话」在本机服务页面默认勾选，确认形象并开启对话后再请求麦克风。通话时选「边聊边探索」可保持通话，关麦或挂断请用通话栏。双击离线文件时默认关闭语音，主动勾选可连接已启动的 `127.0.0.1:8000`。
- **八维长期档案**：后端沿用 [backend/README.md](backend/README.md) 架构，配置 `DEEPSEEK_API_KEY` 后支持流式文字对话与 SQLite 持久化。「我的档案」维护八个维度（基础背景、职业兴趣、价值偏好、工作方式偏好、既往经历、现实限制、求职需求、当前职业困惑），支持单独授权、记忆管理、导出与清空。授权试玩记录后，仅发送选组、选择题序号、对照材料、交件和回顾事件，不发送底稿和摘录。
- **岗位检索与交接**：在见习手记中可选择「查找心仪岗位」（调用 `job-intelligence-cn/` 合规检索公开来源并生成 Markdown 报告）或「让 EigenFlux 继续找」，需启动本机服务使用。

### 两份剧本，两个工作节奏

- **诉讼《那笔十万块》**（[队友原稿](content/scripts/loan.md)，[GitHub 源版本](https://github.com/GinWU05/bayhack-orbi/commit/babd3b3ee29e570d9e670ad36404f514f5c4a878)）：从周明故意漏掉的语音开始，辨认借款与合伙的争议，核对旧手机与证据，走到调解和收工。按接案、立案、开庭、结案的日期推进，不是一天内判完。可查看「完整现场与对话」。三种结局取决于查到的证据和给周明的建议。按时下班不扣分。
- **非诉《今天，我是一名并购律师》**（[队友原稿](content/scripts/ma.md)，[GitHub 源版本](https://github.com/GinWU05/bayhack-orbi/commit/91c8e60fa9c144e7ed0376f0fc7579670c4dd2d6)）：09:00 和黄律师去机器人公司，访谈研发与财务，整理 124 份资料，起草风险、面对签约压力，19:30 与林律师视频谈判。每次决定后可以记录感受；小饼根据实际决定复盘，跳过的题不当作回答。
- **四页来信与延伸路径**：包含「本次发现」「三条路径」「五力记录」「给你的信」。左右键翻页，点选能力后上下键切换。延伸路径内置诉讼律师、非诉讼律师、法官与检察官、企业法务、法律科技、调解与公益服务、信息设计 7 类参考方向与 1 小时微实验；偏好至少有三项可用线索才展示五边图，冲突和缺失会明确标明，历史版本中的选择和体感不会被新建议覆盖。
- **回访设置**：本机报告库保存已确认的开场信息、选择、复盘和最近 24 次回访，最多 8 封，可在「已存本机 · 管理记忆」移除。不存录音、原件摘录或工作便签。未勾选时只在本次打开的报告或标签页中使用，不覆盖本机原版。服务端记忆按其单独授权管理。
- **语音与 AI 降级**：录音限 90 秒，可回听和改字。优先使用浏览器已有的本机中文转写；若无识别包，回访可先允许浏览器联网识别再录音，或回听补写。回访默认不发送对话。联网时复用现有 `returning` 会话，仅在已授权游戏记录时附带来信摘要；没有服务或连接失败时明确标记为本机建议，不假装已有模型回答。

| 挑一个小饼 | 上个月的约定 |
| --- | --- |
| ![八款小饼](qa/rotation/pair/looks.png) | ![回访](qa/rotation/pair/memory.png) |
| ![原机核对](qa/rotation/pair/L06.png) | ![机器人研发访谈](qa/rotation/pair/M01.png) |

**可选的操作。**F1 提示；Esc 收起近读或提示。桌边 1–5 打开五个标准材料槽，滚轮近读。街区 WASD 行走、Shift 加速、左拖环视、右键点可达空地。点击地图或 1–4 带路到家、街区、律所、栈桥。靠近桌边点提示或 E 入座。F 与本地道具互动。输入文字时不触发行走。

## 目录结构

```text
bayhack-orbi/
├── index.html                  # 单文件离线试玩入口（由 tools/standalone.py 构建）
├── cover.jpg                   # 项目封面（16:9，供平台自动读取）
├── start.py                    # 一键启动本机后端并打开浏览器的入口脚本
├── Dockerfile / .dockerignore  # 容器化部署配置
├── .env.example                # 脱敏环境变量示例（复制为 .env 使用）
├── LICENSE                     # GPL v3.0 开源许可证
├── PRODUCT_PLAN.md             # 早期产品规划方案文档（含远期愿景与概念设计）
├── src/                        # 前端源码（原生 JS + Three.js 场景、交互、桥梁事件与页面模板）
├── content/                    # 剧本原稿（scripts/）、职业路径素材与编译后的结构化数据
├── art/                        # 角色、图标、对话背景及开场/片尾视频资源
├── vendor/                     # 内置第三方库（three.min.js、GLTFExporter.js 及 MIT 许可）
├── backend/                    # FastAPI 后端（MOSS Live 语音桥接、DeepSeek 对话、岗位检索、EigenFlux、SQLite 存档）
├── socratic-career-midwife/    # 服务端加载的对话与复盘 Skill 提示词目录
├── job-intelligence-cn/        # 服务端加载的公开岗位检索 Skill（含来源注册表与合规采集脚本）
├── tools/                      # 剧本提取与单文件打包脚本（prepare_rotation.py、standalone.py）
├── docs/                       # 交接、内容与世界观文档
└── qa/                         # 验收手册、截图记录与自动化检查脚本
```

## 运行步骤

### 方式一：离线直接试玩

直接用桌面 Chrome 或 Edge 打开根目录的 [index.html](index.html)，无需安装后端依赖或配置密钥。

### 方式二：启动本机语音与后端服务

使用实时语音、八维长期档案、公开岗位检索与 EigenFlux 交接时，请在包含 `start.py` 的项目根目录打开终端（需 Python 3.11 或 3.12）：

1. 安装依赖：

```sh
python -m pip install -r backend/requirements.txt
```

2. 配置环境变量：复制根目录 [.env.example](.env.example) 为 `.env`（已有配置不要覆盖），填入 `MOSS_API_KEY`（或 `MOSS_API_KEYS`）和/或 `DEEPSEEK_API_KEY`，也可直接通过系统环境变量提供。不要把密钥放进前端页面或提交到 Git。

3. 启动服务：

```sh
python start.py
```

浏览器会自动打开 [本机游戏](http://127.0.0.1:8000/)。如果端口被占用，运行 `python start.py --port 8001`。终端保持开启，按 Ctrl+C 停止服务。也可以运行 `python start.py --no-browser` 后手动打开终端显示的网址。

### 方式三：Docker 容器启动（可选）

```sh
docker build -t bayhack-orbi .
docker run --rm -p 8000:8000 --env-file .env bayhack-orbi
```

## 运行与依赖

- **实际技术栈**：
  - 前端：原生 HTML/CSS/JavaScript + Three.js，通过 `tools/standalone.py` 打包为单文件 `index.html`（桌面 Chrome / Edge 直接打开即可运行）。
  - 后端：Python 3.11 或 3.12（`Dockerfile` 使用 `python:3.12-slim`）+ FastAPI + Uvicorn + SQLite（默认路径 `backend/data/orbi_agent.db`）。
- **Python 依赖**（见 [backend/requirements.txt](backend/requirements.txt)）：
  - `fastapi>=0.115.0`、`uvicorn[standard]>=0.34.0`：Web 服务与静态托管
  - `websockets>=14.0`：MOSS Live 实时语音 WebSocket 桥接
  - `python-dotenv>=1.0.0`：读取根目录 `.env` 配置
  - `httpx>=0.27.0`、`pydantic>=2.0.0`：外部 HTTP 请求与数据校验
- **可选外部服务**（均通过 `.env` 配置，脱敏示例见 [.env.example](.env.example)，不含真实密钥）：
  - **MOSS Live**（`MOSS_API_KEY` / `MOSS_API_KEYS`、`MOSS_REALTIME_URL`、`MOSS_MODEL`、`MOSS_VOICE_ID`）：全双工实时语音通话。未配置时可继续离线游玩并使用浏览器文字/本机录音。
  - **DeepSeek API**（`DEEPSEEK_API_KEY`、`DEEPSEEK_BASE_URL`、`DEEPSEEK_MODEL`）：流式文字对话、八维画像提取、长期记忆与报告复盘。
  - **岗位检索与 EigenFlux 交接**：通过后端 `/api/job-intel/*` 与 `/api/eigenflux/*` 路由按需提供。

## 来源与授权

- **本项目许可证**：根目录 [LICENSE](LICENSE) 采用 **GNU GPL v3.0**。
- **开源组件**：
  - `vendor/three.min.js`、`vendor/GLTFExporter.js`：Three.js（MIT License，见 [vendor/THREE-LICENSE.txt](vendor/THREE-LICENSE.txt)，与 GPL v3.0 兼容）。
  - 后端 Python 依赖见 [backend/requirements.txt](backend/requirements.txt)（FastAPI、Uvicorn、WebSockets、python-dotenv、HTTPX、Pydantic，均以各自上游开源协议分发）。
- **外部模型与服务**：运行时按用户自身密钥可选调用 MOSS Live（语音实时对话）、DeepSeek（文字对话与复盘）；无密钥时降级为本地交互。
- **数据、素材与 AI 工具**：
  - 案件剧本（`content/scripts/`）与界面美术资产由团队围绕本次赛事原创编写与整理。
  - `index.html` 内嵌视频资源的元数据标记包含 `MiniMax AI` 生成来源，请以实际使用条款与赛事合规要求为准。
  - 开发与文档整理过程中有使用 AI 辅助工具，代码、剧本与结果均经团队审阅并提交于 Git 历史中。

## 开发记录

- 仓库完整保留 Git 提交历史（自 `2026-12-18` 起持续开发，包含 `GinWU`、`W-Jerry1112`、`居君` 等团队成员的提交与合并记录，可通过 `git log` 查看完整记录）。
- **既有/第三方部分**：`vendor/` 下的 Three.js 构建文件与 `backend/requirements.txt` 中的开源依赖库。
- **赛事期间新增工作**：双线互动剧本与提取器（`content/`、`tools/prepare_rotation.py`）、单文件构建与 3D/2D 场景交互（`src/`、`art/`、`tools/standalone.py`）、MOSS Live 实时语音与 DeepSeek 后端（`backend/`、`start.py`、`Dockerfile`）、复盘技能目录（`socratic-career-midwife/`）以及公开岗位检索技能（`job-intelligence-cn/`）与 EigenFlux 交接流程。

## 继续开发

- 两份队友剧本副本在 `content/scripts/`，提取器只读取数据，不执行外来文本或演示页。`python -B -X utf8 tools/prepare_rotation.py --check` 检查原文摘要和编译物。换稿前核对来源、版本及选项结构，再更新提取器的 `PIN`，重新生成并按 [验收手册](qa/ACCEPTANCE.md) 复测。旧版本进度保留在旧键，不猜测题目映射。
- 角色、工作图标和对话背景在 `art/orbi/pair/`，原始 SVG 作为参考留存，不注入运行页。`art/orbi/cinema/standby.mp4` 是开场原片同尺寸、同帧数的静音快启副本，原片和片尾片均保留。解码期间先用同一片源的八帧小饼动作衔接，视频播放立刻撤下这层，首页不再同时渲染另一套三维场景。系统「减少动态」开启时会保留静态画面，可用右上角恢复。
- [结构化原文](content/rotation-scripts.js) 由 [提取器](tools/prepare_rotation.py) 生成。演出与人物对应 [rotation.js](content/rotation.js)，回音、条件、复盘在 [rotation-rules.js](content/rotation-rules.js)，材料节选和实物内容在 [rotation-props.js](content/rotation-props.js)。新案件需同步调整这三份数据与试走路径，不是任意 Markdown 自动导入。真实业务包须由业务方授权、脱敏、核验。
- 锚点与槽位沿用 `client/chat/contract/bank/report`，对照使用 contract 与 bank。入口源码是 src/index.template。在当前目录运行 python tools/standalone.py 生成 index.html。不要手改生成物。旧模型与截图只作留档。
- [bridge.js](src/bridge.js) 的 v1 事件名不变。到所选组时发一次 scene.enter（packId 为 ORBIT-L 或 ORBIT-M），另有 scene.focus / question / handoff / reflect / exit，载荷只用标识、位置、序号和数量。游戏事件不发送自由文字、音频或真实资料。小饼与 NPC 使用本地字幕、表情和环境音。队友的 [后端](backend/) 和 [技能](socratic-career-midwife/) 不由离线入口加载，真实语音、外部资料和报告服务待另行联调。
- [验收命令](qa/ACCEPTANCE.md) · [实机记录和恢复方法](qa/rotation/RESULTS.md) · [Three.js 许可](vendor/THREE-LICENSE.txt)。
