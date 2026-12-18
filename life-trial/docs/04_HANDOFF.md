# 04　发给语音队友的一页说明

当前入口是单键开始和 Orbi 的本局对话。不会默认请求语音、上传自述或开启通话；在书屋可选点「来自未来的电话」，或点「问问今天的工作 → 使用语音」。只有玩家选择未来电话支线时，声音才来自“一年后的自己”。先问能不能听见，再问想尝试的方向。对话可以提早结束。已选岗位时直接确认第一步，未选时给“先听当事人”和“先翻材料”。不需要问完一连串问题。未来来电和 Orbi 助手分别用 future_monday 和 orbi 区分开场。

游戏端负责响起、接起、展示字幕、确认、连续带路与入座。语音队友拥有麦克风、服务调用、对话历史、上下文提炼和候选岗位。浏览器内用同一 window 的 CustomEvent 交接，源码 src/bridge.js。任何跨进程通信由队友适配器转换到本协议。当前没有实际语音服务。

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
| 游戏发 trial:game | scene.enter | 玩家确认的 packId、startAt。即将切换 |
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

协议仍为 v1。原来的 futurePort.enter(startAt) 仍立即通知。由书屋选定顺序时，前端改用 deferEntry(startAt) 保存一次性到达回调，立即停止通话并保留本次 session，走到会谈桌、真正入座时才发 scene.enter。途中按方向键接手、取消带路、改去别处或切换材料包，不再把途中经过当成已进入任务。自由走到桌边按 E 仍可直接开始。

C 打开的本局助手不是语音通道。昵称、阶段、个人目标、聊天文本、具体摘录、留言及附件内容不写入 trial:game。当前交件只通知材料包与数量；TXT 由浏览器本地下载。qa/port.cjs、qa/regress.py、qa/stroll.py 分别覆盖协议、模拟接管与实际走动。
