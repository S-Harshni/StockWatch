"""Demo authentication. There are no passwords: a user ID is a name for a
watchlist, and the JWT just proves which name this browser picked. That is
stated plainly in the UI and README. Guest login hands out a random
`guest-xxxxxx` ID so a visitor can try the app without inventing one."""

import asyncio
import secrets

from fastapi import APIRouter

from app.auth import create_jwt
from app.market_cache import MARKET_CACHE, cache_lock
from app.schemas import AuthRequest, AuthResponse
from app.snapshot_repository import save_stock_view, save_user_snapshot
from app.watchlist_repository import get_watchlist_symbols, seed_default_watchlist

router = APIRouter()


async def _start_session(user_id: str) -> None:
    """Seed a first-time watchlist and baseline the "since you last visited"
    snapshot for this login."""
    seeded_symbols = await asyncio.to_thread(seed_default_watchlist, user_id)

    symbols = await asyncio.to_thread(get_watchlist_symbols, user_id)
    async with cache_lock:
        snapshot = {symbol: dict(MARKET_CACHE[symbol]) for symbol in symbols if symbol in MARKET_CACHE}
    await asyncio.to_thread(save_user_snapshot, user_id, snapshot)

    # "Since you added it" starts counting from the moment a symbol first
    # lands on the watchlist -- for a brand-new user that's right now.
    for symbol in seeded_symbols:
        if symbol in snapshot:
            await asyncio.to_thread(save_stock_view, user_id, symbol, snapshot[symbol])


@router.post("/auth", response_model=AuthResponse)
async def auth(request: AuthRequest):
    user_id = request.user_id
    await _start_session(user_id)
    return AuthResponse(access_token=create_jwt(user_id), user_id=user_id)


@router.post("/auth/guest", response_model=AuthResponse)
async def guest_auth():
    user_id = f"guest-{secrets.token_hex(3)}"
    await _start_session(user_id)
    return AuthResponse(access_token=create_jwt(user_id), user_id=user_id, is_guest=True)
