"""Programmatic generator for sample cover SVG artwork, readable e-books, and playable WAV chapters."""

from __future__ import annotations

import math
import struct
import wave
from pathlib import Path
from typing import Sequence, Tuple

from app.core.config import settings


def _write_warm_ambient_wav(filepath: Path, freqs: Sequence[float], duration_sec: int = 18) -> None:
    """Create a clean 16-bit PCM WAV file with gentle ambient chord tones for chapter playback testing."""
    if filepath.exists() and filepath.stat().st_size > 1000:
        return

    sample_rate = 22050
    num_samples = sample_rate * duration_sec
    filepath.parent.mkdir(parents=True, exist_ok=True)

    frames = bytearray()
    for i in range(num_samples):
        t = i / sample_rate
        # Soft fade in/out + chapter pulse every 4.5s so seeking timestamp changes tone audibly
        env = min(1.0, t / 0.4) * min(1.0, (duration_sec - t) / 0.4)
        idx = int(t / 4.5) % len(freqs)
        base_f = freqs[idx]
        val = (
            0.55 * math.sin(2.0 * math.pi * base_f * t)
            + 0.30 * math.sin(2.0 * math.pi * (base_f * 1.25) * t)
            + 0.15 * math.sin(2.0 * math.pi * (base_f * 1.5) * t)
        )
        pcm = int(max(-32767, min(32767, val * env * 9500)))
        frames.extend(struct.pack("<h", pcm))

    with wave.open(str(filepath), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(bytes(frames))


def _write_cover_svg(filepath: Path, title: str, author: str, c1: str, c2: str) -> None:
    if filepath.exists():
        return
    filepath.parent.mkdir(parents=True, exist_ok=True)
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 560">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="{c1}"/>
      <stop offset="100%" stop-color="{c2}"/>
    </linearGradient>
  </defs>
  <rect width="400" height="560" rx="22" fill="url(#bg)"/>
  <circle cx="330" cy="90" r="120" fill="rgba(255,255,255,0.08)"/>
  <circle cx="60" cy="480" r="140" fill="rgba(255,255,255,0.06)"/>
  <rect x="28" y="28" width="344" height="504" rx="16" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
  <text x="48" y="88" fill="rgba(255,255,255,0.75)" font-family="Georgia, serif" font-size="16" letter-spacing="4">AURAREAD EDITION</text>
  <text x="48" y="260" fill="#ffffff" font-family="Georgia, serif" font-size="38" font-weight="bold">{title}</text>
  <text x="48" y="315" fill="rgba(255,255,255,0.88)" font-family="Segoe UI, sans-serif" font-size="22">{author}</text>
  <path d="M48 455 Q200 410 352 455" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="3"/>
</svg>"""
    filepath.write_text(svg, encoding="utf-8")


def _write_ebook_txt(filepath: Path, title: str, author: str, intro: str) -> None:
    if filepath.exists():
        return
    filepath.parent.mkdir(parents=True, exist_ok=True)
    filepath.write_text(f"{title}\nby {author}\n\n{'=' * 40}\n\n{intro}\n", encoding="utf-8")


def ensure_seed_media() -> None:
    """Create storage directories and generate playable chapter audio, e-book text, and SVG covers."""
    audio_dir = settings.STORAGE_DIR / "audio"
    covers_dir = settings.STORAGE_DIR / "covers"
    ebooks_dir = settings.STORAGE_DIR / "ebooks"
    for d in (audio_dir, covers_dir, ebooks_dir, settings.STORAGE_DIR / "uploads"):
        d.mkdir(parents=True, exist_ok=True)

    specs: list[Tuple[str, str, str, str, str, list[float]]] = [
        ("meditations", "Meditations", "Marcus Aurelius", "#064e3b", "#022c22", [261.6, 293.7, 329.6, 392.0]),
        ("art_of_war", "The Art of War", "Sun Tzu", "#7c2d12", "#431407", [220.0, 246.9, 293.7, 329.6]),
        ("time_machine", "The Time Machine", "H. G. Wells", "#312e81", "#1e1b4b", [246.9, 293.7, 370.0, 440.0]),
    ]
    for slug, title, author, c1, c2, freqs in specs:
        _write_cover_svg(covers_dir / f"{slug}.svg", title, author, c1, c2)
        _write_ebook_txt(ebooks_dir / f"{slug}.txt", title, author, f"Digital Reader edition of {title}.")
        for ch in (1, 2, 3):
            shifted = [f * (1.0 + 0.04 * (ch - 1)) for f in freqs]
            _write_warm_ambient_wav(audio_dir / f"{slug}_ch{ch}.wav", shifted, duration_sec=18)
