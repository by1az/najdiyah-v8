"""
Production Account Provisioning CLI for NAJDIYAH Platform
Allows safe creation of initial administrator and specialist accounts in production mode.
Enforces strict password strength requirements and flags accounts as non-seed.
"""

import argparse
import getpass
import re
import secrets
import string
import sys
from pathlib import Path

# Add backend directory to sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from app.database import init_db, SessionLocal, User
from app.auth import get_password_hash

def validate_password_strength(password: str, username: str) -> bool:
    if len(password) < 12:
        print("[ERROR] Password must be at least 12 characters long.", file=sys.stderr)
        return False
    if password == "Password123!":
        print("[ERROR] Use of default development password 'Password123!' is strictly prohibited.", file=sys.stderr)
        return False
    if username.lower() in password.lower():
        print("[ERROR] Password cannot contain the username.", file=sys.stderr)
        return False
    if not re.search(r"[A-Z]", password):
        print("[ERROR] Password must contain at least one uppercase letter [A-Z].", file=sys.stderr)
        return False
    if not re.search(r"[a-z]", password):
        print("[ERROR] Password must contain at least one lowercase letter [a-z].", file=sys.stderr)
        return False
    if not re.search(r"\d", password):
        print("[ERROR] Password must contain at least one digit [0-9].", file=sys.stderr)
        return False
    if not re.search(r"[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]", password):
        print("[ERROR] Password must contain at least one special character.", file=sys.stderr)
        return False
    return True

def generate_secure_password(length: int = 20) -> str:
    alphabet = string.ascii_letters + string.digits + "!@#$%^&*"
    while True:
        pwd = "".join(secrets.choice(alphabet) for _ in range(length))
        if (any(c.islower() for c in pwd)
            and any(c.isupper() for c in pwd)
            and any(c.isdigit() for c in pwd)
            and any(c in "!@#$%^&*" for c in pwd)):
            return pwd

def main():
    parser = argparse.ArgumentParser(description="Provision production accounts for NAJDIYAH")
    parser.add_argument("--username", required=True, help="Unique username")
    parser.add_argument("--email", required=True, help="User email address")
    parser.add_argument("--full-name", required=True, help="Full Arabic or English name")
    parser.add_argument("--role", default="admin", choices=["admin", "supervisor", "heritage_specialist", "field_employee"], help="User RBAC role")
    parser.add_argument("--password", help="Password (if omitted, will generate or prompt)")
    parser.add_argument("--generate-password", action="store_true", help="Auto-generate a secure 20-character password")

    args = parser.parse_args()

    init_db()
    db = SessionLocal()

    try:
        # Check existing
        existing_user = db.query(User).filter(User.username == args.username).first()
        if existing_user:
            print(f"[ERROR] User '{args.username}' already exists in database.", file=sys.stderr)
            sys.exit(1)

        existing_email = db.query(User).filter(User.email == args.email).first()
        if existing_email:
            print(f"[ERROR] Email '{args.email}' already registered.", file=sys.stderr)
            sys.exit(1)

        if args.generate_password:
            password = generate_secure_password()
            generated = True
        elif args.password:
            password = args.password
            generated = False
        else:
            password = getpass.getpass("Enter strong password: ")
            generated = False

        if not validate_password_strength(password, args.username):
            sys.exit(1)

        hashed = get_password_hash(password)
        new_user = User(
            username=args.username,
            email=args.email,
            full_name=args.full_name,
            role=args.role,
            hashed_password=hashed,
            is_active=True,
            is_seed_account=False,
            must_change_password=False
        )
        db.add(new_user)
        db.commit()

        print(f"[SUCCESS] Production user '{args.username}' successfully created with role '{args.role}'.")
        if generated:
            print(f"[SECURITY INFO] Generated Temporary One-Time Password: {password}")
            print("Note: Store this credential securely. It will not be displayed again.")
    finally:
        db.close()

if __name__ == "__main__":
    main()

