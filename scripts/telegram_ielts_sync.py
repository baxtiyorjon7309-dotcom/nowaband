"""
BandLume.Ai — Smart Telegram Channel IELTS Audio Downloader & Auto-Mapper.
Connects to @IELTS_CAMBRIDGE1 (or any specified channel) via Telethon session,
tracks rolling Book/Test context across channel posts + ID3 audio attributes,
and maps Cambridge 12–16 Listening MP3s automatically to Day 01 .. Day 20.
"""

import argparse
import asyncio
import json
import os
import re
import shutil
import sys
from pathlib import Path
from dotenv import load_dotenv
from telethon import TelegramClient
from telethon.tl.types import MessageMediaDocument, DocumentAttributeAudio

MCP_DIR = Path(r"D:\telegram mcp\telegram-account-mcp-main (1)\telegram-account-mcp-main")
AUDIO_OUT_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20\audio")
AUDIO_EXTS = {".mp3", ".m4a", ".wav", ".ogg", ".aac", ".flac"}


def extract_book_test_part(text_blob: str):
    s = text_blob.lower().replace("_", " ").replace("-", " ")
    book_m = re.search(r"(?:cambridge|cam|ielts|\bbook|\bc)\s*(1[0-9]|20)\b", s)
    if not book_m:
        # Also catch standalone 'cambridge 12' variants like '12 test 1'
        book_m = re.search(r"\b(1[2-9]|20)\s+(?:academic\s+)?test\s*[1-4]\b", s)

    test_m = re.search(r"(?:test|\bt)\s*([1-4])\b", s)
    part_m = re.search(r"(?:part|section|sec|track|recording|\bp|\bs)\s*([1-4])\b", s)

    book = int(book_m.group(1)) if book_m else None
    test = int(test_m.group(1)) if test_m else None
    part = int(part_m.group(1)) if part_m else None
    return book, test, part


def get_audio_meta_string(msg) -> str:
    pieces = []
    if msg.file and msg.file.name:
        pieces.append(msg.file.name)
    if msg.media and isinstance(msg.media, MessageMediaDocument) and msg.media.document:
        for attr in msg.media.document.attributes:
            if isinstance(attr, DocumentAttributeAudio):
                if attr.title:
                    pieces.append(attr.title)
                if attr.performer:
                    pieces.append(attr.performer)
    if msg.text:
        pieces.append(msg.text)
    return " | ".join(pieces)


def parse_target(chat_id: str):
    c = chat_id.strip()
    c = re.sub(r"^https?://t\.me/(?:s/)?", "", c).strip("/")
    if c.lower() in {"me", "saved", "saved messages"}:
        return "me"
    if (c.startswith("-") and c[1:].isdigit()) or c.isdigit():
        return int(c)
    return c


