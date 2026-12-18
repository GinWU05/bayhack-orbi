# Orbi MOSS Live 实时语音后端

独立 FastAPI 后端工程，为 Orbi 对话框提供基于 **MOSS Live 1.1** 的全双工实时语音 WebSocket 桥接（`/ws/moss-live`），并在服务端直接加载仓库根目录的 `socratic-career-midwife` 技能目录（不暴露给前端）。

## 目录结构

- `server.py`：FastAPI 服务（`/ws/moss-live`、`/api/health`、`/api/config` 及前端静态托管）
- `skill_loader.py`：从 `SKILL_DIR` 加载 `socratic-career-midwife`（`VOICE_SYSTEM_PROMPT.md`、`SKILL.md` 及 `references/02~04`）
- `requirements.txt`：Python 依赖
- 环境变量统一使用仓库根目录的 `.env` / `.env.example`

## 快速启动

在仓库根目录执行：

```bash
cp .env.example .env   # 填入你的 MOSS_API_KEY
pip install -r backend/requirements.txt
python3 backend/server.py
```

启动后在桌面浏览器访问 `http://127.0.0.1:8000`，点击「开始游戏」并在 Orbi 对话框点击「开始语音对话」即可使用实时语音交互。
