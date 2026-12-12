"""Read-only connectivity check. Does not create users or send email."""

import sys

import httpx

from app.core.config import get_settings


def main() -> int:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_key:
        print("Missing Supabase URL or public key in backend/.env.")
        return 1
    key = settings.supabase_key.get_secret_value()
    if key.startswith("sb_secret_"):
        print("Use a public publishable or anon key, not a secret key.")
        return 1
    try:
        with httpx.Client(
            base_url=str(settings.supabase_url), headers={"apikey": key}, timeout=15
        ) as client:
            auth = client.get("/auth/v1/health")
            print(f"Supabase Auth health: HTTP {auth.status_code}")
            profiles = client.get("/rest/v1/profiles", params={"select": "id", "limit": "0"})
            print(f"Profiles table check: HTTP {profiles.status_code}")
            if profiles.status_code == 404:
                print("Apply the profiles SQL migration in your Supabase SQL Editor.")
            elif profiles.status_code in (401, 403):
                print("Anonymous profile access is restricted; verify schema in SQL Editor.")
            print("No users were created and no email was sent.")
            return 0 if auth.is_success and profiles.status_code in (200, 401, 403) else 1
    except httpx.RequestError:
        print("Could not reach Supabase. Check network access and the configured project URL.")
        return 1


if __name__ == "__main__":
    sys.exit(main())
