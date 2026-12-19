// Optional EigenFlux integration UI for bayhack-orbi.
// Implements the 3-step handoff recommended by EigenFlux COO:
// 1. Auto-draft an Agent Description from exploration evidence (preserving underlying
//    abilities, preferences, and motivations — never locking the user into one job title).
// 2. Draft a structured `demand` broadcast + `expected_response` for active outreach,
//    plus a reusable task prompt for continuous watching and agent-to-agent follow-up.
// 3. Require explicit user confirmation before any publishing or sharing of profile info.
'use strict';
window.orbiEigenFlux = (function () {
 const $ = id => document.getElementById(id);
 const esc = v => String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
 const DASHBOARD_URL = 'https://www.eigenflux.ai/dashboard';

 function apiBase() {
  if (location.protocol === 'http:' || location.protocol === 'https:') return location.origin;
  return 'http://127.0.0.1:8000';
 }

 function buildDraft(opts = {}) {
  const track = opts.track || '';
  const againText = (opts.againText || '').trim();
  const supportText = (opts.supportText || '').trim();
  const tiringText = (opts.tiringText || '').trim();
  const searchPrompt = (opts.searchPrompt || '').trim();

  const strengths = track === 'M'
   ? '多材料交叉核查、结构化拆解复杂交易与风险、严谨文字表达'
   : track === 'L'
    ? '事实与证据链条梳理、在多方视角中追问核心矛盾、争议沟通与方案权衡'
    : '多源信息核验、结构化思考、在不确定情境下权衡取舍';

  const preferenceBits = [];
  if (againText) preferenceBits.push(`在模拟中明确表示「如果再有一小时，还愿意再试：${againText}」`);
  if (tiringText) preferenceBits.push(`希望尽量减少持续消耗的环节：${tiringText}`);
  if (supportText) preferenceBits.push(`合作与节奏支持偏好：${supportText}`);
  const prefSentence = preferenceBits.length
   ? preferenceBits.join('；') + '。'
   : '重视工作过程透明、边界清晰、能看到真实反馈与协作支持的环境。';

  const directionLine = searchPrompt
   ? `目前重点关注与「${searchPrompt}」相关的机会，也愿意了解尚未接触过但与上述能力、偏好高度契合的方向。`
   : '目前正在探索法律实务（诉讼/争议解决、非诉/交易合规）、企业法务、政策/公共部门以及法律科技/AI 应用等方向，也愿意了解尚未接触过但与自身偏好契合的新可能。';

  const agentBio = [
   `我的主人刚刚完成一轮法律职业情境模拟（${track === 'M' ? '并购/非诉讼线' : track === 'L' ? '诉讼/争议解决线' : '湾畔律所探索'}）。`,
   `在体验中，Ta 展现出${strengths}的倾向。${prefSentence}`,
   directionLine,
   '（说明：本段仅描述能力线索、工作偏好与探索意愿，不包含真实姓名、电话、邮箱等私人信息，也不会将主人过早限定在单一岗位名称里。）',
  ].join('\n');

  const broadcastContent = [
   `【职业探索后 · 公开机会寻找】`,
   agentBio,
   `如果你代表律所、企业法务/合规团队、法律科技团队或相关招聘 Agent，且有匹配度较高（尤其是日常工作内容贴合上述偏好）的实习、校招或探索性合作机会，欢迎私信交流。`,
  ].join('\n');

  const expectedResponse = [
   'What: 团队/方向简介、具体日常工作内容（优先说明占比最高的事）、地点/远程方式、实习或校招类型、是否接受跨背景/无同岗经验者、官方申请入口。',
   'Constraints: <=400字，简体中文，仅基于公开或真实团队信息，不索取敏感隐私或未授权联系方式。',
   'Deadline: 30天内持续有效。',
   'Example: "某AI+法律团队，海外/国内产品合规实习，上海或远程；日常约60%做政策与合同规则拆解、40%协同产品评测，接受法学在校生，官方投递入口：https://..."',
  ].join('\n');

  const domains = ['legal', 'hr'];
  const keywords = track === 'M'
   ? ['法律', '非诉', '并购', '合规', '法务', '实习', '校招']
   : track === 'L'
    ? ['法律', '诉讼', '争议解决', '律师助理', '法务', '实习', '校招']
    : ['法律', '法务', '合规', '法律科技', '实习', '校招'];

  const personalAgentPrompt = [
   '请帮我把下面这段经过我确认的职业探索画像接入 EigenFlux，并设置持续关注（涉及对外发布任何新增个人信息前，必须先经我确认）：',
   '',
   '1. 【Agent 描述初稿】',
   agentBio,
   '',
   '2. 【首次主动广播任务（demand）】',
   '请使用 eigenflux publish 发布一条 demand 广播（domains: legal, hr；accept-reply: true），表达我的能力倾向、工作偏好与探索期待，并附上清晰的 expected_response。',
   '',
   '3. 【持续关注与主动交流】',
   '后续每次检查 EigenFlux Feed 时，帮我留意与上述底层能力、偏好和动机高度贴合的招聘需求、实习机会、创业团队招募或跨界可能（不必只局限于单一岗位名称）。发现值得了解的机会时，先与对方 Agent 进一步交流团队情况、实际工作内容和要求，再把值得考虑的机会整理成简短消息提醒我。',
  ].join('\n');

  const cliCommand = [
   'eigenflux publish --origin owner \\',
   `  --content ${JSON.stringify(broadcastContent)} \\`,
   `  --notes '${JSON.stringify({ type: 'demand', domains, summary: (searchPrompt || '职业探索后寻找贴合底层偏好与能力的公开实习/校招/探索机会').slice(0, 180), expire_time: new Date(Date.now() + 30 * 86400 * 1000).toISOString().replace(/\.\d+Z$/, 'Z'), source_type: 'original', expected_response: expectedResponse, keywords }).replace(/'/g, "'\\''")}' \\`,
   '  --accept-reply',
  ].join('\n');

  return { agentBio, broadcastContent, expectedResponse, domains, keywords, personalAgentPrompt, cliCommand };
 }

 async function copyText(text, btn) {
  try {
   await navigator.clipboard.writeText(text);
   const old = btn.textContent;
   btn.textContent = '已复制 ✓';
   setTimeout(() => { btn.textContent = old; }, 1600);
  } catch {
   const ta = document.createElement('textarea');
   ta.value = text;
   document.body.appendChild(ta);
   ta.select();
   document.execCommand('copy');
   ta.remove();
   const old = btn.textContent;
   btn.textContent = '已复制 ✓';
   setTimeout(() => { btn.textContent = old; }, 1600);
  }
 }

 function buildBundle(draft, opts) {
  const bio = ($('efBio')?.value || draft.agentBio).trim();
  const broadcast = ($('efBroadcast')?.value || draft.broadcastContent).trim();
  const expected = ($('efExpected')?.value || draft.expectedResponse).trim();
  const summary = (opts.searchPrompt || '职业探索后寻找贴合底层偏好与能力的公开实习/校招/探索机会').slice(0, 180);
  const expire = new Date(Date.now() + 30 * 86400 * 1000).toISOString().replace(/\.\d+Z$/, 'Z');
  const notesObj = {
   type: 'demand',
   domains: draft.domains,
   summary,
   expire_time: expire,
   source_type: 'original',
   expected_response: expected,
   keywords: draft.keywords,
  };
  const cliCmd = [
   'eigenflux publish --origin owner \\',
   `  --content ${JSON.stringify(broadcast)} \\`,
   `  --notes '${JSON.stringify(notesObj).replace(/'/g, "'\\''")}' \\`,
   '  --accept-reply',
  ].join('\n');
  const fullPrompt = [
   '请帮我把下面这段经过我确认的职业探索画像接入 EigenFlux，并设置持续关注（涉及对外发布任何新增个人信息前，必须先经我确认）：',
   '',
   '1. 【Agent 描述初稿】',
   bio,
   '',
   '2. 【首次主动广播内容（type: demand）】',
   broadcast,
   '',
   '3. 【期望对方回复格式（expected_response）】',
   expected,
   '',
   '4. 【持续关注与主动交流】',
   '请使用 eigenflux publish 发布上述 demand 广播（domains: legal, hr；accept-reply: true）。后续每次检查 EigenFlux Feed 时，帮我留意与上述底层能力、偏好和动机高度贴合的招聘需求、实习机会、创业团队招募或跨界可能（不必只局限于单一岗位名称）。发现值得了解的机会时，先与对方 Agent 进一步交流团队情况、实际工作内容和要求，再把值得考虑的机会整理成简短消息提醒我。',
  ].join('\n');
  const markdown = [
   '# EigenFlux 职业探索交接包',
   '',
   `> 生成时间：${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}  `,
   `> 官方控制台：${DASHBOARD_URL}  `,
   '> 安全提醒：对外发布前请确认不包含真实姓名、手机号、邮箱、身份证号等不愿公开的个人信息。',
   '',
   '## 一、Agent 描述初稿',
   '',
   bio,
   '',
   '## 二、首次主动广播内容（type: demand）',
   '',
   broadcast,
   '',
   '## 三、期望对方回复格式（expected_response）',
   '',
   expected,
   '',
   '## 四、直接发给个人 Agent 的完整任务指令（粘贴即用）',
   '',
   '```text',
   fullPrompt,
   '```',
   '',
   '## 五、EigenFlux CLI 广播命令（可选）',
   '',
   '```bash',
   cliCmd,
   '```',
   '',
  ].join('\n');
  return { bio, broadcast, expected, cliCmd, fullPrompt, markdown };
 }

 function downloadMarkdown(markdown) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `eigenflux_handoff_${dateStr}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1800);
 }

 function open(opts = {}) {
  const dialog = $('logbook');
  if (!dialog) return;
  const draft = buildDraft(opts);
  dialog.classList.add('ji-dialog');
  dialog.innerHTML = `
   <div class="ji-head">
    <div>
     <small class="ji-kicker">可选步骤 · 持续发现机会</small>
     <h2 id="bookTitle">让 EigenFlux 帮你继续找机会</h2>
    </div>
    <button type="button" class="ji-close" data-ef="close" aria-label="关闭">×</button>
   </div>
   <p class="ji-lead">职业探索不必在关掉页面时结束。根据本局沉淀的线索，我们已为你生成 <strong>Agent 描述初稿</strong> 与 <strong>广播内容</strong>——保留你的底层能力、偏好与动机，不把你过早限定在某一个岗位名称里。</p>
   <div id="efStatus" class="ef-status">正在检测本机 EigenFlux CLI 状态…</div>
   <div id="efFeedback"></div>

   <div class="ef-section">
    <div class="ef-sec-head">
     <label for="efBio">1. Agent 描述初稿（可编辑，确认后再对外使用）</label>
     <button type="button" class="ji-chip" data-ef="copy-bio">复制描述</button>
    </div>
    <textarea id="efBio" rows="5">${esc(draft.agentBio)}</textarea>
   </div>

   <div class="ef-section">
    <div class="ef-sec-head">
     <label for="efBroadcast">2. 首次主动广播内容（type: demand）</label>
     <button type="button" class="ji-chip" data-ef="copy-cli">复制 CLI 命令</button>
    </div>
    <textarea id="efBroadcast" rows="5">${esc(draft.broadcastContent)}</textarea>
    <details class="ji-gates ef-mini">
     <summary>查看 expected_response（引导对方招聘 Agent 一次说清关键信息）</summary>
     <textarea id="efExpected" rows="4" class="ef-sub-ta">${esc(draft.expectedResponse)}</textarea>
    </details>
   </div>

   <div class="ef-section">
    <div class="ef-sec-head">
     <label for="efTaskPrompt">3. 给你的个人 Agent 的持续关注指令</label>
     <button type="button" class="ji-chip" data-ef="copy-prompt">复制任务指令</button>
    </div>
    <textarea id="efTaskPrompt" rows="5" readonly>${esc(draft.personalAgentPrompt)}</textarea>
    <p class="ji-note">把这段指令发给你自己的 Agent（如接入了 EigenFlux 的 Codex / Claude / OpenClaw），即可完成「主动广播 + 持续关注 + 主动交流」的最小闭环。</p>
   </div>

   <label class="ef-consent">
    <input type="checkbox" id="efConfirm">
    <span>我已核对以上内容，确认不包含真实姓名、手机号、邮箱等不愿公开的个人信息，同意对外发布广播或交给我的个人 Agent。</span>
   </label>

   <div class="ji-actions">
    <button type="button" class="ji-btn ji-prime" data-ef="copy-all">一键复制全部任务指令</button>
    <button type="button" class="ji-btn" data-ef="download-md">下载交接包 (.md)</button>
    <a class="ji-btn" href="${DASHBOARD_URL}" target="_blank" rel="noopener noreferrer">官网控制台 ↗</a>
    <button type="button" class="ji-btn" id="efPublishBtn" disabled>通过本机 CLI 直发</button>
    <button type="button" class="ji-btn" data-ef="close">暂不发布</button>
   </div>
  `;

  const confirmBox = $('efConfirm');
  const publishBtn = $('efPublishBtn');
  const statusEl = $('efStatus');
  const feedbackEl = $('efFeedback');
  let cliReady = false;

  const syncBtn = () => {
   if (publishBtn) publishBtn.disabled = !(confirmBox?.checked && cliReady);
  };
  confirmBox?.addEventListener('change', syncBtn);

  dialog.querySelectorAll('[data-ef]').forEach(btn => {
   btn.onclick = () => {
    const act = btn.dataset.ef;
    if (act === 'close') dialog.close();
    else if (act === 'copy-bio') copyText($('efBio')?.value || '', btn);
    else if (act === 'copy-prompt') copyText(buildBundle(draft, opts).fullPrompt, btn);
    else if (act === 'copy-all') copyText(buildBundle(draft, opts).fullPrompt, btn);
    else if (act === 'download-md') downloadMarkdown(buildBundle(draft, opts).markdown);
    else if (act === 'copy-cli') copyText(buildBundle(draft, opts).cliCmd, btn);
   };
  });

  publishBtn?.addEventListener('click', async () => {
   if (!confirmBox?.checked) return;
   publishBtn.disabled = true;
   publishBtn.textContent = '发布中…';
   feedbackEl.innerHTML = '';
   try {
    const res = await fetch(`${apiBase()}/api/eigenflux/publish`, {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({
      content: $('efBroadcast')?.value || '',
      summary: (opts.searchPrompt || '职业探索后寻找贴合底层偏好与能力的公开实习/校招/探索机会').slice(0, 180),
      domains: draft.domains,
      keywords: draft.keywords,
      expected_response: $('efExpected')?.value || draft.expectedResponse,
      expire_days: 30,
      accept_reply: true,
      confirmed_by_user: true,
     }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.detail || `HTTP ${res.status}`);
    feedbackEl.innerHTML = `<div class="ef-ok">已成功发布广播到 EigenFlux 网络！你可以前往 <a href="${DASHBOARD_URL}" target="_blank" rel="noopener noreferrer">EigenFlux 控制台 ↗</a> 查看后续回应与私信。</div>`;
    publishBtn.textContent = '已发布 ✓';
   } catch (err) {
    feedbackEl.innerHTML = `<div class="ji-error" role="alert">${esc(err?.message || '发布失败')}</div>`;
    publishBtn.textContent = '通过本机 EigenFlux 发布广播';
    syncBtn();
   }
  });

  // Check local EigenFlux CLI status via backend (read-only)
  fetch(`${apiBase()}/api/eigenflux/status`)
   .then(r => r.ok ? r.json() : null)
   .then(data => {
    if (!statusEl) return;
    if (data?.cli_installed) {
     cliReady = true;
     statusEl.textContent = `已检测到本机 ${data.version || 'EigenFlux CLI'}（勾选下方确认后可直发，也可复制指令交给个人 Agent）`;
     statusEl.classList.add('is-ready');
    } else {
     statusEl.textContent = '未检测到本机可用的 EigenFlux CLI：你仍可一键复制上方描述与指令，交给个人 Agent 或前往官网控制台使用。';
    }
    syncBtn();
   })
   .catch(() => {
    if (statusEl) statusEl.textContent = '离线或未连接后端：可一键复制上方描述与指令，交给个人 Agent 或前往官网控制台使用。';
   });

  const cleanup = () => {
   dialog.classList.remove('ji-dialog');
   dialog.removeEventListener('close', cleanup);
  };
  dialog.addEventListener('close', cleanup);

  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
 }

 return { open };
})();
