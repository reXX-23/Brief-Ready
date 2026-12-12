"""Create/reuse ayush@example.com through local test auth and verify database storage.

Requires explicit development test mode and a backend Supabase admin key. Sends no email.
"""

import sys

import httpx
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import create_app


def main() -> int:
    settings = get_settings()
    if not settings.auth_test_mode or settings.environment == "production":
        print("Enable development auth test mode before running this check.")
        return 1
    if not settings.supabase_admin_key:
        print("Configure the backend-only Supabase admin key first.")
        return 1
    email = "ayush@example.com"
    with TestClient(create_app(settings), client=("127.0.0.1", 50000)) as client:
        requested = client.post("/api/v1/auth/request-code", json={"email": email})
        print(f"Test code request: HTTP {requested.status_code}")
        if requested.status_code != 202:
            return 1
        verified = client.post(
            "/api/v1/auth/verify-email", json={"email": email, "token": "123456"}
        )
        print(f"Test code verification: HTTP {verified.status_code}")
        if verified.status_code != 200:
            return 1
        session = verified.json()
        headers = {"Authorization": f"Bearer {session['access_token']}"}
        current = client.get("/api/v1/auth/me", headers=headers)
        valid = current.status_code == 200 and current.json().get("email") == email
        print(f"Supabase user stored and session validated: {valid}")
        profile_ok = False
        try:
            with httpx.Client(base_url=str(settings.supabase_url), timeout=15) as database:
                profile = database.get(
                    "/rest/v1/profiles",
                    headers={
                        **headers,
                        "apikey": settings.supabase_key.get_secret_value(),
                    },
                    params={"select": "id", "id": f"eq.{session['user']['id']}"},
                )
            profile_ok = profile.status_code == 200 and any(
                row.get("id") == session["user"]["id"] for row in profile.json()
            )
            print(f"Profile query: HTTP {profile.status_code}")
            print(f"Matching profile stored in PostgreSQL: {profile_ok}")
            if not profile_ok:
                print("Check/apply the profiles migration in Supabase SQL Editor.")
        except (httpx.RequestError, ValueError, AttributeError):
            print("Could not verify the profiles table.")
        finally:
            logged_out = client.post("/api/v1/auth/logout", headers=headers)
            print(f"Verification session logout: HTTP {logged_out.status_code}")
        print("No email was sent. Tokens and keys were not displayed.")
        return 0 if valid and profile_ok else 1


if __name__ == "__main__":
    sys.exit(main())
