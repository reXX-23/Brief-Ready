"""Explicit development-only sign-in for reserved example.com test addresses."""

from secrets import compare_digest

from fastapi import HTTPException

from app.services.supabase_auth import SupabaseAuth


class DevelopmentAuth:
    def __init__(self, public: SupabaseAuth, admin: SupabaseAuth | None, *, local: bool):
        self.public = public
        self.admin = admin
        self.local = local

    @staticmethod
    def handles(email: str) -> bool:
        return email.rsplit("@", 1)[-1].lower() == "example.com"

    def require_available(self) -> None:
        if not self.local:
            raise HTTPException(403, "Development test sign-in is restricted to local requests")
        if self.admin is None:
            raise HTTPException(
                503,
                detail={
                    "code": "auth_test_not_configured",
                    "message": "Set a server-only Supabase admin key for development test sign-in",
                },
            )

    async def sign_in(self, email: str, code: str):
        self.require_available()
        if not self.handles(email) or not compare_digest(code, "123456"):
            raise HTTPException(400, "Invalid development test code")
        # generate_link creates new auth users when necessary, but sends no email.
        # Generate only after checking the code; a failed code must not create a user.
        try:
            link = await self.admin.request(
                "POST",
                "admin/generate_link",
                operation="admin-test-link",
                body={"type": "magiclink", "email": email, "data": {"briefready_test_user": True}},
            )
        except HTTPException as exc:
            raise HTTPException(
                503, "Supabase could not create the development test session"
            ) from exc
        if not isinstance(link, dict) or not isinstance(link.get("hashed_token"), str):
            raise HTTPException(502, "Supabase returned an invalid development test link")
        verification_type = link.get("verification_type")
        if verification_type not in ("signup", "magiclink", "email"):
            raise HTTPException(502, "Supabase returned an unsupported test verification type")
        session = await self.public.request(
            "POST",
            "verify",
            operation="verify",
            body={"type": verification_type, "token_hash": link["hashed_token"]},
        )
        if not isinstance(session, dict) or (
            session.get("user", {}).get("email", "").lower() != email.lower()
        ):
            raise HTTPException(502, "Supabase returned an unexpected development test user")
        return session