async def run_sync(chat_id: str, limit: int):
    load_dotenv(MCP_DIR / ".env")
    api_id = int(os.environ["TELEGRAM_API_ID"].strip())
    api_hash = os.environ["TELEGRAM_API_HASH"].strip()
    session_name = os.environ.get("TELEGRAM_SESSION_NAME", "telegram_user").strip()

    src_session = MCP_DIR / f"{session_name}.session"
    if not src_session.exists():
        print("XATOLIK: telegram_user.session topilmadi! Avval login qiling.")
        sys.exit(2)

    AUDIO_OUT_DIR.mkdir(parents=True, exist_ok=True)
    raw_dir = AUDIO_OUT_DIR / "raw_telegram"
    raw_dir.mkdir(parents=True, exist_ok=True)

    worker_base = AUDIO_OUT_DIR / "_tg_sync_worker"
    worker_file = Path(f"{worker_base}.session")
    shutil.copy2(src_session, worker_file)

    client = TelegramClient(str(worker_base), api_id, api_hash)
    await client.connect()

    report = {"channel": chat_id, "mapped": [], "raw": []}

    try:
        if not await client.is_user_authorized():
            print("XATOLIK: Sessiya avtorizatsiyadan o'tmagan.")
            sys.exit(3)

        target = parse_target(chat_id)
        entity = await client.get_entity(target)
        title = getattr(entity, "title", None) or str(target)
        print(f"\n[OK] Kanalga ulandi: {title} (@{getattr(entity, 'username', target)})")
        print(f"Oxirgi {limit} ta xabar skanerlanmoqda...\n")

        msgs = await client.get_messages(entity, limit=limit)

        rolling_book = None
        rolling_test = None
        audio_queue = []

        # Walk chronologically from oldest to newest so book headers set rolling_book
        for m in reversed(msgs):
            meta_blob = get_audio_meta_string(m)
            b, tst, prt = extract_book_test_part(meta_blob)
            if b:
                rolling_book = b
            if tst:
                rolling_test = tst

            if not isinstance(m.media, MessageMediaDocument) or not m.file:
                continue

            fname = m.file.name or f"tg_{m.id}{m.file.ext or '.mp3'}"
            ext = Path(fname).suffix.lower() or ".mp3"
            mime = (m.file.mime_type or "").lower()
            is_voice = any(
                isinstance(a, DocumentAttributeAudio) and getattr(a, "voice", False)
                for a in (m.media.document.attributes or [])
            )
            if is_voice:
                continue
            if ext not in AUDIO_EXTS and not mime.startswith("audio/"):
                continue

            eff_book = b or rolling_book
            eff_test = tst or rolling_test
            audio_queue.append((m, fname, ext, meta_blob, eff_book, eff_test, prt))

        print(f"Jami {len(audio_queue)} ta audio fayl topildi!\n")

        used_slots = set()
        for idx, (msg, fname, ext, blob, book, test, part) in enumerate(audio_queue, 1):
            if ext not in AUDIO_EXTS:
                ext = ".mp3"

            if book and 12 <= book <= 16 and test and 1 <= test <= 4:
                day = (book - 12) * 4 + test
                pad = f"{day:02d}"
                if part:
                    slot = f"day-{pad}-p{part}{ext}"
                else:
                    # If multiple tracks exist for same book+test without explicit part number, auto-number p1..p4
                    base_slot = f"day-{pad}{ext}"
                    if base_slot not in used_slots:
                        slot = base_slot
                    else:
                        p_auto = 2
                        while f"day-{pad}-p{p_auto}{ext}" in used_slots and p_auto < 10:
                            p_auto += 1
                        # Rename first track to p1 if second track arrives for same test!
                        first_path = AUDIO_OUT_DIR / base_slot
                        p1_slot = f"day-{pad}-p1{ext}"
                        if first_path.exists() and not (AUDIO_OUT_DIR / p1_slot).exists():
                            first_path.rename(AUDIO_OUT_DIR / p1_slot)
                            used_slots.add(p1_slot)
                        slot = f"day-{pad}-p{p_auto}{ext}"

                used_slots.add(slot)
                out_path = AUDIO_OUT_DIR / slot
                report["mapped"].append({"day": day, "book": book, "test": test, "file": slot, "src": blob[:100]})
            else:
                safe = "".join(c if c not in '<>:"/\\|?*' else "_" for c in fname)
                out_path = raw_dir / f"{msg.id}_{safe}"
                report["raw"].append({"file": out_path.name, "book": book, "test": test, "src": blob[:100]})

            if out_path.exists() and out_path.stat().st_size > 10_000:
                print(f"[{idx}/{len(audio_queue)}] Mavjud (o'tkazildi): {out_path.name}")
                continue

            size_mb = (msg.file.size or 0) / (1024 * 1024)
            print(f"[{idx}/{len(audio_queue)}] Yuklanmoqda ({size_mb:.1f} MB) -> {out_path.name}")
            await client.download_media(msg, file=str(out_path))

        with open(AUDIO_OUT_DIR / "sync_report.json", "w", encoding="utf-8") as rf:
            json.dump(report, rf, ensure_ascii=False, indent=2)

        print("\n" + "=" * 62)
        print(f"TAYYOR! Day 1–20 ga avto-ulangan audiolar: {len(report['mapped'])} ta")
        print(f"Qo'shimcha saqlangan (Cam 17-19 yoki boshqa): {len(report['raw'])} ta")
        print("Endi http://localhost:4173 sahifasini yangilang — barcha audiolar tayyor!")
        print("=" * 62)

    finally:
        await client.disconnect()
        if worker_file.exists():
            try:
                worker_file.unlink()
            except OSError:
                pass


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--chat", default="IELTS_CAMBRIDGE1")
    p.add_argument("--limit", type=int, default=600)
    args = p.parse_args()
    asyncio.run(run_sync(args.chat, args.limit))
