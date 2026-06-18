from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    supabase_url: str
    supabase_service_key: str
    groq_api_key: str
    clerk_issuer: str
    frontend_origins: str = "http://localhost:5173"

    class Config:
        env_file = ".env"

    @property
    def frontend_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.frontend_origins.split(",") if origin.strip()]


settings = Settings()
