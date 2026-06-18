import jwt
from fastapi import APIRouter, Depends, Header, HTTPException
from jwt import PyJWKClient

from app.config import settings
from app.database import supabase

router = APIRouter(prefix="/auth", tags=["auth"])

_jwks_client = PyJWKClient(f"{settings.clerk_issuer}/.well-known/jwks.json")


def get_current_user(authorization: str = Header(...)) -> str:
    """Validates the Clerk session JWT from the Authorization header and returns the user id."""
    token = authorization.removeprefix("Bearer ").strip()

    try:
        signing_key = _jwks_client.get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            issuer=settings.clerk_issuer,
            options={"verify_aud": False},
        )
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    user_id = claims["sub"]
    supabase.table("profiles").upsert({"id": user_id}).execute()
    return user_id


@router.get("/me")
def me(user_id: str = Depends(get_current_user)):
    return {"user_id": user_id}
