import uuid
import datetime
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from typing import Dict, Any, Optional

from backend.app.models import User
from backend.app.repositories.user_repository import UserRepository
from backend.app.core.security import (
    verify_password, get_password_hash, create_access_token, 
    create_refresh_token, decode_token, validate_password_policy, 
    authenticate_ldap, authenticate_oauth2, verify_totp_mfa
)

class AuthService:
    @staticmethod
    def register_user(db: Session, user_data: Dict[str, Any]) -> User:
        # Validate password policy
        is_valid, msg = validate_password_policy(user_data["password"])
        if not is_valid:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)

        # Check existing
        if UserRepository.get_by_username(db, user_data["username"]):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username already registered")
        if UserRepository.get_by_email(db, user_data["email"]):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")

        hashed_password = get_password_hash(user_data["password"])
        new_user = User(
            username=user_data["username"],
            email=user_data["email"],
            hashed_password=hashed_password,
            role=user_data.get("role", "Developer"),
            department=user_data.get("department", "Engineering"),
            team=user_data.get("team", "Core Dev"),
            is_mfa_enabled=False
        )
        return UserRepository.create_user(db, new_user)

    @staticmethod
    def login_user(
        db: Session, 
        username: str, 
        password: str, 
        remember_me: bool = False,
        device_info: str = "Unknown",
        ip_address: str = "127.0.0.1",
        auth_type: str = "standard"  # standard, ldap, sso
    ) -> Dict[str, Any]:
        
        # Check if user exists in LDAP first if auth_type is LDAP
        if auth_type == "ldap":
            success, msg, details = authenticate_ldap(username, password)
            if not success:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=msg)
            
            # Auto-provision/sync LDAP user locally if not present
            user = UserRepository.get_by_username(db, username)
            if not user:
                user = User(
                    username=username,
                    email=details["email"],
                    hashed_password=get_password_hash(password),
                    role=details["role"],
                    department=details["dept"],
                    team=details["team"],
                    is_mfa_enabled=False
                )
                UserRepository.create_user(db, user)
        else:
            user = UserRepository.get_by_username(db, username)
            if not user:
                # Log failed attempt
                UserRepository.create_login_history(db, username, ip_address, device_info, "Failed (User not found)")
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect username or password")

            # Check Lockout status
            if user.lockout_until and user.lockout_until > datetime.datetime.utcnow():
                lockout_left = int((user.lockout_until - datetime.datetime.utcnow()).total_seconds() / 60)
                # Log history
                UserRepository.create_login_history(db, username, ip_address, device_info, "Failed (Locked Out)")
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN, 
                    detail=f"Account locked out. Try again in {lockout_left + 1} minutes."
                )

            # Check password
            if not verify_password(password, user.hashed_password):
                UserRepository.increment_failed_login(db, user, max_attempts=5, lock_minutes=15)
                # Log history
                UserRepository.create_login_history(db, username, ip_address, device_info, "Failed (Incorrect password)")
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect username or password")

        # Success - Reset lockout counters
        UserRepository.reset_failed_login(db, user)
        UserRepository.create_login_history(db, user.username, ip_address, device_info, "Success")

        # Session expiry based on Remember Me
        expiry_days = 30 if remember_me else 1
        expires_at = datetime.datetime.utcnow() + datetime.timedelta(days=expiry_days)
        session_token = str(uuid.uuid4())
        
        UserRepository.create_session(
            db, 
            username=user.username, 
            session_token=session_token, 
            device_info=device_info, 
            ip_address=ip_address, 
            remember_me=remember_me,
            expires_at=expires_at
        )

        # Generate tokens
        access_token = create_access_token({"sub": user.username, "role": user.role, "sid": session_token})
        refresh_token = create_refresh_token({"sub": user.username, "role": user.role})
        
        # Save refresh token
        UserRepository.update_refresh_token(db, user, refresh_token)

        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
            "role": user.role,
            "username": user.username,
            "expires_in": int(datetime.timedelta(days=expiry_days).total_seconds())
        }

    @staticmethod
    def sso_login(db: Session, provider: str, code: str, device_info: str = "Unknown", ip_address: str = "127.0.0.1") -> Dict[str, Any]:
        success, details = authenticate_oauth2(provider, code)
        if not success:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=details.get("detail", "SSO Login failed"))

        username = details["username"]
        user = UserRepository.get_by_username(db, username)
        if not user:
            # Auto-register external SSO account
            user = User(
                username=username,
                email=details["email"],
                hashed_password=get_password_hash(str(uuid.uuid4())), # random password
                role=details["role"],
                department="SSO Department",
                team="SSO Team",
                is_mfa_enabled=False
            )
            UserRepository.create_user(db, user)

        # Success - log audit trail
        UserRepository.create_login_history(db, user.username, ip_address, device_info, f"Success (SSO: {provider})")
        
        expires_at = datetime.datetime.utcnow() + datetime.timedelta(days=1)
        session_token = str(uuid.uuid4())
        
        UserRepository.create_session(
            db, 
            username=user.username, 
            session_token=session_token, 
            device_info=device_info, 
            ip_address=ip_address, 
            remember_me=False,
            expires_at=expires_at
        )

        access_token = create_access_token({"sub": user.username, "role": user.role, "sid": session_token})
        refresh_token = create_refresh_token({"sub": user.username, "role": user.role})
        UserRepository.update_refresh_token(db, user, refresh_token)

        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
            "role": user.role,
            "username": user.username,
            "expires_in": 86400
        }

    @staticmethod
    def rotate_tokens(db: Session, refresh_token: str) -> Dict[str, Any]:
        try:
            payload = decode_token(refresh_token)
            if payload.get("type") != "refresh":
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")
            
            username = payload.get("sub")
            if not username:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload")
        except Exception:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token expired or invalid")

        user = UserRepository.get_by_username(db, username)
        if not user or user.refresh_token != refresh_token:
            # Token reuse detected! Invalidate all refresh tokens for security
            if user:
                UserRepository.update_refresh_token(db, user, None)
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token reuse or fraud detected")

        # Generate new tokens (Rotation)
        new_access_token = create_access_token({"sub": user.username, "role": user.role})
        new_refresh_token = create_refresh_token({"sub": user.username, "role": user.role})
        
        UserRepository.update_refresh_token(db, user, new_refresh_token)

        return {
            "access_token": new_access_token,
            "refresh_token": new_refresh_token,
            "token_type": "bearer",
            "role": user.role,
            "username": user.username,
            "expires_in": 3600
        }

    @staticmethod
    def verify_mfa(db: Session, username: str, code: str) -> bool:
        user = UserRepository.get_by_username(db, username)
        if not user or not user.is_mfa_enabled:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="MFA not enabled for user")
            
        is_ok = verify_totp_mfa(user.mfa_secret or "JBSWY3DPEHPK3PXP", code)
        if not is_ok:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid verification code")
        return True
