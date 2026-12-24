"""
Downloads 1:1 CDI HTML Mock tests from @jasurbekisaev into /real_mocks
and builds real_mocks_manifest.json for the NOVABAND platform.
"""

import asyncio
import json
import os
import re
import shutil
from pathlib import Path
from dotenv import load_dotenv
from telethon import TelegramClient
from telethon.tl.types import MessageMediaDocument

MCP_DIR = Path(r"D:\telegram mcp\telegram-account-mcp-main (1)\telegram-account-mcp-main")
BASE_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20")
OUT_DIR = BASE_DIR / "real_mocks"


def classify_mock(fname: str, caption: str) -> str:
    low = f"{fname} {caption}".lower()
    if "full mock" in low or ("listening" in low and "reading" in low):
        return "full_mock"
    if "listening" in low:
        return "listening"
    if "full reading" in low or "1:1 cdi reading" in low:
        return "reading"
    return "passage"


def clean_caption(text: str) -> str:
    if not text:
        return ""
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    kept = [
        ln.replace("**", "").replace("__", "")
        for ln in lines
        if "@jasurbekisaev" not in ln.lower() and "t.me/" not in ln.lower() and "password" not in ln.lower() and "candidate" not in ln.lower()
    ]
    return " • ".join(kept[:4])[:180]


async def main():
    load_dotenv(MCP_DIR / ".env")
    api_id = int(os.environ["TELEGRAM_API_ID"].strip())
    api_hash = os.environ["TELEGRAM_API_HASH"].strip()) if False else os.environ["TELEGRAM_API_HASH"].strip()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    worker_base = OUT_DIR / "_jasurbek_worker"
    worker_sess = Path(f"{worker_base}.session")
    shutil.copy2(MCP_DIR / "telegram_user.session", worker_sess)

    client = TelegramClient(str(worker_base), api_id, api_hash)
    await client.connect()

    manifest = []
    try:
        entity = await client.get_entity("jasurbekisaev")
        msgs = await client.get_messages(entity, limit=260)

        html_msgs = []
        for m in msgs:
            if not isinstance(m.media, MessageMediaDocument) or not m.file:
                continue
            fname = m.file.name or ""
            if fname.lower().endswith(".html"):
                html_msgs.append((m, fname))
            if len(html_msgs) >= 32:
                break

        print(f"Found {len(html_msgs)} HTML CDI mocks in @jasurbekisaev. Downloading...")
        sem = asyncio.Semaphore(4)

        async def dl_one(m, fname):
            async with sem:
                safe = re.sub(r'[<>:"/\\|?*]', "_", fname)
                local_name = f"{m.id}_{safe}"
                out_path = OUT_DIR / local_name
                if not out_path.exists() or out_path.stat().st_size == 0:
                    await client.download_media(m, file=str(out_path))
                    print(f"[OK] {local_name}")
                else:
                    print(f"[SKIP] {local_name}")

                cat = classify_mock(fname, m.text or "")
                manifest.append({
                    "id": f"J_{m.id}",
                    "msgId": m.id,
                    "title": fname.replace(".html", "").replace("[@jasurbekisaev]", "").strip(),
                    "category": cat,
                    "summary": clean_caption(m.text or ""),
                    "date": m.date.strftime("%Y-%m-%d") if m.date else "",
                    "sizeKb": round((m.file.size or 0) / 1024, 1),
                    "url": f"/real_mocks/{local_name}"
                })

        await asyncio.gather(*[dl_one(m, fn) for m, fn in html_msgs])
        manifest.sort(key=lambda x: x["msgId"], reverse=True)

        with open(OUT_DIR / "manifest.json", "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=2)

        print(f"DONE! Saved {len(manifest)} Real Exam CDI mocks to {OUT_DIR}")
    finally:
        await client.disconnect()
        worker_sess.unlink(missing_ok=True)


if __name__ == "__main__":
    asyncio.run(main())
