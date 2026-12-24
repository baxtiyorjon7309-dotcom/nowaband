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
OUT_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20\real_mocks")
L_DIR = OUT_DIR / "listening"
R_DIR = OUT_DIR / "reading"
L_DIR.mkdir(parents=True, exist_ok=True)
R_DIR.mkdir(parents=True, exist_ok=True)


def safe_name(mid: int, name: str) -> str:
    stem = re.sub(r"[^A-Za-z0-9._-]+", "_", Path(name).stem).strip("_")
    return f"{mid}_{stem[:60]}.html"


async def main():
    items = json.loads((OUT_DIR / "channel_index.json").read_text(encoding="utf-8"))
    # Select up to 68 Listening (preferring >500KB with embedded audio first, then others)
    l_all = [
        x for x in items
        if x["name"].lower().endswith((".html", ".htm"))
        and ("listening" in x["name"].lower() or "full mock" in x["name"].lower())
    ]
    l_all.sort(key=lambda x: (0 if "listening" in x["name"].lower() and x["size"] > 500_000 else 1, -x["id"]))
    l_pick = l_all[:68]

    # Select up to 68 Full Reading / Full Mock (exclude single passage files)
    r_all = [
        x for x in items
        if x["name"].lower().endswith((".html", ".htm"))
        and ("full reading" in x["name"].lower() or "full mock" in x["name"].lower())
    ]
    r_pick = r_all[:68]

    worker = OUT_DIR / "_dl_worker"
    shutil.copy2(MCP_DIR / "telegram_user.session", str(worker) + ".session")
    client = TelegramClient(
        str(worker),
        int(os.environ["TELEGRAM_API_ID"]),
        os.environ["TELEGRAM_API_HASH"],
    )
    await client.connect()

    all_ids = list({x["id"] for x in (l_pick + r_pick)})
    msgs = {}
    for i in range(0, len(all_ids), 50):
        chunk = await client.get_messages("jasurbekisaev", ids=all_ids[i:i+50])
        for m in chunk:
            if m:
                msgs[m.id] = m

    sem = asyncio.Semaphore(4)
    done_l = 0
    done_r = 0

    async def dl_one(item, target_dir, kind):
        nonlocal done_l, done_r
        async with sem:
            out_path = target_dir / safe_name(item["id"], item["name"])
            m = msgs.get(item["id"])
            if not m:
                return
            sz = m.file.size if m.file else 0
            if out_path.exists() and sz and out_path.stat().st_size == sz:
                if kind == "L":
                    done_l += 1
                else:
                    done_r += 1
                return
            tmp = out_path.with_suffix(".html.part")
            await client.download_media(m, file=str(tmp))
            if tmp.exists():
                if out_path.exists():
                    out_path.unlink()
                tmp.rename(out_path)
            if kind == "L":
                done_l += 1
            else:
                done_r += 1

    tasks = [dl_one(it, L_DIR, "L") for it in l_pick] + [dl_one(it, R_DIR, "R") for it in r_pick]
    await asyncio.gather(*tasks)

    # Save manifest of downloaded real_mocks
    manifest = {
        "listening": [
            {"id": it["id"], "title": it["name"], "file": safe_name(it["id"], it["name"]), "size": it["size"]}
            for it in l_pick if (L_DIR / safe_name(it["id"], it["name"])).exists()
        ],
        "reading": [
            {"id": it["id"], "title": it["name"], "file": safe_name(it["id"], it["name"]), "size": it["size"]}
            for it in r_pick if (R_DIR / safe_name(it["id"], it["name"])).exists()
        ],
    }
    (OUT_DIR / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"DOWNLOAD_COMPLETE L={done_l}/{len(l_pick)} R={done_r}/{len(r_pick)}")
    await client.disconnect()
    Path(str(worker) + ".session").unlink(missing_ok=True)


if __name__ == "__main__":
    asyncio.run(main())
