from typing import Optional
from pydantic import BaseModel


class Concept(BaseModel):
    id: str
    user_id: str
    topic_id: Optional[str] = None
    name: str
    description: Optional[str] = None
    confidence_score: float = 0.5
    last_reviewed: Optional[str] = None
    next_review: Optional[str] = None
    created_at: str


class ConceptLink(BaseModel):
    id: str
    user_id: str
    concept_a: str
    concept_b: str
    strength: float = 0.5
    created_at: str
