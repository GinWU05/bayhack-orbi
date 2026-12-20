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
  const dialog = opts.host || $('logbook');
  if (!dialog) return;
  const draft = buildDraft(opts);
  dialog.classList.add('ji-dialog');
  // Keep the same three editable inputs and delivery actions; only one draft
  // needs to be read at a time. Switching views must never re-create a textarea.
  const drafts = [
   ['efBroadcast','求职消息','招聘方能看到这段消息。它由助手代你起草，可以直接修改。',draft.broadcastContent],
   ['efBio','个人介绍','给你的 AI 助手参考。这里的修改不会覆盖求职消息。',draft.agentBio],
   ['efExpected','回复要求','告诉招聘方，你希望收到哪些信息，比如工作地、日常任务和申请入口。',draft.expectedResponse],
   ['efTaskPrompt','完整指令','这是交给 AI 助手的完整任务。修改前面三项后，这里会同步更新。',draft.personalAgentPrompt]
  ];
  dialog.innerHTML = `
   <div class="ji-head">
    <div>
     <h2 id="bookTitle">让 EigenFlux 继续找机会</h2>
     <p class="ji-lead">把求职消息发给招聘方，或让自己的 AI 助手持续留意新机会。这里不会自动发布。</p>
    </div>
    <button type="button" class="ji-dismiss" data-ef="close" aria-label="关闭">×</button>
   </div>
   <div class="ef-columns">
    <section class="ef-editor">
     <h3><span>01</span>核对内容</h3>
     <div class="ef-tabs" role="tablist" aria-label="查看或修改求职内容">
      ${drafts.map(([id,label],i)=>`<button type="button" role="tab" data-draft="${id}" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${!i}" tabindex="${i?-1:0}">${label}</button>`).join('')}
     </div>
     <div class="ef-stack">
      ${drafts.map(([id,label,hint,value],i)=>`
       <div class="ef-pane" id="panel-${id}" role="tabpanel" aria-labelledby="tab-${id}" ${i?'inert':''}>
        <label for="${id}">${hint}</label>
        <textarea id="${id}" rows="8" aria-label="${label}" ${i===3?'readonly':''}>${esc(value)}</textarea>
       </div>`).join('')}
     </div>
    </section>
    <section class="ef-choices">
     <h3><span>02</span>选择一种方式</h3>
     <div class="ef-option">
      <h4>让 AI 助手持续关注</h4>
      <p>复制完整指令，粘贴到已接入 EigenFlux 的 AI 助手对话里并发送。让它帮你筛选机会、跟进回复。</p>
      <button type="button" class="ji-go" data-ef="copy-all">复制完整指令</button>
     </div>
     <div class="ef-option">
      <h4>直接发布求职消息</h4>
      <p id="efStatus" role="status">正在检查本机能否直接发布…</p>
      <label class="ef-consent">
       <input type="checkbox" id="efConfirm">
       <span>我已核对消息和回复要求，确认没有不想公开的个人信息，同意对外发布。</span>
      </label>
      <div class="ef-direct">
       <button type="button" id="efPublishBtn" disabled>本机发布</button>
       <a href="${DASHBOARD_URL}" target="_blank" rel="noopener noreferrer">到官网查看 ↗</a>
      </div>
      <div id="efFeedback" role="status"></div>
     </div>
    </section>
   </div>
   <div class="ef-tools">
    <button type="button" class="ji-back" data-ef="close">←　暂不发布</button>
    <button type="button" data-ef="download-md" title="保存一份含完整指令的 Markdown 文件">下载求职资料</button>
    <details>
     <summary>更多工具</summary>
     <div>
      <button type="button" data-ef="copy-bio">复制个人介绍</button>
      <button type="button" data-ef="copy-prompt">复制任务指令</button>
      <button type="button" data-ef="copy-cli">复制 CLI 发布命令</button>
     </div>
    </details>
   </div>
  `;

  const tabs = [...dialog.querySelectorAll('[data-draft]')];
  function choose(tab) {
   if(tab.dataset.draft==='efTaskPrompt') $('efTaskPrompt').value=buildBundle(draft, opts).fullPrompt;
   for(const item of tabs){
    const on=item===tab;
    item.setAttribute('aria-selected',String(on));
    item.tabIndex=on?0:-1;
    dialog.querySelector('#panel-'+item.dataset.draft).inert=!on;
   }
  }
  tabs.forEach((tab,i)=>{
   tab.onclick=()=>choose(tab);
   tab.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    const j=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
    choose(tabs[j]);tabs[j].focus()
   }
  });
  const menu=dialog.querySelector('.ef-tools details');
  dialog.querySelector('.ef-columns').onclick=()=>{menu.open=false};
  dialog.querySelector('.ef-tools').onclick=event=>{if(event.target.closest('button'))menu.open=false};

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
    if (act === 'close') opts.onClose ? opts.onClose() : dialog.close();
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
    feedbackEl.innerHTML = `<div class="ef-ok">求职消息已发布。到 <a href="${DASHBOARD_URL}" target="_blank" rel="noopener noreferrer">EigenFlux 控制台 ↗</a> 查看回复。</div>`;
    publishBtn.textContent = '已发布 ✓';
   } catch (err) {
    feedbackEl.innerHTML = `<div class="ji-error" role="alert">${esc(err?.message || '发布失败')}</div>`;
    publishBtn.textContent = '重新发布';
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
     statusEl.textContent = '本机可直接发布。消息有效期为 30 天，可在官网查看招聘方的回复。';
     statusEl.classList.add('is-ready');
    } else {
     statusEl.textContent = '本机尚未安装发布工具。你可以先复制完整指令，或前往官网。';
    }
    syncBtn();
   })
   .catch(() => {
    if (statusEl) statusEl.textContent = '暂时连不上本机服务。仍可复制指令或下载交接包。';
   });

  if (opts.host) return;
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
