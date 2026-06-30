from sqlalchemy.orm import Session
from fastapi import HTTPException, status, Depends
from typing import Dict, Any, List

from backend.app.schemas import UserCreate, UserLogin, Token, UserResponse, LoginHistoryResponse, UserSessionResponse
from backend.app.services.auth_service import AuthService
from backend.app.repositories.user_repository import UserRepository

class AuthController:
    @staticmethod
    def register(db: Session, user_in: UserCreate):
        user_data = user_in.model_dump()
        return AuthService.register_user(db, user_data)

    @staticmethod
    def login(db: Session, user_login: UserLogin, ip_address: str, device_info: str) -> Token:
        res = AuthService.login_user(
            db=db,
            username=user_login.username,
            password=user_login.password,
            remember_me=user_login.remember_me or False,
            device_info=device_info,
            ip_address=ip_address,
            auth_type="standard"
        )
        return Token(**res)

    @staticmethod
    def login_ldap(db: Session, user_login: UserLogin, ip_address: str, device_info: str) -> Token:
        res = AuthService.login_user(
            db=db,
            username=user_login.username,
            password=user_login.password,
            remember_me=user_login.remember_me or False,
            device_info=device_info,
            ip_address=ip_address,
            auth_type="ldap"
        )
        return Token(**res)

    @staticmethod
    def login_sso(db: Session, provider: str, code: str, ip_address: str, device_info: str) -> Token:
        res = AuthService.sso_login(
            db=db,
            provider=provider,
            code=code,
            ip_address=ip_address,
            device_info=device_info
        )
        return Token(**res)

    @staticmethod
    def refresh(db: Session, refresh_token: str) -> Token:
        res = AuthService.rotate_tokens(db, refresh_token)
        return Token(**res)

    @staticmethod
    def verify_mfa(db: Session, username: str, code: str):
        AuthService.verify_mfa(db, username, code)
        return {"status": "success", "detail": "MFA verified successfully"}

    @staticmethod
    def get_sessions(db: Session, username: str) -> List[UserSessionResponse]:
        sessions = UserRepository.get_active_sessions(db, username)
        return [UserSessionResponse.model_validate(s) for s in sessions]

    @staticmethod
    def revoke_session(db: Session, token: str):
        revoked = UserRepository.deactivate_session(db, token)
        if not revoked:
            raise HTTPException(status_code=404, detail="Session not found or already inactive")
        return {"status": "success", "detail": "Session revoked successfully"}

    @staticmethod
    def get_login_history(db: Session, username: str) -> List[LoginHistoryResponse]:
        histories = UserRepository.get_login_histories(db, username)
        return [LoginHistoryResponse.model_validate(h) for h in histories]
