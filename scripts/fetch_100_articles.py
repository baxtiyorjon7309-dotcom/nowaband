import asyncio
import json
import os
import re
import shutil
from pathlib import Path
from dotenv import load_dotenv
from telethon import TelegramClient
from PyPDF2 import PdfReader

MCP_DIR = Path(r"D:\telegram mcp\telegram-account-mcp-main (1)\telegram-account-mcp-main")
load_dotenv(MCP_DIR / ".env")
OUT_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20\media_library")
PDF_DIR = OUT_DIR / "articles_pdfs"
PDF_DIR.mkdir(parents=True, exist_ok=True)


def clean_caption_title(text: str, fallback: str) -> str:
    if not text:
        return fallback
    line = text.splitlines()[0]
    line = re.sub(r"#\w+", "", line)
    line = re.sub(r"[*_`]", "", line)
    line = re.sub(r"\s+", " ", line).strip()
    return line[:120] or fallback


def extract_pdf_text(pdf_path: Path) -> str:
    try:
        reader = PdfReader(str(pdf_path))
        pages = []
        for pg in reader.pages:
            txt = pg.extract_text() or ""
            txt = re.sub(r"@articles_in_english", "", txt, flags=re.IGNORECASE)
            txt = re.sub(r"[ \t]+", " ", txt)
            pages.append(txt.strip())
        full = "\n\n".join(p for p in pages if p)
        return full.strip()
    except Exception:
        return ""


async def main():
    worker = OUT_DIR / "_art_worker"
    shutil.copy2(MCP_DIR / "telegram_user.session", str(worker) + ".session")
    client = TelegramClient(
        str(worker),
        int(os.environ["TELEGRAM_API_ID"]),
        os.environ["TELEGRAM_API_HASH"],
    )
    await client.connect()

    candidates = []
    async for m in client.iter_messages("articles_in_English", limit=1500):
        if not m.file or not m.file.name:
            continue
        if not m.file.name.lower().endswith(".pdf"):
            continue
        txt = m.text or ""
        if "#islam" in txt.lower():
            continue
        if "#article" in txt.lower() or len(re.findall(r"[A-Za-z]", txt)) >= 30:
            candidates.append(m)
            if len(candidates) >= 115:
                break

    sem = asyncio.Semaphore(5)

    async def process_msg(m):
        async with sem:
            pdf_path = PDF_DIR / f"{m.id}.pdf"
            if not pdf_path.exists() or pdf_path.stat().st_size < 1000:
                tmp = pdf_path.with_suffix(".pdf.part")
                await client.download_media(m, file=str(tmp))
                if tmp.exists():
                    if pdf_path.exists():
                        pdf_path.unlink()
                    tmp.rename(pdf_path)
            body = extract_pdf_text(pdf_path)
            if len(body) < 180:
                return None
            title = clean_caption_title(m.text or "", Path(m.file.name).stem)
            return {
                "msgId": m.id,
                "title": title,
                "body": body,
                "date": str(m.date)[:10],
            }

    results = await asyncio.gather(*[process_msg(m) for m in candidates])
    articles = []
    for item in results:
        if item:
            articles.append({"num": len(articles) + 1, **item})
            if len(articles) >= 100:
                break

    (OUT_DIR / "articles_index.json").write_text(
        json.dumps(articles, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"ARTICLES_READY={len(articles)}")
    if articles:
        print("SAMPLE_1:", articles[0]["title"][:70], "| chars:", len(articles[0]["body"]))

    await client.disconnect()
    Path(str(worker) + ".session").unlink(missing_ok=True)


if __name__ == "__main__":
    asyncio.run(main())
