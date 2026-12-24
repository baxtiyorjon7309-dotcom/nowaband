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
OUT_JSON = MEDIA_DIR / "begzod_speaking.json"


def clean_text(t: str) -> str:
    if not t:
        return ""
    t = re.sub(r"https?://t\.me/\S+", "", t)
    t = re.sub(r"@begzod\w*", "Novaband", t, flags=re.I)
    t = re.sub(r"Begzod\s+Speaks?", "Novaband Speaking", t, flags=re.I)
    return t.strip()


async def main():
    w = MEDIA_DIR / f"_idx_begzod_{os.getpid()}"
    shutil.copy2(MCP_DIR / "telegram_user.session", str(w) + ".session")
    c = TelegramClient(str(w), int(os.environ["TELEGRAM_API_ID"]), os.environ["TELEGRAM_API_HASH"])
    await c.connect()
    try:
        ent = await c.get_entity("Begzod_Speaks_9")
        # 1. Inspect pinned / index message 11532 for Premium Speaking Lessons
        idx_msg = await c.get_messages(ent, ids=11532)
        idx_ids = []
        if idx_msg and (idx_msg.text or idx_msg.message):
            raw = idx_msg.text or idx_msg.message or ""
            for m in re.finditer(r"Begzod_Speaks_9/(\d+)", raw):
                idx_ids.append(int(m.group(1)))
            if idx_msg.entities:
                for e in idx_msg.entities:
                    url = getattr(e, "url", "") or ""
                    mm = re.search(r"Begzod_Speaks_9/(\d+)", url)
                    if mm:
                        idx_ids.append(int(mm.group(1)))
        idx_ids = list(dict.fromkeys(idx_ids))
        print("Found indexed lesson IDs in 11532:", len(idx_ids), idx_ids[:10])

        lessons = []
        seen = set()
        if idx_ids:
            msgs = await c.get_messages(ent, ids=idx_ids)
            for m in msgs:
                if not m or m.id in seen:
                    continue
                has_vid = bool(m.video or (m.document and (m.document.mime_type or "").startswith("video/")))
                if not has_vid:
                    continue
                seen.add(m.id)
                raw_txt = m.text or m.message or ""
                cleaned = clean_text(raw_txt)
                lines = [ln.strip(" *#•⏺✅🔥💎🔝⚡➡") for ln in cleaned.splitlines() if ln.strip()]
                title = next((ln for ln in lines if len(ln) > 6 and "band9" not in ln.lower()), lines[0] if lines else f"Speaking Lesson {len(lessons)+1}")
                size_mb = round((m.file.size or 0) / (1024 * 1024), 1) if m.file else 0
                lessons.append({
                    "num": len(lessons) + 1,
                    "msgId": m.id,
                    "title": title[:95],
                    "text": cleaned,
                    "sizeMb": size_mb,
                })

        # Fill up to 30 lessons from latest Speaking Lesson videos in channel
        async for m in c.iter_messages(ent, filter=InputMessagesFilterVideo, limit=120):
            if len(lessons) >= 30:
                break
            if not m or m.id in seen:
                continue
            raw_txt = m.text or m.message or ""
            low = raw_txt.lower()
            if not any(k in low for k in ["lesson", "part", "speaking", "dars", "band9", "band 9"]):
                continue
            seen.add(m.id)
            cleaned = clean_text(raw_txt)
            lines = [ln.strip(" *#•⏺✅🔥💎🔝⚡➡") for ln in cleaned.splitlines() if ln.strip()]
            title = next((ln for ln in lines if len(ln) > 6 and "dars" not in ln.lower()[:12]), lines[0] if lines else f"Speaking Lesson {len(lessons)+1}")
            size_mb = round((m.file.size or 0) / (1024 * 1024), 1) if m.file else 0
            lessons.append({
                "num": len(lessons) + 1,
                "msgId": m.id,
                "title": title[:95],
                "text": cleaned,
                "sizeMb": size_mb,
            })

        OUT_JSON.write_text(
            json.dumps({"channel": "Begzod_Speaks_9", "chatId": ent.id, "lessons": lessons[:30]}, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
        print(f"Saved Speaking Course: {len(lessons[:30])} lessons")
    finally:
        await c.disconnect()
        Path(str(w) + ".session").unlink(missing_ok=True)


asyncio.run(main())
