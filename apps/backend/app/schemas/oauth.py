"""Only expose consent fields needed by the UI; tokens stay on the server."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl


class OAuthClient(BaseModel):
    id: str | None = None
    name: str = Field(min_length=1, max_length=1024)
    uri: str | None = None


class AuthorizationDetails(BaseModel):
    authorization_id: str = Field(min_length=16, max_length=128, pattern=r"^[A-Za-z0-9_-]+$")
    client: OAuthClient
    redirect_uri: HttpUrl
    scope: str = ""


class AuthorizationRedirect(BaseModel):
    redirect_url: HttpUrl


class AuthorizationDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: Literal["approve", "deny"]
