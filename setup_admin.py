"""Create a local administrator credential file for TensioPilot."""

import base64
import getpass
import hashlib
import json
from pathlib import Path
import secrets
import sys


ROOT = Path(__file__).resolve().parent
AUTH_FILE = ROOT / "data" / "admin_auth.json"
ITERATIONS = 310_000


def main():
    if AUTH_FILE.exists():
        print(f"Admin sign-in is already configured at {AUTH_FILE}.")
        print("To reset it, remove that local file and run this script again.")
        return 0

    username = input("Admin name [Hanoch]: ").strip() or "Hanoch"
    if len(username) > 64:
        print("Admin name must be 64 characters or fewer.", file=sys.stderr)
        return 1
    password = getpass.getpass("Admin password: ")
    if len(password) < 8:
        print("Use a password with at least 8 characters.", file=sys.stderr)
        return 1
    confirmation = getpass.getpass("Confirm password: ")
    if password != confirmation:
        print("The passwords did not match.", file=sys.stderr)
        return 1

    salt = secrets.token_bytes(16)
    password_hash = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS)
    AUTH_FILE.parent.mkdir(parents=True, exist_ok=True)
    AUTH_FILE.write_text(json.dumps({
        "username": username,
        "salt": base64.b64encode(salt).decode("ascii"),
        "password_hash": base64.b64encode(password_hash).decode("ascii"),
        "iterations": ITERATIONS,
    }, indent=2) + "\n", encoding="utf-8")
    print(f"Local admin sign-in created for {username}.")
    print("Keep data/admin_auth.json private; it is excluded from Git.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
