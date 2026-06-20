from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.database import supabase
from app.routers.auth import get_current_user
from app.services import llm

router = APIRouter(prefix="/topics", tags=["topics"])


class TopicCreate(BaseModel):
    name: str


class TopicUpdate(BaseModel):
    name: Optional[str] = None
    outline: Optional[str] = None


@router.get("")
def list_topics(user_id: str = Depends(get_current_user)):
    res = supabase.table("topics").select("*").eq("user_id", user_id).order("created_at").execute()
    return res.data


@router.post("")
def create_topic(payload: TopicCreate, user_id: str = Depends(get_current_user)):
    res = supabase.table("topics").insert({"user_id": user_id, "name": payload.name}).execute()
    return res.data[0]


@router.patch("/{topic_id}")
def update_topic(topic_id: str, payload: TopicUpdate, user_id: str = Depends(get_current_user)):
    existing = supabase.table("topics").select("id").eq("id", topic_id).eq("user_id", user_id).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Topic not found")

    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(status_code=400, detail="No fields to update")
    if "outline" in update:
        update["outline_updated_at"] = datetime.now(timezone.utc).isoformat()

    res = supabase.table("topics").update(update).eq("id", topic_id).execute()
    return res.data[0]


@router.post("/{topic_id}/outline/generate")
def generate_outline(topic_id: str, user_id: str = Depends(get_current_user)):
    topic_res = supabase.table("topics").select("*").eq("id", topic_id).eq("user_id", user_id).execute()
    if not topic_res.data:
        raise HTTPException(status_code=404, detail="Topic not found")
    topic = topic_res.data[0]

    concepts = (
        supabase.table("concepts")
        .select("name, description, confidence_score")
        .eq("user_id", user_id)
        .eq("topic_id", topic_id)
        .execute()
        .data
        or []
    )
    if not concepts:
        raise HTTPException(status_code=400, detail="No concepts in this topic yet.")

    try:
        outline = llm.generate_outline(topic["name"], concepts)
        outline = llm.ensure_outline_completeness(outline, concepts)
    except Exception:
        raise HTTPException(status_code=502, detail="Failed to generate outline. Please try again.")

    update = {"outline": outline, "outline_updated_at": datetime.now(timezone.utc).isoformat()}
    res = supabase.table("topics").update(update).eq("id", topic_id).execute()
    return res.data[0]


@router.post("/{topic_id}/clear")
def clear_topic(topic_id: str, user_id: str = Depends(get_current_user)):
    """Deletes all notes and concepts in this topic (and everything that cascades from
    them: chunks, concept_links, concept_notes, sessions), but keeps the topic itself."""
    existing = supabase.table("topics").select("id").eq("id", topic_id).eq("user_id", user_id).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Topic not found")

    supabase.table("notes").delete().eq("topic_id", topic_id).execute()
    supabase.table("concepts").delete().eq("topic_id", topic_id).execute()
    return {"status": "cleared"}


@router.delete("/{topic_id}")
def delete_topic(topic_id: str, user_id: str = Depends(get_current_user)):
    existing = supabase.table("topics").select("id").eq("id", topic_id).eq("user_id", user_id).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Topic not found")

    supabase.table("topics").delete().eq("id", topic_id).execute()
    return {"status": "deleted"}
