"""Request/response body models."""

from pydantic import BaseModel, field_validator

from app.config import USER_ID_PATTERN
from app.utils import validate_symbol


class AuthRequest(BaseModel):
    user_id: str

    @field_validator("user_id")
    @classmethod
    def validate_user_id(cls, value: str) -> str:
        value = value.strip()
        if not USER_ID_PATTERN.match(value):
            raise ValueError("user_id must be 1-40 characters: letters, digits, '_', '.' or '-'")
        return value


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    is_guest: bool = False


class SymbolRequest(BaseModel):
    symbol: str

    @field_validator("symbol")
    @classmethod
    def validate(cls, value: str) -> str:
        return validate_symbol(value)
