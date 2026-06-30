import datetime
from sqlalchemy.orm import Session
from typing import Optional, List
from backend.app.models import User, LoginHistory, UserSession

class UserRepository:
    @staticmethod
    def get_by_username(db: Session, username: str) -> Optional[User]:
        return db.query(User).filter(User.username == username).first()

    @staticmethod
    def get_by_email(db: Session, email: str) -> Optional[User]:
        return db.query(User).filter(User.email == email).first()

    @staticmethod
    def create_user(db: Session, user_obj: User) -> User:
        db.add(user_obj)
        db.commit()
        db.refresh(user_obj)
        return user_obj

    @staticmethod
    def increment_failed_login(db: Session, user: User, max_attempts: int = 5, lock_minutes: int = 15) -> User:
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= max_attempts:
            user.lockout_until = datetime.datetime.utcnow() + datetime.timedelta(minutes=lock_minutes)
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def reset_failed_login(db: Session, user: User) -> User:
        user.failed_login_attempts = 0
        user.lockout_until = None
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def update_refresh_token(db: Session, user: User, refresh_token: Optional[str]) -> User:
        user.refresh_token = refresh_token
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def update_password(db: Session, user: User, new_hashed_password: str) -> User:
        user.hashed_password = new_hashed_password
        user.password_changed_at = datetime.datetime.utcnow()
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def create_login_history(db: Session, username: str, ip_address: str, device_info: str, status: str) -> LoginHistory:
        history = LoginHistory(
            username=username,
            ip_address=ip_address,
            device_info=device_info,
            status=status
        )
        db.add(history)
        db.commit()
        db.refresh(history)
        return history

    @staticmethod
    def get_login_histories(db: Session, username: str, limit: int = 20) -> List[LoginHistory]:
        return db.query(LoginHistory)\
            .filter(LoginHistory.username == username)\
            .order_by(LoginHistory.timestamp.desc())\
            .limit(limit)\
            .all()

    @staticmethod
    def create_session(db: Session, username: str, session_token: str, device_info: str, ip_address: str, remember_me: bool, expires_at: datetime.datetime) -> UserSession:
        session = UserSession(
            username=username,
            session_token=session_token,
            device_info=device_info,
            ip_address=ip_address,
            remember_me=remember_me,
            expires_at=expires_at
        )
        db.add(session)
        db.commit()
        db.refresh(session)
        return session

    @staticmethod
    def get_session(db: Session, session_token: str) -> Optional[UserSession]:
        return db.query(UserSession)\
            .filter(UserSession.session_token == session_token, UserSession.is_active == True)\
            .first()

    @staticmethod
    def deactivate_session(db: Session, session_token: str) -> bool:
        session = db.query(UserSession).filter(UserSession.session_token == session_token).first()
        if session:
            session.is_active = False
            db.commit()
            return True
        return False

    @staticmethod
    def get_active_sessions(db: Session, username: str) -> List[UserSession]:
        # Filter active sessions that haven't expired yet
        now = datetime.datetime.utcnow()
        return db.query(UserSession)\
            .filter(
                UserSession.username == username,
                UserSession.is_active == True,
                UserSession.expires_at > now
            ).all()
