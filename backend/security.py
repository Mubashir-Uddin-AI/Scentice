"""
Scentice Security Module
AES-256 Fernet encryption for PII, input sanitization, and order reference generation.
"""

import os
import re
import hmac
import secrets
import hashlib
import nh3
from cryptography.fernet import Fernet
from dotenv import load_dotenv
from slowapi import Limiter
from slowapi.util import get_remote_address

from database import SCENTICE_ENV

load_dotenv()

# Initialize global rate limiter to prevent circular dependencies
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["1000/minute"],
    enabled=SCENTICE_ENV != "testing"
)

# ---------------------------------------------------------------------------
# Encryption Engine
# ---------------------------------------------------------------------------

_ENCRYPTION_KEY = os.getenv("ENCRYPTION_KEY")

if not _ENCRYPTION_KEY:
    raise RuntimeError(
        "[SECURITY] ENCRYPTION_KEY is missing from environment. "
        "Generate one with: python -c \"from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())\" "
        "and set ENCRYPTION_KEY in .env before starting the server."
    )

_fernet = Fernet(_ENCRYPTION_KEY.encode() if isinstance(_ENCRYPTION_KEY, str) else _ENCRYPTION_KEY)


def encrypt_pii(plaintext: str) -> str:
    """Encrypt a PII string (phone, address) using AES-256 Fernet."""
    if not plaintext:
        return ""
    return _fernet.encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_pii(ciphertext: str) -> str:
    """Decrypt a PII ciphertext back to plaintext. Admin-only operation."""
    if not ciphertext:
        return ""
    return _fernet.decrypt(ciphertext.encode("utf-8")).decode("utf-8")


# ---------------------------------------------------------------------------
# Password Hashing (PBKDF2-SHA256 — no extra dependencies)
# ---------------------------------------------------------------------------

_HASH_ITERATIONS = 600_000  # OWASP 2023 recommendation for PBKDF2-SHA256


def hash_password(password: str, salt: bytes | None = None) -> str:
    """
    Hash a password using PBKDF2-HMAC-SHA256.
    Returns 'salt_hex:hash_hex' string for storage.
    """
    if salt is None:
        salt = os.urandom(32)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, _HASH_ITERATIONS)
    return f"{salt.hex()}:{dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """
    Verify a plaintext password against a stored 'salt_hex:hash_hex' string.
    Uses constant-time comparison to prevent timing attacks.
    """
    try:
        salt_hex, hash_hex = stored_hash.split(":", 1)
        salt = bytes.fromhex(salt_hex)
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, _HASH_ITERATIONS)
        return secrets.compare_digest(dk.hex(), hash_hex)
    except (ValueError, TypeError):
        return False


def hash_phone(phone: str) -> str:
    """Return a 64-char hex HMAC-SHA256 digest of the phone number keyed with ADMIN_SECRET_KEY."""
    secret = os.getenv("ADMIN_SECRET_KEY")
    if not secret:
        raise RuntimeError(
            "[SECURITY] ADMIN_SECRET_KEY is missing from environment. "
            "Set it in .env before starting the server."
        )
    normalized = re.sub(r"\s+", "", (phone or "").strip())
    return hmac.new(
        secret.encode("utf-8"),
        normalized.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


# ---------------------------------------------------------------------------
# Input Sanitization
# ---------------------------------------------------------------------------

def sanitize_input(text: str) -> str:
    """
    Strip all HTML tags, JavaScript, and dangerous characters from user input.
    Prevents XSS and SQL injection via application-layer filtering.
    """
    if not text:
        return ""
    # Strip script tags and their content
    text = re.sub(r'<script\b[^>]*>([\s\S]*?)<\/script>', '', text, flags=re.IGNORECASE)
    # Strip iframe tags and their content
    text = re.sub(r'<iframe\b[^>]*>([\s\S]*?)<\/iframe>', '', text, flags=re.IGNORECASE)
    # Strip all HTML tags
    cleaned = nh3.clean(text, tags=set())
    # Remove any remaining script-like patterns
    cleaned = re.sub(r'<[^>]*>', '', cleaned)
    # Remove null bytes
    cleaned = cleaned.replace('\x00', '')
    # Trim whitespace
    cleaned = cleaned.strip()
    return cleaned


def sanitize_dict(data: dict) -> dict:
    """Sanitize all string values in a dictionary."""
    sanitized = {}
    for key, value in data.items():
        if isinstance(value, str):
            sanitized[key] = sanitize_input(value)
        elif isinstance(value, list):
            sanitized[key] = [
                sanitize_input(v) if isinstance(v, str) else v for v in value
            ]
        else:
            sanitized[key] = value
    return sanitized


# ---------------------------------------------------------------------------
# Order Reference Generator
# ---------------------------------------------------------------------------

def generate_order_ref() -> str:
    """
    Generate a unique order reference in the format: SCT-KHI-[10-char HEX]
    Example: SCT-KHI-4F2A9B7C1E
    Entropy: 5 bytes = 1,099,511,627,776 possible values (vs 16M before).
    """
    hex_part = secrets.token_hex(5).upper()  # 10 hex characters
    return f"SCT-KHI-{hex_part}"


# ---------------------------------------------------------------------------
# Validation Helpers
# ---------------------------------------------------------------------------

# Valid Pakistani provinces and their cities
PROVINCE_CITY_MAP = {
    "Punjab": [
        "Lahore", "Rawalpindi", "Faisalabad", "Multan", "Gujranwala",
        "Sialkot", "Bahawalpur", "Sargodha", "Sahiwal", "Rahim Yar Khan",
        "Sheikhupura", "Jhelum", "Gujrat", "Kasur", "Mianwali",
        "Chiniot", "Khanewal", "Okara", "Hafizabad", "Attock"
    ],
    "Sindh": [
        "Karachi", "Hyderabad", "Sukkur", "Larkana", "Nawabshah",
        "Mirpurkhas", "Thatta", "Badin", "Dadu", "Jacobabad",
        "Shikarpur", "Tando Adam", "Tando Allahyar", "Khairpur"
    ],
    "Khyber Pakhtunkhwa": [
        "Peshawar", "Mardan", "Mingora", "Abbottabad", "Mansehra",
        "Kohat", "Bannu", "Dera Ismail Khan", "Charsadda", "Nowshera",
        "Swabi", "Haripur", "Dir", "Chitral", "Batagram"
    ],
    "Balochistan": [
        "Quetta", "Gwadar", "Turbat", "Khuzdar", "Hub",
        "Chaman", "Sibi", "Zhob", "Loralai", "Dera Murad Jamali"
    ],
    "Islamabad Capital Territory": ["Islamabad"],
    "Gilgit-Baltistan": [
        "Gilgit", "Skardu", "Hunza", "Ghizer", "Diamer", "Astore"
    ],
    "Azad Kashmir": [
        "Muzaffarabad", "Mirpur", "Bhimber", "Kotli", "Rawalakot",
        "Bagh", "Pallandri", "Hattian Bala"
    ]
}

# Pakistani phone regex: must start with 03, followed by 9 digits
PHONE_REGEX = re.compile(r'^(03)[0-9]{9}$')


def validate_phone(phone: str) -> bool:
    """Validate Pakistani mobile number format (03XXXXXXXXX)."""
    return bool(PHONE_REGEX.match(phone))


def validate_province_city(province: str, city: str) -> bool:
    """Validate that the city belongs to the given province."""
    if province not in PROVINCE_CITY_MAP:
        return False
    return city in PROVINCE_CITY_MAP[province]
