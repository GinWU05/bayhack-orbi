"""
FastAPI router for user-triggered job intelligence search powered by the
`job-intelligence-cn` skill.

Flow:
  Career exploration report / journal -> user enters free-form prompt ->
  POST /api/job-intel/search -> runs `job_intel.py` (parse-prompt, sources,
  probe, collect, render, audit) -> persists `job_intelligence.md` ->
  returns structured JSON + markdown + download URL for frontend rendering.
"""

from __future__ import annotations

import asyncio
import datetime as dt
import json
import logging
import os
import re
import subprocess
import sys
import uuid
from collections import Counter
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

logger = logging.getLogger("orbi.job_intel_routes")

RUN_ID_RE = re.compile(r"^[A-Za-z0-9_-]{4,64}$")


def resolve_job_intel_skill_dir(repo_root: Path) -> Path | None:
    """Locate the `job-intelligence-cn` skill directory without hardcoding a single machine path."""
    env_raw = os.getenv("JOB_INTEL_SKILL_DIR", "").strip()
    candidates: list[Path] = []
    if env_raw:
        env_path = Path(env_raw)
        candidates.append(env_path if env_path.is_absolute() else (repo_root / env_path).resolve())
    candidates.extend([
        repo_root / "job-intelligence-cn",
        repo_root.parent / "job-intelligence-cn",
        Path.home() / ".zcode" / "skills" / "job-intelligence-cn",
        Path.home() / ".agents" / "skills" / "job-intelligence-cn",
    ])
    for cand in candidates:
        if (cand / "scripts" / "job_intel.py").is_file():
            return cand.resolve()
    return None


def _run_skill_cmd(script_path: Path, args: list[str], *, timeout: int = 180) -> tuple[int, str, str]:
    cmd = [sys.executable, "-I", str(script_path), *args]
    proc = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
    )
    return proc.returncode, proc.stdout.strip(), proc.stderr.strip()


def _read_json(path: Path, default: Any = None) -> Any:
    if not path.is_file():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def _read_jsonl(path: Path) -> list[dict[str, Any]]:
    if not path.is_file():
        return []
    items: list[dict[str, Any]] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            items.append(json.loads(line))
        except Exception:
            continue
    return items


