import base64
import hashlib
import hmac
import os
import re
import secrets
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

_EPHEMERAL_ENCRYPTION_KEY = os.urandom(32)
_EPHEMERAL_HMAC_SECRET = os.urandom(32)


def is_encryption_key_configured() -> bool:
    return bool(os.environ.get("CPF_ENCRYPTION_KEY", "").strip())


def _get_encryption_key() -> bytes:
    raw = os.environ.get("CPF_ENCRYPTION_KEY", "").strip()
    if raw:
        if re.fullmatch(r"[0-9a-fA-F]{64}", raw):
            return bytes.fromhex(raw)
        return hashlib.sha256(raw.encode("utf-8")).digest()
    return _EPHEMERAL_ENCRYPTION_KEY


def clean_digits(value: str) -> str:
    return re.sub(r"\D", "", value or "")


def validate_cpf(cpf: str) -> bool:
    digits = clean_digits(cpf)
    if len(digits) != 11 or digits == digits[0] * 11:
        return False

    total = sum(int(digits[i]) * (10 - i) for i in range(9))
    rem = (total * 10) % 11
    if rem == 10:
        rem = 0
    if rem != int(digits[9]):
        return False

    total = sum(int(digits[i]) * (11 - i) for i in range(10))
    rem = (total * 10) % 11
    if rem == 10:
        rem = 0
    return rem == int(digits[10])


def format_cpf(cpf: str) -> str:
    d = clean_digits(cpf)[:11]
    if len(d) != 11:
        return d
    return f"{d[:3]}.{d[3:6]}.{d[6:9]}-{d[9:11]}"


def mask_cpf(cpf: str) -> str:
    d = clean_digits(cpf)
    if len(d) != 11:
        return "***.***.***-**"
    return f"***.{d[3:6]}.{d[6:9]}-**"


def encrypt_cpf(cpf_plain: str) -> str:
    digits = clean_digits(cpf_plain)
    key = _get_encryption_key()
    iv = os.urandom(12)  # 96-bit GCM nonce
    aesgcm = AESGCM(key)
    combined = aesgcm.encrypt(iv, digits.encode("utf-8"), None)
    ciphertext, tag = combined[:-16], combined[-16:]
    return (
        f"v1:{base64.b64encode(iv).decode('ascii')}:"
        f"{base64.b64encode(tag).decode('ascii')}:"
        f"{base64.b64encode(ciphertext).decode('ascii')}"
    )


def decrypt_cpf(payload: str) -> str:
    parts = payload.split(":")
    if len(parts) != 4 or parts[0] != "v1":
        raise ValueError("Formato de CPF criptografado inválido.")
    _, iv_b64, tag_b64, cipher_b64 = parts
    iv = base64.b64decode(iv_b64)
    tag = base64.b64decode(tag_b64)
    ciphertext = base64.b64decode(cipher_b64)
    aesgcm = AESGCM(_get_encryption_key())
    plaintext = aesgcm.decrypt(iv, ciphertext + tag, None)
    return plaintext.decode("utf-8")


def hash_cpf_for_index(cpf_plain: str) -> str:
    digits = clean_digits(cpf_plain)
    secret = (os.environ.get("CPF_ENCRYPTION_KEY", "").strip() or "verdevida-cpf-index").encode("utf-8")
    return hmac.new(secret, digits.encode("utf-8"), hashlib.sha256).hexdigest()


def generate_session_token() -> str:
    raw = secrets.token_hex(32)
    secret = os.environ.get("DJANGO_SECRET_KEY", "").encode("utf-8") or _EPHEMERAL_HMAC_SECRET
    sig = hmac.new(secret, raw.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{raw}.{sig}"


def hash_session_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
