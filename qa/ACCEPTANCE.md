# 《第N种可能》当前电脑端验收

**入口**：[离线单文件](../PLAY.html) · [主工程入口](../index.html) · [实测与截图](rotation/RESULTS.md)。在电脑端 Chrome / Edge 上测试。游戏不依赖 Python、Node 或联网服务；以下命令是开发回归用的，工作目录为 `bayhack-orbi`，用安装过 Playwright 的 Python 3 和支持 ES2022 的 Node。使用隔离浏览器配置、虚构记录和本机测试服务，不借用个人麦克风、账号、数据库或密钥。

## 版本与题面

| 入口 | 原稿与来源 | 验收条件 |
| --- | --- | --- |
| 诉讼 | [那笔十万块](../content/scripts/loan.md) · [jvjun](https://github.com/GinWU05/bayhack-orbi/tree/cc615f101ca59bbab673051cd87ffd89ccdc3771/docs/jvjun) · Git blob `c7af925fb523ff8dec56888549285cf6006d57c8` | L01–L08，26 项。按剧情日期推进。L01 影响第 5 幕，L05 影响证据，L06 影响对方态度，L05 与 L07 决定结局；L08 选 E 不扣分。四道自评、想再试和最耗神的幕次与补充感受均可跳过。 |
| 非诉 | [今天，我是一名并购律师](../content/scripts/ma.md) · [rainbow](https://github.com/GinWU05/bayhack-orbi/tree/91c8e60fa9c144e7ed0376f0fc7579670c4dd2d6/docs) · Git blob `4b24bb652becbaa2ed2d34a60af8821e2d19dac4` | 09:00 在车上了解任务，09:50 开始研发访谈，至 19:30 视频谈判。M01–M08，24 项；每题的压力、消耗、投入、掌控、再做意愿可独立填写。五项能力对应原稿标签，不给总分或单一人格。 |

原文按 SHA-256 锁定，作为数据处理。更新剧本须同时复核 `tools/prepare_rotation.py`、`content/rotation*.js`、场景、随身材料和题目断言。不要执行外来的 HTML。旧场景包的题号和存档不参与新一局。报告库与游戏进度分开，均按剧本版本隔离；更换剧本前应先导出重要来信。

## 重建与单步测试

```powershell
python -B -X utf8 tools/prepare_rotation.py --check
node qa/rotation.cjs
node qa/letters.cjs
python -B -X utf8 tools/standalone.py
python -B -X utf8 qa/rotation_verify.py --full
python -B -X utf8 tools/verify.py
```

- 题面、顺序、结局和材料槽位：枚举诉讼 3⁷ × 5 = 10,935 条、并购 3⁸ = 6,561 条。选择条件、旧进度拒读、跳读留空、跨线回看、报告与 TXT 分别测试；枚举数不等于人工试玩次数。
- `--full` 另做独立目录重建，逐字节比对两个交付入口，核验剧本、内嵌视频与 WebP、JS 语法、原有 v1 事件、模型、底稿和持久化。运行浏览器文件、HTTP、窗口和缩放矩阵；检查越界、遮盖、焦点、射线拾取、近读摘录、时钟与撤销、断存储、WebGL 上下文丢失和恢复。测试记录写入 `.qa-local/rotation/rotation_*/`。
- 发行包核对使用 `SHA256SUMS`，它记录交付时主工程文件的实际字节；刻意修改源文件或重新编码换行后应先核对差异，不要用自动更新清单掩盖失败。

## 端到端验收

```powershell
python -B -X utf8 qa/pair_play.py checkL --track L --report --movie --shots
python -B -X utf8 qa/pair_play.py checkM --track M --report --shots --entry index.html
python -B -X utf8 qa/pair_play.py edgeL --channel msedge --size 1093x600 --track L --report --reduced
python -B -X utf8 qa/pair_reopen.py chromeRestart
python -B -X utf8 qa/pair_reopen.py edgeRestart --entry index.html --channel msedge
python -B -X utf8 qa/pair_surface.py portraits
python -B -X utf8 qa/pair_surface.py edgePortraits --channel msedge --entry index.html --size 1093x600 --scale 1.25
python -B -X utf8 qa/pair_voice.py voice
python -B -X utf8 qa/pair_voice.py edgeVoice --channel msedge --entry index.html
python -B -X utf8 qa/letter_controls.py --name controls
python -B -X utf8 qa/letter_play.py --name morning --no-shots
python -B -X utf8 qa/closing.py --name closePlay --entry PLAY.html
python -B -X utf8 qa/closing.py --name closeEdge --channel msedge --still
python -B -X utf8 qa/freedom.py --name walk
python -B -X utf8 qa/agent_journey.py chrome
python -B -X utf8 qa/launch.py chrome
python -B -X utf8 qa/launch.py msedge
```

1. 初次「开始体验」打开 60% 黑幕。拖动、点两侧、触控板横滚、方向键选 8 个小饼，Esc 不保存，确认后开场与后续来信使用所选形象。首页能换装。未进入游戏时不创建三维场景或音频设备，直接从首页读信也不需要 WebGL。
2. 忽略或完成开场录音，拆信，动身，选组。实体、对照、记录、工作底稿和原文互通，离开近读回到工作距离。G 探索、T 跳转、撤销、Home 返回、继续游戏。开场和结尾快速进出，片尾自然结束和手动跳过分别检查。
3. 选定的八个决定应和报告一致。只对本人做过的事提供线索，不补填跳过题。测试诉讼结局：L07=A 进入 E1；L05=A/C 时 L07=B/C 进入 E2；L05=B 时 L07=B 进入 E3、L07=C 进入 E1。并购检查每次选择后的感受、五项复盘、三条探索路径和五力回链。
4. 四页中点「和小饼聊聊 · 更新报告」。可先发文字或录音转写，改建议，关闭不更新，确认才增加版本。授权后从新标签页「我的报告」打开；还要用同一临时配置重启浏览器，模拟每隔一个月再打开，回看上次约定、再更新并核对 TXT。还要测拒绝授权、不存音频和底稿、跨月模拟、两份报告、最近 24 次回访、版本递增、存储不足、旧页冲突、移除报告、文本转义和服务断开。
5. 区分三类测试：本机麦克风接口使用浏览器模拟设备；转写与小饼 AI 的返回值为模拟；`launch.py` 和 `agent_journey.py` 经隔离的本机服务测试协议。后两者需原项目的 Python 服务依赖。未用真实账号访问上游，不能据此判断实际转写质量、模型建议或第三方数据准确性。

## 性能与稳定性

```powershell
python -B -X utf8 qa/pair_paint.py firstMotion
python -B -X utf8 qa/pair_paint.py firstMotionEdge --channel msedge --entry index.html
python -B -X utf8 qa/pair_perf.py cold --scene --runs 5
python -B -X utf8 qa/pair_perf.py edge --channel msedge --entry index.html --http --scene --runs 3
python -B -X utf8 qa/pair_runtime.py loop --cycles 5 --seconds 27
```

- 分开测量小饼在首屏上的实际移动与主视频起播。`pair_paint.py` 在临时浏览器窗口捕获真实合成帧，只比较小饼区域内连续帧的像素差。除两次正常刷新，另做一次人为延后：等浏览器报首屏内容出现，再延迟 850 ms 设置 MP4 地址。验证小饼仍会移动、主视频开始后临时层撤走，且始终只有一个视频播放器。初始减少动态模式不显示衔接动作、不创建待机视频。
- 衔接帧来自原片 11.208333 秒起的 8 帧（贴图总计 3072×288），位置按原片 1344×768 计算，与播放器使用相同的裁切中心。只编译一次，不逐帧上传纹理。复现提取命令：`ffmpeg -v error -n -nostdin -ss 11.208333 -i art/orbi/cinema/V01.mp4 -vf "crop=384:288:192:480,tile=8x1" -frames:v 1 -c:v libwebp -quality 92 -compression_level 6 -an .qa-local/pair-1219/lead-verify.webp`。
- 串行测量，不并跑以免争用显卡。首开和刷新以导航开始至 `requestVideoFrameCallback` 确认展示且媒体时间大于零的帧为准，不把封面图或仅触发 `play` 算作起播。观察 27 秒内两次循环、丢帧和最大间隔；系统「减少动态」或用户主动暂停应保留静帧。
- 记录 1440×900 的显卡、帧间隔、绘制次数和 draw calls，分别看静置、出门移动、时间尺、聊天、帮助、降动态、两组场景与回首页。检查连续五轮切换后的几何、纹理、程序数量，不用单一 FPS 断言所有机器都流畅。
- `pair_*` 诊断写到 `.qa-local/pair-1219/<测试名>/`。测试结果和素材截图仅用于 QA，三维场景不会加载验收图片。外部服务、真实麦克风、正式业务内容和真实设备的额外性能数据需另行联调。
