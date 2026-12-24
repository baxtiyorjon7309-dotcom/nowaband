"""
Exact ID-mapped parallel downloader for @IELTS_CAMBRIDGE1:
Downloads all 80 MP3 audio tracks (Day 01 Part 1..4 -> Day 20 Part 1..4)
and all 5 official Cambridge 12-16 Academic PDF books in priority order (Day 1 first!).
"""

import asyncio
import json
import os
import shutil
import time
from pathlib import Path
from dotenv import load_dotenv
from telethon import TelegramClient

MCP_DIR = Path(r"D:\telegram mcp\telegram-account-mcp-main (1)\telegram-account-mcp-main")
BASE_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20")
AUDIO_DIR = BASE_DIR / "audio"
BOOKS_DIR = BASE_DIR / "books"

# Exact verified message IDs in @IELTS_CAMBRIDGE1
BOOK_PDF_IDS = {
    12: 204,
    13: 221,
    14: 238,
    15: 255,
    16: 275,
}

# Exact 4-part message ID ranges per book
DAY_AUDIO_IDS = {
    # Cambridge 12 (Days 1-4): IDs 205..220
    1: [205, 206, 207, 208],
    2: [209, 210, 211, 212],
    3: [213, 214, 215, 216],
    4: [217, 218, 219, 220],
    # Cambridge 13 (Days 5-8): IDs 222..237
    5: [222, 223, 224, 225],
    6: [226, 227, 228, 229],
    7: [230, 231, 232, 233],
    8: [234, 235, 236, 237],
    # Cambridge 14 (Days 9-12): IDs 239..254
    9: [239, 240, 241, 242],
    10: [243, 244, 245, 246],
    11: [247, 248, 249, 250],
    12: [251, 252, 253, 254],
    # Cambridge 15 (Days 13-16): IDs 256..271
    13: [256, 257, 258, 259],
    14: [260, 261, 262, 263],
    15: [264, 265, 266, 267],
    16: [268, 269, 270, 271],
    # Cambridge 16 (Days 17-20): IDs 277..292
    17: [277, 278, 279, 280],
    18: [281, 282, 283, 284],
    19: [285, 286, 287, 288],
    20: [289, 290, 291, 292],
}


def write_status(done_audios: int, done_pdfs: int, state_str: str):
    status_file = AUDIO_DIR / "sync_status.json"
    with open(status_file, "w", encoding="utf-8") as f:
        json.dump(
            {
                "doneAudios": done_audios,
                "totalAudios": 80,
                "donePdfs": done_pdfs,
                "totalPdfs": 5,
                "state": state_str,
                "updatedAt": int(time.time()),
            },
            f,
        )


async def main():
    load_dotenv(MCP_DIR / ".env")
    api_id = int(os.environ["TELEGRAM_API_ID"].strip())
    api_hash = os.environ["TELEGRAM_API_HASH"].strip()

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    BOOKS_DIR.mkdir(parents=True, exist_ok=True)

    worker_base = AUDIO_DIR / "_bulk_dl_worker"
    worker_session = Path(f"{worker_base}.session")
    shutil.copy2(MCP_DIR / "telegram_user.session", worker_session)

    client = TelegramClient(str(worker_base), api_id, api_hash)
    await client.connect()

    try:
        all_ids = list(BOOK_PDF_IDS.values())
        for ids in DAY_AUDIO_IDS.values():
            all_ids.extend(ids)

        msgs = await client.get_messages("IELTS_CAMBRIDGE1", ids=all_ids)
        msg_map = {m.id: m for m in msgs if m is not None}

        # Build prioritized queue:
        # 1) All 80 MP3 audio tracks first (Day 1 -> Day 20) so every day's Listening is live rapidly!
        # 2) Then the 5 Cambridge 12-16 PDF books!
        tasks_list = []
        for day in range(1, 21):
            pad = f"{day:02d}"
            for part_idx, mid in enumerate(DAY_AUDIO_IDS[day], 1):
                tasks_list.append(("audio", mid, AUDIO_DIR / f"day-{pad}-p{part_idx}.mp3", f"Day {pad} Part {part_idx}"))

        for book_num, mid in BOOK_PDF_IDS.items():
            tasks_list.append(("pdf", mid, BOOKS_DIR / f"cambridge-{book_num}.pdf", f"Cambridge {book_num} PDF"))

        done_audios = 0
        done_pdfs = 0
        write_status(0, 0, "downloading")

        sem = asyncio.Semaphore(4)

        async def download_one(kind: str, mid: int, out_path: Path, label: str):
            nonlocal done_audios, done_pdfs
            async with sem:
                msg = msg_map.get(mid)
                if not msg:
                    print(f"[WARN] Message {mid} missing for {label}")
                    return

                expected_size = msg.file.size if msg.file else 0
                if out_path.exists() and expected_size and out_path.stat().st_size == expected_size:
                    if kind == "audio":
                        done_audios += 1
                    else:
                        done_pdfs += 1
                    write_status(done_audios, done_pdfs, "downloading")
                    print(f"[SKIP] Already complete: {out_path.name}")
                    return

                tmp_path = out_path.with_suffix(out_path.suffix + ".part")
                print(f"[START] {label} -> {out_path.name} ({round(expected_size/1048576, 1)} MB)")
                await client.download_media(msg, file=str(tmp_path))
                if tmp_path.exists():
                    if out_path.exists():
                        out_path.unlink()
                    tmp_path.rename(out_path)

                if kind == "audio":
                    done_audios += 1
                else:
                    done_pdfs += 1
                write_status(done_audios, done_pdfs, "downloading")
                print(f"[OK] ({done_audios}/80 MP3 | {done_pdfs}/5 PDF) Finished {out_path.name}")

        # Download Day 1 Audios first immediately so Day 1 works in seconds
        day1_jobs = [download_one(*t) for t in tasks_list[:4]]
        await asyncio.gather(*day1_jobs)

        # Download remaining 76 MP3s + 5 PDFs with 4-way concurrency
        rest_jobs = [download_one(*t) for t in tasks_list[4:]]
        await asyncio.gather(*rest_jobs)

        write_status(done_audios, done_pdfs, "completed")
        print(f"\nALL COMPLETED! {done_audios}/80 MP3s and {done_pdfs}/5 PDFs downloaded!")
    finally:
        await client.disconnect()
        worker_session.unlink(missing_ok=True)


if __name__ == "__main__":
    asyncio.run(main())
