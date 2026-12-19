# 《第N种可能》电脑端验收

## 单入口与后端

先 `python tools/verify.py` 核对原始下载，再安装 `backend/requirements.txt` 和 Python Playwright。使用本机 Chrome 或 Edge。
`python -B qa/launch.py chrome` 或 `python -B qa/launch.py msedge` 在临时副本中实际启动 Python 服务，使用本地模拟 WebSocket 与浏览器测试麦克风。验证缺密钥、关闭语音、权限拒绝、取消等待、接通、问候、音频上行、关麦和挂断。无需真实密钥；真实 MOSS 音色和网络质量需另测。
只有 `index.html` 用于发布；源模板 `src/index.template` 由 `tools/standalone.py` 打包，验收服务的 `/source-preview` 只用于拆分源脚本的时序测试。

## 待机首页专项

在项目目录用 PowerShell 运行。当前 V01 已提供，V02–V05 未提供；正式剧情空槽不得探测。首屏使用真实影片，不以视频代替游戏内的三维场景。

```powershell
$env:ORBI_TITLE_QA='1'
python -B tools/cinema.py --no-inspect
python -B tools/standalone.py
python -B qa/title.py chrome
python -B qa/title.py msedge
python -B qa/title.py source
python -B qa/startup.py welcome
python -B qa/loading.py
python -B qa/replay.py
python -B qa/film_test.py fallback
python -B qa/shift.py tryTitleDay --entry index.html
python -B qa/offer.py tryTitleOffer --standalone --first person
python -B qa/interruptions.py tryTitleInterruptions
```

- 有 FFmpeg 时可选 `python -B qa/film_test.py fixtures` 创建隔离测试图卡，再用 `python -B qa/film_test.py short backup` 检查坏片与中断。素材不会写进游戏目录的正式槽位。
- Chrome 断网实测两次自然回环，确认复用视频、时间从片尾回到开头、待机不绘制隐藏街区、暂停与恢复同帧、开始后释放 URL、回首页可继续、手机接受邀请后能报到。Edge 检查系统减少动态、键盘进入与自由探索。窗口以电脑显示器和桌面窗口为准。指标与实拍图见 [本轮记录](title/RESULTS.md)。
- 复测会产生新的截图和本机测量；请在独立副本运行。运行前可在 Git Bash 中执行 `sha256sum -c SHA256SUMS` 校验原始发布文件。

## 入口与复现

运行时不需要 Node、Python、账号或服务器。在启用 WebGL 的电脑上双击根目录的 **index.html**。语音联调改用 python start.py。断网检查浏览器控制台、资源请求与导出文件。若现场用本机服务，只在项目目录运行 `python -m http.server 5173 --bind 127.0.0.1`，浏览器访问 http://127.0.0.1:5173/index.html 。

修改后从项目根目录执行以下命令。推荐 Node 22+ 和 Python 3.10+，实机脚本另需 Python Playwright 和本机 Chrome。只有合成解码测试和可选录制需要 FFmpeg/ffprobe；首页播放与 42 秒程序版不需要。单文件只能从源码重建。更新默认包前须确认资料可以公开；演示和回归统一用虚构 LD-01。

```sh
node qa/check.cjs
node qa/port.cjs
node qa/notebook.cjs
node qa/persistence.cjs
node qa/rig.cjs
node tools/orbi.cjs
python tools/cinema.py --no-inspect
python tools/standalone.py
python qa/stage.py play
python qa/world.py 1440 src
python qa/route.py 1440 1280 1920
python qa/regress.py
python qa/motion.py
python qa/solids.py
python qa/models.py
```

以下针对每个电脑窗口执行，将宽度和高度分别替换为 **1280 × 720、1440 × 900、1920 × 1080**。性能检查单独运行，不要并行截屏、编码或切后台。大多数脚本使用 file 离线模式，qa/perf.py 使用只监听 127.0.0.1 的本地服务测源码版；发现外部请求或页面错误则失败。

```sh
python qa/world.py 1440
python qa/stroll.py 1440
python qa/gestures.py 1440
python qa/navigation.py 1440
python qa/walkperf.py audit 1440
python qa/perf.py audit chrome 1440 900
```

## 批量验收与复测

项目的 `qa/suite.py` 按顺序运行测试，每条保留命令、UTC 时间、退出状态、stdout、stderr、耗时及 Windows 上对应时段的整机 CPU 忙碌比例（GetSystemTimes，不代表游戏进程占用）到 `qa/metrics/runs/<标签>.jsonl`。同一标签会追加，不会删除上次的失败。`core` 为上面的 7 个实机脚本，`desktop` 和 `performance` 各覆盖三个窗口。旧图和报告是对照资料，矩阵自动把同名新图重定向至 `.qa-local/audit/qa`，新指标至 `qa/metrics/audit`。出错先看发生在哪一步，而不是重置项目。

