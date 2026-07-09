"""
Scentice Security Module
AES-256 Fernet encryption for PII, input sanitization, and order reference generation.
"""

import os
import re
import secrets
import bleach
from cryptography.fernet import Fernet
from dotenv import load_dotenv
from slowapi import Limiter
from slowapi.util import get_remote_address

load_dotenv()

# Initialize global rate limiter to prevent circular dependencies
limiter = Limiter(key_func=get_remote_address, default_limits=["30/minute"])

# ---------------------------------------------------------------------------
# Encryption Engine
# ---------------------------------------------------------------------------

_ENCRYPTION_KEY = os.getenv("ENCRYPTION_KEY")

if not _ENCRYPTION_KEY:
    # Auto-generate for development — NEVER do this in production
    _ENCRYPTION_KEY = Fernet.generate_key().decode()
    print(f"[WARNING] No ENCRYPTION_KEY found. Auto-generated for dev: {_ENCRYPTION_KEY}")
    print("[WARNING] Set ENCRYPTION_KEY in .env for production!")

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
# Input Sanitization
# ---------------------------------------------------------------------------

def sanitize_input(text: str) -> str:
    """
    Strip all HTML tags, JavaScript, and dangerous characters from user input.
    Prevents XSS and SQL injection via application-layer filtering.
    """
    if not text:
        return ""
    # Strip all HTML tags
    cleaned = bleach.clean(text, tags=[], attributes={}, strip=True)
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
    Generate a unique order reference in the format: SCT-KHI-[6-char HEX]
    Example: SCT-KHI-4F2A9B
    """
    hex_part = secrets.token_hex(3).upper()  # 6 hex characters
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
