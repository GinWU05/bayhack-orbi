import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

import job_intel_routes as routes


def record(kind="recruitment_page", **overrides):
    item = {
        "record_type": kind,
        "title": "工作机会",
        "source_name": "上海市华诚律师事务所 - 招聘",
        "employer": "上海市华诚律师事务所",
        "url": "https://example.com/careers",
        "application_url": "https://example.com/careers",
        "regions": [{"province": "上海", "city": "上海"}],
        "industries": ["法律/律所"],
        "published_at": None,
        "deadline": None,
        "evidence_excerpt": "首页\n专业团队\n诉讼和争端解决",
        "extraction_confidence": "low",
        "matched_keywords": [],
    }
    item.update(overrides)
    return item


class PresentationRecordTests(unittest.TestCase):
    def present(self, item, keywords=None):
        parsed = {"keywords": keywords or [], "employment_types": []}
        return routes._present_records(routes._annotate_records([item], parsed))[0]

    def test_summary_page_keeps_keyword_but_not_navigation(self):
        item = self.present(record(), ["诉讼"])
        self.assertEqual(item["display_title"], "上海市华诚律师事务所｜招聘汇总")
        self.assertEqual(item["matched_keywords"], ["诉讼"])
        self.assertEqual(item["display_excerpt"], "")
        self.assertIn("具体职位、要求和日期", item["display_note"])
        self.assertIn("专业团队", item["evidence_excerpt"])

    def test_summary_title_without_source_uses_original_title(self):
        item = self.present(record(source_name="", employer=""))
        self.assertEqual(item["display_title"], "工作机会（招聘汇总）")

    def test_notice_excerpt_starts_at_hiring_marker(self):
        item = self.present(record(
            kind="job_notice",
            title="初级律师",
            evidence_excerpt="首页\n新闻动态\n工作职责：\n 起草法律文书\n任职要求：\n 法学本科",
        ))
        self.assertEqual(item["display_title"], "初级律师")
        self.assertEqual(item["display_excerpt"], "工作职责： 起草法律文书 任职要求： 法学本科")
        self.assertNotIn("首页", item["display_excerpt"])

    def test_notice_without_reliable_marker_has_no_excerpt(self):
        item = self.present(record(kind="job_notice", evidence_excerpt="首页\n新闻动态\n专业团队"))
        self.assertEqual(item["display_excerpt"], "")

    def test_notice_excerpt_is_bounded(self):
        item = self.present(record(kind="job_notice", evidence_excerpt="工作职责：" + "甲" * 400))
        self.assertLessEqual(len(item["display_excerpt"]), 240)
        self.assertTrue(item["display_excerpt"].endswith("…"))


class PresentationMarkdownTests(unittest.TestCase):
    def test_payload_rebuilds_markdown_without_touching_raw_artifacts(self):
        jobs = [
            record(),
            record(
                kind="job_notice",
                title="初级律师",
                url="https://example.com/junior",
                application_url="https://example.com/junior",
                evidence_excerpt="首页\n工作职责：\n 起草法律文书\n任职要求：\n 法学本科",
                extraction_confidence="medium",
            ),
        ]
        with tempfile.TemporaryDirectory() as tmp:
            run_dir = Path(tmp)
            raw_jobs = "\n".join(json.dumps(item, ensure_ascii=False) for item in jobs) + "\n"
            (run_dir / "jobs.jsonl").write_text(raw_jobs, encoding="utf-8")
            (run_dir / "parsed_prompt.json").write_text(json.dumps({
                "raw_prompt": "上海诉讼实习",
                "keywords": ["诉讼"],
                "employment_types": ["实习"],
                "days": 30,
            }, ensure_ascii=False), encoding="utf-8")
            (run_dir / "meta.json").write_text(json.dumps({
                "title": "求职情报｜上海 · 法律/律所 · 实习",
                "scope": "上海；法律/律所；实习；近30天",
                "career_context": "诉讼律师线",
                "days": 30,
                "created_at": "2026-12-19T14:36:24+00:00",
            }, ensure_ascii=False), encoding="utf-8")
            (run_dir / "probes.json").write_text("[]", encoding="utf-8")
            (run_dir / "collection.json").write_text("{}", encoding="utf-8")
            (run_dir / "audit.json").write_text('{"status":"PASS"}', encoding="utf-8")
            (run_dir / "job_intelligence.md").write_text("原始产物\n", encoding="utf-8")

            payload = routes._format_run_payload(run_dir, "test-run")
            markdown = payload["markdown"]

            self.assertIn("### 1. 上海市华诚律师事务所｜招聘汇总", markdown)
            self.assertIn("### 2. 初级律师", markdown)
            self.assertIn("- **内容摘要**：工作职责： 起草法律文书 任职要求： 法学本科", markdown)
            self.assertIn("- **条目说明**：该页面为招聘汇总页", markdown)
            self.assertIn("https://example.com/careers", markdown)
            self.assertEqual(payload["audit_scope"], "原始采集产物")
            self.assertEqual((run_dir / "job_intelligence.md").read_text(encoding="utf-8"), "原始产物\n")
            self.assertEqual((run_dir / "jobs.jsonl").read_text(encoding="utf-8"), raw_jobs)


if __name__ == "__main__":
    unittest.main()