```sh
python -B -u qa/suite.py recheck gallery journey package core desktop
python -B -u qa/suite.py timing artperf playback performance --timing-name final
```

- `gallery` 从 index.html 生成 26 个无界面机位和绘制量分布，从 index.html 采集序章。原始美术参考图与私有对照册不在仓库内。
- 异常路径：`python qa/interruptions.py verified` 覆盖长按确认、刚接受 Offer 就聊天、取消并回看、修改未交期间对照上一稿与 TXT；`python qa/continuity.py verified` 在日程页、半程、抵达后检查续玩与唯一报到。栈桥收步转向后刷新比对 x/z/yaw/pitch；在仅拖动视角、不放开鼠标时检查存档，另查松键滑停与转身后立刻刷新。用 `python qa/window_fit.py verified` 检查 8 组电脑窗口的 80 个界面状态、主要控件中心、双件对照操作区、聊天遮挡及三维手机屏幕边界。`python qa/targets.py verified` 用真实指针逐个从案头 5 件物品移过桌面空隙，点击浮签（3 种窗口）。`python qa/edges.py verified` 测双击开始、Esc 单层返回、补件顺序、拒绝写入存储和两种 TXT 的内容。
- `journey` 包含真实点选、先听与先看、首日交办到回家、1024×810 窄窗口、续玩、五次完整进出、无加载层首屏与提前操作、本地服务模拟。单独复查：`python qa/offer.py internship --standalone --first person`、`python qa/shift.py day --entry index.html`、`python qa/journey_test.py session doors`。`qa/arrival.py` 还在 960×640 至 1920×1080 实测欢迎文字与箭头的鼠标命中。`python qa/desktop_scale.py scaling` 按 125%、150%、200% 像素比以及 2560×1080 超宽电脑窗口采样，检查机身避让图层、绘制缓冲上限、缩放前后的射线命中。这是浏览器桌面参数仿真，非多台电脑的测试。
- `package` 先用 `node qa/persistence.cjs` 模拟存档写入失败、恢复、撤回、另一页停止保存和 v1 兼容，再用 `qa/startup.py ready --driver` 定位首屏、长任务与 WebGL 首次编译（带诊断，不用来报 FPS），再用 `qa/record.py --clock-only` 验证模拟时钟下也会等到第一帧而非假设固定时延。接着运行 `qa/arrival.py checked --entry index.html`、`qa/replay.py`。独立复建文件必须逐字节等于交付的 index.html；在空文件夹离线打开，测试五轮入场/跳过、不重复接管、上下文丢失与恢复。恢复前后比较房檐投影内外各一块真实画布像素，不单看“渲染恢复”事件。若设备未提供 WEBGL_lose_context，请将恢复一项记为未测，使用 `--skip-restore` 另测正常回看。另有同帧可见性检查和两条原演示操作序列（仅输入，不录制）。
- `python qa/visibility.py bundle` 在 3 种桌面尺寸、46 个机位/尺寸组合里，对同一帧分别绘制裁剪、全部树叶与栈桥索引、恢复裁剪三次。比较 GPU 读回的颜色：任意像素 RGB 分量相差超过 2/255 就失败；同时检查临时索引不带进阴影或导出通道。
- `playback` 先执行 `fallback`，用真实时钟在 index.html 完整跑约 42 秒，仅剧情缺片。然后 `decoder` 只做本机解码回归；没有 FFmpeg 时可用 `fallback` 代替 `playback` 单测无片。`qa/opening.py` 可手动指定剧情秒数，不拿暂停截图当帧率。`decoder` 对应 `python qa/film_test.py fixtures short backup charts`，需要 FFmpeg、ffprobe；只在忽略目录里制作视频测试图卡，不是故事镜头。未提供正式片时不要改空清单或把图卡放进 art。
- `artperf` 分别运行 `qa/artcheck.py native --performance 2`、`qa/artcheck.py bundle --entry index.html --performance 2`。采用与本轮基准一致的 1080p、DPR 1、键盘 1 → 3 → 4 → 2，两轮不截屏。分别记录浏览器 rAF、主场景渲染间隔、CPU 提交、调用、三角形和纹理数。`qa/budget.py` 统计单一机位，计入实例数量与索引裁剪。`qa/cost.py` 和 `qa/warm.py` 仅用于定位成本。
- 若浏览器不是 chrome 通道或电脑没有硬件加速，另存结果并单列设备。检查任务完成、实际次数和长帧，不能仅看退出码。单文件与源码版的展示图、QA 脚本与证据文件不依赖后端。

## 首局人工复查

