"""
Voice packs with Qwen3-TTS VoiceDesign (Apache 2.0), run locally on Apple Silicon through mlx-audio.

    PY=~/.local/share/partygame-tts/.venv/bin/python
    $PY scripts/voice/generate.py design [pack ...]        3 candidate voices per pack -> reviews/voice/ (open index.html)
    $PY scripts/voice/generate.py speak yinyang=2 ceo=1 ...  the 12 quick phrases in the chosen voices
                                                            -> apps/web/public/assets/voice/<pack>/<emote>.mp3

A voice is the pack's description (instruct) plus a random seed: the same seed is used for every line, so
the lines keep the candidate's voice. Lines and descriptions: scripts/voice/packs.json.
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import mlx.core as mx
import numpy as np
from mlx_audio.tts.utils import load_model

MODEL = "mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-bf16"
CANDIDATES = 3
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
PACKS = json.loads((HERE / "packs.json").read_text(encoding="utf-8"))
REVIEW = ROOT / "reviews/voice"
OUT = ROOT / "apps/web/public/assets/voice"

_model = None


def model():
    global _model
    if _model is None:
        _model = load_model(MODEL)
    return _model


def say(pack: str, seed: int, text: str, wav: Path) -> None:
    mx.random.seed(seed)
    parts = [r.audio for r in model().generate_voice_design(text=text, instruct=PACKS[pack]["instruct"], language="chinese")]
    rate = model().sample_rate
    audio = np.array(mx.concatenate(parts) if len(parts) > 1 else parts[0], dtype=np.float32)
    pcm = (np.clip(audio, -1, 1) * 32767).astype(np.int16)
    with wave.open(str(wav), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm.tobytes())


def to_mp3(wav: Path, mp3: Path, trim: bool) -> None:
    """Trims leading/trailing silence (game clips) and evens out loudness, so every clip starts at once at one level."""
    chain = "loudnorm=I=-16:TP=-1.5:LRA=11"
    if trim:
        chain = (
            "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,"
            "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse," + chain
        )
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", chain, "-ar", "44100", "-ac", "1", "-b:a", "96k", str(mp3)],
        check=True,
    )
    wav.unlink()


def design(packs: list[str]) -> None:
    REVIEW.mkdir(parents=True, exist_ok=True)
    for pack in packs:
        for n in range(1, CANDIDATES + 1):
            wav = REVIEW / f"{pack}-{n}.wav"
            say(pack, n, PACKS[pack]["sample"], wav)
            to_mp3(wav, REVIEW / f"{pack}-{n}.mp3", trim=False)
            print(f"{PACKS[pack]['name']} 候选 {n}", flush=True)
    write_page()


def write_page() -> None:
    sections = []
    for pack, p in PACKS.items():
        cells = "".join(
            f'<div class="c"><b>{pack}={n}</b><audio controls preload="none" src="{pack}-{n}.mp3"></audio></div>'
            for n in range(1, CANDIDATES + 1)
            if (REVIEW / f"{pack}-{n}.mp3").exists()
        )
        if cells:
            sections.append(f'<section><h2>{p["name"]}</h2><p class="s">{p["sample"]}</p>{cells}</section>')
    (REVIEW / "index.html").write_text(
        '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>语音包候选</title>'
        "<style>body{font:15px/1.6 system-ui;margin:0 auto;max-width:760px;padding:16px;background:#faf6ee;color:#2c241d}"
        "section{background:#fff;border-radius:16px;padding:12px 16px;margin:12px 0}h2{margin:0}.d{color:#8c7e6f;font-size:12px}"
        ".s{font-size:13px}.c{display:flex;align-items:center;gap:10px;margin:6px 0}b{white-space:nowrap}audio{width:100%}</style>"
        "<h1>语音包候选</h1><p>每包选一个，比如「阴阳怪气 2」。</p>"
        + "".join(sections),
        encoding="utf-8",
    )


def speak(choices: list[str]) -> None:
    for choice in choices:
        pack, n = choice.split("=")
        seed = int(n)
        folder = OUT / pack
        folder.mkdir(parents=True, exist_ok=True)
        for emote, text in PACKS[pack]["lines"].items():
            if step == "missing" and (folder / f"{emote}.mp3").exists():
                continue
            wav = folder / f"{emote}.wav"
            say(pack, seed, text, wav)
            to_mp3(wav, folder / f"{emote}.mp3", trim=True)
            print(f"{PACKS[pack]['name']} · {text}", flush=True)


if __name__ == "__main__":
    step, *args = sys.argv[1:] or [""]
    if step == "design":
        design(args or list(PACKS))
    elif step in ("speak", "missing"):
        speak(args)
    else:
        sys.exit(__doc__)
