# 第N种可能 · 湾畔律所

一句话介绍：
我们是一款 Ai 职业成长探索类游戏，先收集用户独特的上下文，用 ai 生成每个人独特的剧情类游戏，沉浸式带领用户体验职场，并完成职业测评，ai 分析生成职业画像，agent 带着用户的职业倾向和职业画像到公开市场对接招聘 agent，并推荐岗位，从而完成职业探索到职位推荐的闭环。

## 项目介绍

**第N种可能 · 湾畔律所**（Orbit 律所 Demo）是面向大学生的 AI 职业陪伴与沉浸式体验网页应用，以法学生为首个垂直场景。

传统职业测评往往停留在静态问卷，学生很难提前感受真实岗位的日常消耗与价值取舍。本项目通过 AI 伙伴「小饼（Orbi）」把职业探索做成可体验、可复盘的闭环：

- **先认识自己**：通过语音或文字开场对话与偏好小记，整理个人背景、兴趣与工作偏好。
- **再试玩工作**：进入 3D 湾畔街区与律所，亲历诉讼《那笔十万块》或非诉《今天，我是一名并购律师》两条完整业务线，阅读证据与合同材料、做出职业抉择并记录真实体感。
- **后复盘与行动**：生成四页个人来信与五力记录，沉淀八维长期职业档案，支持跨月回访更新、公开岗位检索与 EigenFlux 交接。

产品特点：

- **固定剧本，真实法律案例**：案件剧情、NPC 对话、模拟材料与结局规则均由团队预先编写，还原一线律所的真实任务与决策现场。
- **基于真实行为的职业复盘**：四页来信与五力记录紧扣玩家在案件中的选择与体感，把事实、偏好与下一步探索建议讲清楚。
- **全栈一体，授权自主**：由 Python 后端提供实时语音、流式对话、岗位检索与 SQLite 存档，语音采集、游戏记录与长期记忆均按需授权，随时可查、可导出、可清空。

