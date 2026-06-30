from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from typing import List, Optional

from backend.app.database import get_db
from backend.app.models import User
from backend.app.schemas import Token, UserCreate, UserResponse, UserLogin, LoginHistoryResponse, UserSessionResponse, TokenRefreshRequest
from backend.app.controllers.auth_controller import AuthController
from backend.app.core.security import decode_token

router = APIRouter(prefix="/auth", tags=["Authentication & SSO Gateway"])

# Setup standard OAuth2 bearer helper pointing to login endpoint
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    """FastAPI Dependency to retrieve the currently authenticated user from a JWT."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_token(token)
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except Exception:
        raise credentials_exception
        
    user = db.query(User).filter(User.username == username).first()
    if user is None:
        raise credentials_exception
        
    # Check if session is still active in database (revocation check)
    session_id = payload.get("sid")
    if session_id:
        from backend.app.repositories.user_repository import UserRepository
        session = UserRepository.get_session(db, session_id)
        if not session or not session.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User session has been revoked or expired"
            )
            
    return user

def check_role(required_roles: List[str]):
    """FastAPI Dependency to enforce RBAC permissions."""
    def role_checker(current_user: User = Depends(get_current_user)):
        if current_user.role not in required_roles and current_user.role != "Platform Admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access Denied: Requires one of the roles: {required_roles}"
            )
        return current_user
    return role_checker

@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    return AuthController.register(db, user_in)

@router.post("/login", response_model=Token)
def login(request: Request, form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """OAuth2 password login endpoint mapping input details to security helpers."""
    ip = request.client.host if request.client else "127.0.0.1"
    ua = request.headers.get("user-agent", "Unknown Browser")
    login_in = UserLogin(username=form_data.username, password=form_data.password, remember_me=False)
    return AuthController.login(db, login_in, ip, ua)

@router.post("/json-login", response_model=Token)
def json_login(request: Request, login_in: UserLogin, db: Session = Depends(get_db)):
    """Enterprise JSON-based login support supporting Remember Me configurations."""
    ip = request.client.host if request.client else "127.0.0.1"
    ua = request.headers.get("user-agent", "Unknown Browser")
    return AuthController.login(db, login_in, ip, ua)

@router.post("/ldap-login", response_model=Token)
def ldap_login(request: Request, login_in: UserLogin, db: Session = Depends(get_db)):
    """Simulated Active Directory LDAP Authentication Gateway."""
    ip = request.client.host if request.client else "127.0.0.1"
    ua = request.headers.get("user-agent", "Unknown Browser")
    return AuthController.login_ldap(db, login_in, ip, ua)

@router.post("/sso-login", response_model=Token)
def sso_login(request: Request, provider: str, code: str, db: Session = Depends(get_db)):
    """Simulated OAuth2 Federated SSO (Okta, GitHub, GitLab)."""
    ip = request.client.host if request.client else "127.0.0.1"
    ua = request.headers.get("user-agent", "Unknown Browser")
    return AuthController.login_sso(db, provider, code, ip, ua)

@router.post("/refresh", response_model=Token)
def refresh_token(request_body: TokenRefreshRequest, db: Session = Depends(get_db)):
    """Refreshes an access token using JWT rotation."""
    return AuthController.refresh(db, request_body.refresh_token)

@router.get("/me", response_model=UserResponse)
def read_users_me(current_user: User = Depends(get_current_user)):
    return current_user

@router.post("/mfa/enable", response_model=UserResponse)
def enable_mfa(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    current_user.is_mfa_enabled = True
    current_user.mfa_secret = "JBSWY3DPEHPK3PXP"  # Seeded secret key
    db.commit()
    db.refresh(current_user)
    return current_user

@router.post("/mfa/verify")
def verify_mfa(code: str, username: str, db: Session = Depends(get_db)):
    """Verifies MFA OTP token for security handshake."""
    return AuthController.verify_mfa(db, username, code)

@router.get("/sessions", response_model=List[UserSessionResponse])
def get_sessions(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Fetches list of active user login devices/sessions."""
    return AuthController.get_sessions(db, current_user.username)

@router.delete("/sessions/{token_id}")
def revoke_session(token_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Revokes / logs out an active user session token."""
    return AuthController.revoke_session(db, token_id)

@router.get("/history", response_model=List[LoginHistoryResponse])
def get_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Fetches user login history logs."""
    return AuthController.get_login_history(db, current_user.username)
