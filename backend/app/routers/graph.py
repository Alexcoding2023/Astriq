from fastapi import APIRouter, Depends, HTTPException

from app.database import supabase
from app.routers.auth import get_current_user

router = APIRouter(prefix="/graph", tags=["graph"])


@router.get("")
def get_graph(user_id: str = Depends(get_current_user)):
    concepts_res = supabase.table("concepts").select("*").eq("user_id", user_id).execute()
    links_res = supabase.table("concept_links").select("*").eq("user_id", user_id).execute()
    return {"concepts": concepts_res.data, "links": links_res.data}


@router.get("/concept/{concept_id}")
def get_concept(concept_id: str, user_id: str = Depends(get_current_user)):
    concept_res = (
        supabase.table("concepts").select("*").eq("id", concept_id).eq("user_id", user_id).single().execute()
    )
    if not concept_res.data:
        raise HTTPException(status_code=404, detail="Concept not found")

    notes_res = (
        supabase.table("concept_notes")
        .select("note_id, notes(id, title, source_type)")
        .eq("concept_id", concept_id)
        .execute()
    )
    return {"concept": concept_res.data, "notes": notes_res.data}
