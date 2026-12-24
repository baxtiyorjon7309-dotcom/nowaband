import asyncio
import os
import shutil
import sys
from pathlib import Path
from dotenv import load_dotenv
from telethon import TelegramClient
from fast_tg_download import fast_download_message_media

MCP_DIR = Path(r"D:\telegram mcp\telegram-account-mcp-main (1)\telegram-account-mcp-main")
load_dotenv(MCP_DIR / ".env")
SPEAKING_VIDEOS_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20\media_library\speaking_videos")
SPEAKING_VIDEOS_DIR.mkdir(parents=True, exist_ok=True)


async def fetch_one(msg_id: int):
    out_path = SPEAKING_VIDEOS_DIR / f"{msg_id}.mp4"
    if out_path.exists() and out_path.stat().st_size > 100_000:
        print(str(out_path))
        return
    worker = SPEAKING_VIDEOS_DIR / f"_svid_{msg_id}_{os.getpid()}"
    shutil.copy2(MCP_DIR / "telegram_user.session", str(worker) + ".session")
    client = TelegramClient(
        str(worker),
        int(os.environ["TELEGRAM_API_ID"]),
        os.environ["TELEGRAM_API_HASH"],
    )
    await client.connect()
    tmp = out_path.with_suffix(".mp4.part")
    try:
        ent = await client.get_entity("Begzod_Speaks_9")
        m = await client.get_messages(ent, ids=msg_id)
        if m and m.file:
            await fast_download_message_media(client, m, tmp, workers=6)
            if tmp.exists() and tmp.stat().st_size > 100_000:
                if out_path.exists():
                    out_path.unlink()
                tmp.rename(out_path)
            print(str(out_path))
    finally:
        try:
            if tmp.exists():
                tmp.unlink(missing_ok=True)
        except Exception:
            pass
        await client.disconnect()
        Path(str(worker) + ".session").unlink(missing_ok=True)


if __name__ == "__main__":
    mid = int(sys.argv[1])
    asyncio.run(fetch_one(mid))
