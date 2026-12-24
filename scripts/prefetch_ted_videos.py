import asyncio
import json
import os
import shutil
import sys
from pathlib import Path
from dotenv import load_dotenv
from telethon import TelegramClient

MCP_DIR = Path(r"D:\telegram mcp\telegram-account-mcp-main (1)\telegram-account-mcp-main")
load_dotenv(MCP_DIR / ".env")
MEDIA_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20\media_library")
VIDEOS_DIR = MEDIA_DIR / "videos"
TED_INDEX = MEDIA_DIR / "ted_index.json"
VIDEOS_DIR.mkdir(parents=True, exist_ok=True)


async def prefetch(limit: int = 30):
    items = json.loads(TED_INDEX.read_text(encoding="utf-8"))[:limit]
    todo = [
        int(x["msgId"])
        for x in items
        if x.get("msgId")
        and not (
            (VIDEOS_DIR / f"{x['msgId']}.mp4").exists()
            and (VIDEOS_DIR / f"{x['msgId']}.mp4").stat().st_size > 100_000
        )
    ]
    if not todo:
        print("All target TED videos already cached.")
        return

    worker = VIDEOS_DIR / f"_prefetch_{os.getpid()}"
    shutil.copy2(MCP_DIR / "telegram_user.session", str(worker) + ".session")
    client = TelegramClient(
        str(worker),
        int(os.environ["TELEGRAM_API_ID"]),
        os.environ["TELEGRAM_API_HASH"],
    )
    await client.connect()
    try:
        for mid in todo:
            out_path = VIDEOS_DIR / f"{mid}.mp4"
            if out_path.exists() and out_path.stat().st_size > 100_000:
                continue
            tmp = out_path.with_suffix(".mp4.part")
            try:
                m = await client.get_messages("ted_talks_daily", ids=mid)
                if m and m.file:
                    await client.download_media(m, file=str(tmp))
                    if tmp.exists() and tmp.stat().st_size > 100_000:
                        if out_path.exists():
                            out_path.unlink()
                        tmp.rename(out_path)
                        print(f"Cached {mid}.mp4 ({out_path.stat().st_size} bytes)", flush=True)
            except Exception as exc:
                print(f"Skip {mid}: {exc}", flush=True)
            finally:
                if tmp.exists():
                    tmp.unlink(missing_ok=True)
    finally:
        await client.disconnect()
        Path(str(worker) + ".session").unlink(missing_ok=True)


if __name__ == "__main__":
    lim = int(sys.argv[1]) if len(sys.argv) > 1 else 30
    asyncio.run(prefetch(lim))
