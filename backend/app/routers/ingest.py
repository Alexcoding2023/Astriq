from __future__ import annotations

import logging
import os
import tempfile
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from pydantic import BaseModel

from app.database import supabase
from app.routers.auth import get_current_user
from app.services import graph_builder, llm, parser, transcriber
from app.services.embeddings import embed_batch

router = APIRouter(prefix="/ingest", tags=["ingest"])
logger = logging.getLogger("astriq.ingest")


class YoutubeIngest(BaseModel):
    url: str
    title: Optional[str] = None


def _resolve_topic(user_id: str, content: str) -> dict:
    """Asks the LLM which topic this content belongs to, matching an existing
    topic by name or creating a new one if nothing fits."""
    topics_res = supabase.table("topics").select("id, name").eq("user_id", user_id).execute()
    existing_topics = topics_res.data or []
    existing_names = [t["name"] for t in existing_topics]

    classification = llm.classify_topic(content, existing_names)
    topic_name = (classification.get("topic_name") or "General").strip()

    match = next((t for t in existing_topics if t["name"].strip().lower() == topic_name.lower()), None)
    if match:
        return {"id": match["id"], "name": match["name"], "is_new": False}

    insert_res = supabase.table("topics").insert({"user_id": user_id, "name": topic_name}).execute()
    new_topic = insert_res.data[0]
    logger.info("Created new topic '%s' for user %s", topic_name, user_id)
    return {"id": new_topic["id"], "name": new_topic["name"], "is_new": True}


def _store_note_and_chunks(
    user_id: str,
    title: str,
    content: str,
    source_type: str,
    source_url: str | None,
    chunks: list[str],
) -> dict:
    try:
        topic = _resolve_topic(user_id, content)
        topic_id = topic["id"]

        note_res = (
            supabase.table("notes")
            .insert(
                {
                    "user_id": user_id,
                    "topic_id": topic_id,
                    "title": title,
                    "content": content,
                    "source_type": source_type,
                    "source_url": source_url,
                }
            )
            .execute()
        )
        note = note_res.data[0]

        if chunks:
            embeddings = embed_batch(chunks)
            rows = [
                {"note_id": note["id"], "user_id": user_id, "content": chunk, "embedding": vector}
                for chunk, vector in zip(chunks, embeddings)
            ]
            supabase.table("chunks").insert(rows).execute()

        graph_builder.extract_concepts_from_note(note["id"], user_id, topic_id)
        graph_builder.build_links(user_id, topic_id)
    except Exception:
        logger.exception("Failed to process note for user %s", user_id)
        raise HTTPException(status_code=502, detail="Failed to process note. Please try again.")

    return {**note, "topic": topic}


@router.post("/text")
def ingest_text(title: str, content: str, user_id: str = Depends(get_current_user)):
    chunks = parser.parse_text(content)
    note = _store_note_and_chunks(user_id, title, content, "text", None, chunks)
    return note


@router.post("/file")
async def ingest_file(file: UploadFile, user_id: str = Depends(get_current_user)):
    file_bytes = await file.read()
    extension = (file.filename or "").lower().rsplit(".", 1)[-1]

    if extension == "pdf":
        try:
            chunks = parser.parse_pdf(file_bytes)
        except Exception:
            logger.exception("Failed to parse PDF for user %s", user_id)
            raise HTTPException(status_code=400, detail="Could not read this PDF file.")
        content = " ".join(chunks)
        source_type = "pdf"
    elif extension == "docx":
        try:
            chunks = parser.parse_docx(file_bytes)
        except Exception:
            logger.exception("Failed to parse DOCX for user %s", user_id)
            raise HTTPException(status_code=400, detail="Could not read this DOCX file.")
        content = " ".join(chunks)
        source_type = "pdf"
    elif extension in {"mp3", "wav", "m4a"}:
        with tempfile.NamedTemporaryFile(suffix=f".{extension}", delete=False) as tmp:
            tmp.write(file_bytes)
            tmp_path = tmp.name
        try:
            content = transcriber.transcribe_audio(tmp_path)
        except Exception:
            logger.exception("Failed to transcribe audio for user %s", user_id)
            raise HTTPException(status_code=400, detail="Could not transcribe this audio file.")
        finally:
            os.remove(tmp_path)
        chunks = parser.parse_text(content)
        source_type = "audio"
    else:
        raise HTTPException(status_code=400, detail="Unsupported file type")

    note = _store_note_and_chunks(user_id, file.filename or "Untitled", content, source_type, None, chunks)
    return note


@router.post("/youtube")
def ingest_youtube(payload: YoutubeIngest, user_id: str = Depends(get_current_user)):
    try:
        content = transcriber.transcribe_youtube(payload.url)
    except Exception:
        logger.exception("Failed to transcribe YouTube video %s for user %s", payload.url, user_id)
        raise HTTPException(status_code=400, detail="Could not transcribe this YouTube video.")

    chunks = parser.parse_text(content)
    note = _store_note_and_chunks(
        user_id, payload.title or payload.url, content, "youtube", payload.url, chunks
    )
    return note
