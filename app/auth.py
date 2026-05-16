from datetime import datetime, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.user import User

bearer_scheme = HTTPBearer()

# In-memory token blacklist (로그아웃된 토큰 무효화용; 프로덕션에서는 Redis 사용)
_token_blacklist: set[str] = set()


def create_access_token(user: User) -> str:
    payload = {
        "sub": str(user.user_id),
        "email": user.email,
        "role": user.role,
        "exp": int(datetime.now(timezone.utc).timestamp()) + settings.jwt_expire_seconds,
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def blacklist_token(token: str) -> None:
    _token_blacklist.add(token)


def _decode_token(token: str) -> dict:
    if token in _token_blacklist:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail={"code": "UNAUTHORIZED", "message": "토큰이 무효화되었습니다."})
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        return payload
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED", "message": "인증 토큰이 유효하지 않거나 만료되었습니다."},
        )


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    payload = _decode_token(credentials.credentials)
    user_id = int(payload["sub"])
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail={"code": "UNAUTHORIZED", "message": "사용자를 찾을 수 없습니다."})
    return user


def require_manager(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "MANAGER":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "접근 권한이 없습니다."},
        )
    return current_user
