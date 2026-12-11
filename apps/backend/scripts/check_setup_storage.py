"""Check setup schema, optionally save a synthetic test profile without emailing anyone."""

import argparse
import sys
from uuid import uuid4

import httpx
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import create_app

COLUMNS = (
    "id,display_name,date_of_birth,professional_role,workspace_name,"
    "onboarding_completed_at,updated_at"
)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--verify-write",
        action="store_true",
        help="Create a synthetic example.com user and verify setup persistence",
    )
    args = parser.parse_args()
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_admin_key:
        print("A configured Supabase project and backend admin key are required.")
        return 1
    key = settings.supabase_admin_key.get_secret_value()
    admin_headers = {"apikey": key}
    if key.startswith("eyJ"):
        admin_headers["Authorization"] = f"Bearer {key}"
    try:
        with httpx.Client(
            base_url=str(settings.supabase_url), headers=admin_headers, timeout=15
        ) as database:
            schema = database.get("/rest/v1/profiles", params={"select": COLUMNS, "limit": "0"})
        print(f"Setup schema check: HTTP {schema.status_code}")
        if not schema.is_success:
            print("Check/apply 202612110002_profile_setup.sql in Supabase SQL Editor.")
            return 1
        print("All account setup columns are available.")
        if not args.verify_write:
            return 0
        if not settings.auth_test_mode or settings.environment == "production":
            print("Development auth test mode is required for the synthetic write check.")
            return 1
        email = f"setup-check-{uuid4().hex[:12]}@example.com"
        values = {
            "name": "Setup verification",
            "dob": "1995-05-12",
            "role": "Developer",
            "workspace": "Setup verification studio",
        }
        with TestClient(create_app(settings), client=("127.0.0.1", 50000)) as client:
            login = client.post(
                "/api/v1/auth/verify-email", json={"email": email, "token": "123456"}
            )
            print(f"Synthetic test login: HTTP {login.status_code}")
            if login.status_code != 200:
                return 1
            session = login.json()
            headers = {"Authorization": f"Bearer {session['access_token']}"}
            try:
                saved = client.patch(
                    "/api/v1/setup", json={"name": values["name"]}, headers=headers
                )
                resumed = client.get("/api/v1/setup", headers=headers)
                partial_ok = (
                    saved.status_code == 200
                    and resumed.status_code == 200
                    and (
                        resumed.json()["name"] == values["name"]
                        and resumed.json()["completed_at"] is None
                    )
                )
                print(f"Partial setup saved and restored: {partial_ok}")
                complete = client.post("/api/v1/setup/complete", json=values, headers=headers)
                print(f"Setup completion: HTTP {complete.status_code}")
                if complete.status_code != 200:
                    return 1
                with httpx.Client(base_url=str(settings.supabase_url), timeout=15) as database:
                    stored = database.get(
                        "/rest/v1/profiles",
                        headers={**headers, "apikey": settings.supabase_key.get_secret_value()},
                        params={"select": COLUMNS, "id": f"eq.{session['user']['id']}"},
                    )
                rows = stored.json() if stored.is_success else []
                row = rows[0] if isinstance(rows, list) and rows else {}
                persisted = row.get("display_name") == values["name"] and (
                    row.get("date_of_birth") == values["dob"]
                    and row.get("professional_role") == values["role"]
                    and row.get("workspace_name") == values["workspace"]
                    and bool(row.get("onboarding_completed_at"))
                )
                print(f"All setup fields verified directly in PostgreSQL: {persisted}")
                print(f"Synthetic verification account: {email}")
                print("Existing user data was not modified. No email was sent.")
                return 0 if partial_ok and persisted else 1
            finally:
                client.post("/api/v1/auth/logout", headers=headers)
    except (httpx.RequestError, ValueError):
        print("Could not finish the setup storage check. No keys or tokens were displayed.")
        return 1


if __name__ == "__main__":
    sys.exit(main())
