import asyncio
import json
import os
import re
import shutil
from pathlib import Path
from dotenv import load_dotenv
from telethon import TelegramClient

MCP_DIR = Path(r"D:\telegram mcp\telegram-account-mcp-main (1)\telegram-account-mcp-main")
load_dotenv(MCP_DIR / ".env")
MEDIA_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20\media_library")
IMG_DIR = MEDIA_DIR / "writing_images"
IMG_DIR.mkdir(parents=True, exist_ok=True)
OUT_JSON = MEDIA_DIR / "tushgan_writing.json"


def clean_prompt(raw: str) -> str:
    if not raw:
        return ""
    s = raw.replace("**", "")
    # Remove telegram links & channel promos
    s = re.sub(r"https?://t\.me/\S+", "", s)
    s = re.sub(r"@\w+", "", s)
    # Remove leading date/location line if it has emojis/pipes like 📆December 21🇺🇿|📍Tashkent
    lines = []
    for ln in s.splitlines():
        l = ln.strip()
        if not l:
            continue
        if any(k in l.lower() for k in ["tushgan_writing", "tushgan writing", "subscribe", "obuna", "join us", "channel"]):
            continue
        if "📆" in l or "📍" in l:
            continue
        lines.append(l)
    out = "\n".join(lines).strip()
    out = re.sub(r"^(?:📊|📝)?\s*TASK\s*[12]\s*:\s*", "", out, flags=re.I).strip()
    return out


async def main():
    w = MEDIA_DIR / f"_fetch_tw_{os.getpid()}"
    shutil.copy2(MCP_DIR / "telegram_user.session", str(w) + ".session")
    c = TelegramClient(str(w), int(os.environ["TELEGRAM_API_ID"]), os.environ["TELEGRAM_API_HASH"])
    await c.connect()
    task1 = []
    task2 = []
    seen_t1 = set()
    seen_t2 = set()
    try:
        ent = await c.get_entity("Tushgan_Writing")
        async for m in c.iter_messages(ent, limit=1500):
            if len(task1) >= 100 and len(task2) >= 100:
                break
            raw = (m.text or m.message or "").strip()
            if not raw:
                continue
            # Extract date/city metadata if present
            meta_m = re.search(r"📆\s*([A-Za-z0-9 ,]+).*?📍\s*([A-Za-z' -]+)", raw.replace("**", ""))
            meta = f"{meta_m.group(1).strip()} • {meta_m.group(2).strip()}" if meta_m else (m.date.strftime("%Y-%m-%d") if m.date else "")

            # Split if message has both TASK 1 and TASK 2
            has_t1_tag = bool(re.search(r"TASK\s*1\s*:", raw, re.I))
            has_t2_tag = bool(re.search(r"TASK\s*2\s*:", raw, re.I))

            if has_t1_tag and has_t2_tag:
                parts = re.split(r"(?=(?:📊|📝|\*\*)?\s*TASK\s*2\s*:)", raw, maxsplit=1, flags=re.I)
                p1_raw = parts[0]
                p2_raw = parts[1] if len(parts) > 1 else ""
            elif has_t1_tag or m.photo:
                p1_raw = raw
                p2_raw = ""
            elif has_t2_tag:
                p1_raw = ""
                p2_raw = raw
            else:
                p1_raw = ""
                p2_raw = ""

            if p1_raw and len(task1) < 100:
                p1_clean = clean_prompt(p1_raw)
                key1 = p1_clean[:90].lower()
                if len(p1_clean) >= 30 and key1 not in seen_t1 and m.photo:
                    seen_t1.add(key1)
                    img_path = IMG_DIR / f"{m.id}.jpg"
                    if not img_path.exists() or img_path.stat().st_size < 1000:
                        await c.download_media(m.photo, file=str(img_path))
                    if img_path.exists() and img_path.stat().st_size >= 1000:
                        task1.append({
                            "num": len(task1) + 1,
                            "msgId": m.id,
                            "meta": meta,
                            "prompt": p1_clean,
                            "imageUrl": f"/media_library/writing_images/{m.id}.jpg",
                        })

            if p2_raw and len(task2) < 100:
                p2_clean = clean_prompt(p2_raw)
                key2 = p2_clean[:90].lower()
                if len(p2_clean) >= 40 and key2 not in seen_t2:
                    seen_t2.add(key2)
                    task2.append({
                        "num": len(task2) + 1,
                        "msgId": m.id,
                        "meta": meta,
                        "prompt": p2_clean,
                    })

        OUT_JSON.write_text(
            json.dumps({"task1": task1, "task2": task2}, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
        print(f"Saved Tushgan Writing: Task 1 = {len(task1)}, Task 2 = {len(task2)}")
    finally:
        await c.disconnect()
        Path(str(w) + ".session").unlink(missing_ok=True)


asyncio.run(main())
