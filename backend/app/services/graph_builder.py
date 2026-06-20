import logging
import time
from itertools import combinations

import numpy as np

from app.database import supabase
from app.services import llm
from app.services.embeddings import embed

logger = logging.getLogger("astriq.graph_builder")

SIMILARITY_THRESHOLD = 0.75
CHUNK_EXTRACTION_DELAY_SECONDS = 2


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    a_arr, b_arr = np.array(a), np.array(b)
    denom = np.linalg.norm(a_arr) * np.linalg.norm(b_arr)
    if denom == 0:
        return 0.0
    return float(np.dot(a_arr, b_arr) / denom)


def extract_concepts_from_note(note_id: str, user_id: str, topic_id: str) -> None:
    chunks_res = supabase.table("chunks").select("*").eq("note_id", note_id).execute()
    chunks = chunks_res.data or []

    existing_res = (
        supabase.table("concepts").select("id, name").eq("user_id", user_id).eq("topic_id", topic_id).execute()
    )
    existing_by_name = {c["name"].strip().lower(): c["id"] for c in existing_res.data or []}
    linked_count = 0

    for i, chunk in enumerate(chunks):
        if i > 0:
            time.sleep(CHUNK_EXTRACTION_DELAY_SECONDS)
        extracted = llm.extract_concepts(chunk["content"])
        for item in extracted:
            name = item.get("name", "").strip()
            description = item.get("description", "")
            if not name:
                continue

            key = name.lower()
            concept_id = existing_by_name.get(key)
            if concept_id is None:
                insert_res = (
                    supabase.table("concepts")
                    .insert({"user_id": user_id, "topic_id": topic_id, "name": name, "description": description})
                    .execute()
                )
                concept_id = insert_res.data[0]["id"]
                existing_by_name[key] = concept_id

            supabase.table("concept_notes").upsert(
                {"concept_id": concept_id, "note_id": note_id}
            ).execute()
            linked_count += 1

    logger.info("Linked %d concept(s) to note %s", linked_count, note_id)


def build_links(user_id: str, topic_id: str) -> None:
    concepts_res = (
        supabase.table("concepts")
        .select("id, name, description")
        .eq("user_id", user_id)
        .eq("topic_id", topic_id)
        .execute()
    )
    concepts = concepts_res.data or []
    if len(concepts) < 2:
        return

    embeddings = {
        c["id"]: embed(c["name"] + ": " + (c["description"] or "")) for c in concepts
    }

    for a, b in combinations(concepts, 2):
        similarity = _cosine_similarity(embeddings[a["id"]], embeddings[b["id"]])
        if similarity > SIMILARITY_THRESHOLD:
            supabase.table("concept_links").upsert(
                {
                    "user_id": user_id,
                    "concept_a": a["id"],
                    "concept_b": b["id"],
                    "strength": similarity,
                },
                on_conflict="user_id,concept_a,concept_b",
            ).execute()
