from fastapi import APIRouter, Depends, HTTPException

from app.database import supabase
from app.models.note import NoteCreate
from app.routers.auth import get_current_user

router = APIRouter(prefix="/notes", tags=["notes"])


@router.get("")
def list_notes(user_id: str = Depends(get_current_user)):
    res = supabase.table("notes").select("*").eq("user_id", user_id).order("created_at", desc=True).execute()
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


@router.delete("/{note_id}")
def delete_note(note_id: str, user_id: str = Depends(get_current_user)):
    supabase.table("notes").delete().eq("id", note_id).eq("user_id", user_id).execute()
    return {"status": "deleted"}
