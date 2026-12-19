"""Run the game and its existing FastAPI/MOSS bridge on this computer."""
import argparse
import asyncio
import os
from pathlib import Path
import sys
import webbrowser

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description="第N种可能 · 本机游戏服务")
    parser.add_argument("--port", type=int, help="本机端口，默认使用 PORT 或 8000")
    parser.add_argument("--no-browser", action="store_true", help="只启动服务，不自动打开网页")
    args = parser.parse_args()
    if not (ROOT / "index.html").is_file():
        parser.error("找不到 index.html。请完整解压 GitHub 下载包后再启动。")

    # Keep the backend's existing import layout and repository-root .env handling.
    sys.path.insert(0, str(ROOT / "backend"))
    try:
        import uvicorn
        import server
    except ModuleNotFoundError as exc:
        parser.error(f"缺少 {exc.name}。请在项目目录运行 python -m pip install -r backend/requirements.txt")
    try:
        port = args.port if args.port is not None else int(os.getenv("PORT", "8000"))
        if not 1 <= port <= 65535:
            raise ValueError
    except ValueError:
        parser.error("端口应在 1–65535 之间。可试 --port 8001")
    url = f"http://127.0.0.1:{port}/"

    class GameServer(uvicorn.Server):
        async def startup(self, sockets=None):
            await super().startup(sockets=sockets)
            if not self.started:
                return
            print(f"第N种可能 · {url}   Ctrl+C 停止服务", flush=True)
            if not server._get_api_keys():
                print("未配置 MOSS_API_KEY / MOSS_API_KEYS，仍可使用本地体验。", flush=True)
            if not args.no_browser:
                asyncio.get_running_loop().run_in_executor(None, webbrowser.open, url)

    GameServer(uvicorn.Config(server.app, host="127.0.0.1", port=port)).run()


if __name__ == "__main__":
    main()
