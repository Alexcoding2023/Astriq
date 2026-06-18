from __future__ import annotations

import logging
import os
import tempfile
import uuid

import yt_dlp
from faster_whisper import WhisperModel

logger = logging.getLogger("astriq.transcriber")

_model: WhisperModel | None = None


def _get_model() -> WhisperModel:
    global _model
    if _model is None:
        _model = WhisperModel("base", device="cpu", compute_type="int8")
    return _model


def transcribe_audio(file_path: str) -> str:
    model = _get_model()
    segments, _ = model.transcribe(file_path)
    return " ".join(segment.text.strip() for segment in segments)


def transcribe_youtube(url: str) -> str:
    logger.info("Downloading YouTube audio: %s", url)
    tmp_dir = tempfile.gettempdir()
    base_path = os.path.join(tmp_dir, f"astriq_{uuid.uuid4().hex}")
    audio_path = f"{base_path}.mp3"

    ydl_opts = {
        "format": "bestaudio/best",
        "outtmpl": base_path + ".%(ext)s",
        "postprocessors": [
            {
                "key": "FFmpegExtractAudio",
                "preferredcodec": "mp3",
                "preferredquality": "192",
            }
        ],
        "quiet": True,
        "noplaylist": True,
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            ydl.download([url])
        return transcribe_audio(audio_path)
    except Exception:
        logger.exception("Failed to download/transcribe YouTube video: %s", url)
        raise
    finally:
        if os.path.exists(audio_path):
            os.remove(audio_path)
