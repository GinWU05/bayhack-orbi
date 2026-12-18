# 人生试用期 · Orbi 的湾畔手记

源码入口是 [index.html](index.html)，需要保留同目录下的资源；Orbi 对话框已接入基于 **MOSS Live 1.1** 与 `socratic-career-midwife` 技能的实时语音交互。请用开启 WebGL 的桌面浏览器。所有地图、门、道具和人物动作都是实时画面。

![湾畔街区实机](qa/shots/bay-1440/03-street.png)

## 启动实时语音（推荐）

后端工程位于独立目录 [backend/](backend/)，技能目录位于 [socratic-career-midwife/](socratic-career-midwife/)：

```bash
cp .env.example .env   # 在仓库根目录填入 MOSS_API_KEY
pip install -r backend/requirements.txt
python3 backend/server.py
```

浏览器打开 `http://127.0.0.1:8000`，点击「点击开始游戏」后即可在 Orbi 对话框点击「开始语音对话」开启全双工语音交流（支持随时打断、静音、音色与语速切换以及语音/文字混聊）。

## 先走一圈

1. 点「点击开始游戏」。在 Orbi 对话框中可直接点击「开始语音对话」进行实时语音探索，也可点「帮我带路」或「直接探索」。按 **C** 或点「与 Orbi 聊聊」随时再次打开对话。「我的信息」可查看、填写或清空本局称呼与阶段。
2. **WASD** 移动，**Shift** 加速，鼠标左键拖动或方向键环视。右键点眼前空地就能走过去。小地图可指定地点；**1 / 2 / 3 / 4** 分别带路到书屋、街区、律所、栈桥。带路是真走路，按方向键、WASD、Esc 或拖动视角即可接手。
3. 靠近两扇店门会自动开门，穿过去后仍能走动。**F** 在街道招呼海鸥、在书屋拉窗帘、在律所开关台灯、在栈桥摇船铃。**空格** 让 Orbi 跳一下。还能在对话里选「动一动」尝试挥手、换装和思考。
4. 到书屋的桌前按 **E**，可以拿起和翻转工牌，选择「先听当事人」或「先翻材料」。来电仅在此处作为可选支线。想直接开工就走到律所桌前按 **E**。

## 完成一次初访

- 入座后用鼠标点实物，或按 **1–5** 打开记录本、手机、合同、回单和工作底稿。这时数字键不再是带路。Esc 逐层放下。没有在输入文字时，按 WASD 即可起身，回来继续处理同一份底稿。
- 初访里可追问。其他材料里拖选原文后摘录，或拖到摘录区。试试翻页、双件对照、替换和 Ctrl+Z。回到卷夹查看出处，勾选待补项，写留言再交件。可以追溯原句、修改重交、比较两稿、下班复盘和下载 TXT。
- 只有律所助理有完整任务。其余工牌标明预览。默认 LD-01 是虚构练习，不是招聘、评估或法律服务。可在书屋载入 [情景包](content/template.json)。笔记、附件和对话只在本页，**关页前请导出底稿**。不上传材料，也没有真实语音或云端 Agent。

## 实机与开发

[Orbi 动作录像](qa/Orbi.mp4) · [连续走动与翻页录像](qa/Walkthrough.mp4)（浏览器时钟逐帧采集，非帧率测试）。

| 在书屋拿工牌 | 走到会谈桌 |
| --- | --- |
| ![窗边](qa/shots/1440/01-window.png) | ![会谈](qa/shots/1440/04-work.png) |
| ![材料对照](qa/shots/1440/07-compare.png) | ![下班](qa/shots/1440/17-evening.png) |

- [初访底稿示例](qa/sample.txt) · [实机截图](qa/shots/) · [帧时间和路径采样](qa/metrics/) · [验收命令](qa/ACCEPTANCE.md)
- [连续地图与角色动画](docs/06_WORLD.md) · [事件接口](docs/04_HANDOFF.md) · [情景包](docs/05_CONTENT.md)
- 修改源码后在本目录运行 <code>node tools/orbi.cjs</code> 和 <code>python tools/standalone.py PLAY.html</code>。不要手改生成的单文件。浏览器运行时无需安装任何包。
- art/ 下的两个 GLB 从本版运行时导出，供静态审阅；实际动作和交互由源码驱动。Three.js 及本地导出器的许可见 [THREE-LICENSE.txt](vendor/THREE-LICENSE.txt)。
