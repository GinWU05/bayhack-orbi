#!/usr/bin/env python3
"""
赛博烧饼 · 外挂 Markdown 理论知识库轻量检索工具（零第三方依赖）

默认挂载路径: /Users/jujun/Documents/赛博烧饼/Markdown
可通过环境变量 SHAOBING_KB_DIR 或命令行参数 --kb-dir 覆盖。
"""

import argparse
import json
import os
import re
import sys
from pathlib import Path

DEFAULT_KB_DIR = Path("/Users/jujun/Documents/赛博烧饼/Markdown")


def resolve_kb_dir(cli_dir: str | None) -> Path:
    if cli_dir:
        return Path(cli_dir).expanduser()
    env_dir = os.environ.get("SHAOBING_KB_DIR")
    if env_dir:
        return Path(env_dir).expanduser()
    return DEFAULT_KB_DIR


def list_kb_files(kb_dir: Path) -> list[dict]:
    if not kb_dir.exists():
        raise FileNotFoundError(f"知识库目录不存在: {kb_dir}")
    items = []
    for p in sorted(kb_dir.glob("*.md")):
        text = p.read_text(encoding="utf-8", errors="ignore")
        lines = text.splitlines()
        title = next(
            (l.strip().lstrip("#").strip() for l in lines[:30] if l.strip().startswith("#")),
            p.stem,
        )
        items.append(
            {
                "name": p.name,
                "path": str(p),
                "chars": len(text),
                "lines": len(lines),
                "title": title,
            }
        )
    return items


def search_kb(kb_dir: Path, query: str, limit: int = 8, context: int = 1) -> list[dict]:
    if not kb_dir.exists():
        raise FileNotFoundError(f"知识库目录不存在: {kb_dir}")

    terms = [t.strip() for t in re.split(r"\s+", query.strip()) if t.strip()]
    if not terms:
        return []

    hits = []
    for p in sorted(kb_dir.glob("*.md")):
        text = p.read_text(encoding="utf-8", errors="ignore")
        lines = text.splitlines()
        lower_lines = [l.lower() for l in lines]
        for idx, line_l in enumerate(lower_lines):
            score = sum(line_l.count(t.lower()) for t in terms)
            if score <= 0:
                continue
            all_match = all(t.lower() in line_l for t in terms)
            start = max(0, idx - context)
            end = min(len(lines), idx + context + 1)
            excerpt = "\n".join(
                f"L{ln+1}: {lines[ln].strip()}" for ln in range(start, end) if lines[ln].strip()
            )
            hits.append(
                {
                    "file": p.name,
                    "path": str(p),
                    "line": idx + 1,
                    "score": score + (2 if all_match else 0),
                    "excerpt": excerpt[:600],
                }
            )

    hits.sort(key=lambda x: (-x["score"], x["file"], x["line"]))
    # 去重过于密集的相邻命中，保持结果覆盖多份文献
    deduped = []
    seen_pos: dict[str, list[int]] = {}
    for h in hits:
        positions = seen_pos.setdefault(h["file"], [])
        if any(abs(h["line"] - pos) <= 3 for pos in positions):
            continue
        positions.append(h["line"])
        deduped.append(h)
        if len(deduped) >= limit:
            break
    return deduped


def read_slice(kb_dir: Path, file_hint: str, line_range: str) -> dict:
    if not kb_dir.exists():
        raise FileNotFoundError(f"知识库目录不存在: {kb_dir}")
    candidates = [p for p in sorted(kb_dir.glob("*.md")) if file_hint.lower() in p.name.lower()]
    if not candidates:
        raise FileNotFoundError(f"未找到包含「{file_hint}」的 Markdown 文件")
    target = candidates[0]
    lines = target.read_text(encoding="utf-8", errors="ignore").splitlines()
    m = re.match(r"^\s*(\d+)\s*[-:]\s*(\d+)\s*$", line_range)
    if not m:
        raise ValueError("行号范围格式应为 start-end，例如 1-60")
    start = max(1, int(m.group(1)))
    end = min(len(lines), int(m.group(2)))
    content = "\n".join(f"L{i}: {lines[i-1]}" for i in range(start, end + 1))
    return {
        "file": target.name,
        "path": str(target),
        "start": start,
        "end": end,
        "total_lines": len(lines),
        "content": content,
    }


def main():
    parser = argparse.ArgumentParser(description="检索赛博烧饼外挂 Markdown 理论知识库")
    parser.add_argument("--kb-dir", help=f"知识库目录路径（默认: {DEFAULT_KB_DIR}）")
    parser.add_argument("--list", action="store_true", help="列出知识库内全部 Markdown 文件")
    parser.add_argument("--query", "-q", help="按关键词检索语料片段")
    parser.add_argument("--limit", type=int, default=8, help="最大返回命中条数")
    parser.add_argument("--context", type=int, default=1, help="命中行上下文行数")
    parser.add_argument("--file", help="按文件名子串定位单个文件")
    parser.add_argument("--lines", default="1-60", help="配合 --file 使用的行号范围，例如 1-80")
    parser.add_argument("--json", action="store_true", help="以 JSON 格式输出")
    args = parser.parse_args()

    kb_dir = resolve_kb_dir(args.kb_dir)

    try:
        if args.list or (not args.query and not args.file):
            items = list_kb_files(kb_dir)
            if args.json:
                print(json.dumps({"kb_dir": str(kb_dir), "count": len(items), "files": items}, ensure_ascii=False, indent=2))
            else:
                print(f"知识库路径: {kb_dir}（共 {len(items)} 份 Markdown）")
                for it in items:
                    print(f"- {it['name']} | {it['lines']} 行 | {it['chars']} 字符 | {it['title'][:50]}")
            return

        if args.query:
            hits = search_kb(kb_dir, args.query, limit=args.limit, context=args.context)
            if args.json:
                print(json.dumps({"kb_dir": str(kb_dir), "query": args.query, "hits": hits}, ensure_ascii=False, indent=2))
            else:
                print(f"检索「{args.query}」命中 {len(hits)} 条（库: {kb_dir}）：")
                for i, h in enumerate(hits, 1):
                    print(f"\n[{i}] {h['file']} (L{h['line']})")
                    print(h["excerpt"])
            return

        if args.file:
            res = read_slice(kb_dir, args.file, args.lines)
            if args.json:
                print(json.dumps(res, ensure_ascii=False, indent=2))
            else:
                print(f"文件: {res['file']} (L{res['start']}-L{res['end']} / 共 {res['total_lines']} 行)")
                print(res["content"])
    except Exception as e:
        print(f"错误: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
