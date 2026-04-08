from dataclasses import dataclass
from functools import lru_cache
from typing import Any

import jwt
from fastapi import HTTPException, status
from jwt import InvalidTokenError, PyJWKClient, PyJWKClientError

from app.core.config import get_settings


@dataclass(slots=True)
class AuthContext:
    clerk_user_id: str
    email: str | None
    first_name: str | None
    last_name: str | None
    display_name: str | None
    claims: dict[str, Any]


@lru_cache
def get_jwks_client() -> PyJWKClient:
    settings = get_settings()
    if not settings.clerk_jwks_url:
        raise RuntimeError("Missing Clerk JWKS URL")
    return PyJWKClient(settings.clerk_jwks_url)


def extract_str_claim(claims: dict[str, Any], key: str) -> str | None:
    value = claims.get(key)
    if isinstance(value, str) and value.strip():
        return value.strip()
    return None


def build_display_name(
    full_name: str | None,
    first_name: str | None,
    last_name: str | None,
) -> str | None:
    if full_name:
        return full_name

    parts = [part for part in [first_name, last_name] if part]
    if parts:
        return " ".join(parts)
    return None


def verify_clerk_token(token: str) -> AuthContext:
    settings = get_settings()

    if not settings.clerk_auth_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication is not configured",
        )

    try:
        signing_key = get_jwks_client().get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            audience=settings.clerk_audience,
            issuer=settings.clerk_issuer,
            options={"verify_aud": bool(settings.clerk_audience)},
        )
    except (InvalidTokenError, PyJWKClientError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token",
        ) from exc

    clerk_user_id = extract_str_claim(claims, "sub")
    if clerk_user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token is missing subject",
        )

    email = extract_str_claim(claims, "email") or extract_str_claim(
        claims, "email_address"
    )
    first_name = extract_str_claim(claims, "given_name")
    last_name = extract_str_claim(claims, "family_name")
    display_name = build_display_name(
        extract_str_claim(claims, "name"), first_name, last_name
    )

    return AuthContext(
        clerk_user_id=clerk_user_id,
        email=email,
        first_name=first_name,
        last_name=last_name,
        display_name=display_name,
        claims=claims,
    )
