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
OUT_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20\media_library")
OUT_DIR.mkdir(parents=True, exist_ok=True)

PROMO_WORDS = ("tayyorlaning", "obuna", "reklama", "bepul", "chegirma", "kursimiz", "ro'yxatdan", "kanaliga", "admin")


def is_english_article(text: str) -> bool:
    if not text or len(text) < 400:
        return False
    low = text.lower()
    if any(w in low for w in PROMO_WORDS):
        return False
    letters = re.findall(r"[A-Za-z]", text)
    non_ascii = re.findall(r"[^\x00-\x7F]", text)
    if len(letters) < 250:
        return False
    # Mostly English characters
    if len(non_ascii) > len(letters) * 0.08:
        return False
    return True


async def main():
    worker = OUT_DIR / "_scan_media_worker2"
    shutil.copy2(MCP_DIR / "telegram_user.session", str(worker) + ".session")
    client = TelegramClient(
        str(worker),
        int(os.environ["TELEGRAM_API_ID"]),
        os.environ["TELEGRAM_API_HASH"],
    )
    await client.connect()

    # Check if @ted_talks_daily has any .srt/.vtt files
    sub_count = 0
    async for m in client.iter_messages("ted_talks_daily", limit=60):
        if m.file and m.file.name and m.file.name.lower().endswith((".srt", ".vtt", ".txt")):
            sub_count += 1

    # Filter 100 real English articles from @articles_in_English
    articles = []
    async for m in client.iter_messages("articles_in_English", limit=1500):
        text = (m.text or "").strip()
        if not is_english_article(text):
            continue
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        title = re.sub(r"[*_`#]", "", lines[0]).strip()[:120]
        body = "\n\n".join(lines[1:]) if len(lines) > 1 else text
        body = re.sub(r"\*\*([^*]+)\*\*", r"\1", body)
        articles.append({
            "num": len(articles) + 1,
            "msgId": m.id,
            "title": title,
            "body": body,
            "date": str(m.date)[:10],
        })
        if len(articles) >= 100:
            break

    (OUT_DIR / "articles_index.json").write_text(json.dumps(articles, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"TED_SUB_FILES={sub_count} ENGLISH_ARTICLES={len(articles)}")
    if articles:
        print("FIRST_ART:", articles[0]["title"][:70])
        print("SECOND_ART:", articles[1]["title"][:70])

    await client.disconnect()
    Path(str(worker) + ".session").unlink(missing_ok=True)


if __name__ == "__main__":
    asyncio.run(main())
