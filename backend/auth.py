"""
auth.py  —  Lambda handler for Login
POST /auth/login  { "username": "...", "password": "..." }

In production swap the hardcoded check with Cognito or a Users table
with bcrypt-hashed passwords.
"""

import json
import os
import hmac
import hashlib
import base64
from datetime import datetime, timedelta, timezone

# ── Simple JWT-like token (HMAC-SHA256 signed) ──────────────────────────────
# Read lazily so the actual env var value is always used
def _get_secret() -> str:
    s = os.environ.get("JWT_SECRET", "")
    if not s:
        raise RuntimeError("JWT_SECRET environment variable is not set")
    return s

# Demo credentials  (replace with DynamoDB users table in production)
DEMO_USERS = {
    "shubham": "shubham@123",
    "admin": "admin@glass",
}


def _sign(payload: dict) -> str:
    secret = _get_secret()
    data = json.dumps(payload, separators=(",", ":"), sort_keys=True)
    sig = hmac.new(secret.encode(), data.encode(), hashlib.sha256).digest()
    token = base64.urlsafe_b64encode(
        json.dumps({"d": data, "s": base64.b64encode(sig).decode()}).encode()
    ).decode()
    return token


def _verify(token: str) -> dict | None:
    try:
        raw = json.loads(base64.urlsafe_b64decode(token))
        sig = base64.b64decode(raw["s"])
        expected = hmac.new(SECRET.encode(), raw["d"].encode(), hashlib.sha256).digest()
        if not hmac.compare_digest(sig, expected):
            return None
        payload = json.loads(raw["d"])
        if datetime.fromisoformat(payload["exp"]) < datetime.now(timezone.utc):
            return None
        return payload
    except Exception:
        return None


def _resp(status: int, body: dict) -> dict:
    return {
        "statusCode": status,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            "Access-Control-Allow-Methods": "POST,OPTIONS",
        },
        "body": json.dumps(body),
    }


def lambda_handler(event, context):
    # Support both REST API (v1) and HTTP API (v2) event formats
    if "requestContext" in event and "http" in event.get("requestContext", {}):
        method = event["requestContext"]["http"]["method"]
    else:
        method = event.get("httpMethod", "")

    # CORS preflight
    if method == "OPTIONS":
        return _resp(200, {})

    try:
        body = json.loads(event.get("body") or "{}")
    except json.JSONDecodeError:
        return _resp(400, {"error": "Invalid JSON body"})

    username = body.get("username", "").strip()
    password = body.get("password", "").strip()

    if not username or not password:
        return _resp(400, {"error": "username and password are required"})

    # Validate (swap with DB lookup in production)
    if DEMO_USERS.get(username) != password:
        return _resp(401, {"error": "Invalid credentials"})

    exp = (datetime.now(timezone.utc) + timedelta(hours=8)).isoformat()
    token = _sign({"sub": username, "exp": exp})

    return _resp(200, {
        "token": token,
        "username": username,
        "expiresAt": exp,
        "message": "Login successful",
    })
