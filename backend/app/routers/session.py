import logging

from fastapi import APIRouter, Depends, HTTPException

from app.database import supabase
from app.models.session import SessionMessageIn, SessionStart
from app.routers.auth import get_current_user
from app.services import llm, scheduler

router = APIRouter(prefix="/session", tags=["session"])
logger = logging.getLogger("astriq.session")

UNDERSTOOD_MARKER = "UNDERSTOOD"


def _system_prompt(concept_name: str) -> str:
    return (
        f"You are a Socratic tutor. The student is learning {concept_name}. "
        "Your job: identify gaps in their explanation, ask one focused follow-up "
        "question, never just give the answer. Be concise. "
        f"When understanding is demonstrated, say {UNDERSTOOD_MARKER}."
    )


@router.post("/start")
def start_session(payload: SessionStart, user_id: str = Depends(get_current_user)):
    concept_res = (
        supabase.table("concepts")
        .select("*")
        .eq("id", payload.concept_id)
        .eq("user_id", user_id)
        .single()
        .execute()
    )
    if not concept_res.data:
        raise HTTPException(status_code=404, detail="Concept not found")
    concept = concept_res.data

    opening = f"Explain {concept['name']} to me in your own words."
    messages = [{"role": "assistant", "content": opening}]

    session_res = (
        supabase.table("sessions")
        .insert(
            {
                "user_id": user_id,
                "concept_id": payload.concept_id,
                "messages": messages,
                "confidence_before": concept.get("confidence_score"),
            }
        )
        .execute()
    )
    session = session_res.data[0]
    return {"session_id": session["id"], "message": opening}


@router.post("/message")
def send_message(payload: SessionMessageIn, user_id: str = Depends(get_current_user)):
    session_res = (
        supabase.table("sessions")
        .select("*")
        .eq("id", payload.session_id)
        .eq("user_id", user_id)
        .single()
        .execute()
    )
    if not session_res.data:
        raise HTTPException(status_code=404, detail="Session not found")
    session = session_res.data

    concept_res = supabase.table("concepts").select("*").eq("id", session["concept_id"]).single().execute()
    concept = concept_res.data

    messages = session["messages"] or []
    messages.append({"role": "user", "content": payload.user_message})

    chat_messages = [{"role": m["role"], "content": m["content"]} for m in messages]
    try:
        ai_response = llm.chat(chat_messages, _system_prompt(concept["name"]))
    except Exception:
        logger.exception("Groq chat call failed for session %s", session["id"])
        raise HTTPException(status_code=502, detail="The tutor is temporarily unavailable. Please try again.")

    messages.append({"role": "assistant", "content": ai_response})

    understood = UNDERSTOOD_MARKER in ai_response
    update = {"messages": messages}

    if understood:
        confidence_after = min(1.0, (concept.get("confidence_score") or 0.5) + 0.15)
        update["completed"] = True
        update["confidence_after"] = confidence_after
        scheduler.update_schedule(concept["id"], confidence_after)

    supabase.table("sessions").update(update).eq("id", session["id"]).execute()

    return {"message": ai_response, "completed": understood}


@router.get("/{session_id}/summary")
def session_summary(session_id: str, user_id: str = Depends(get_current_user)):
    res = (
        supabase.table("sessions")
        .select("*")
        .eq("id", session_id)
        .eq("user_id", user_id)
        .single()
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Session not found")

    session = res.data
    confidence_before = session.get("confidence_before") or 0
    confidence_after = session.get("confidence_after") or confidence_before

    return {
        **session,
        "confidence_delta": confidence_after - confidence_before,
    }
