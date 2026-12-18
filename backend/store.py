"""
SQLite persistence store for the Orbi AI Pet Career Companion Agent.

Manages:
- Explicit user opt-in consent (memory, profile extraction, game tracking)
- Short-term working memory (multi-turn voice & text messages with emotion tags)
- Long-term episodic memory (session summaries, 14-day micro-experiments, milestones)
- 8-dimension structured user profile distinguishing confirmed facts vs. tentative inferences
- Game runs (pre-game choices, in-game evidence/actions, post-game debriefs)
"""

from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

PROFILE_DIMENSIONS: tuple[tuple[str, str, str], ...] = (
    ("basic_background", "基础背景", "年级、学校/专业方向、毕业时间、语言或考试准备等"),
    ("career_interests", "职业兴趣", "感兴趣的行业、法律细分领域、工作任务或跨学科方向"),
    ("value_preferences", "价值偏好", "看重的价值取向，如成长、稳定、自主性、收入、意义感、生活平衡"),
    ("work_style", "工作方式偏好", "独立研究/团队协作、表达/写作、节奏、充耗电触发点"),
    ("past_experiences", "既往经历", "实习、科研、竞赛、社团、打工或项目中的具体片段与体感"),
    ("constraints", "现实限制", "地域、经济、家庭期待、法考/学历门槛、时间线等客观边界"),
    ("job_search_needs", "求职需求", "当前求职阶段、目标岗位类型、简历/面试/渠道或信息缺口"),
    ("current_dilemmas", "当前职业困惑", "正在纠结的取舍、压力来源、卡点或尚未想通的问题"),
)

DIMENSION_KEYS = {item[0] for item in PROFILE_DIMENSIONS}
DIMENSION_LABELS = {item[0]: item[1] for item in PROFILE_DIMENSIONS}
VALID_ITEM_STATUSES = {"confirmed", "inferred", "rejected", "conflict"}
VALID_MEMORY_KINDS = {"session_summary", "game_reflection", "micro_experiment", "career_milestone"}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def _clean_text(val: Any, max_len: int = 400) -> str:
    if val is None:
        return ""
    return str(val).strip()[:max_len]


