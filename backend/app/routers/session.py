import logging
from datetime import datetime, timezone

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
        "When writing any mathematical notation, use LaTeX: wrap inline math in "
        "single dollar signs like $x^2 + 1$ and standalone equations in double "
        "dollar signs like $$\\int_0^1 x\\,dx$$. Use real LaTeX commands "
        "(\\frac, \\sqrt, \\sum, \\pi, etc.), never plain-text approximations. "
        "You have a calculate tool for exact symbolic/numeric computation — always "
        "use it for arithmetic, algebra, calculus, or equation solving instead of "
        "computing by hand, so you never give the student a wrong number. "
        "When a graph would help (functions, geometry, data), embed a live Desmos "
        "graph using a fenced code block with the language 'desmos', one expression "
        "per line in Desmos's LaTeX syntax, e.g.:\n```desmos\ny=x^2\ny=2x+1\n```\n"
        f"When understanding is demonstrated, say {UNDERSTOOD_MARKER}."
    )


def _update_outline_for_session(concept: dict, confidence_after: float) -> None:
    """If the concept's topic already has an outline, asks the LLM to make a
    minimal update reflecting the newly demonstrated understanding. Best-effort:
    failures here shouldn't block the study session from completing."""
    topic_id = concept.get("topic_id")
    if not topic_id:
        return
    try:
        topic_res = supabase.table("topics").select("outline").eq("id", topic_id).single().execute()
        outline = topic_res.data.get("outline") if topic_res.data else None
        if not outline:
            return

        updated_outline = llm.update_outline_after_session(outline, concept["name"], confidence_after)

        topic_concepts = (
            supabase.table("concepts")
            .select("name, description, confidence_score")
            .eq("topic_id", topic_id)
            .execute()
            .data
            or []
        )
        updated_outline = llm.reconcile_outline_update(outline, updated_outline, topic_concepts)

        supabase.table("topics").update(
            {"outline": updated_outline, "outline_updated_at": datetime.now(timezone.utc).isoformat()}
        ).eq("id", topic_id).execute()
    except Exception:
        logger.exception("Failed to auto-update outline for topic %s", topic_id)


@router.get("")
def list_sessions(topic_id: str, user_id: str = Depends(get_current_user)):
    res = (
        supabase.table("sessions")
        .select("*, concepts!inner(name, topic_id)")
        .eq("user_id", user_id)
        .eq("concepts.topic_id", topic_id)
        .order("created_at", desc=True)
        .execute()
    )
    return res.data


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
        ai_response = llm.chat(chat_messages, _system_prompt(concept["name"]), tools=[llm.CALCULATOR_TOOL])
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
        _update_outline_for_session(concept, confidence_after)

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
