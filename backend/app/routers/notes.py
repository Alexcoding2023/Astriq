from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.database import supabase
from app.models.note import NoteCreate
from app.routers.auth import get_current_user

router = APIRouter(prefix="/notes", tags=["notes"])


class NoteUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None


@router.get("")
def list_notes(topic_id: Optional[str] = None, user_id: str = Depends(get_current_user)):
    query = supabase.table("notes").select("*").eq("user_id", user_id)
    if topic_id:
        query = query.eq("topic_id", topic_id)
    res = query.order("created_at", desc=True).execute()
    return res.data


@router.get("/{note_id}")
def get_note(note_id: str, user_id: str = Depends(get_current_user)):
    res = supabase.table("notes").select("*").eq("id", note_id).eq("user_id", user_id).single().execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Note not found")
    return res.data


@router.post("")
def create_note(note: NoteCreate, user_id: str = Depends(get_current_user)):
    res = supabase.table("notes").insert({**note.model_dump(), "user_id": user_id}).execute()
    return res.data[0]


@router.patch("/{note_id}")
def update_note(note_id: str, payload: NoteUpdate, user_id: str = Depends(get_current_user)):
    existing = supabase.table("notes").select("id").eq("id", note_id).eq("user_id", user_id).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Note not found")

    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(status_code=400, detail="No fields to update")

    res = supabase.table("notes").update(update).eq("id", note_id).execute()
    return res.data[0]


@router.delete("/{note_id}")
def delete_note(note_id: str, user_id: str = Depends(get_current_user)):
    supabase.table("notes").delete().eq("id", note_id).eq("user_id", user_id).execute()
    return {"status": "deleted"}
