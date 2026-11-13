from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db, User
from ..schemas import UserCreate, UserResponse, LoginRequest, TokenResponse
from ..auth import verify_password, get_password_hash, create_access_token, get_current_user, require_roles
from ..config import ENVIRONMENT

router = APIRouter(prefix="/api/auth", tags=["Authentication & RBAC"])

@router.post("/login", response_model=TokenResponse)
def login(credentials: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == credentials.username).first()
    if not user or not verify_password(credentials.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Account is deactivated")

    # In production, strictly reject default development accounts and default passwords
    if ENVIRONMENT == "production":
        if getattr(user, "is_seed_account", False):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Production security policy: Default development seed accounts are permanently blocked in production mode. Please use an authorized production account."
            )
        if credentials.password == "Password123!":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Production security policy: The default development password cannot be used in production."
            )

    token = create_access_token(data={"sub": user.username, "role": user.role})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
        "must_change_password": getattr(user, "must_change_password", False)
    }

@router.get("/me", response_model=UserResponse)
def get_current_user_profile(user: User = Depends(get_current_user)):
    return user

@router.get("/users", dependencies=[Depends(require_roles(["admin", "supervisor"]))])
def list_users(db: Session = Depends(get_db)):
    users = db.query(User).all()
    return [{"id": u.id, "username": u.username, "full_name": u.full_name, "email": u.email, "role": u.role, "is_active": u.is_active} for u in users]

