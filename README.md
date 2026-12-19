# 第N种可能 · 湾畔律所

## 下载与启动（电脑端）

[下载 main 完整 ZIP](https://github.com/GinWU05/bayhack-orbi/archive/refs/heads/main.zip)，**全部解压**后在含有 `start.py` 的目录打开终端。GitHub 文件预览和 Raw 页面不是游戏。已有克隆可先在干净的 `main` 上运行 `git pull --ff-only`。

**使用 MOSS 语音（推荐）**：Python 3.11 或 3.12。首次安装依赖：

```sh
python -m pip install -r backend/requirements.txt
```

在项目根目录复制 `.env.example` 为 `.env`（已有配置不要覆盖），填写自己的 `MOSS_API_KEY` 或 `MOSS_API_KEYS`，也可只用环境变量。不要把密钥放进页面或提交到 Git。再运行：

```sh
python start.py
```

浏览器会自动打开 [本机游戏](http://127.0.0.1:8000/)。如果端口被占用，运行 `python start.py --port 8001`。终端保持开启，按 Ctrl+C 停止服务。也可以运行 `python start.py --no-browser` 后手动打开终端显示的网址。

- 首页不会主动录音。默认勾选「开始时启用 MOSS 语音」，点击「开始体验」或「继续旅程」并允许麦克风，Orbi 会通过本机后端用 MOSS 打招呼。取消勾选可安静体验；通话中可关麦、开麦或挂断。记忆和档案的授权独立于语音。
- 缺少密钥、网络或麦克风权限不阻塞游戏。只想本地玩，用 Chrome / Edge 直接双击 **`index.html`** 即可。只有这一个游戏入口；视频、标题、按钮、Three.js 和本地练习已内嵌。文件模式不会自动连接后端。
- 确认两台电脑的版本：在解压目录运行 `python tools/verify.py`。它会核对源码、资源、后端和入口。个人密钥、SQLite、浏览器内的本地进度和授权不随代码发布。

## 从家到律所

1. 首页循环播放待机影片。点「开始体验」进入家里，打开桌上的手机，查看律所消息，拿钥匙出门。点带路或直接到达，也可以自己在街区走动。
2. 到律所选工作夹。诉讼组《加急费》有六类结局；并购组《今天，我是一名并购律师》有 20 幕。材料、对话和工作纸都在同一个 3D 场景里。下班后回家看消息，复盘并下载手记。
3. 点「问 Orbi」或按 **C** 打开对话。可在「语音与服务」中检查连接、切换音色或手动重连。**游戏声音开关不是麦克风开关**，请在通话栏关麦或挂断。
4. 选「首页」后可以继续旅程。默认进度保存在当前标签页，长期保存需在操作提示中单独选择。两条剧情均为虚构练习。

## 开发与验收

- 根目录只用 `index.html`。它由 `src/index.template`、`src/`、`content/`、`vendor/` 和本地美术资源生成。改源码后执行 `python tools/standalone.py`，不要手改生成页。无需 npm、在线 CDN 或从其他电脑复制素材。
- 语音和档案沿用 [Python 后端](backend/) 和 [技能文件](socratic-career-midwife/)。语音凭据只放在服务端。只用 MOSS 不需要配置文字模型。
- 运行时使用仓库内编译好的 `content/rotation-scripts.js`。仅当重新导入授权剧本时才需要原始文档和 `tools/prepare_rotation.py`，正常下载和启动不需要它们。
- 见 [电脑端验收](qa/ACCEPTANCE.md) 与 [文件校验清单](SHA256SUMS)。首次验收在改动源码或重建前运行。