| 检查 | 操作与预期 |
|---|---|
| 开场 | 首屏不出现加载动画。`qa/loading.py` 在本机临时阻断 Three.js，先静音、开关减少动态，依次选择自由探索、选择岗位、开始体验，再放行并检查只执行最后一个入口、只接管一次。首页有「开始体验」「选择岗位」「自由探索」，有有效进度时再显示「继续旅程」。验证鼠标与键盘启动、空格暂停、拖动时间轴、切换窗口、Esc 跳过和减少动态。落地只有一个 Orbi，欢迎句没说完就可以走，首次移动收起提示。 |
| 个人助手 | 在街道、会谈桌、编辑框旁和本地附件中呼出 Orbi。按 C 或点按钮开关；在文本框里输入 WASD、数字和 C 不触发游戏键。清空个人信息不清除工作底稿。 |
| 连续空间 | WASD、Shift、左键拖动和方向键移动视角；亲自从街道进出两扇滑门，在各个房间内侧转身看门，走上栈桥。贴墙、迎面碰桌、绕椅不能穿过去。收起对话和离桌后仍在原位置。 |
| 导航 | 数字 1–4、小地图和右键地面带路。点击天空、拖动地图、拖动视角后松开不误触；接手移动或取消路线不触发到达事件。多次改道只完成最后一段。 |
| 动画 | F 分别看海鸥、窗帘、台灯和船铃。Orbi 挥手途中跳跃，再快速换装、注视、安静和唤醒。观察弧线、落地、收步与服饰摆动，不出现轮廓闪换。打开“减少动态”再试。 |
| 家中收件 | 左侧住宅按 E，在窗前点发亮的手机或按 E 打开录用邮件。点实物看安排、Esc 放回。四个职业预览不能接受。先听和先看分别回复，自动走去右侧律所；中途可接手。不自动拨号。 |
| 首日交办 | 08:50 见交办、空椅；14:10 才有来访者；17:30 复核后重查原句不会再有当事人。自由探索可直接走到会谈桌按 E。 |
| 可选电话 | 仅手动开启。无外接服务 1.8 秒后展示本地字幕。用 v1 事件模拟接管、错会话、迟到、重复、未知包和取消路线；真正入座才通知一次 scene.enter。 |
| 五件实物 | 鼠标拾取、1–5 切换、双件对照、翻页、Esc 分层返回。连续快速开关、拖出再拖回不误取，检查桌面和镜头边缘，归位后无悬浮、遮挡或错位。 |
| 摘录和底稿 | 拖选部分文字、跨段选、直接拖到摘录区，替换、撤销、追问、补件、留言。起身散步后折返核对笔记。交件缺项须提示。追溯原句、改稿重交、比较、下班复盘与下载 TXT，核对字符范围及版本。 |
| 回家 | 18:00 复盘后可向 Orbi 反馈，不自动评分。核对两处挂钟、街区光照和手机时间。点手记看最近已交版本与待补项，合上可回看早上的邮件；重载不得重复发入座或交件事件。 |
| 换包 | 在家中载入 content/template.json，实物文字和正文均更新。取消、无效结构、越界 quote 不更改现有内容。长文可定位，HTML 仅显示为文本。刷新恢复示例。 |
| 附件 | 仅使用自制测试 PNG、JPEG、PDF；可关闭返回，PDF 只测容器与返回，不保证每种浏览器解码。错误类型拒绝，内容不充作证据原文。 |
| 模型 | qa/check.cjs 检查静态模型锚点；qa/models.py 从运行中的 index.html 导出副本至 .qa-local/export-check/，检查原点、内嵌图和节点，不改 art/ 原件。 |

## 采集口径

- qa/shots/ 下保存浏览器实机图。逐张检查桌面三种尺寸，尤其验证提示、对话、原句、会谈人物与桌上物品没有相互遮挡。
- qa/metrics/ 记录设备、rAF 间隔、渲染开始间隔、明显长帧、动作指令到下一次绘制延迟和浏览器提供的堆估计。冷启动、首次带路、重复带路、直行和连续打断分别报告；软件渲染与硬件加速不能混报。目标 60 FPS，不以平均值替代长帧检查。
- qa/motion.py 核对镜头/桌面净距，qa/solids.py 核对实物包围体及快速打断；不等于逐三角形穷举所有姿态。qa/navigation.py 另测随机路径穿墙。
- 可选旧流程演示（不属于本次交片）：`python qa/record.py` 与 `python qa/record.py walk`。按 30 个采样/秒推进浏览器时钟，逐帧采集真实游戏输入并编码，不能当作实时帧率报告。这些录制文件不参与游戏运行。
- 不连接真实语音或外部 Agent，不代替岗位分析、法律审核和真实材料验收。演示与验证只覆盖本地规则、字幕、虚构样例及外部接口的模拟事件。
