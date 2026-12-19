# 《第N种可能》单入口与后端验收

运行目标：电脑端 Chrome / Edge。游戏和后端的安装方式见 [README](../README.md)。以下是开发验收，不是玩家启动步骤。

## 小饼、Offer 和片尾来信

工作目录为含 `index.html` 的工程目录，使用桌面 Chrome、Edge、Node 和 Python Playwright。测试输出进 `.qa-local/`，语音测试使用隔离服务和模拟麦克风。

```powershell
node qa/letters.cjs
python -B -X utf8 qa/letter_play.py --name morning --size 1440x900
python -B -X utf8 qa/letter_play.py --name laptop --channel msedge --size 1093x600 --scale 1.25 --skip --still
python -B -X utf8 qa/letter_controls.py --name controls
python -B -X utf8 qa/launch.py msedge
python -B -X utf8 qa/agent_journey.py chrome
```

- **手机与小饼**：冷启动后验证提示音的三层音色都在 Web Audio running 时排入播放，点手机拆信。气泡和箭头可关，点小饼或按 C 仍可问。铅笔标记背后有白话批注；带教示范在文书题只补空项或标出参考，保留玩家已有选择和交稿权。
- **时间线**：T 切换非诉精华、非诉完整版、诉讼，按时刻跳转，支持一次撤销。精华路线按 09:50、12:00、13:30、15:00、19:30、21:00 顺序推进。已提交但尚未点「继续」的答案在向后跳时保留；切换调解和开庭分支时只保留兼容的前段记录。存档从实交记录与缺口重演，L11 分流前提仅用于同事交接。跳过的题没有个人答案。
- **开场**：实时转写只处理玩家的最终稿和同轮修订。访谈服务提供十题时，按题意、题号和转写轮次整理，模糊的答案交给玩家核对；普通语音服务可由界面主动逐题读出。服务端记忆授权与本局确认小记分开。关闭标签页、清除或开新一局会清理本局小记。服务端的旧档案按原有授权逻辑管理。
- **计算**：`content/internship.js` 的十题分成五对，每组 A/B/C 取 −2/0/+2，相加后乘二。五档边界 −5、−2、2、5。精华路线 M04、07、08、10、16、20 的观察方向与开场对齐；M20-E 记录下班选择，节奏缺证据时留作追问。参考版用同维有效节点均值乘四与开场比较；至少两次一致反向且无冲突才提「另一面」。首次有效停留超过 8 秒可成为追问。来信引用具体事件、自评及实际修订，诉讼只按对应剧情描述；三种方向附带日常工作、代价与两周练习。见 `content/pathways.js` 和 `src/letter-report.js`。
- **影片与报告**：待机片 V01 独立循环；进入结尾才解码 `art/orbi/cinema/finale.mp4`。实际 ended 事件触发开信。另测暂停、静音、跳过、重播、播放受阻重试、刷新、读信提问后保留滚动位置、导出 TXT 和重开清理。
- **接口**：沿用 v1 事件、材料槽和完整路线的场景 ID。旧存档默认完整版，新增 compact / gaps / court / checkin / post 等字段按需读取。无需迁移命令。

## 新下载与可复现性

```sh
python -B tools/verify.py
python -B tools/standalone.py
python -B tools/verify.py
node qa/check.cjs
node qa/port.cjs
node qa/rotation.cjs
```

第一条指令先检查下载，重建后第二次核对同一份 SHA-256 清单。根目录只有 index.html。角色、手机、场地、剧本文字和待机视频不依赖网络。规则检查覆盖 39 个场景、诉讼分支和并购选择。

## 实机操作

另安装 Python Playwright 和对应桌面浏览器。

```sh
python -B qa/entry_smoke.py chrome
python -B qa/entry_smoke.py msedge
python -B qa/launch.py chrome
python -B qa/launch.py msedge
python -B qa/agent_journey.py chrome
python -B qa/rotation_interaction.py --name restored
python -B qa/both_tracks.py
python -B qa/rotation_play.py --name desk --paths E3 M --extra
python -B qa/rotation_play.py --name allRoutes --paths E1 E2 E3 E4 E5 E6 M M+
```

- `entry_smoke.py` 只复制 index.html 到空目录，断网进入两个组，检查首页视频、对话框、手机、报到、首页和续玩。其中一轮模拟只接受默认图形参数的显卡。
- `agent_journey.py` 在隔离目录用真实 Python 后端和临时 SQLite，覆盖选组、授权、双线记录、刷新续玩、前后引导、档案和导出，不使用云端密钥。
- `launch.py` 在独立目录实际启动 `start.py`，浏览器用测试音频设备，MOSS 上游为本机 WebSocket 模拟端。检查首页步行和大巴镜头、循环、开场对话、档案、拒绝授权不传记录、缺密钥、关闭语音、权限拒绝、取消授权、开场问候、上行音频、下行播放回执、关麦和挂断。不会使用本机真实密钥或真实麦克风。
- `rotation_play.py` 验证点击与材料操作、业务分支、手记下载；`both_tracks.py` 用两条默认路径走到下班复盘。截图、临时数据库和导出留在本机，不是运行依赖。
- 实网另测：在根目录配置自己的 MOSS 密钥，运行 `python start.py`。确认点击开始前无录音；允许麦克风后出现接听状态，小饼主动问候；说话、关麦、挂断，确认设备停止采集。没有密钥或拒绝权限时可继续两条剧情。
- 早期原型的首页、旧案例、序章量测和专用回归脚本保留作历史对照，不是这两条轮岗路线的验收指令。