def _sort_records_for_frontend(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    today = dt.date.today().isoformat()

    def key(rec: dict[str, Any]) -> tuple[int, int, str, str]:
        deadline = str(rec.get("deadline") or "9999-12-31")
        actionable = 0 if today <= deadline < "9999-12-31" else 1
        has_kw = 0 if (rec.get("matched_keywords") or []) else 1
        return (has_kw, actionable, deadline, str(rec.get("published_at") or "0000-00-00"))

    return sorted(records, key=key)


def _annotate_records(records: list[dict[str, Any]], parsed: dict[str, Any]) -> list[dict[str, Any]]:
    kws = [str(k).strip() for k in (parsed.get("keywords") or []) if str(k).strip()]
    emps = {str(e).strip() for e in (parsed.get("employment_types") or []) if str(e).strip()}
    for rec in records:
        if not kws and not emps:
            rec.setdefault("matched_keywords", [])
            continue
        hay = " ".join([
            str(rec.get("title") or ""),
            str(rec.get("list_title") or ""),
            str(rec.get("employer") or ""),
            str(rec.get("source_name") or ""),
            str(rec.get("evidence_excerpt") or ""),
            " ".join(rec.get("industries") or []),
            str(rec.get("employment_type") or ""),
        ]).lower()
        hits = [kw for kw in kws if kw.lower() in hay]
        if emps and rec.get("employment_type") in emps and rec["employment_type"] not in hits:
            hits.insert(0, rec["employment_type"])
        rec["matched_keywords"] = hits
    return _sort_records_for_frontend(records)


def _clean_inline(value: Any, limit: int = 240) -> str:
    text = re.sub(r"\s+", " ", str(value or "")).strip()
    if len(text) <= limit:
        return text
    return text[:limit - 1].rstrip(" ，,；;。.") + "…"


def _source_label(rec: dict[str, Any]) -> str:
    source = _clean_inline(rec.get("source_name"), 160)
    source = re.sub(r"\s*[-–—|｜]\s*招聘$", "", source).strip()
    if source:
        return source
    employer = _clean_inline(rec.get("employer"), 160)
    return re.split(r"\s+/\s+", employer)[0].strip() if employer else ""


def _region_label(rec: dict[str, Any]) -> str:
    regs = rec.get("regions") or []
    if not regs:
        return "全国/未限定"
    labels = {
        "/".join(x for x in (str(r.get("province", "")), str(r.get("city", ""))) if x)
        for r in regs
    }
    return "；".join(sorted(label for label in labels if label)) or "未标注"


def _notice_excerpt(value: Any, limit: int = 240) -> str:
    text = str(value or "")
    marker = re.search(r"招聘对象|招聘岗位|报名时间|工作职责|岗位职责|职位描述|任职要求|职位要求|岗位要求|任职资格", text)
    if not marker:
        return ""
    return _clean_inline(text[marker.start():], limit)


def _present_records(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    presented = []
    for rec in records:
        item = dict(rec)
        title = _clean_inline(rec.get("title")) or "未命名条目"
        if rec.get("record_type") == "recruitment_page":
            source = _source_label(rec)
            item["display_title"] = f"{source}｜招聘汇总" if source else f"{title}（招聘汇总）"
            item["display_excerpt"] = ""
            item["display_note"] = "该页面为招聘汇总页，具体职位、要求和日期请以官方原文为准。"
        else:
            item["display_title"] = title
            item["display_excerpt"] = _notice_excerpt(rec.get("evidence_excerpt"))
            item["display_note"] = ""
        presented.append(item)
    return presented


def _table_cell(value: Any) -> str:
    return _clean_inline(value, 1000).replace("|", "\\|")


def _render_presentation_markdown(
    *,
    title: str,
    scope: str,
    career_context: str,
    parsed: dict[str, Any],
    summary: dict[str, Any],
    records: list[dict[str, Any]],
    probes: list[dict[str, Any]],
) -> str:
    """Build the project display report without altering the skill's raw artifact."""
    keywords = list(dict.fromkeys(
        str(k).strip()
        for k in list(parsed.get("employment_types") or []) + list(parsed.get("keywords") or [])
        if str(k).strip()
    ))
    lines = [
        f"# {title}",
        "",
        "> 本报告只整理公开招聘信息，是本次来源与时间范围内的样本，不代表完整就业市场；不打分、不算适合度百分比、不作录用概率或职业判决；岗位有效性、编制、薪酬与截止日期请以原页面为准。",
        "",
        "## 一、检索范围与本期概览",
        "",
        f"- **生成时间**：{summary.get('created_at') or '未记录'}",
    ]
    if parsed.get("raw_prompt"):
        lines.append(f"- **用户主动提示词**：{_clean_inline(parsed['raw_prompt'], 500)}")
    if career_context:
        lines.append(f"- **关联探索方向（非判决，仅作行动参照）**：{_clean_inline(career_context)}")
    lines += [
        f"- **检索范围**：{_clean_inline(scope, 500)}",
        f"- **时间窗口**：近 {summary.get('days', 45)} 天；未识别发布日期的条目单独标注，未擅自补日期。",
        f"- **去重后信息条目**：{len(records)} 条，其中公告/职位线索 {summary['job_notice_count']} 条、招聘汇总页 {summary['recruitment_page_count']} 个；均不直接等同于招聘人数。",
        f"- **实际贡献条目来源**：{summary['contributing_sources']} 个；完成门禁探测：{summary['probed_count']} 个。",
        f"- **发布日期未识别**：{summary['unknown_date_count']} 条。",
    ]
    if keywords:
        lines.append(f"- **提示词关键词命中（仅前置排序，不打分）**：{summary['keyword_hit_count']} / {len(records)} 条命中（关键词：{'、'.join(keywords)}）。")
    lines += ["- **结构化数据**：`jobs.jsonl`。", "", "## 二、优先核对的招聘机会", ""]
    if not records:
        lines += ["本次没有取得符合门禁与时间条件的条目。这不代表目标地区或行业没有招聘；请根据第五节的未覆盖原因改用官方人工检索。", ""]
    for index, rec in enumerate(records, 1):
        is_page = rec.get("record_type") == "recruitment_page"
        lines += [
            f"### {index}. {rec['display_title']}",
            "",
            f"- **条目类型**：{'招聘汇总页，不按多个岗位计数' if is_page else '公告/职位线索'}",
            f"- **来源**：{_clean_inline(rec.get('source_name')) or '未标注'}",
            f"- **地区（来源归属，不一定是工作地）**：{_region_label(rec)}",
            f"- **行业标签**：{'、'.join(rec.get('industries') or ['综合就业'])}",
        ]
        if rec.get("employment_type"):
            lines.append(f"- **就业类型（原文识别）**：{_clean_inline(rec['employment_type'])}")
        if rec.get("matched_keywords"):
            lines.append(f"- **命中提示词关键词**：{'、'.join(rec['matched_keywords'])}")
        lines += [
            f"- **发布日期**：{rec.get('published_at') or '未识别，请核对'}",
            f"- **截止日期**：{rec.get('deadline') or '未识别，请核对'}",
            f"- **原文与申请入口**：{rec.get('url') or rec.get('application_url') or '未标注'}",
        ]
        if rec.get("display_note"):
            lines.append(f"- **条目说明**：{rec['display_note']}")
        if rec.get("display_excerpt"):
            lines.append(f"- **内容摘要**：{rec['display_excerpt']}")
        lines += [
            f"- **提取说明**：{'已定位详情页并识别日期' if rec.get('extraction_confidence') == 'medium' else '信息仍需人工核对；未补全未知字段'}",
            "",
        ]
    lines += [
        "## 三、行业与地区分布（仅本次样本）",
        "",
        "### 行业标签",
        "",
        "> 多标签条目会分别计数，因此合计可能大于去重条目数；该表不能外推为市场占比。",
        "",
        "| 行业 | 条目数 |",
        "|---|---:|",
    ]
    lines += [f"| {_table_cell(row['name'])} | {row['count']} |" for row in summary["industry_counts"]]
    lines += ["", "### 来源地区", "", "| 地区 | 条目数 |", "|---|---:|"]
    lines += [f"| {_table_cell(row['name'])} | {row['count']} |" for row in summary["region_counts"]]
    lines += [
        "",
        "## 四、情报解读与行动建议",
        "",
        "- 先核对有明确截止日期且临近的岗位，再处理长期有效或未标日期的招聘页面。",
        "- 对日期未识别、仅有招聘汇总页或提取置信度较低的条目，打开官方原文核实，不把旧页面当作新增岗位。",
        "- 地区字段默认是来源归属，不等于实际工作地；工作地点、编制、薪酬和学历要求未识别时保持未知。",
        "- 若用于个人投递，应结合你的实际意愿、报告中的探索方向与原文条件做二次核验；不打分、不编造“最适合”结论。",
        "",
        "## 五、来源门禁与未覆盖范围",
        "",
        f"门禁结果：通过 {summary['probe_pass']}；需人工复核（未采集） {summary['probe_review']}；剔除或失败 {summary['probe_fail']}。",
        "",
        "| 未覆盖/需复核来源 | 状态 | 原因 |",
        "|---|---|---|",
    ]
    for probe in probes:
        if probe.get("status") == "pass":
            continue
        reasons = "；".join(probe.get("reasons") or []) or "未说明"
        lines.append(f"| {_table_cell(probe.get('name') or '未命名来源')} | {_table_cell(probe.get('status') or 'unknown')} | {_table_cell(reasons)} |")
    lines += [
        "",
        "## 六、来源与使用限制",
        "",
        "- 只访问公开页面并重新检查 robots.txt；遇到验证码、WAF、登录墙、禁止抓取/转载、跨站跳转或无法确认的规则即停止，不绕过技术措施。",
        "- 已过滤邮箱、电话、微信号、联系人姓名等字段；申请请通过官方原文或官方招聘系统完成。",
        "- 报告中的数量只描述本次采集样本。没有采集到不等于没有岗位，样本分布不等于市场趋势，也不提供录用概率、适合度打分或“保过”判断。",
        "- 历史来源库只是候选索引，不代表网站今天仍允许自动化访问；每次运行都要以本次门禁结果为准。",
        "",
    ]
    return "\n".join(lines)


def _format_run_payload(run_dir: Path, run_id: str) -> dict[str, Any]:
    parsed = _read_json(run_dir / "parsed_prompt.json", {}) or {}
    meta = _read_json(run_dir / "meta.json", {}) or {}
    probes = _read_json(run_dir / "probes.json", []) or []
    collection = _read_json(run_dir / "collection.json", {}) or {}
    audit = _read_json(run_dir / "audit.json", {}) or {}
    records = _present_records(_annotate_records(_read_jsonl(run_dir / "jobs.jsonl"), parsed))

    probe_counts = Counter(str(p.get("status") or "unknown") for p in probes)
    industry_counts = Counter(
        ind for rec in records for ind in (rec.get("industries") or ["综合就业"])
    )
    region_counts = Counter()
    for rec in records:
        region_counts[_region_label(rec)] += 1

    compact_probes = [
        {
            "name": (p.get("source") or {}).get("name") or "未命名来源",
            "url": (p.get("source") or {}).get("url") or "",
            "status": p.get("status") or "unknown",
            "reasons": p.get("reasons") or [],
        }
        for p in probes
    ]

    summary = {
        "total_records": len(records),
        "job_notice_count": sum(1 for r in records if r.get("record_type") == "job_notice"),
        "recruitment_page_count": sum(1 for r in records if r.get("record_type") == "recruitment_page"),
        "contributing_sources": len({r.get("source_name") for r in records if r.get("source_name")}),
        "unknown_date_count": sum(1 for r in records if not r.get("published_at")),
        "keyword_hit_count": sum(1 for r in records if r.get("matched_keywords")),
        "selected_source_count": meta.get("selected_source_count", len(probes)),
        "total_candidate_count": meta.get("total_candidate_count", len(probes)),
        "probed_count": len(probes),
        "probe_pass": probe_counts.get("pass", 0),
        "probe_review": probe_counts.get("review", 0),
        "probe_fail": probe_counts.get("fail", 0),
        "days": meta.get("days", parsed.get("days", 45)),
        "created_at": meta.get("created_at") or collection.get("created_at") or "",
        "industry_counts": [{"name": k, "count": v} for k, v in industry_counts.most_common()],
        "region_counts": [{"name": k, "count": v} for k, v in region_counts.most_common()],
    }
    markdown = _render_presentation_markdown(
        title=meta.get("title") or "求职情报｜公开招聘机会",
        scope=meta.get("scope") or "",
        career_context=meta.get("career_context") or "",
        parsed=parsed,
        summary=summary,
        records=records,
        probes=compact_probes,
    )

    return {
        "ok": True,
        "run_id": run_id,
        "title": meta.get("title") or "求职情报｜公开招聘机会",
        "scope": meta.get("scope") or "",
        "career_context": meta.get("career_context") or "",
        "parsed_prompt": parsed,
        "summary": summary,
        "records": records,
        "probes": compact_probes,
        "issues": collection.get("issues") or [],
        "audit": audit,
        "audit_scope": "原始采集产物",
        "markdown": markdown,
        "markdown_url": f"/api/job-intel/runs/{run_id}/report.md",
        "notice": "本结果仅整理公开招聘页面样本，不打分、不算适合度百分比、不作录用概率或职业判决；具体条件以官方原文为准。",
    }


def _execute_job_intel_search(
    skill_dir: Path,
    runs_root: Path,
    *,
    prompt: str,
    career_context: str,
    days: int | None,
    max_sources: int,
    max_details_per_source: int,
    include_national: bool,
) -> dict[str, Any]:
    script_path = skill_dir / "scripts" / "job_intel.py"
    ts = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    run_id = f"{ts}-{uuid.uuid4().hex[:6]}"
    run_dir = runs_root / run_id
    evidence_dir = run_dir / "evidence"
    run_dir.mkdir(parents=True, exist_ok=True)
    evidence_dir.mkdir(parents=True, exist_ok=True)

    # 1. Parse free-form user prompt into deterministic criteria
    parsed_path = run_dir / "parsed_prompt.json"
    rc, out, err = _run_skill_cmd(
        script_path,
        ["parse-prompt", "--prompt", prompt, "--output", str(parsed_path)],
        timeout=30,
    )
    if rc != 0:
        raise RuntimeError(f"提示词解析失败：{err or out}")
    parsed = _read_json(parsed_path, {}) or {}
    effective_days = int(days if days is not None else (parsed.get("days") or 45))

    # 2. Filter candidate sources (full match count vs bounded live probe count)
    all_selected_path = run_dir / "all_selected_sources.json"
    selected_path = run_dir / "selected_sources.json"
    nat_flag = "--include-national" if include_national else "--no-include-national"
    rc, out, err = _run_skill_cmd(
        script_path,
        ["sources", "--prompt", prompt, nat_flag, "--limit", "0", "--output", str(all_selected_path)],
        timeout=30,
    )
    if rc != 0:
        raise RuntimeError(f"候选来源筛选失败：{err or out}")
    all_selected = _read_json(all_selected_path, []) or []
    total_candidate_count = len(all_selected)

    # Prioritize employer_official / government / industry_association when capping for interactive UI latency
    priority_order = {
        "employer_official": 0,
        "government": 1,
        "public_platform": 2,
        "industry_association": 3,
        "vertical_site": 4,
        "aggregator": 5,
    }
    ordered_sources = sorted(
        all_selected,
        key=lambda s: priority_order.get(str(s.get("source_type") or ""), 9),
    )
    capped_sources = ordered_sources[:max_sources] if max_sources > 0 else ordered_sources
    selected_path.write_text(json.dumps(capped_sources, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # 3. Live compliance probe (robots.txt / WAF / login / copyright)
    probes_path = run_dir / "probes.json"
    if capped_sources:
        rc, out, err = _run_skill_cmd(
            script_path,
            [
                "probe",
                "--registry", str(selected_path),
                "--workers", "4",
                "--delay", "1.5",
                "--timeout", "12",
                "--output", str(probes_path),
            ],
            timeout=150,
        )
        if rc != 0:
            raise RuntimeError(f"实时合规探测失败：{err or out}")
    else:
        probes_path.write_text("[]\n", encoding="utf-8")

    # 4. Low-frequency collection on passed sources only
    jobs_path = run_dir / "jobs.jsonl"
    col_path = run_dir / "collection.json"
    rc, out, err = _run_skill_cmd(
        script_path,
        [
            "collect",
            "--probes", str(probes_path),
            "--output", str(jobs_path),
            "--collection-log", str(col_path),
            "--evidence-dir", str(evidence_dir),
            "--days", str(effective_days),
            "--max-details-per-source", str(max_details_per_source),
            "--workers", "3",
            "--delay", "1.5",
            "--timeout", "12",
        ],
        timeout=240,
    )
    if rc != 0:
        raise RuntimeError(f"公开岗位采集失败：{err or out}")

    # 5. Build readable scope & title and render the Markdown report
    area_parts = list(parsed.get("cities") or []) + list(parsed.get("provinces") or [])
    area_label = "全国" if parsed.get("nationwide") else ("、".join(area_parts[:4]) or "用户指定范围")
    ind_label = "、".join((parsed.get("industries") or [])[:3]) or "综合行业"
    emp_label = "、".join(parsed.get("employment_types") or [])
    title_core = f"{area_label} · {ind_label}" + (f" · {emp_label}" if emp_label else "")
    title = f"求职情报｜{title_core}"
    scope = f"{area_label}；{ind_label}" + (f"；{emp_label}" if emp_label else "") + f"；近{effective_days}天；实时探测 {len(capped_sources)} / {total_candidate_count} 个候选来源"

    report_path = run_dir / "job_intelligence.md"
    render_args = [
        "render",
        "--jobs", str(jobs_path),
        "--probes", str(probes_path),
        "--title", title,
        "--scope", scope,
        "--prompt", prompt,
        "--days", str(effective_days),
        "--data-link", "jobs.jsonl",
        "--output", str(report_path),
    ]
    if career_context:
        render_args.extend(["--career-context", career_context])
    rc, out, err = _run_skill_cmd(script_path, render_args, timeout=30)
    if rc != 0:
        raise RuntimeError(f"Markdown 报告生成失败：{err or out}")

    # 6. Automatic audit (structure, PII, zero-scoring guard)
    audit_path = run_dir / "audit.json"
    rc_audit, out_audit, err_audit = _run_skill_cmd(
        script_path,
        ["audit", "--report", str(report_path), "--jobs", str(jobs_path)],
        timeout=30,
    )
    try:
        audit_data = json.loads(out_audit) if out_audit else {"status": "FAIL", "errors": [err_audit or "empty audit"]}
    except Exception:
        audit_data = {"status": "PASS" if rc_audit == 0 else "FAIL", "raw": out_audit or err_audit}
    audit_path.write_text(json.dumps(audit_data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    meta = {
        "run_id": run_id,
        "title": title,
        "scope": scope,
        "prompt": prompt,
        "career_context": career_context,
        "days": effective_days,
        "total_candidate_count": total_candidate_count,
        "selected_source_count": len(capped_sources),
        "created_at": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat(),
    }
    (run_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    return _format_run_payload(run_dir, run_id)


class JobIntelSearchRequest(BaseModel):
    prompt: str = Field(..., min_length=2, max_length=500)
    career_context: str = Field(default="", max_length=240)
    days: int | None = Field(default=None, ge=1, le=365)
    max_sources: int = Field(default=10, ge=1, le=40)
    max_details_per_source: int = Field(default=8, ge=1, le=20)
    include_national: bool = True


def create_job_intel_router(repo_root: Path) -> APIRouter:
    router = APIRouter(prefix="/api/job-intel", tags=["job-intel"])
    runs_root = repo_root / "backend" / "data" / "job_intel"
    runs_root.mkdir(parents=True, exist_ok=True)
    search_lock = asyncio.Semaphore(2)

    @router.get("/status")
    async def job_intel_status() -> dict[str, Any]:
        skill_dir = resolve_job_intel_skill_dir(repo_root)
        recent: list[dict[str, Any]] = []
        if runs_root.is_dir():
            for child in sorted(runs_root.iterdir(), reverse=True)[:10]:
                if not child.is_dir() or not RUN_ID_RE.match(child.name):
                    continue
                meta = _read_json(child / "meta.json", {}) or {}
                if (child / "job_intelligence.md").is_file():
                    recent.append({
                        "run_id": child.name,
                        "title": meta.get("title") or child.name,
                        "prompt": meta.get("prompt") or "",
                        "created_at": meta.get("created_at") or "",
                        "markdown_url": f"/api/job-intel/runs/{child.name}/report.md",
                    })
        return {
            "ok": True,
            "skill_ready": skill_dir is not None,
            "skill_name": "job-intelligence-cn",
            "recent_runs": recent,
        }

    @router.post("/search")
    async def job_intel_search(req: JobIntelSearchRequest) -> dict[str, Any]:
        skill_dir = resolve_job_intel_skill_dir(repo_root)
        if skill_dir is None:
            raise HTTPException(
                status_code=503,
                detail="服务端未找到 job-intelligence-cn 技能目录，请设置 JOB_INTEL_SKILL_DIR 或放置技能文件。",
            )
        prompt = req.prompt.strip()
        if len(prompt) < 2:
            raise HTTPException(status_code=400, detail="请输入你的目标城市、方向或岗位关键词。")
        async with search_lock:
            try:
                return await asyncio.to_thread(
                    _execute_job_intel_search,
                    skill_dir,
                    runs_root,
                    prompt=prompt,
                    career_context=req.career_context.strip(),
                    days=req.days,
                    max_sources=req.max_sources,
                    max_details_per_source=req.max_details_per_source,
                    include_national=req.include_national,
                )
            except subprocess.TimeoutExpired as exc:
                logger.warning("job-intel subprocess timed out: %s", exc)
                raise HTTPException(status_code=504, detail="实时检索超时，请减少本次探测来源数量后重试。") from exc
            except Exception as exc:
                logger.exception("job-intel search failed")
                raise HTTPException(status_code=500, detail=f"检索失败：{exc}") from exc

    @router.get("/runs/{run_id}")
    async def get_job_intel_run(run_id: str) -> dict[str, Any]:
        if not RUN_ID_RE.match(run_id):
            raise HTTPException(status_code=400, detail="无效的 run_id。")
        run_dir = (runs_root / run_id).resolve()
        if runs_root.resolve() not in run_dir.parents or not run_dir.is_dir():
            raise HTTPException(status_code=404, detail="未找到对应的检索记录。")
        return _format_run_payload(run_dir, run_id)

    @router.get("/runs/{run_id}/report.md")
    async def download_job_intel_markdown(run_id: str) -> Response:
        if not RUN_ID_RE.match(run_id):
            raise HTTPException(status_code=400, detail="无效的 run_id。")
        run_dir = (runs_root / run_id).resolve()
        report_path = run_dir / "job_intelligence.md"
        if runs_root.resolve() not in run_dir.parents or not report_path.is_file():
            raise HTTPException(status_code=404, detail="未找到对应的 Markdown 报告文件。")
        payload = _format_run_payload(run_dir, run_id)
        return Response(
            content=payload["markdown"],
            media_type="text/markdown; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="job_intelligence_{run_id}.md"'},
        )

    return router
