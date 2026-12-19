#!/usr/bin/env python3
"""
赛博烧饼 · 职业探索报告红线质检脚本
检查生成的报告文本是否违反：
1. 绝对零评分原则（禁止分数、适合度百分比、星级、等级、权重符号、排名）
2. 开放中立与人性关怀原则（禁止绝对化判决、贬损词、宿命论标签）
3. 基础结构完整性（是否包含核心板块、未观察留白提醒与免责说明）
"""

import re
import sys
from pathlib import Path

# 1. 评分/量化泄露模式（命中即违规）
SCORE_PATTERNS = [
    (r"\d+(?:\.\d+)?\s*%", "出现百分比（疑似适合度/匹配度/概率）"),
    (r"[★☆⭐]{2,}", "出现星级评分"),
    (r"(?:得分|总分|评分|分数|打分|计分|量化分|匹配分|推荐分|胜任力分)[：:\s]*[-+]?\d+", "出现数字得分"),
    (r"[-+]\s*[1-8]\s*分", "出现带正负号的分值"),
    (r"(?:综合|总体|最终|加权)(?:得分|评分|排名|分数)", "出现综合得分或排名"),
    (r"(?:第一名|第二名|第三名|TOP\s*[123]|首选排名|最佳职业)", "出现排名化表达"),
    (r"(?:推荐指数|匹配度|适合度|契合度|录用概率|胜任力等级|能力等级)", "出现评分/匹配度指标词"),
    (r"\b[SABCD]\s*级\b", "出现字母等级评定"),
    (r"(?:[-−]\s*8\s*[~～至]\s*\+?\s*8|[-−]\s*4\s*[~～至]\s*\+?\s*4)", "疑似暴露后台量表区间"),
    (r"(?:互动方式|任务方式|关注重点|节奏结构|成就反馈)\s*[：:=]?\s*[+-]\d", "疑似暴露维度原始权重分"),
]

# 2. 判决性/贬损性禁用词（命中即违规）
BANNED_PHRASES = [
    "你不适合",
    "不适合做",
    "不适合从事",
    "不适合学法",
    "只适合",
    "最适合的唯一",
    "应该放弃",
    "天生的",
    "命中注定",
    "能力较低",
    "得分较低",
    "能力不足",
    "执行力差",
    "执行力偏弱",
    "抗压能力差",
    "抗压弱",
    "性格缺陷",
    "性格存在缺陷",
    "缺乏耐心",
    "缺乏野心",
    "优柔寡断",
    "不够拼",
    "适合被录用",
    "录用建议",
    "淘汰",
]

# 3. 建议包含的核心要素（缺失仅提醒 warning，不阻塞但提示核查）
RECOMMENDED_MARKERS = [
    ("诉讼", "未提及「诉讼」方向"),
    ("非诉", "未提及「非诉」方向"),
    ("法官", "未提及「法官」方向"),
    ("检察", "未提及「检察」方向"),
    ("法务", "未提及「企业法务」方向"),
    ("法律科技", "未提及「法律科技」方向"),
    ("宏观", "未包含「宏观分析 / 政策风向」参考"),
    ("发改委", "未标明国家发改委政策来源参考"),
    ("验证", "未包含「待验证/小实验」探索性提示"),
    ("探索", "未体现「职业探索」定位"),
]


def audit_text(text: str) -> dict:
    errors = []
    warnings = []

    # 跳过免责/提示语里“不打分”本身的正常表述，仅对实际违规模式报错
    for lineno, line in enumerate(text.splitlines(), start=1):
        stripped = line.strip()
        if not stripped:
            continue

        for pattern, reason in SCORE_PATTERNS:
            for m in re.finditer(pattern, stripped, flags=re.IGNORECASE):
                # 排除“不是……适合度百分比”“绝不出现……评分”等元说明句式中的误报
                if reason == "出现评分/匹配度指标词" and any(
                    neg in stripped for neg in ("不提供", "不生成", "不是", "不计算", "不做", "不含", "绝不", "禁止", "没有")
                ):
                    continue
                if reason == "出现百分比（疑似适合度/匹配度/概率）" and any(
                    neg in stripped for neg in ("不是", "不生成", "不说", "绝不")
                ):
                    continue
                errors.append(f"L{lineno} [{reason}] 命中「{m.group(0)}」 -> {stripped}")

        for phrase in BANNED_PHRASES:
            if phrase in stripped:
                # 排除引用否定说明，例如“禁止说‘你不适合’”
                if any(q in stripped for q in (f"“{phrase}", f"「{phrase}", f"不说{phrase}", f"禁用{phrase}")):
                    continue
                errors.append(f"L{lineno} [禁用判词] 命中「{phrase}」 -> {stripped}")

    for keyword, msg in RECOMMENDED_MARKERS:
        if keyword not in text:
            warnings.append(f"[覆盖提醒] {msg}")

    # 检查是否存在“不用于招聘/仅用于个人职业探索”免责句
    if not ("不构成" in text or "仅用于" in text or "不用于招聘" in text):
        warnings.append("[边界提醒] 建议补充免责声明：本报告仅用于个人职业探索，不构成能力评估或录用依据。")

    return {"errors": errors, "warnings": warnings}


def main():
    if len(sys.argv) != 2:
        print("用法: python3 audit_report.py <报告文件路径>", file=sys.stderr)
        sys.exit(2)

    path = Path(sys.argv[1])
    if not path.exists():
        print(f"错误: 文件不存在 -> {path}", file=sys.stderr)
        sys.exit(2)

    text = path.read_text(encoding="utf-8")
    result = audit_text(text)

    if result["errors"]:
        print("FAIL：发现红线违规，请修改后再交付：")
        for e in result["errors"]:
            print("  -", e)
    else:
        print("PASS：未发现打分泄露或禁用判词。")

    if result["warnings"]:
        print("\n提示（供人工复核）：")
        for w in result["warnings"]:
            print("  -", w)

    sys.exit(1 if result["errors"] else 0)


if __name__ == "__main__":
    main()
