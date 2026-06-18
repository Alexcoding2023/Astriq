from typing import Optional
from pydantic import BaseModel


class SessionMessage(BaseModel):
    role: str  # 'user' | 'assistant'
    content: str


class SessionStart(BaseModel):
    concept_id: str


class SessionMessageIn(BaseModel):
    session_id: str
    user_message: str


class Session(BaseModel):
    id: str
    user_id: str
    concept_id: str
    messages: list[SessionMessage] = []
    confidence_before: Optional[float] = None
    confidence_after: Optional[float] = None
    completed: bool = False
    created_at: str
