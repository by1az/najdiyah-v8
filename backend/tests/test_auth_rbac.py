import pytest
from app.auth import get_password_hash, verify_password, create_access_token, ALGORITHM, SECRET_KEY
import jwt

def test_password_hashing():
    pwd = "DiriyahConservation2026!"
    hashed = get_password_hash(pwd)
    assert hashed != pwd
    assert verify_password(pwd, hashed) is True
    assert verify_password("WrongPassword", hashed) is False

def test_jwt_generation_and_decode():
    data = {"sub": "specialist_sarah", "role": "heritage_specialist"}
    token = create_access_token(data)
    assert isinstance(token, str)

    payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    assert payload["sub"] == "specialist_sarah"
    assert payload["role"] == "heritage_specialist"
    assert "exp" in payload

