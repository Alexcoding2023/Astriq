from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.database import supabase
from app.routers.auth import get_current_user

router = APIRouter(prefix="/graph", tags=["graph"])


class ConceptUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


@router.get("")
def get_graph(topic_id: Optional[str] = None, user_id: str = Depends(get_current_user)):
    concepts_query = supabase.table("concepts").select("*").eq("user_id", user_id)
    if topic_id:
        concepts_query = concepts_query.eq("topic_id", topic_id)
    concepts = concepts_query.execute().data or []

    links_res = supabase.table("concept_links").select("*").eq("user_id", user_id).execute()
    links = links_res.data or []

    if topic_id:
        concept_ids = {c["id"] for c in concepts}
        links = [l for l in links if l["concept_a"] in concept_ids and l["concept_b"] in concept_ids]

    return {"concepts": concepts, "links": links}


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


@router.patch("/concept/{concept_id}")
def update_concept(concept_id: str, payload: ConceptUpdate, user_id: str = Depends(get_current_user)):
    existing = (
        supabase.table("concepts").select("id").eq("id", concept_id).eq("user_id", user_id).execute()
    )
    if not existing.data:
        raise HTTPException(status_code=404, detail="Concept not found")

    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(status_code=400, detail="No fields to update")

    res = supabase.table("concepts").update(update).eq("id", concept_id).execute()
    return res.data[0]


@router.delete("/concept/{concept_id}")
def delete_concept(concept_id: str, user_id: str = Depends(get_current_user)):
    existing = (
        supabase.table("concepts").select("id").eq("id", concept_id).eq("user_id", user_id).execute()
    )
    if not existing.data:
        raise HTTPException(status_code=404, detail="Concept not found")

    supabase.table("concepts").delete().eq("id", concept_id).execute()
    return {"status": "deleted"}


@router.delete("/link/{link_id}")
def delete_link(link_id: str, user_id: str = Depends(get_current_user)):
    existing = (
        supabase.table("concept_links").select("id").eq("id", link_id).eq("user_id", user_id).execute()
    )
    if not existing.data:
        raise HTTPException(status_code=404, detail="Link not found")

    supabase.table("concept_links").delete().eq("id", link_id).execute()
    return {"status": "deleted"}
