import subprocess
import sys
import wave
from pathlib import Path
import numpy as np
from faster_whisper import WhisperModel

MEDIA_DIR = Path(r"C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20\media_library")
VIDEOS_DIR = MEDIA_DIR / "videos"
SUBS_DIR = MEDIA_DIR / "subtitles"
SUBS_DIR.mkdir(parents=True, exist_ok=True)
FFMPEG_BIN = r"C:\Users\ibrok\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffmpeg.exe"


def fmt_ts(sec: float) -> str:
    ms = int(round((sec % 1) * 1000))
    total = int(sec)
    if ms >= 1000:
        total += 1
        ms -= 1000
    hh = total // 3600
    mm = (total % 3600) // 60
    ss = total % 60
    return f"{hh:02d}:{mm:02d}:{ss:02d}.{ms:03d}"


def decode_wav_np(video_path: Path, wav_path: Path) -> np.ndarray:
    subprocess.run(
        [FFMPEG_BIN, "-y", "-i", str(video_path), "-vn", "-ac", "1", "-ar", "16000", "-f", "wav", str(wav_path)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    with wave.open(str(wav_path), "rb") as wf:
        raw = wf.readframes(wf.getnframes())
    wav_path.unlink(missing_ok=True)
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def main():
    msg_id = int(sys.argv[1])
    kind = sys.argv[2] if len(sys.argv) > 2 else "videos"
    if kind not in ("videos", "course_videos", "speaking_videos"):
        kind = "videos"
    prefix = "" if kind == "videos" else f"{kind}_"
    vtt_path = SUBS_DIR / f"{prefix}{msg_id}.vtt"
    if vtt_path.exists() and vtt_path.stat().st_size > 40:
        print(str(vtt_path))
        return

    video_path = MEDIA_DIR / kind / f"{msg_id}.mp4"
    if not video_path.exists():
        sys.exit(1)

    wav_tmp = SUBS_DIR / f"_tmp_{prefix}{msg_id}.wav"
    audio_np = decode_wav_np(video_path, wav_tmp)

    model = WhisperModel("tiny.en", device="cpu", compute_type="int8")
    segments, _ = model.transcribe(audio_np, beam_size=1, vad_filter=True, word_timestamps=True)

    lines = ["WEBVTT", ""]
    idx = 1
    for seg in segments:
        words = getattr(seg, "words", None) or []
        if words:
            buf = []
            for w in words:
                wt = (w.word or "").strip()
                if not wt:
                    continue
                buf.append((w.start, w.end, wt))
                ends_punct = wt[-1] in ".?!,;:"
                if len(buf) >= 6 or (ends_punct and len(buf) >= 3):
                    s_t = buf[0][0]
                    e_t = max(buf[-1][1] + 0.25, s_t + 0.7)
                    lines.append(str(idx))
                    lines.append(f"{fmt_ts(s_t)} --> {fmt_ts(e_t)}")
                    lines.append(" ".join(x[2] for x in buf))
                    lines.append("")
                    idx += 1
                    buf = []
            if buf:
                s_t = buf[0][0]
                e_t = max(buf[-1][1] + 0.25, s_t + 0.7)
                lines.append(str(idx))
                lines.append(f"{fmt_ts(s_t)} --> {fmt_ts(e_t)}")
                lines.append(" ".join(x[2] for x in buf))
                lines.append("")
                idx += 1
        else:
            txt = (seg.text or "").strip()
            if not txt:
                continue
            lines.append(str(idx))
            lines.append(f"{fmt_ts(seg.start)} --> {fmt_ts(seg.end)}")
            lines.append(txt)
            lines.append("")
            idx += 1

    tmp = vtt_path.with_suffix(".vtt.part")
    tmp.write_text("\n".join(lines), encoding="utf-8")
    tmp.rename(vtt_path)
    print(str(vtt_path))


if __name__ == "__main__":
    main()
