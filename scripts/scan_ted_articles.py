import asyncio
import json
import os
import shutil
from pathlib import Path
from dotenv import load_dotenv
from telethon import TelegramClient

MCP_DIR = Path(r"D:\telegram mcp\telegram-account-mcp-main (1)\telegram-account-mcp-main")
load_dotenv(MCP_DIR / ".env")
OUT_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20\media_library")
OUT_DIR.mkdir(parents=True, exist_ok=True)


async def main():
    worker = OUT_DIR / "_scan_media_worker"
    shutil.copy2(MCP_DIR / "telegram_user.session", str(worker) + ".session")
    client = TelegramClient(
        str(worker),
        int(os.environ["TELEGRAM_API_ID"]),
        os.environ["TELEGRAM_API_HASH"],
    )
    await client.connect()

    # 1. Scan @ted_talks_daily for up to 100 videos
    ted_videos = []
    async for m in client.iter_messages("ted_talks_daily", limit=400):
        has_vid = bool(m.video or (m.document and (m.document.mime_type or "").startswith("video/")))
        if has_vid:
            size = m.file.size if m.file else 0
            text = (m.text or "").strip()
            lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
            title = lines[0][:110] if lines else f"TED Talk #{m.id}"
            ted_videos.append({
                "num": len(ted_videos) + 1,
                "msgId": m.id,
                "title": title,
                "caption": text,
                "size": size,
                "date": str(m.date)[:10],
            })
            if len(ted_videos) >= 100:
                break

    # 2. Scan @articles_in_English for up to 100 articles
    articles = []
    async for m in client.iter_messages("articles_in_English", limit=500):
        text = (m.text or "").strip()
        if len(text) < 180 and not (m.web_preview and getattr(m.web_preview, "description", None)):
            continue
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        title = lines[0].lstrip("#* ").strip()[:120] if lines else f"Article #{m.id}"
        body = "\n".join(lines[1:]) if len(lines) > 1 else text
        if len(body) < 120:
            body = text
        articles.append({
            "num": len(articles) + 1,
            "msgId": m.id,
            "title": title,
            "body": body,
            "date": str(m.date)[:10],
        })
        if len(articles) >= 100:
            break

    (OUT_DIR / "ted_index.json").write_text(json.dumps(ted_videos, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT_DIR / "articles_index.json").write_text(json.dumps(articles, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"TED_VIDEOS={len(ted_videos)} ARTICLES={len(articles)}")
    if ted_videos:
        print("SAMPLE_TED:", ted_videos[0]["msgId"], ted_videos[0]["size"], ted_videos[0]["title"][:60])
    if articles:
        print("SAMPLE_ART:", articles[0]["msgId"], len(articles[0]["body"]), articles[0]["title"][:60])

    await client.disconnect()
    Path(str(worker) + ".session").unlink(missing_ok=True)


if __name__ == "__main__":
    asyncio.run(main())
