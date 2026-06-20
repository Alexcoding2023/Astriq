from typing import Optional
from pydantic import BaseModel


class NoteCreate(BaseModel):
    title: str
    content: str
    source_type: str
    source_url: Optional[str] = None
    topic_id: Optional[str] = None


class Note(BaseModel):
    id: str
    user_id: str
    topic_id: Optional[str] = None
    title: str
    content: Optional[str] = None
    source_type: str
    source_url: Optional[str] = None
    created_at: str
