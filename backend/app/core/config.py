from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "HealthTech Backend"
    app_env: str = "development"
    api_prefix: str = "/api"
    frontend_origins: str = "http://localhost:3000"
    sqlite_path: str = "data/app.db"
    clerk_jwks_url: str | None = None
    clerk_issuer: str | None = None
    clerk_audience: str | None = None
    openrouter_api_key: str | None = None
    openrouter_model: str | None = None
    openrouter_api_url: str = "https://openrouter.ai/api/v1/chat/completions"
    openrouter_timeout_seconds: float = 45.0
    openrouter_site_url: str | None = None
    openrouter_app_name: str | None = None
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_use_tls: bool = False
    smtp_use_starttls: bool = True
    smtp_timeout_seconds: float = 30.0
    smtp_from_email: str | None = None
    smtp_from_name: str | None = "CareScript"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @property
    def database_path(self) -> Path:
        return Path(self.sqlite_path)

    @property
    def database_url(self) -> str:
        return f"sqlite:///{self.database_path.as_posix()}"

    @property
    def cors_origins(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.frontend_origins.split(",")
            if origin.strip()
        ]

    @property
    def clerk_auth_configured(self) -> bool:
        return bool(self.clerk_jwks_url and self.clerk_issuer)


@lru_cache
def get_settings() -> Settings:
    return Settings()
