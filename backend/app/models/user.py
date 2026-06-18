from pydantic import BaseModel


class Profile(BaseModel):
    id: str
    email: str
    created_at: str
