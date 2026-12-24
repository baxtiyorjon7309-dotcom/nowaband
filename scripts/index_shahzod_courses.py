import asyncio
import json
import os
import re
import shutil
from pathlib import Path
from dotenv import load_dotenv
from telethon import TelegramClient
from telethon.tl.types import InputMessagesFilterVideo

MCP_DIR = Path(r"D:\telegram mcp\telegram-account-mcp-main (1)\telegram-account-mcp-main")
load_dotenv(MCP_DIR / ".env")
MEDIA_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20\media_library")
MEDIA_DIR.mkdir(parents=True, exist_ok=True)
OUT_JSON = MEDIA_DIR / "shahzod_courses.json"

CHAT_ID = -1002614820233
WRITING_IDS = [
    186, 337, 455, 578, 649, 720, 817, 859, 911, 943, 1029, 1061,
    1119, 1155, 1200, 1242, 1271, 1272, 1308, 1389, 1476, 1508, 1565, 1595,
    1637, 1639, 1671, 1713, 1751, 1783, 1820, 1823
]


def clean_text(t: str) -> str:
    if not t:
        return ""
    t = re.sub(r"https?://t\.me/\S+", "", t)
    t = re.sub(r"@Shahzod2121|@shahzod\w*", "Novaband", t, flags=re.I)
    t = re.sub(r"Shahzod\s+Abdiev(\s*\|\s*IELTS\s*8\.5)?", "Novaband IELTS", t, flags=re.I)
    return t.strip()


def extract_yt(t: str) -> str:
    m = re.search(r"https?://(?:www\.)?(?:youtube\.com/watch\?v=|youtu\.be/)([A-Za-z0-9_-]{6,})", t or "")
    return m.group(1) if m else ""


async def main():
    worker = MEDIA_DIR / f"_idx_courses_{os.getpid()}"
    shutil.copy2(MCP_DIR / "telegram_user.session", str(worker) + ".session")
    client = TelegramClient(
        str(worker),
        int(os.environ["TELEGRAM_API_ID"]),
        os.environ["TELEGRAM_API_HASH"],
    )
    await client.connect()
    try:
        # 1. Fetch 32 Writing lessons
        w_msgs = await client.get_messages(CHAT_ID, ids=WRITING_IDS)
        writing_lessons = []
        for idx, m in enumerate(w_msgs, start=1):
            if not m:
                continue
            raw_txt = m.text or m.message or ""
            cleaned = clean_text(raw_txt)
            first_line = next((ln.strip(" *#•⏺✅🔥💎") for ln in cleaned.splitlines() if ln.strip()), f"Writing Lesson {idx}")
            has_vid = bool(m.video or (m.document and (m.document.mime_type or "").startswith("video/")))
            yt = extract_yt(raw_txt)
            size_mb = round((m.file.size or 0) / (1024 * 1024), 1) if m.file else 0
            writing_lessons.append({
                "num": idx,
                "msgId": m.id,
                "title": first_line[:95],
                "text": cleaned,
                "hasVideo": has_vid,
                "youtubeId": yt,
                "sizeMb": size_mb,
            })

        # 2. Scan all videos in channel for Listening & Reading video lessons
        listening_videos = []
        reading_videos = []
        seen_ids = set()
        async for m in client.iter_messages(CHAT_ID, filter=InputMessagesFilterVideo, limit=120):
            if not m or m.id in seen_ids:
                continue
            seen_ids.add(m.id)
            raw_txt = m.text or m.message or ""
            low = raw_txt.lower()
            cleaned = clean_text(raw_txt)
            first_line = next((ln.strip(" *#•⏺✅🔥💎🎧📖") for ln in cleaned.splitlines() if ln.strip()), f"Video Lesson #{m.id}")
            size_mb = round((m.file.size or 0) / (1024 * 1024), 1) if m.file else 0
            item = {
                "msgId": m.id,
                "title": first_line[:95],
                "text": cleaned,
                "hasVideo": True,
                "sizeMb": size_mb,
                "date": m.date.strftime("%Y-%m-%d") if m.date else "",
            }
            if "listening" in low:
                listening_videos.append(item)
            elif "reading" in low:
                reading_videos.append(item)

        listening_videos.sort(key=lambda x: x["msgId"])
        reading_videos.sort(key=lambda x: x["msgId"])

        data = {
            "chatId": CHAT_ID,
            "writingLessons": writing_lessons,
            "listeningVideos": listening_videos,
            "readingVideos": reading_videos,
        }
        OUT_JSON.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
        print(
            f"Indexed: Writing={len(writing_lessons)} (withVideo={sum(1 for x in writing_lessons if x['hasVideo'])}, yt={sum(1 for x in writing_lessons if x['youtubeId'])}), "
            f"ListeningVideos={len(listening_videos)}, ReadingVideos={len(reading_videos)}"
        )
    finally:
        await client.disconnect()
        Path(str(worker) + ".session").unlink(missing_ok=True)


if __name__ == "__main__":
    asyncio.run(main())
