import asyncio
import json
import os
import shutil
from pathlib import Path
from dotenv import load_dotenv
from telethon import TelegramClient

MCP_DIR = Path(r"D:\telegram mcp\telegram-account-mcp-main (1)\telegram-account-mcp-main")
load_dotenv(MCP_DIR / ".env")
OUT_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20\real_mocks")
OUT_DIR.mkdir(parents=True, exist_ok=True)


async def main():
    worker = OUT_DIR / "_scan_worker"
    shutil.copy2(MCP_DIR / "telegram_user.session", str(worker) + ".session")
    client = TelegramClient(
        str(worker),
        int(os.environ["TELEGRAM_API_ID"]),
        os.environ["TELEGRAM_API_HASH"],
    )
    await client.connect()
    items = []
    async for m in client.iter_messages("jasurbekisaev", limit=1000):
        if not m.file or not m.file.name:
            continue
        name = m.file.name
        low = name.lower()
        if low.endswith(".html") or low.endswith(".htm") or low.endswith(".mp3"):
            items.append(
                {
                    "id": m.id,
                    "name": name,
                    "size": m.file.size or 0,
                    "date": str(m.date),
                    "text": (m.text or "")[:140].replace("\n", " "),
                }
            )
    with open(OUT_DIR / "channel_index.json", "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False, indent=2)

    listening = [
        it for it in items
        if any(k in it["name"].lower() for k in ("listening", "full mock"))
        and it["name"].lower().endswith((".html", ".htm"))
    ]
    reading = [
        it for it in items
        if any(k in it["name"].lower() for k in ("reading", "full mock", "passage"))
        and it["name"].lower().endswith((".html", ".htm"))
    ]
    print(f"TOTAL_FILES={len(items)} LISTENING_HTML={len(listening)} READING_HTML={len(reading)}")
    print("--- TOP LISTENING ---")
    for it in listening[:20]:
        print(f"{it['id']} | {it['size']} | {it['name']}")
    print("--- TOP READING ---")
    for it in reading[:20]:
        print(f"{it['id']} | {it['size']} | {it['name']}")

    await client.disconnect()
    Path(str(worker) + ".session").unlink(missing_ok=True)


if __name__ == "__main__":
    asyncio.run(main())
