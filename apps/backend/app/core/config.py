"""Validated settings loaded from environment variables and the local .env file."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import AliasChoices, Field, HttpUrl, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="BRIEFREADY_",
        env_file=BACKEND_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    app_name: str = Field(default="BriefReady API", min_length=1)
    environment: Literal["development", "test", "production"] = "development"
    debug: bool = False
    app_url: HttpUrl = HttpUrl("http://localhost:3000")
    auth_test_mode: bool = False
    groq_api_key: SecretStr | None = Field(
        default=None, validation_alias=AliasChoices("GROQ_API_KEY", "BRIEFREADY_GROQ_API_KEY")
    )
    groq_model: str = "openai/gpt-oss-120b"
    groq_vision_model: str = "meta-llama/llama-4-scout-17b-16e-instruct"
    groq_transcription_model: str = "whisper-large-v3-turbo"
    adaption_api_key: SecretStr | None = Field(
        default=None,
        validation_alias=AliasChoices("ADAPTION_API_KEY", "BRIEFREADY_ADAPTION_API_KEY"),
    )
    adaption_model: str = "glm-5.2"
    planning_primary_provider: Literal["groq", "adaption"] = "groq"
    planning_database: str = str(BACKEND_ROOT / "data" / "planning.sqlite3")
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]
    supabase_url: HttpUrl | None = Field(
        default=None,
        validation_alias=AliasChoices("BRIEFREADY_SUPABASE_URL", "SUPABASE_URL"),
    )
    supabase_key: SecretStr | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "BRIEFREADY_SUPABASE_KEY", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY"
        ),
    )
    supabase_admin_key: SecretStr | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "BRIEFREADY_SUPABASE_ADMIN_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"
        ),
    )

    @field_validator("groq_api_key", "adaption_api_key")
    @classmethod
    def normalize_planning_key(cls, value: SecretStr | None) -> SecretStr | None:
        key = value.get_secret_value().strip() if value else ""
        return SecretStr(key) if key else None

    @model_validator(mode="after")
    def guard_auth_test_mode(self) -> "Settings":
        if self.auth_test_mode and self.environment == "production":
            raise ValueError("Auth test mode cannot be enabled in production")
        return self

    @field_validator("supabase_url")
    @classmethod
    def validate_supabase_url(cls, value: HttpUrl | None) -> HttpUrl | None:
        if value is not None and (
            value.username
            or value.password
            or value.query
            or value.fragment
            or value.path not in (None, "/")
        ):
            raise ValueError("Use the Supabase project URL without credentials or a path")
        if (
            value is not None
            and value.scheme != "https"
            and value.host not in ("localhost", "127.0.0.1", "::1")
        ):
            raise ValueError("Remote Supabase projects require HTTPS")
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