class OrbiStore:
    def __init__(self, db_path: Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._init_schema()

    def _init_schema(self) -> None:
        with self._lock:
            cur = self._conn.cursor()
            cur.execute("PRAGMA journal_mode=WAL;")
            cur.execute("PRAGMA foreign_keys=ON;")
            cur.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    user_id TEXT PRIMARY KEY,
                    display_name TEXT NOT NULL DEFAULT '',
                    consent_memory INTEGER NOT NULL DEFAULT 0,
                    consent_profile INTEGER NOT NULL DEFAULT 0,
                    consent_game INTEGER NOT NULL DEFAULT 0,
                    consent_decided INTEGER NOT NULL DEFAULT 0,
                    consent_updated_at TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    last_seen_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS messages (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id TEXT NOT NULL,
                    session_id TEXT NOT NULL,
                    channel TEXT NOT NULL DEFAULT 'text',
                    role TEXT NOT NULL,
                    content TEXT NOT NULL,
                    emotion TEXT NOT NULL DEFAULT '',
                    scene TEXT NOT NULL DEFAULT '',
                    extracted INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_messages_user_id ON messages(user_id, id DESC);
                CREATE INDEX IF NOT EXISTS idx_messages_unextracted ON messages(user_id, extracted, id);

                CREATE TABLE IF NOT EXISTS profile_items (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id TEXT NOT NULL,
                    dimension TEXT NOT NULL,
                    item_key TEXT NOT NULL,
                    value TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'inferred',
                    confidence REAL NOT NULL DEFAULT 0.7,
                    evidence_quote TEXT NOT NULL DEFAULT '',
                    verify_question TEXT NOT NULL DEFAULT '',
                    source TEXT NOT NULL DEFAULT 'chat',
                    conflict_value TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_profile_user_dim ON profile_items(user_id, dimension);

                CREATE TABLE IF NOT EXISTS memories (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id TEXT NOT NULL,
                    kind TEXT NOT NULL,
                    title TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'active',
                    due_hint TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_memories_user ON memories(user_id, id DESC);

                CREATE TABLE IF NOT EXISTS game_runs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id TEXT NOT NULL,
                    pack_id TEXT NOT NULL,
                    pack_title TEXT NOT NULL DEFAULT '',
                    entry_choice TEXT NOT NULL DEFAULT '',
                    asked_json TEXT NOT NULL DEFAULT '[]',
                    evidence_count INTEGER NOT NULL DEFAULT 0,
                    evidence_slots_json TEXT NOT NULL DEFAULT '[]',
                    pairs_json TEXT NOT NULL DEFAULT '[]',
                    request_count INTEGER NOT NULL DEFAULT 0,
                    draft_count INTEGER NOT NULL DEFAULT 0,
                    memo_excerpt TEXT NOT NULL DEFAULT '',
                    pref TEXT NOT NULL DEFAULT '',
                    debrief_summary TEXT NOT NULL DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'in_progress',
                    started_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_game_runs_user ON game_runs(user_id, id DESC);
                """
            )
            self._conn.commit()

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    # --- Users & Consent ---

    def ensure_user(self, user_id: str) -> dict[str, Any]:
        uid = _clean_text(user_id, 128) or "guest"
        now = utc_now_iso()
        with self._lock:
            row = self._conn.execute("SELECT * FROM users WHERE user_id = ?", (uid,)).fetchone()
            if row is None:
                self._conn.execute(
                    """
                    INSERT INTO users (user_id, created_at, last_seen_at)
                    VALUES (?, ?, ?)
                    """,
                    (uid, now, now),
                )
                self._conn.commit()
                row = self._conn.execute("SELECT * FROM users WHERE user_id = ?", (uid,)).fetchone()
            else:
                self._conn.execute("UPDATE users SET last_seen_at = ? WHERE user_id = ?", (now, uid))
                self._conn.commit()
            return self._row_to_user(row)

    def get_user(self, user_id: str) -> dict[str, Any]:
        return self.ensure_user(user_id)

    def update_consent(
        self,
        user_id: str,
        *,
        memory: bool | None = None,
        profile: bool | None = None,
        game: bool | None = None,
        display_name: str | None = None,
    ) -> dict[str, Any]:
        user = self.ensure_user(user_id)
        now = utc_now_iso()
        new_mem = int(memory) if memory is not None else int(user["consent"]["memory"])
        new_prof = int(profile) if profile is not None else int(user["consent"]["profile"])
        new_game = int(game) if game is not None else int(user["consent"]["game"])
        new_name = _clean_text(display_name, 32) if display_name is not None else user["display_name"]
        with self._lock:
            self._conn.execute(
                """
                UPDATE users
                SET display_name = ?,
                    consent_memory = ?,
                    consent_profile = ?,
                    consent_game = ?,
                    consent_decided = 1,
                    consent_updated_at = ?,
                    last_seen_at = ?
                WHERE user_id = ?
                """,
                (new_name, new_mem, new_prof, new_game, now, now, user["user_id"]),
            )
            self._conn.commit()
            row = self._conn.execute(
                "SELECT * FROM users WHERE user_id = ?", (user["user_id"],)
            ).fetchone()
            return self._row_to_user(row)

    def set_display_name(self, user_id: str, display_name: str) -> dict[str, Any]:
        user = self.ensure_user(user_id)
        clean = _clean_text(display_name, 32)
        with self._lock:
            self._conn.execute(
                "UPDATE users SET display_name = ?, last_seen_at = ? WHERE user_id = ?",
                (clean, utc_now_iso(), user["user_id"]),
            )
            self._conn.commit()
            row = self._conn.execute(
                "SELECT * FROM users WHERE user_id = ?", (user["user_id"],)
            ).fetchone()
            return self._row_to_user(row)

    @staticmethod
    def _row_to_user(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "user_id": row["user_id"],
            "display_name": row["display_name"],
            "consent": {
                "decided": bool(row["consent_decided"]),
                "memory": bool(row["consent_memory"]),
                "profile": bool(row["consent_profile"]),
                "game": bool(row["consent_game"]),
                "updated_at": row["consent_updated_at"],
            },
            "created_at": row["created_at"],
            "last_seen_at": row["last_seen_at"],
        }

    # --- Short-Term Messages ---

    def add_message(
        self,
        user_id: str,
        *,
        session_id: str,
        role: str,
        content: str,
        channel: str = "text",
        emotion: str = "",
        scene: str = "",
    ) -> dict[str, Any]:
        self.ensure_user(user_id)
        clean_content = _clean_text(content, 4000)
        if not clean_content:
            return {}
        now = utc_now_iso()
        with self._lock:
            cur = self._conn.execute(
                """
                INSERT INTO messages (user_id, session_id, channel, role, content, emotion, scene, extracted, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
                """,
                (
                    user_id,
                    _clean_text(session_id, 128) or "default",
                    _clean_text(channel, 24) or "text",
                    role if role in {"user", "assistant"} else "user",
                    clean_content,
                    _clean_text(emotion, 32),
                    _clean_text(scene, 64),
                    now,
                ),
            )
            self._conn.commit()
            row = self._conn.execute("SELECT * FROM messages WHERE id = ?", (cur.lastrowid,)).fetchone()
            return dict(row) if row else {}

    def get_recent_messages(
        self,
        user_id: str,
        *,
        limit: int = 20,
        session_id: str | None = None,
    ) -> list[dict[str, Any]]:
        with self._lock:
            if session_id:
                rows = self._conn.execute(
                    """
                    SELECT * FROM messages
                    WHERE user_id = ? AND session_id = ?
                    ORDER BY id DESC LIMIT ?
                    """,
                    (user_id, session_id, limit),
                ).fetchall()
            else:
                rows = self._conn.execute(
                    """
                    SELECT * FROM messages
                    WHERE user_id = ?
                    ORDER BY id DESC LIMIT ?
                    """,
                    (user_id, limit),
                ).fetchall()
            return [dict(r) for r in reversed(rows)]

    def get_unextracted_messages(self, user_id: str, limit: int = 30) -> list[dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                """
                SELECT * FROM messages
                WHERE user_id = ? AND extracted = 0
                ORDER BY id ASC LIMIT ?
                """,
                (user_id, limit),
            ).fetchall()
            return [dict(r) for r in rows]

    def mark_messages_extracted(self, message_ids: list[int]) -> None:
        if not message_ids:
            return
        placeholders = ",".join("?" for _ in message_ids)
        with self._lock:
            self._conn.execute(
                f"UPDATE messages SET extracted = 1 WHERE id IN ({placeholders})",
                message_ids,
            )
            self._conn.commit()

    def count_messages(self, user_id: str) -> int:
        with self._lock:
            row = self._conn.execute(
                "SELECT COUNT(*) AS cnt FROM messages WHERE user_id = ?", (user_id,)
            ).fetchone()
            return int(row["cnt"]) if row else 0

    def clear_messages(self, user_id: str) -> int:
        with self._lock:
            cur = self._conn.execute("DELETE FROM messages WHERE user_id = ?", (user_id,))
            self._conn.commit()
            return cur.rowcount

    # --- 8-Dimension Structured Profile ---

    def list_profile_items(
        self,
        user_id: str,
        *,
        include_rejected: bool = False,
    ) -> list[dict[str, Any]]:
        with self._lock:
            if include_rejected:
                rows = self._conn.execute(
                    "SELECT * FROM profile_items WHERE user_id = ? ORDER BY dimension, id ASC",
                    (user_id,),
                ).fetchall()
            else:
                rows = self._conn.execute(
                    """
                    SELECT * FROM profile_items
                    WHERE user_id = ? AND status != 'rejected'
                    ORDER BY dimension, id ASC
                    """,
                    (user_id,),
                ).fetchall()
            return [self._row_to_profile_item(r) for r in rows]

    def upsert_profile_item(
        self,
        user_id: str,
        *,
        dimension: str,
        item_key: str,
        value: str,
        status: str = "inferred",
        confidence: float = 0.7,
        evidence_quote: str = "",
        verify_question: str = "",
        source: str = "chat",
    ) -> dict[str, Any] | None:
        if dimension not in DIMENSION_KEYS:
            return None
        clean_key = _clean_text(item_key, 48)
        clean_val = _clean_text(value, 240)
        if not clean_key or not clean_val:
            return None
        clean_status = status if status in VALID_ITEM_STATUSES else "inferred"
        clean_quote = _clean_text(evidence_quote, 220)
        clean_q = _clean_text(verify_question, 160)
        clean_source = _clean_text(source, 24) or "chat"
        conf = max(0.1, min(1.0, float(confidence)))
        now = utc_now_iso()

        self.ensure_user(user_id)
        with self._lock:
            existing = self._conn.execute(
                """
                SELECT * FROM profile_items
                WHERE user_id = ? AND dimension = ? AND LOWER(item_key) = LOWER(?)
                ORDER BY id DESC LIMIT 1
                """,
                (user_id, dimension, clean_key),
            ).fetchone()

            if existing is None:
                cur = self._conn.execute(
                    """
                    INSERT INTO profile_items (
                        user_id, dimension, item_key, value, status, confidence,
                        evidence_quote, verify_question, source, conflict_value,
                        created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)
                    """,
                    (
                        user_id,
                        dimension,
                        clean_key,
                        clean_val,
                        clean_status,
                        conf,
                        clean_quote,
                        clean_q,
                        clean_source,
                        now,
                        now,
                    ),
                )
                self._conn.commit()
                row = self._conn.execute(
                    "SELECT * FROM profile_items WHERE id = ?", (cur.lastrowid,)
                ).fetchone()
                return self._row_to_profile_item(row)

            # Respect user's explicit rejection unless user manually re-adds or explicitly states it
            if existing["status"] == "rejected" and clean_source != "manual" and clean_status != "confirmed":
                return self._row_to_profile_item(existing)

            same_value = existing["value"].strip().lower() == clean_val.lower()
            if clean_source == "manual":
                self._conn.execute(
                    """
                    UPDATE profile_items
                    SET value = ?, status = ?, confidence = 1.0,
                        evidence_quote = ?, verify_question = '',
                        conflict_value = '', source = 'manual', updated_at = ?
                    WHERE id = ?
                    """,
                    (clean_val, clean_status, clean_quote or existing["evidence_quote"], now, existing["id"]),
                )
            elif same_value:
                # Reinforce existing item; upgrade inferred -> confirmed if newly confirmed
                next_status = "confirmed" if (existing["status"] == "confirmed" or clean_status == "confirmed") else existing["status"]
                next_conf = max(float(existing["confidence"]), conf)
                self._conn.execute(
                    """
                    UPDATE profile_items
                    SET status = ?, confidence = ?,
                        evidence_quote = ?, verify_question = ?,
                        updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        next_status,
                        next_conf,
                        clean_quote or existing["evidence_quote"],
                        "" if next_status == "confirmed" else (clean_q or existing["verify_question"]),
                        now,
                        existing["id"],
                    ),
                )
            elif existing["status"] == "confirmed" and clean_status != "confirmed":
                # Do not silently overwrite confirmed info with a tentative inference; flag as conflict
                self._conn.execute(
                    """
                    UPDATE profile_items
                    SET conflict_value = ?,
                        verify_question = ?,
                        updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        clean_val,
                        clean_q or f"你之前提到过「{existing['value']}」，最近似乎有新想法「{clean_val}」，要更新一下吗？",
                        now,
                        existing["id"],
                    ),
                )
            else:
                # Update inferred value or accept newly explicitly confirmed update
                self._conn.execute(
                    """
                    UPDATE profile_items
                    SET value = ?, status = ?, confidence = ?,
                        evidence_quote = ?, verify_question = ?,
                        source = ?, conflict_value = '', updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        clean_val,
                        clean_status,
                        conf,
                        clean_quote or existing["evidence_quote"],
                        "" if clean_status == "confirmed" else clean_q,
                        clean_source,
                        now,
                        existing["id"],
                    ),
                )

            self._conn.commit()
            row = self._conn.execute(
                "SELECT * FROM profile_items WHERE id = ?", (existing["id"],)
            ).fetchone()
            return self._row_to_profile_item(row)

    def update_profile_item(
        self,
        user_id: str,
        item_id: int,
        *,
        value: str | None = None,
        status: str | None = None,
        accept_conflict: bool = False,
        dismiss_conflict: bool = False,
    ) -> dict[str, Any] | None:
        now = utc_now_iso()
        with self._lock:
            existing = self._conn.execute(
                "SELECT * FROM profile_items WHERE id = ? AND user_id = ?",
                (item_id, user_id),
            ).fetchone()
            if existing is None:
                return None

            next_val = existing["value"]
            next_status = existing["status"]
            next_conflict = existing["conflict_value"]
            next_q = existing["verify_question"]
            next_conf = float(existing["confidence"])

            if accept_conflict and existing["conflict_value"]:
                next_val = existing["conflict_value"]
                next_status = "confirmed"
                next_conflict = ""
                next_q = ""
                next_conf = 1.0
            elif dismiss_conflict:
                next_conflict = ""
                if next_status == "confirmed":
                    next_q = ""

            if value is not None:
                clean_v = _clean_text(value, 240)
                if clean_v:
                    next_val = clean_v
                    next_conflict = ""

            if status is not None and status in VALID_ITEM_STATUSES:
                next_status = status
                if status == "confirmed":
                    next_conf = 1.0
                    next_q = ""
                    next_conflict = ""

            self._conn.execute(
                """
                UPDATE profile_items
                SET value = ?, status = ?, confidence = ?,
                    verify_question = ?, conflict_value = ?, updated_at = ?
                WHERE id = ? AND user_id = ?
                """,
                (next_val, next_status, next_conf, next_q, next_conflict, now, item_id, user_id),
            )
            self._conn.commit()
            row = self._conn.execute("SELECT * FROM profile_items WHERE id = ?", (item_id,)).fetchone()
            return self._row_to_profile_item(row)

    def delete_profile_item(self, user_id: str, item_id: int) -> bool:
        with self._lock:
            cur = self._conn.execute(
                "DELETE FROM profile_items WHERE id = ? AND user_id = ?",
                (item_id, user_id),
            )
            self._conn.commit()
            return cur.rowcount > 0

    @staticmethod
    def _row_to_profile_item(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "user_id": row["user_id"],
            "dimension": row["dimension"],
            "dimension_label": DIMENSION_LABELS.get(row["dimension"], row["dimension"]),
            "key": row["item_key"],
            "value": row["value"],
            "status": row["status"],
            "confidence": round(float(row["confidence"]), 2),
            "evidence_quote": row["evidence_quote"],
            "verify_question": row["verify_question"],
            "source": row["source"],
            "conflict_value": row["conflict_value"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    # --- Long-Term Memories & Companionship ---

    def add_memory(
        self,
        user_id: str,
        *,
        kind: str,
        title: str,
        summary: str,
        due_hint: str = "",
        status: str = "active",
    ) -> dict[str, Any]:
        self.ensure_user(user_id)
        clean_kind = kind if kind in VALID_MEMORY_KINDS else "session_summary"
        clean_title = _clean_text(title, 80) or "职业探索记录"
        clean_summary = _clean_text(summary, 500)
        clean_due = _clean_text(due_hint, 64)
        clean_status = status if status in {"active", "done", "dismissed"} else "active"
        now = utc_now_iso()
        with self._lock:
            # Avoid exact duplicate title+summary within the user's memories
            dup = self._conn.execute(
                """
                SELECT * FROM memories
                WHERE user_id = ? AND kind = ? AND title = ? AND summary = ?
                LIMIT 1
                """,
                (user_id, clean_kind, clean_title, clean_summary),
            ).fetchone()
            if dup is not None:
                return dict(dup)
            cur = self._conn.execute(
                """
                INSERT INTO memories (user_id, kind, title, summary, status, due_hint, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (user_id, clean_kind, clean_title, clean_summary, clean_status, clean_due, now, now),
            )
            self._conn.commit()
            row = self._conn.execute("SELECT * FROM memories WHERE id = ?", (cur.lastrowid,)).fetchone()
            return dict(row) if row else {}

    def list_memories(self, user_id: str, limit: int = 20) -> list[dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                """
                SELECT * FROM memories
                WHERE user_id = ? AND status != 'dismissed'
                ORDER BY id DESC LIMIT ?
                """,
                (user_id, limit),
            ).fetchall()
            return [dict(r) for r in rows]

    def update_memory(self, user_id: str, memory_id: int, *, status: str | None = None, summary: str | None = None) -> dict[str, Any] | None:
        now = utc_now_iso()
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM memories WHERE id = ? AND user_id = ?", (memory_id, user_id)
            ).fetchone()
            if row is None:
                return None
            next_status = status if status in {"active", "done", "dismissed"} else row["status"]
            next_summary = _clean_text(summary, 500) if summary is not None else row["summary"]
            self._conn.execute(
                "UPDATE memories SET status = ?, summary = ?, updated_at = ? WHERE id = ? AND user_id = ?",
                (next_status, next_summary, now, memory_id, user_id),
            )
            self._conn.commit()
            updated = self._conn.execute("SELECT * FROM memories WHERE id = ?", (memory_id,)).fetchone()
            return dict(updated) if updated else None

    def delete_memory(self, user_id: str, memory_id: int) -> bool:
        with self._lock:
            cur = self._conn.execute(
                "DELETE FROM memories WHERE id = ? AND user_id = ?", (memory_id, user_id)
            )
            self._conn.commit()
            return cur.rowcount > 0

    # --- Game Runs ---

    def record_game_event(self, user_id: str, event_type: str, payload: dict[str, Any]) -> dict[str, Any]:
        self.ensure_user(user_id)
        pack_id = _clean_text(payload.get("packId") or payload.get("pack_id") or "LD-01", 40)
        pack_title = _clean_text(payload.get("packTitle") or payload.get("pack_title") or "", 80)
        now = utc_now_iso()

        with self._lock:
            row = self._conn.execute(
                """
                SELECT * FROM game_runs
                WHERE user_id = ? AND pack_id = ? AND status != 'debriefed'
                ORDER BY id DESC LIMIT 1
                """,
                (user_id, pack_id),
            ).fetchone()

            if row is None or event_type == "scene.enter":
                cur = self._conn.execute(
                    """
                    INSERT INTO game_runs (
                        user_id, pack_id, pack_title, entry_choice, status, started_at, updated_at
                    ) VALUES (?, ?, ?, ?, 'in_progress', ?, ?)
                    """,
                    (
                        user_id,
                        pack_id,
                        pack_title,
                        _clean_text(payload.get("startAt") or payload.get("entry_choice") or "", 24),
                        now,
                        now,
                    ),
                )
                self._conn.commit()
                row = self._conn.execute("SELECT * FROM game_runs WHERE id = ?", (cur.lastrowid,)).fetchone()

            run_id = row["id"]
            asked = json.loads(row["asked_json"] or "[]")
            evidence_slots = json.loads(row["evidence_slots_json"] or "[]")
            pairs = json.loads(row["pairs_json"] or "[]")
            evidence_count = int(row["evidence_count"])
            request_count = int(row["request_count"])
            draft_count = int(row["draft_count"])
            memo_excerpt = row["memo_excerpt"]
            pref = row["pref"]
            status = row["status"]
            entry_choice = row["entry_choice"]
            debrief_summary = row["debrief_summary"]

            if pack_title and not row["pack_title"]:
                pack_title = pack_title
            else:
                pack_title = row["pack_title"] or pack_title

            if event_type == "scene.enter":
                entry_choice = _clean_text(payload.get("startAt") or entry_choice, 24)
            elif event_type == "scene.question":
                q_label = _clean_text(payload.get("question") or f"第{int(payload.get('index', 0)) + 1}问", 120)
                if q_label and q_label not in asked:
                    asked.append(q_label)
            elif event_type == "scene.compare":
                pair = payload.get("pair")
                if isinstance(pair, list) and len(pair) == 2:
                    label = f"{_clean_text(pair[0], 30)} / {_clean_text(pair[1], 30)}"
                    if label not in pairs:
                        pairs.append(label)
            elif event_type == "scene.handoff":
                evidence_count = max(evidence_count, int(payload.get("evidenceCount") or 0))
                request_count = max(request_count, int(payload.get("requestCount") or 0))
                draft_count = max(draft_count + 1, int(payload.get("draftCount") or draft_count + 1))
                if isinstance(payload.get("evidenceSlots"), list):
                    evidence_slots = [_clean_text(s, 40) for s in payload["evidenceSlots"][:6]]
                if payload.get("memoExcerpt"):
                    memo_excerpt = _clean_text(payload.get("memoExcerpt"), 300)
                status = "handed_off"
            elif event_type == "scene.reflect":
                if payload.get("pref"):
                    pref = _clean_text(payload.get("pref"), 40)
                if isinstance(payload.get("asked"), list):
                    asked = [_clean_text(q, 120) for q in payload["asked"][:12]]
                if isinstance(payload.get("evidenceSlots"), list):
                    evidence_slots = [_clean_text(s, 40) for s in payload["evidenceSlots"][:6]]
                    evidence_count = max(evidence_count, len(evidence_slots))
                if isinstance(payload.get("pairs"), list):
                    pairs = [_clean_text(p, 60) for p in payload["pairs"][:10]]
                if payload.get("draftCount") is not None:
                    draft_count = max(draft_count, int(payload.get("draftCount") or 0))
                if payload.get("memoExcerpt"):
                    memo_excerpt = _clean_text(payload.get("memoExcerpt"), 300)
                status = "evening"
            elif event_type == "scene.debriefed":
                if payload.get("debriefSummary"):
                    debrief_summary = _clean_text(payload.get("debriefSummary"), 600)
                status = "debriefed"

            self._conn.execute(
                """
                UPDATE game_runs
                SET pack_title = ?,
                    entry_choice = ?,
                    asked_json = ?,
                    evidence_count = ?,
                    evidence_slots_json = ?,
                    pairs_json = ?,
                    request_count = ?,
                    draft_count = ?,
                    memo_excerpt = ?,
                    pref = ?,
                    debrief_summary = ?,
                    status = ?,
                    updated_at = ?
                WHERE id = ?
                """,
                (
                    pack_title,
                    entry_choice,
                    json.dumps(asked, ensure_ascii=False),
                    evidence_count,
                    json.dumps(evidence_slots, ensure_ascii=False),
                    json.dumps(pairs, ensure_ascii=False),
                    request_count,
                    draft_count,
                    memo_excerpt,
                    pref,
                    debrief_summary,
                    status,
                    now,
                    run_id,
                ),
            )
            self._conn.commit()
            updated = self._conn.execute("SELECT * FROM game_runs WHERE id = ?", (run_id,)).fetchone()
            return self._row_to_game_run(updated)

    def get_latest_game_run(self, user_id: str) -> dict[str, Any] | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM game_runs WHERE user_id = ? ORDER BY id DESC LIMIT 1",
                (user_id,),
            ).fetchone()
            return self._row_to_game_run(row) if row else None

    def list_game_runs(self, user_id: str, limit: int = 10) -> list[dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT * FROM game_runs WHERE user_id = ? ORDER BY id DESC LIMIT ?",
                (user_id, limit),
            ).fetchall()
            return [self._row_to_game_run(r) for r in rows]

    @staticmethod
    def _row_to_game_run(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "user_id": row["user_id"],
            "pack_id": row["pack_id"],
            "pack_title": row["pack_title"],
            "entry_choice": row["entry_choice"],
            "asked": json.loads(row["asked_json"] or "[]"),
            "evidence_count": row["evidence_count"],
            "evidence_slots": json.loads(row["evidence_slots_json"] or "[]"),
            "pairs": json.loads(row["pairs_json"] or "[]"),
            "request_count": row["request_count"],
            "draft_count": row["draft_count"],
            "memo_excerpt": row["memo_excerpt"],
            "pref": row["pref"],
            "debrief_summary": row["debrief_summary"],
            "status": row["status"],
            "started_at": row["started_at"],
            "updated_at": row["updated_at"],
        }

    # --- Snapshot & Full Wipe ---

    def get_user_snapshot(self, user_id: str) -> dict[str, Any]:
        user = self.ensure_user(user_id)
        items = self.list_profile_items(user_id, include_rejected=False)
        memories = self.list_memories(user_id, limit=20)
        game_runs = self.list_game_runs(user_id, limit=5)
        recent_messages = self.get_recent_messages(user_id, limit=24)

        grouped: dict[str, list[dict[str, Any]]] = {k: [] for k, _, _ in PROFILE_DIMENSIONS}
        for item in items:
            grouped.setdefault(item["dimension"], []).append(item)

        dimensions = [
            {
                "id": dim_id,
                "label": label,
                "description": desc,
                "items": grouped.get(dim_id, []),
            }
            for dim_id, label, desc in PROFILE_DIMENSIONS
        ]

        confirmed_count = sum(1 for i in items if i["status"] == "confirmed")
        inferred_count = sum(1 for i in items if i["status"] == "inferred")
        conflict_count = sum(1 for i in items if i["conflict_value"])

        return {
            "user": user,
            "dimensions": dimensions,
            "stats": {
                "confirmed_count": confirmed_count,
                "inferred_count": inferred_count,
                "conflict_count": conflict_count,
                "memory_count": len(memories),
                "message_count": self.count_messages(user_id),
                "game_run_count": len(game_runs),
            },
            "memories": memories,
            "game_runs": game_runs,
            "recent_messages": recent_messages,
        }

    def wipe_user_data(self, user_id: str) -> dict[str, int]:
        with self._lock:
            c1 = self._conn.execute("DELETE FROM messages WHERE user_id = ?", (user_id,)).rowcount
            c2 = self._conn.execute("DELETE FROM profile_items WHERE user_id = ?", (user_id,)).rowcount
            c3 = self._conn.execute("DELETE FROM memories WHERE user_id = ?", (user_id,)).rowcount
            c4 = self._conn.execute("DELETE FROM game_runs WHERE user_id = ?", (user_id,)).rowcount
            self._conn.execute(
                """
                UPDATE users
                SET display_name = '',
                    consent_memory = 0,
                    consent_profile = 0,
                    consent_game = 0,
                    consent_decided = 0,
                    consent_updated_at = ?,
                    last_seen_at = ?
                WHERE user_id = ?
                """,
                (utc_now_iso(), utc_now_iso(), user_id),
            )
            self._conn.commit()
            return {
                "messages_deleted": c1,
                "profile_items_deleted": c2,
                "memories_deleted": c3,
                "game_runs_deleted": c4,
            }
