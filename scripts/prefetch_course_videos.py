import asyncio
import json
import os
import shutil
from pathlib import Path
from dotenv import load_dotenv
from telethon import TelegramClient

MCP_DIR = Path(r"D:\telegram mcp\telegram-account-mcp-main (1)\telegram-account-mcp-main")
load_dotenv(MCP_DIR / ".env")
MEDIA_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20\media_library")
COURSE_VIDEOS_DIR = MEDIA_DIR / "course_videos"
COURSES_JSON = MEDIA_DIR / "shahzod_courses.json"
COURSE_VIDEOS_DIR.mkdir(parents=True, exist_ok=True)
CHAT_ID = -1002614820233


async def main():
    raw = json.loads(COURSES_JSON.read_text(encoding="utf-8"))
    # Prioritize Listening (4) -> Reading (8) -> Writing (32)
    ordered = (
        (raw.get("listeningVideos") or [])
        + (raw.get("readingVideos") or [])
        + (raw.get("writingLessons") or [])
    )
    todo = [
        int(x["msgId"])
        for x in ordered
        if x.get("msgId")
        and not (
            (COURSE_VIDEOS_DIR / f"{x['msgId']}.mp4").exists()
            and (COURSE_VIDEOS_DIR / f"{x['msgId']}.mp4").stat().st_size > 100_000
        )
    ]
    if not todo:
        print("All 44 course videos already cached!")
        return

    worker = COURSE_VIDEOS_DIR / f"_prefetch_courses_{os.getpid()}"
    shutil.copy2(MCP_DIR / "telegram_user.session", str(worker) + ".session")
    client = TelegramClient(
        str(worker),
        int(os.environ["TELEGRAM_API_ID"]),
        os.environ["TELEGRAM_API_HASH"],
    )
    await client.connect()
    try:
        for mid in todo:
            out_path = COURSE_VIDEOS_DIR / f"{mid}.mp4"
            active_part = COURSE_VIDEOS_DIR / f"{mid}.mp4.part"
            if (out_path.exists() and out_path.stat().st_size > 100_000) or active_part.exists():
                continue
            tmp = COURSE_VIDEOS_DIR / f"{mid}.prefetch.{os.getpid()}.part"
            try:
                m = await client.get_messages(CHAT_ID, ids=mid)
                if m and m.file:
                    await client.download_media(m, file=str(tmp))
                    if tmp.exists() and tmp.stat().st_size > 100_000:
                        if out_path.exists():
                            out_path.unlink()
                        tmp.rename(out_path)
                        print(f"Cached {mid}.mp4 ({round(out_path.stat().st_size / 1048576, 1)} MB)", flush=True)
            except Exception as exc:
                print(f"Skip {mid}: {exc}", flush=True)
            finally:
                try:
                    if tmp.exists():
                        tmp.unlink(missing_ok=True)
                except Exception:
                    pass
    finally:
        await client.disconnect()
        Path(str(worker) + ".session").unlink(missing_ok=True)


if __name__ == "__main__":
    asyncio.run(main())
