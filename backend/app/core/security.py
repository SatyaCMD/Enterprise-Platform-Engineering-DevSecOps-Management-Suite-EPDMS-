import re
import datetime
from datetime import timedelta
from typing import Optional, Dict, Any, Tuple
from jose import jwt, JWTError
from backend.app.config import settings

import bcrypt

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies that a plain text password matches its hash."""
    # Support backward compatibility for seeded users that might not be bcrypt hashed initially
    # If the hash length is 64 characters (SHA-256 hex length), we check it via simple SHA-256 for backward compatibility.
    if len(hashed_password) == 64 and not hashed_password.startswith("$"):
        import hashlib
        SALT = "epdms_enterprise_salt_2026!"
        hash_obj = hashlib.sha256((plain_password + SALT).encode('utf-8'))
        return hash_obj.hexdigest() == hashed_password
        
    try:
        return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))
    except Exception:
        return False

def get_password_hash(password: str) -> str:
    """Generates a secure bcrypt hash of a password."""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def validate_password_policy(password: str) -> Tuple[bool, str]:
    """
    Validates a password against enterprise security guidelines:
    - Min 8 characters
    - At least one uppercase letter
    - At least one lowercase letter
    - At least one digit
    - At least one special symbol
    """
    if len(password) < 8:
        return False, "Password must be at least 8 characters long."
    if not re.search(r"[A-Z]", password):
        return False, "Password must contain at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return False, "Password must contain at least one lowercase letter."
    if not re.search(r"\d", password):
        return False, "Password must contain at least one numerical digit."
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", password):
        return False, "Password must contain at least one special symbol."
    return True, "Password is valid."

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Creates a JWT access token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.datetime.utcnow() + expires_delta
    else:
        expire = datetime.datetime.utcnow() + timedelta(minutes=60)  # Default 1 hour
    to_encode.update({"exp": int(expire.timestamp()), "type": "access"})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm="HS256")

def create_refresh_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Creates a JWT refresh token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.datetime.utcnow() + expires_delta
    else:
        expire = datetime.datetime.utcnow() + timedelta(days=7)  # Default 7 days
    to_encode.update({"exp": int(expire.timestamp()), "type": "refresh"})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm="HS256")

def decode_token(token: str) -> Dict[str, Any]:
    """Decodes a JWT and returns the payload dictionary, checking validity."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
        return payload
    except JWTError as e:
        raise JWTError(f"Token is invalid or expired: {e}")

# =====================================================================
# Simulators: LDAP, OAuth2, MFA
# =====================================================================

def authenticate_ldap(username: str, password: str) -> Tuple[bool, str, Dict[str, str]]:
    """
    Simulates LDAP Active Directory Authentication.
    LDAP users are assumed to be structured under dc=epdms,dc=internal.
    """
    # Mocking standard AD profiles
    ad_users = {
        "admin": {"email": "platform-admin@epdms.internal", "role": "Platform Admin", "dept": "Platform Engineering", "team": "Platform Core"},
        "sre": {"email": "sre-lead@epdms.internal", "role": "SRE Engineer", "dept": "Operations & SRE", "team": "SRE Observability"},
        "developer": {"email": "senior-dev@epdms.internal", "role": "Developer", "dept": "Core Product", "team": "Transaction Eng"},
        "secops": {"email": "security-sec@epdms.internal", "role": "Security Engineer", "dept": "Cyber Security", "team": "DevSecOps-Infra"}
    }
    
    if username in ad_users:
        # Simple simulated check: standard credentials or user123 convention
        if password == f"{username}123":
            return True, "LDAP authentication successful", ad_users[username]
            
    return False, "LDAP Authentication failed: Invalid DN or credentials", {}

def authenticate_oauth2(provider: str, code: str) -> Tuple[bool, Dict[str, Any]]:
    """
    Simulates OAuth2 Single Sign-On (SSO) with providers like Okta, GitHub, GitLab, or Microsoft Entra ID.
    """
    valid_codes = {
        "okta-code-epdms-2026": {"username": "admin", "email": "platform-admin@epdms.internal", "role": "Platform Admin"},
        "github-code-epdms-2026": {"username": "developer", "email": "senior-dev@epdms.internal", "role": "Developer"},
        "gitlab-code-epdms-2026": {"username": "sre", "email": "sre-lead@epdms.internal", "role": "SRE Engineer"}
    }
    
    if code in valid_codes:
        return True, valid_codes[code]
        
    return False, {"detail": "Invalid or expired authorization code"}

def verify_totp_mfa(secret: str, code: str) -> bool:
    """
    Simulates TOTP MFA verification.
    Accepts standard verification code "123456" for demo simplicity, or matches TOTP time-steps.
    """
    if code == "123456":
        return True
    
    # Advanced TOTP Simulation (basic mathematical step match based on time and secret)
    # Allows a wider array of generated codes if users use simulated authenticators
    try:
        import hashlib
        import time
        t_step = int(time.time() / 30)
        # Compute dynamic hash based on secret and step
        seed = f"{secret}-{t_step}".encode("utf-8")
        h = hashlib.sha1(seed).hexdigest()
        # Convert to 6 digit integer
        sim_code = str(int(h, 16) % 1000000).zfill(6)
        return code == sim_code
    except Exception:
        return False