在项目根目录创建 `.env` 并运行 `python start.py` 启动后端服务后，用桌面 Chrome / Edge 访问 `http://127.0.0.1:8000/` 体验完整功能（详见[运行步骤](#运行步骤)）；开启「减少动态」可省去移动和拆信动画。

## 产品解决的问题

1. **自我认知不足**：学生对自己的兴趣、能力、职业价值观及理想工作环境缺乏系统认识。
2. **职业信息不对称**：学生往往只了解职业名称，缺乏对具体岗位、日常劳动、成长路径和行业生态的了解。
3. **职业试错成本高**：实习和正式就业需要投入真实时间与机会成本，难以同时体验多个职业方向。
4. **就业指导缺乏个性化**：通用职业测评和招聘平台难以将个人背景、实际体验与专业求职知识有效结合。
5. **就业过程缺乏持续陪伴**：学生需要的不只是一次推荐，还需要在探索、准备和行动过程中获得及时反馈与支持。

## 核心产品流程

```mermaid
flowchart TD
    A[Orbi 小饼语音访谈] --> B[个人上下文与初步职业画像]
    B --> C[职业路径推荐]
    C --> D[用户自主选择职业游戏]
    D --> E[固定剧情与职业任务体验]
    E --> F[游戏行为记录与体验复盘]
    F --> G[更新职业画像与动物形象]
    K[专业就业指导知识库] --> C
    K --> G
    K --> H[个性化职业建议与求职导航]
    G --> H
    H --> I[持续职业陪伴与行动反馈]
    I --> B
```

## 功能说明

### 核心模块

| 模块 | 主要能力 |
| --- | --- |
| 小饼形象与 3D 探索 | 八款小饼形象、家/街区/律所/栈桥 3D 漫游、时间尺跳转与撤销、开场与片尾短片 |
| 语音与文字开场访谈 | **MOSS Live 1.1** 全双工实时语音访谈与双端字幕，同时支持文字、本机录音（最长 90 秒）及十题偏好访谈 |
| 双线律所职业剧情 | 诉讼《那笔十万块》/ 非诉《今天，我是一名并购律师》、桌面材料近读与摘录、授权同步结构化游戏事件 |
| 个人报告与长期档案 | 四页来信、五力记录、7 类法学延伸路径、**DeepSeek** 流式复盘与八维长期职业档案，支持跨月回访与 TXT 导出 |
| 求职与外部衔接 | 公开岗位合规检索（`job-intelligence-cn/`，生成 Markdown 报告）与 **EigenFlux** 交接发布 |

### 界面预览

| 首页入口 | 开场问答与建档 |
| --- | --- |
| ![首页入口](docs/screenshots/01-home.png) | ![开场问答与建档](docs/screenshots/02-onboarding.png) |
| **查收律所 Offer** | **沉浸式律所剧情** |
| ![查收律所 Offer](docs/screenshots/03-offer.png) | ![沉浸式律所剧情](docs/screenshots/04-gameplay.png) |
| **求职情报检索** | **EigenFlux 机会交接** |
| ![求职情报检索](docs/screenshots/05-job-intel.jpg) | ![EigenFlux 机会交接](docs/screenshots/06-eigenflux.jpg) |

## 理论依据与评估逻辑

Orbit 借鉴职业心理学、职业发展与游戏化评估相关理论，指导访谈、职业体验及反馈设计。

| 理论或方法 | 产品应用 |
| --- | --- |
| Holland 职业兴趣理论（RIASEC） | 探索职业兴趣及工作环境偏好 |
| 社会认知职业理论（SCCT） | 区分兴趣、自我效能感、结果预期与现实障碍 |
| 职业建构理论（Career Construction Theory） | 通过个人经历和故事理解职业身份 |
| 自我决定理论（SDT） | 探索自主性、胜任感、关系感和内在动机 |
| 人与环境匹配理论（P-E Fit） | 比较个人需求与职业工作环境 |
| 人生设计与奥德赛计划（Life Design / Odyssey Plans） | 将不同职业路径视为可探索、可试验的人生原型 |
| 游戏化隐性评估（Stealth Assessment） | 将行为证据的记录融入具体职业任务，并向用户说明用途 |

项目沿用团队编剧规则中的十项职业观察维度：

| 编号 | 观察维度 |
| --- | --- |
| A1 | 团队协作 |
| A2 | 情绪控制（仅描述本次行为及自述，不作心理诊断） |
| B1 | 勤勉程度与复核习惯 |
| B2 | 身心调节 |
| C1 | 事实核查 |
| C2 | 文本与细节 |
| C3 | 不确定性与责任 |
| D1 | 商务博弈 |
| D2 | 专业分歧与坚持意见 |
| D3 | 法庭对抗（仅限诉讼对照等适用场景） |

### 评估原则

1. 分别记录职业偏好、专业任务表现、再做意愿和消耗感，不将其混为人格或能力总分。
2. 区分已确认事实、初步推断、冲突证据与未知信息。
3. 单次行为仅形成线索；拟归纳反复出现的倾向，应具备至少两次独立观察及相符的自述或自主再选择等支持。
4. 未经历的任务标记为未观察，不扣分；缺失自评不得视为中间分。
5. 重要建议附有可追溯的对话、游戏行为或任务成果依据，允许用户纠正解释。
6. 不输出未经验证的职业适合度百分比、录用概率、人格排名或心理诊断。

上述理论为产品设计提供参考，Orbit 自行设计的访谈问题、动物形象、游戏任务及判读规则尚未经过标准化信度和效度验证，仅用于个人职业探索，不用于招聘筛选。

### 参考资料

- [O*NET Interest Profiler](https://www.onetcenter.org/IP.html)
- [Social Cognitive Career Theory — Lent, Brown & Hackett (1994)](https://doi.org/10.1006/jvbe.1994.1027)
- [Self-Determination Theory](https://selfdeterminationtheory.org/)
- [Stanford Life Design Lab](https://lifedesignlab.stanford.edu/)
- [Stealth Assessment — MIT Press](https://mitpress.mit.edu/9780262518819/stealth-assessment/)

## AI Agent 与系统架构

当前仓库以 **Orbi（小饼）** 作为统一交互入口，采用「原生单文件 Web 前端 + FastAPI 单体后端 + 服务端 Skill 资产 + SQLite 持久化」的轻量架构，通过共享用户上下文串联语音访谈、双线剧情、长期档案与求职衔接，未引入复杂多 Agent 编排框架。

```mermaid
flowchart LR
    U["用户浏览器"] <--> W["Web 前端（index.html / src，Three.js + 原生 JS）"]
    W <-->|"WebSocket /ws/moss-live"| S["FastAPI 后端（backend/server.py）"]
    W <-->|"REST & SSE（/api/agent、/api/job-intel、/api/eigenflux）"| S
    W --- G["前端固定剧本与报告引擎（content/scripts）"]
    S <-->|"实时语音桥接"| M["MOSS Live 1.1 API"]
    S <-->|"agent_core + llm_client"| D["DeepSeek API"]
    S --- SK["服务端 Skill 与提示词（socratic-career-midwife / backend/prompts）"]
    S <-->|"子进程调用"| JI["公开岗位检索脚本（job-intelligence-cn/scripts/job_intel.py）"]
    S -.->|"可选 CLI 发布"| EF["EigenFlux CLI"]
    S <--> DB[("SQLite（backend/data/orbi_agent.db）+ 岗位检索产物")]
```

### 核心模块与实际实现

| 模块 | 对应源码 / 目录 | 实际职责 |
| --- | --- | --- |
| Web 前端与固定剧本引擎 | `src/`、`content/`、`tools/standalone.py`、`index.html` | 基于原生 HTML/CSS/JS 与 Three.js 构建 3D 湾畔街区、律所场景、八款小饼形象、双线固定剧本（诉讼/非诉）、四页来信与本机报告库（最多保存 8 封报告与 24 次回访）；由后端静态托管 |
| 实时语音桥接 | `backend/server.py`（`/ws/moss-live`）、`backend/skill_loader.py`、`backend/prompts/01_第一阶段_问卷/` | 代理前端麦克风与音频流至 MOSS Live 1.1，支持多组 `MOSS_API_KEYS` 限流轮换；服务端加载访谈题库与 `socratic-career-midwife` 提示词并下发双端字幕 |
| Orbi 对话与记忆引擎 | `backend/agent_core.py`、`backend/agent_routes.py`、`backend/llm_client.py`、`socratic-career-midwife/` | 负责情绪识别与心理危机安全护栏、流式文字对话（DeepSeek）、主动开场与游戏复盘，以及异步抽取八维职业画像（区分 `confirmed` / `inferred` / `conflict` / `rejected`）和长期记忆 |
| 双层数据持久化与授权 | `backend/store.py`（SQLite WAL 模式）与浏览器本机存储 | 服务端 `orbi_agent.db` 维护 `users`、`messages`、`profile_items`、`memories`、`game_runs` 五张表，记忆、画像抽取与游戏事件同步均需单独开关授权；支持前端查看、修改、导出与清空 |
| 公开岗位合规检索 | `backend/job_intel_routes.py`、`job-intelligence-cn/` | 接收用户自然语言求职提示词后，通过子进程串行执行 `parse-prompt → sources → probe → collect → render → audit`，实时复查 `robots.txt` 与原文页面，过滤敏感联系方式，生成 `jobs.jsonl` 与 `job_intelligence.md` 存档于 `backend/data/job_intel/` |
| EigenFlux 交接与发布 | `backend/eigenflux_routes.py` | 校验并脱敏用户确认后的 Agent 描述与广播草稿，支持复制交接指令，本机已安装并登录 `eigenflux` CLI 时可直接发布 |

### 后端核心接口

| 接口前缀 / 路径 | 用途 |
| --- | --- |
| `GET /`、`GET /api/health`、`GET /api/config` | 前端页面静态托管、服务健康检查与运行时能力探测 |
| `WS /ws/moss-live` | MOSS Live 1.1 全双工实时语音与双端字幕通道 |
| `/api/agent/*` | 档案引导（`bootstrap`）、授权管理（`consent`）、主动对话（`proactive`）、流式聊天（`chat`）、八维画像与记忆增删改抽（`profile` / `memories`）、游戏事件上报（`game-events`）及数据清空 |
| `/api/job-intel/*` | 检索状态查询（`status`）、触发公开岗位检索（`search`）、读取单次结果与下载 Markdown 报告（`runs/{run_id}`） |
| `/api/eigenflux/*` | 检查本机 `eigenflux` CLI 状态（`status`）与提交广播发布（`publish`） |

## 目录结构

```text
bayhack-orbi/
├── index.html                  # 编译后的前端入口页（由 tools/standalone.py 构建，由后端静态托管）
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

本项目需先在根目录创建 `.env` 并启动后端服务，以启用前端托管、MOSS Live 实时语音、DeepSeek 流式对话与八维档案、公开岗位检索及 EigenFlux 交接。以下所有命令均在项目根目录执行（需 Python 3.11 或 3.12；macOS / Linux 如默认使用 `python3`，将命令中的 `python` 替换为 `python3` 即可）。

### 方式一：本机启动（推荐）

1. **创建 `.env` 配置文件**（已有 `.env` 时不要覆盖）：

```sh
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

打开根目录 `.env` 填入实际密钥（完整字段说明见 [.env.example](.env.example)，`.env` 已被 `.gitignore` 忽略，请勿提交真实密钥）：

- `MOSS_API_KEY`（或逗号分隔的多组 `MOSS_API_KEYS`，遇限流自动切换）：启用 MOSS Live 1.1 实时语音通话。
- `DEEPSEEK_API_KEY`（默认使用 `DEEPSEEK_BASE_URL=https://api.deepseek.com`、`DEEPSEEK_MODEL=deepseek-flash`）：启用流式文字对话、八维画像提取、长期记忆与复盘。
- 其余配置（`ORBI_DB_PATH`、`SKILL_DIR`、`JOB_INTEL_SKILL_DIR`、`MOSS_PROMPT_DIR`、`PORT` 等）均已提供默认值，一般无需修改；数据库文件 `backend/data/orbi_agent.db` 会在首次启动时自动创建。

2. **安装后端依赖**：

```sh
python -m pip install -r backend/requirements.txt
```

3. **启动服务并打开页面**：

```sh
python start.py
```

服务默认监听 `127.0.0.1:8000` 并自动在默认浏览器打开 `http://127.0.0.1:8000/`（建议使用桌面 Chrome / Edge，健康检查地址为 `http://127.0.0.1:8000/api/health`）。常用参数：

- 端口被占用：`python start.py --port 8001`（也可用 `.env` 中的 `PORT` 指定）
- 仅启动服务、不自动打开浏览器：`python start.py --no-browser`
- 停止服务：在终端按 `Ctrl+C`

### 方式二：Docker 容器启动（可选）

请先完成上面第 1 步在根目录创建并填写 `.env`，再构建并运行镜像（容器内监听 `0.0.0.0:8000`）：

```sh
docker build -t bayhack-orbi .
docker run --rm -p 8000:8000 --env-file .env bayhack-orbi
```

启动后在桌面浏览器访问 `http://127.0.0.1:8000/`。如需容器重启后保留 SQLite 数据，可追加挂载 `-v "$(pwd)/backend/data:/app/backend/data"`。

> 注：未启动后端时直接用浏览器打开 `index.html` 仅可预览静态前端剧情，实时语音、流式对话、八维长期档案、公开岗位检索与 EigenFlux 交接均依赖后端服务。

## 运行与依赖

- **实际技术栈**：
  - 前端：原生 HTML/CSS/JavaScript + Three.js，通过 `tools/standalone.py` 构建为 `index.html`，由 FastAPI 后端静态托管，推荐使用桌面 Chrome / Edge 访问。
  - 后端：Python 3.11 或 3.12（`Dockerfile` 使用 `python:3.12-slim`）+ FastAPI + Uvicorn + SQLite（默认路径 `backend/data/orbi_agent.db`）。
- **Python 依赖**（见 [backend/requirements.txt](backend/requirements.txt)）：
  - `fastapi>=0.115.0`、`uvicorn[standard]>=0.34.0`：Web 服务与静态托管
  - `websockets>=14.0`：MOSS Live 实时语音 WebSocket 桥接
  - `python-dotenv>=1.0.0`：读取根目录 `.env` 配置
  - `httpx>=0.27.0`、`pydantic>=2.0.0`：外部 HTTP 请求与数据校验
  - `job-intelligence-cn/scripts/job_intel.py` 仅使用 Python 标准库，无需额外安装依赖。
- **外部服务与工具配置**（密钥通过 `.env` 配置，脱敏示例见 [.env.example](.env.example)）：
  - **MOSS Live**（`MOSS_API_KEY` / `MOSS_API_KEYS`、`MOSS_REALTIME_URL`、`MOSS_MODEL`、`MOSS_VOICE_ID`）：全双工实时语音通话。未配置时可降级为文字对话或浏览器本机录音。
  - **DeepSeek API**（`DEEPSEEK_API_KEY`、`DEEPSEEK_BASE_URL`、`DEEPSEEK_MODEL`）：流式文字对话、八维画像提取、长期记忆与报告复盘。
  - **公开岗位检索**：通过后端 `/api/job-intel/*` 调用 `job-intelligence-cn/` 合规采集公开招聘页面并生成 Markdown 报告。
  - **EigenFlux 交接**：通过后端 `/api/eigenflux/*` 提供；若要在界面内一键直接发布，本机需已安装并登录 `eigenflux` CLI（未安装时仍可复制生成的 Agent 描述与指令手动交接）。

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

## 产品愿景

Orbit 希望将职业选择从一次静态测评，转变为持续的认识、体验、反思与行动过程。

让每一个大学生在真正进入职场之前，有机会体验不同职业的真实工作内容；在面对职业选择时，不仅知道有哪些岗位，还能理解自己愿意做什么、需要学习什么，以及如何找到机会。

**Orbit 不替你决定人生，而是陪你发现人生的更多可能。**
