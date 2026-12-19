# 04　发给语音队友的一页说明

默认入口是「开始体验」→ 湾畔 → 家中的手机邮件 → 回复实习邀请 → 到隔壁律所入座。不会默认请求语音、上传自述或开启通话；在家中可选点「来自未来的电话」，或点「这份工作做什么？ → 使用语音」。只有玩家选择未来电话支线时，声音才来自“一年后的自己”。先问能不能听见，再问想尝试的方向。对话可以提早结束。已选岗位时直接确认第一步，未选时给“先听当事人”和“先翻材料”。不需要问完一连串问题。未来来电和 Orbi 助手分别用 future_monday 和 orbi 区分开场。

游戏端负责响起、接起、展示字幕、确认、连续带路与入座。语音队友拥有麦克风、服务调用、对话历史、上下文提炼和候选岗位。浏览器内用同一 window 的 CustomEvent 交接，源码 src/bridge.js。任何跨进程通信由队友适配器转换到本协议。当前游戏默认使用本局模式，不依赖外部语音服务。

## 一次接听只用一个 session

通用 detail 为 { version: 1, session, type, payload }。兼容性标识固定为数字 1。将 session 原样回传。仅在玩家接听后开始连接，先快速确认已接管游戏 UI，在连接期间用字幕告知进度。没有接管事件时 1.8 秒后返回本地预演。

| 方向与事件名 | type | payload 或处理 |
|---|---|---|
| 游戏发 trial:game | call.request | opening=future_monday 或 orbi、当前 packId、available 数组 |
| 语音发 trial:voice | call.ready | 空对象。仅表示接管开场 |
| 语音发 trial:voice | call.caption | text，当前完整可见短句，替换前句，不附录音 |
| 语音发 trial:voice | context.ready | startAt 为 person 或 material，summary 为一行摘要，packId 为候选情景包 |
| 语音发 trial:voice | call.error | 失败或主动放弃。切回本地字幕 |
| 游戏发 trial:game | call.stop | 立即关掉旧通话、撤去采音和播放，不再补发字幕 |
| 游戏发 trial:game | scene.enter | 玩家确认的 packId、startAt。真正到桌边入座后发出 |
| 游戏发 trial:game | scene.focus / scene.handoff | 可选匿名场景事件，只有槽位或计数，未包含材料原文 |

跳过、超时和本地预演可以没有 session。旧 session、晚到字幕和重复上下文不得覆盖确认页。确认页及后续以用户点击为准。summary 不超过 90 字；caption 最多 170 字。未知方向默认 person。候选包不存在时游戏明确说明并展示当前包，禁止未经确认从网络加载。

## 可直接复制的联调示例

将以下代码放到独立本地测试页脚或开发者控制台，随后点“接听电话”。此处是模拟队友返回的事件，不会申请麦克风。

```js
function mockCall({detail:d}) {
  if (d.type !== 'call.request') return
  const reply = (type,payload={}) => window.dispatchEvent(
    new CustomEvent('trial:voice',{detail:{version:1,session:d.session,type,payload}})
  )
  reply('call.ready')
  reply('call.caption',{text:'我给你留了一份案卷。想先从文书开始吗？'})
  setTimeout(()=>reply('context.ready',{
    startAt:'material',summary:'先看主文件，再回到来访者的原话。',packId:d.payload.packId
  }),1500)
}
window.addEventListener('trial:game',mockCall)
// 联调后执行 window.removeEventListener('trial:game',mockCall)
```

真实联调时把上面的 mockCall 换成队友提供的适配器。推荐 localhost 或 HTTPS。禁止在查询参数、构建产物、主场景状态中保存密钥、完整对话或音频。测试 node qa/port.cjs 覆盖事件交接和过期会话，未调用真实服务。

## 连续地图的进入时机

协议仍为 v1。原来的 futurePort.enter(startAt) 仍立即通知。在家里回复录用邮件或在可选电话中选定顺序时，前端改用 deferEntry(startAt) 保存一次性到达回调，立即停止通话并保留本次 session，走到会谈桌、真正入座时才发 scene.enter。途中按方向键接手、取消带路、改去别处或切换材料包，不再把途中经过当成已进入任务。「自由探索」走到桌边按 E 仍可直接开始；故事模式未回复邮件时先引导回家。恢复存档不重复通知 scene.enter。

C 打开本局助手，不自动发起通话。昵称、阶段、个人目标、聊天文本、具体摘录、留言及附件内容不写入 trial:game。当前交件只通知材料包与数量；TXT 由浏览器本地下载。qa/port.cjs、qa/regress.py、qa/stroll.py 分别覆盖协议、模拟接管与实际走动。

## 旧挂点与新玩法

- `South_Window`、`FuturePhone`、`Career_pass` 和 `Career_reverse` 名字仍保留。最后两个是无网格兼容节点，不再有工牌拾取。`studio.badge.index`、`studio.badge.change(n)` 仍委托给手机；新代码读取 `studio.offer`，实际邮件屏和钥匙的导出名是 `Offer_screen`、`House_keys`。
- 展开邮件、查看四个方向预览或安排、放下手机均为本地操作，不发送新的业务事件。选择顺序仍为 `person` / `material`；交件使用原有 `scene.handoff`。新实习文案在 `content/internship.js`，不混入来访者的招聘沟通和证据摘录。
- `qa/offer.py` 核对手机两种实际射线、四阶段通知顺序、到达事件次数和不可操作的预览；`qa/gestures.py` 另测四个方向及途中放下；`qa/journey_test.py` 核对恢复和连续进出。

## 本局助手、队友服务和复盘

- 未连接时，「与 Orbi 聊聊」可使用本地引导、操作提示、动作和本局信息。进入实习前可在家点「这份工作做什么？ → 问问 Orbi」，下班后「和 Orbi 复盘」根据这次实际追问、摘录、交件、待补数提出选择；不远程推断职业。手记只读上一次已交稿，重看不再交件。
- 可选队友服务入口：C → 语音与服务 → 确认地址 → 连接服务。需要语音时再选「开始语音对话」。与 v1 浏览器内事件分开：`src/companion.js` 的游戏分享开关要求已主动连接、游戏权限获批、当前为内置练习且授权变更不在处理中。断开连接后回到本局模式。手输对话属于用户与服务的主动交互，不属于 v1 游戏事件。
- 依授权，队友适配器可接收内置练习标题、入座顺序、问题索引及题面、对照材料标题、摘录槽名、补件和交件次数、复盘偏好。不会随场景事件带出摘录正文、留言或附件。不同意、撤回等待期间、外部情景包和断开时不转发游戏事件。
- `qa/handoff.py` 在本机拦截测试服务。校验显式连接、文字流与转义、授权条件、撤回、迟到响应和断开。`qa/shift.py` 检查离线首日与重开手记，`qa/port.cjs` 仍检查 v1。真实麦克风、语音模型、后端持久化和真实业务材料不在这些测试结论内。
