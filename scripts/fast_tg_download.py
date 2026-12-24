import asyncio
import math
import os
from pathlib import Path
from telethon import TelegramClient
from telethon.tl.functions.upload import GetFileRequest
from telethon.tl.types import InputDocumentFileLocation


async def fast_download_message_media(client: TelegramClient, message, dest_path: Path, workers: int = 6):
    """Download Telegram message media in parallel 512KB chunks for higher throughput."""
    doc = getattr(message, "document", None)
    size = getattr(doc, "size", 0) if doc else 0
    if not doc or not size or size < 2 * 1024 * 1024:
        await client.download_media(message, file=str(dest_path))
        return

    chunk_size = 512 * 1024  # 512 KB (max allowed by Telegram GetFileRequest)
    total_parts = math.ceil(size / chunk_size)
    loc = InputDocumentFileLocation(
        id=doc.id,
        access_hash=doc.access_hash,
        file_reference=doc.file_reference,
        thumb_size="",
    )

    # Pre-allocate file and track real downloaded bytes in .bytes sidecar
    with open(dest_path, "wb") as f:
        f.truncate(size)
    progress_file = Path(str(dest_path) + ".bytes")
    downloaded_bytes = 0
    progress_lock = asyncio.Lock()

    queue: asyncio.Queue[int] = asyncio.Queue()
    for part_idx in range(total_parts):
        queue.put_nowait(part_idx)

    dc_id = doc.dc_id

    async def worker():
        nonlocal downloaded_bytes
        sender = await client._borrow_exported_sender(dc_id) if dc_id != client.session.dc_id else None
        try:
            with open(dest_path, "r+b") as f:
                while True:
                    try:
                        idx = queue.get_nowait()
                    except asyncio.QueueEmpty:
                        break
                    offset = idx * chunk_size
                    req = GetFileRequest(location=loc, offset=offset, limit=chunk_size)
                    if sender is not None:
                        res = await sender.send(req)
                    else:
                        res = await client(req)
                    data = res.bytes
                    f.seek(offset)
                    f.write(data)
                    async with progress_lock:
                        downloaded_bytes += len(data)
                        if idx % 4 == 0 or downloaded_bytes >= size:
                            try:
                                progress_file.write_text(str(downloaded_bytes))
                            except Exception:
                                pass
                    queue.task_done()
        finally:
            if sender is not None:
                await client._return_exported_sender(sender)

    try:
        tasks = [asyncio.create_task(worker()) for _ in range(min(workers, total_parts))]
        await asyncio.gather(*tasks)
    except Exception:
        # Fallback to standard Telethon download if exported sender / DC transfer fails
        if dest_path.exists():
            dest_path.unlink(missing_ok=True)
        await client.download_media(message, file=str(dest_path))
    finally:
        progress_file.unlink(missing_ok=True)
