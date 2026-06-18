from datetime import datetime, timedelta, timezone

from app.database import supabase

MIN_EASE = 1.3
MAX_EASE = 2.8
DEFAULT_INTERVAL_DAYS = 1


def get_due_concepts(user_id: str) -> list[dict]:
    now = datetime.now(timezone.utc).isoformat()
    res = (
        supabase.table("concepts")
        .select("*")
        .eq("user_id", user_id)
        .lte("next_review", now)
        .execute()
    )
    return res.data or []


def _previous_interval_days(concept: dict) -> int:
    last_reviewed = concept.get("last_reviewed")
    next_review = concept.get("next_review")
    if not last_reviewed or not next_review:
        return DEFAULT_INTERVAL_DAYS
    last = datetime.fromisoformat(last_reviewed)
    nxt = datetime.fromisoformat(next_review)
    days = (nxt - last).days
    return max(days, DEFAULT_INTERVAL_DAYS)


def update_schedule(concept_id: str, confidence_score: float) -> dict:
    """SM-2 spaced repetition. confidence_score is 0.0-1.0, mapped to SM-2 quality 0-5."""
    concept_res = supabase.table("concepts").select("*").eq("id", concept_id).single().execute()
    concept = concept_res.data

    quality = round(confidence_score * 5)
    ease = MIN_EASE + confidence_score * (MAX_EASE - MIN_EASE)
    previous_interval = _previous_interval_days(concept)

    if quality < 3:
        interval_days = DEFAULT_INTERVAL_DAYS
    elif previous_interval <= 1:
        interval_days = 6
    else:
        interval_days = round(previous_interval * ease)

    now = datetime.now(timezone.utc)
    next_review = now + timedelta(days=interval_days)

    update = {
        "confidence_score": confidence_score,
        "last_reviewed": now.isoformat(),
        "next_review": next_review.isoformat(),
    }
    supabase.table("concepts").update(update).eq("id", concept_id).execute()
    return update
