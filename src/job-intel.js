// User-triggered job intelligence UI panel for bayhack-orbi.
// Flow: After viewing the journal/career report, the user enters a free-form
// prompt to search nationwide public job postings via `/api/job-intel/search`.
// The backend persists a standard Markdown report (`job_intelligence.md`), while
// this module renders the structured payload in the frontend's native card UI
// and offers a one-click `.md` download.
'use strict';
window.orbiJobIntel = (function () {
 const $ = id => document.getElementById(id);
 const esc = v => String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

 let lastResult = null;
 let currentContext = { track: '', careerContext: '' };
 let busy = false;

 function apiBase() {
  if (location.protocol === 'http:' || location.protocol === 'https:') return location.origin;
  return 'http://127.0.0.1:8000';
 }

 function quickPrompts(track) {
  if (track === 'M') {
   return [
    '大三法学生，想在全国或长三角找非诉、并购相关的实习，近30天',
    '全国法务、合规与知识产权校招或实习机会，近45天',
    '北京上海深圳律所实习律师与律师助理，近30天',
   ];
  }
  if (track === 'L') {
   return [
    '北京上海广州深圳诉讼争议解决实习律师，近30天',
    '全国法院检察院选调生与公务员法律岗，近45天',
    '长三角或成渝地区律师助理与法务实习，近30天',
   ];
  }
  return [
   '全国法律/律所与企业法务实习机会，近30天',
   '长三角和珠三角非诉、合规、知识产权校招，近45天',
   '全国法检与事业单位公开招聘，近45天',
  ];
 }

 function regionLabel(rec) {
  const regs = Array.isArray(rec?.regions) ? rec.regions : [];
  if (!regs.length) return '全国/未限定';
  const parts = new Set();
  for (const r of regs) {
   const label = [r?.province, r?.city].filter(Boolean).join('/');
   if (label) parts.add(label);
  }
  return parts.size ? [...parts].join('；') : '未标注';
 }

 function safeHref(url) {
  try {
   const u = new URL(String(url || ''));
   return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : '';
  } catch {
   return '';
  }
 }

 function renderTagRow(items, cls = '') {
  if (!items || !items.length) return '';
  return `<div class="ji-tags">${items.map(t => `<span class="ji-tag ${cls}">${esc(t)}</span>`).join('')}</div>`;
 }

 function renderSearchForm(dialog, errorMsg = '') {
  const tips = quickPrompts(currentContext.track);
  const presetPrompt = lastResult?.parsed_prompt?.raw_prompt || tips[0];
  dialog.classList.add('ji-dialog');
  dialog.innerHTML = `
   <div class="ji-head">
    <div>
     <small class="ji-kicker">报告后的下一步 · 公开岗位检索</small>
     <h2 id="bookTitle">查找心仪的就职机会</h2>
    </div>
    <button type="button" class="ji-close" data-ji="close" aria-label="关闭">×</button>
   </div>
   <p class="ji-lead">基于你的探索报告，主动输入期望城市、方向或实习/校招偏好。小饼会启动 <code>job-intelligence-cn</code> 在全国公开招聘来源中低频核验并生成 <strong>.md</strong> 抓取报告，同时按卡片格式在这里呈现。</p>
   ${currentContext.careerContext ? `<p class="ji-context">当前参照方向（非判决）：${esc(currentContext.careerContext)}</p>` : ''}
   ${errorMsg ? `<div class="ji-error" role="alert">${esc(errorMsg)}</div>` : ''}
   <form id="jiForm" class="ji-form">
    <label class="ji-label" for="jiPrompt">你想找什么样的机会？</label>
    <textarea id="jiPrompt" name="prompt" rows="3" maxlength="500" placeholder="例如：我是大三法学生，想在全国或长三角找非诉、并购相关的实习，近30天" required>${esc(presetPrompt)}</textarea>
    <div class="ji-chips">
     ${tips.map((t, i) => `<button type="button" class="ji-chip" data-ji="preset" data-i="${i}">${esc(t)}</button>`).join('')}
    </div>
    <div class="ji-options">
     <label><span>时间窗口</span>
      <select id="jiDays">
       <option value="15">近 15 天</option>
       <option value="30" selected>近 30 天</option>
       <option value="45">近 45 天</option>
       <option value="90">近 90 天</option>
      </select>
     </label>
     <label><span>探测来源上限</span>
      <select id="jiMaxSources">
       <option value="6">快速（6 个来源）</option>
       <option value="10" selected>标准（10 个来源）</option>
       <option value="16">扩展（16 个来源）</option>
      </select>
     </label>
     <label class="ji-check">
      <input type="checkbox" id="jiIncludeNat" checked>
      <span>包含全国官方来源</span>
     </label>
    </div>
    <p class="ji-note">只访问公开页面并实时检查 robots.txt；遇到验证码、登录墙或禁止抓取立即停止。不打分、不算适合度百分比、不收集联系人邮箱或电话。</p>
    <div class="ji-actions">
     <button type="button" class="ji-btn" data-ji="close">返回手记</button>
     ${lastResult ? '<button type="button" class="ji-btn" data-ji="show-last">查看上次结果</button>' : ''}
     <button type="submit" class="ji-btn ji-prime">启动检索并生成报告</button>
    </div>
   </form>
   <div id="jiRecent"></div>
  `;

  const form = $('jiForm');
  form?.addEventListener('submit', e => {
   e.preventDefault();
   runSearch(dialog);
  });

  dialog.querySelectorAll('[data-ji]').forEach(btn => {
   btn.onclick = () => {
    const act = btn.dataset.ji;
    if (act === 'close') dialog.close();
    else if (act === 'preset') {
     const ta = $('jiPrompt');
     if (ta) ta.value = tips[Number(btn.dataset.i)] || '';
     ta?.focus();
    } else if (act === 'show-last' && lastResult) {
     renderResults(dialog, lastResult);
    }
   };
  });

  loadRecentRuns(dialog);
 }

 async function loadRecentRuns(dialog) {
  const box = $('jiRecent');
  if (!box) return;
  try {
   const res = await fetch(`${apiBase()}/api/job-intel/status`);
   if (!res.ok) return;
   const data = await res.json();
   const runs = Array.isArray(data?.recent_runs) ? data.recent_runs : [];
   if (!runs.length) return;
   box.innerHTML = `
    <details class="ji-recent">
     <summary>历史抓取报告（${runs.length}）</summary>
     <ul>
      ${runs.slice(0, 5).map(r => `
       <li>
        <button type="button" class="ji-link" data-run="${esc(r.run_id)}">${esc(r.title || r.run_id)}</button>
        <a class="ji-mini-dl" href="${esc(apiBase() + r.markdown_url)}" download>下载 .md</a>
       </li>`).join('')}
     </ul>
    </details>
   `;
   box.querySelectorAll('[data-run]').forEach(el => {
    el.onclick = async () => {
     const rid = el.dataset.run;
     try {
      const r = await fetch(`${apiBase()}/api/job-intel/runs/${encodeURIComponent(rid)}`);
      if (!r.ok) throw new Error('读取失败');
      lastResult = await r.json();
      renderResults(dialog, lastResult);
     } catch {
      renderSearchForm(dialog, '未能读取该历史报告，请确认本机服务正在运行。');
     }
    };
   });
  } catch {
   // Offline or standalone file mode: keep silent until user submits
  }
 }

 function renderLoading(dialog, prompt) {
  dialog.classList.add('ji-dialog');
  dialog.innerHTML = `
   <div class="ji-head">
    <div>
     <small class="ji-kicker">job-intelligence-cn 运行中</small>
     <h2 id="bookTitle">正在核验全国公开招聘来源…</h2>
    </div>
   </div>
   <div class="ji-loading">
    <span class="ji-spinner" aria-hidden="true"></span>
    <div>
     <p><strong>检索提示词：</strong>${esc(prompt)}</p>
     <p class="ji-note">正在依次执行：提示词解析 → 候选来源筛选 → 实时 robots/反爬门禁探测 → 低频采集与脱敏 → 生成 <code>job_intelligence.md</code> 与自动审计。通常需要 15–60 秒。</p>
    </div>
   </div>
  `;
 }

 function renderResults(dialog, data) {
  dialog.classList.add('ji-dialog');
  const s = data?.summary || {};
  const parsed = data?.parsed_prompt || {};
  const records = Array.isArray(data?.records) ? data.records : [];
  const probes = Array.isArray(data?.probes) ? data.probes : [];
  const blockedProbes = probes.filter(p => p.status !== 'pass');
  const dlUrl = `${apiBase()}${data?.markdown_url || ''}`;
  const auditStatus = data?.audit?.status || 'UNKNOWN';
  const auditScope = data?.audit_scope || '原始产物审计';

  const parsedTags = [];
  if (parsed.nationwide) parsedTags.push('范围：全国');
  (parsed.region_groups || []).forEach(g => parsedTags.push(g));
  (parsed.cities || []).forEach(c => parsedTags.push(c));
  (parsed.provinces || []).forEach(p => { if (!(parsed.cities || []).includes(p)) parsedTags.push(p); });
  (parsed.industries || []).forEach(i => parsedTags.push(i));
  (parsed.employment_types || []).forEach(e => parsedTags.push(e));
  (parsed.keywords || []).forEach(k => parsedTags.push(`#${k}`));

  const cardsHtml = records.length ? records.map((rec, idx) => {
   const href = safeHref(rec.url);
   const isSummaryPage = rec.record_type === 'recruitment_page';
   const displayTitle = String(rec.display_title || rec.title || '未命名条目');
   const displayExcerpt = String(rec.display_excerpt || '').trim();
   const displayNote = String(rec.display_note || '').trim();
   const kwHits = Array.isArray(rec.matched_keywords) ? rec.matched_keywords : [];
   const indTags = Array.isArray(rec.industries) ? rec.industries : [];
   return `
    <article class="ji-card">
     <div class="ji-card-top">
      <span class="ji-badge ${isSummaryPage ? 'is-page' : 'is-notice'}">${isSummaryPage ? '招聘汇总页' : '公告/职位线索'}</span>
      ${rec.employment_type ? `<span class="ji-badge is-emp">${esc(rec.employment_type)}</span>` : ''}
      ${kwHits.map(k => `<span class="ji-badge is-hit">命中：${esc(k)}</span>`).join('')}
     </div>
     <h3>${idx + 1}. ${esc(displayTitle)}</h3>
     <dl class="ji-meta">
      <div><dt>来源</dt><dd>${esc(rec.source_name || '未标注')}</dd></div>
      <div><dt>来源归属地</dt><dd>${esc(regionLabel(rec))}</dd></div>
      <div><dt>行业标签</dt><dd>${esc(indTags.join('、') || '综合就业')}</dd></div>
      <div><dt>日期</dt><dd class="ji-dates"><span>发布：${esc(rec.published_at || '未识别')}</span><span>截止：${esc(rec.deadline || '未识别')}</span></dd></div>
     </dl>
     ${displayNote ? `<p class="ji-page-note">${esc(displayNote)}</p>` : ''}
     ${displayExcerpt ? `<p class="ji-excerpt">${esc(displayExcerpt)}</p>` : ''}
     <div class="ji-card-foot">
      <span class="ji-conf">${rec.extraction_confidence === 'medium' ? '已定位详情与日期' : '需人工核对原文'}</span>
      ${href ? `<a class="ji-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer">打开官方原文 ↗</a>` : ''}
     </div>
    </article>
   `;
  }).join('') : `
   <div class="ji-empty">
    <p><strong>本次没有取得符合门禁与时间条件的条目。</strong></p>
    <p class="ji-note">这不代表目标地区或行业没有招聘。你可以展开下方「来源门禁与未覆盖原因」查看拦截情况，或放宽时间窗口/增加来源上限后重试。</p>
   </div>
  `;

  dialog.innerHTML = `
   <div class="ji-head">
    <div>
     <small class="ji-kicker">${esc(data?.scope || '公开招聘样本 · 零评分')} · ${esc(auditScope)} ${esc(auditStatus)}</small>
     <h2 id="bookTitle">${esc(data?.title || '求职情报')}</h2>
    </div>
    <button type="button" class="ji-close" data-ji="close" aria-label="关闭">×</button>
   </div>
   <div class="ji-summary-bar">
    <div><b>${s.total_records ?? 0}</b><span>去重条目</span></div>
    <div><b>${s.job_notice_count ?? 0}</b><span>公告/线索</span></div>
    <div><b>${s.recruitment_page_count ?? 0}</b><span>汇总页</span></div>
    <div><b>${s.probe_pass ?? 0} / ${s.probed_count ?? 0}</b><span>通过门禁来源</span></div>
    <div><b>${s.unknown_date_count ?? 0}</b><span>日期未识别</span></div>
   </div>
   ${parsed.raw_prompt ? `<p class="ji-prompt-echo"><strong>你的提示词：</strong>${esc(parsed.raw_prompt)}</p>` : ''}
   ${data?.career_context ? `<p class="ji-context"><strong>关联探索方向：</strong>${esc(data.career_context)}</p>` : ''}
   ${renderTagRow(parsedTags)}
   <p class="ji-disclaimer">${esc(data?.notice || '')}</p>
   <section class="ji-list" aria-label="优先核对的招聘机会">
    ${cardsHtml}
   </section>
   <details class="ji-gates">
    <summary>来源门禁与未覆盖原因（需复核 ${s.probe_review ?? 0} · 剔除/失败 ${s.probe_fail ?? 0}）</summary>
    ${blockedProbes.length ? `
     <ul class="ji-probe-list">
      ${blockedProbes.map(p => `<li><strong>${esc(p.name)}</strong> <span class="ji-status is-${esc(p.status)}">${esc(p.status)}</span> — ${esc((p.reasons || []).join('；') || '未说明')}</li>`).join('')}
     </ul>
    ` : '<p class="ji-note">本次探测的来源全部通过门禁。</p>'}
   </details>
   <details class="ji-raw-md">
    <summary>预览原始 Markdown 抓取报告（job_intelligence.md）</summary>
    <pre>${esc(data?.markdown || '')}</pre>
   </details>
   <div class="ji-actions">
    <button type="button" class="ji-btn" data-ji="new-search">调整提示词重搜</button>
    <button type="button" class="ji-btn" data-ji="eigenflux">让 EigenFlux 持续广播关注</button>
    <a class="ji-btn ji-prime" href="${esc(dlUrl)}" download="job_intelligence_${esc(data?.run_id || 'report')}.md">下载报告 (.md)</a>
    <button type="button" class="ji-btn" data-ji="close">返回手记</button>
   </div>
  `;

  dialog.scrollTop = 0;
  dialog.querySelectorAll('[data-ji]').forEach(btn => {
   btn.onclick = () => {
    const act = btn.dataset.ji;
    if (act === 'close') dialog.close();
    else if (act === 'new-search') renderSearchForm(dialog);
    else if (act === 'eigenflux') {
     window.orbiEigenFlux?.open({
      track: currentContext.track,
      searchPrompt: parsed.raw_prompt || '',
     });
    }
   };
  });
 }

 async function runSearch(dialog) {
  if (busy) return;
  const prompt = ($('jiPrompt')?.value || '').trim();
  if (prompt.length < 2) return;
  const days = Number($('jiDays')?.value || 30);
  const maxSources = Number($('jiMaxSources')?.value || 10);
  const includeNational = Boolean($('jiIncludeNat')?.checked);

  busy = true;
  renderLoading(dialog, prompt);
  try {
   const res = await fetch(`${apiBase()}/api/job-intel/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
     prompt,
     career_context: currentContext.careerContext || '',
     days,
     max_sources: maxSources,
     max_details_per_source: 8,
     include_national: includeNational,
    }),
   });
   const payload = await res.json().catch(() => ({}));
   if (!res.ok) {
    throw new Error(payload?.detail || `HTTP ${res.status}`);
   }
   lastResult = payload;
   renderResults(dialog, payload);
  } catch (err) {
   const msg = err?.message || '无法连接本机检索服务。';
   const hint = msg.includes('Failed to fetch')
    ? '无法连接本机后端服务。请通过 `python start.py` 启动项目后再触发实时检索（离线双击 HTML 时无法联网爬取）。'
    : msg;
   renderSearchForm(dialog, hint);
  } finally {
   busy = false;
  }
 }

 function open(options = {}) {
  const dialog = $('logbook');
  if (!dialog) return;
  currentContext = {
   track: options.track || '',
   careerContext: options.careerContext || '',
  };
  if (options.showLast && lastResult) renderResults(dialog, lastResult);
  else renderSearchForm(dialog);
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
