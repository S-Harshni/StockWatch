"""All tunable constants and the shared Finnhub client, in one place.
Every other module imports from here rather than hardcoding a value --
change a poll interval or a threshold once, not once per file."""

import logging
import os
import re

import finnhub
from dotenv import load_dotenv

load_dotenv()

FINNHUB_API_KEY = os.getenv("FINNHUB_API_KEY")

# Without a key, run in offline demo mode with simulated market data (app/demo_market.py)
# instead of refusing to start, so the app can be tried without a Finnhub account.
DEMO_MODE = not FINNHUB_API_KEY
if DEMO_MODE:
    from app.demo_market import DemoFinnhubClient

    logging.getLogger(__name__).warning(
        "FINNHUB_API_KEY not set: running in DEMO MODE with simulated market data."
    )
    finnhub_client = DemoFinnhubClient()
else:
    finnhub_client = finnhub.Client(api_key=FINNHUB_API_KEY)

DB_PATH = os.getenv("DB_PATH", "stockwatch.db")

# --- Environment ------------------------------------------------------------
# "production" turns insecure fallbacks into hard errors. Anything else
# (development, test, unset) is treated as a local/dev run.
APP_ENV = os.getenv("APP_ENV", "development").strip().lower()
IS_PRODUCTION = APP_ENV == "production"

# --- Auth ---------------------------------------------------------------
_DEV_JWT_SECRET = "stockwatch-dev-only-secret-do-not-use-in-production"


def resolve_jwt_secret(env_value: str | None, is_production: bool) -> str:
    """JWT signing key from the environment. In production a missing or
    too-short key refuses to start (anyone who knows a default key could
    forge tokens for any user). Locally it falls back to a dev-only key
    with a loud warning so `uvicorn app.main:app` still just works."""
    secret = (env_value or "").strip()
    if secret:
        if is_production and len(secret) < 32:
            raise RuntimeError("JWT_SECRET must be at least 32 characters in production.")
        return secret
    if is_production:
        raise RuntimeError(
            "JWT_SECRET is not set. Refusing to start in production with a default signing key. "
            "Generate one with: python -c \"import secrets; print(secrets.token_urlsafe(48))\""
        )
    logging.getLogger(__name__).warning(
        "JWT_SECRET not set: using an insecure development key. Set JWT_SECRET before deploying."
    )
    return _DEV_JWT_SECRET


JWT_SECRET = resolve_jwt_secret(os.getenv("JWT_SECRET"), IS_PRODUCTION)
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_MINUTES = 60 * 24 * 30  # a month -- this is a bearer token, not a session

SYMBOL_PATTERN = re.compile(r"^[A-Z][A-Z0-9.\-]{0,9}$")

# --- CORS -----------------------------------------------------------------
# Comma-separated list of allowed frontend origins. Defaults to the local
# Vite dev server; set CORS_ORIGINS to the deployed frontend URL in production.
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if origin.strip()
]
# Optional regex for extra origins, e.g. Vercel preview deployments:
# CORS_ORIGIN_REGEX=https://stock-watch-.*\.vercel\.app
CORS_ORIGIN_REGEX = os.getenv("CORS_ORIGIN_REGEX") or None

# Max length for a user ID on POST /auth (also the guest-ID format below).
USER_ID_PATTERN = re.compile(r"^[A-Za-z0-9_.\-]{1,40}$")
# --- Watchlist / universe ---------------------------------------------------
# Seed list every new user starts with.
DEFAULT_TICKERS = ["AAPL", "TSLA", "NVDA", "MSFT", "INFY"]

# Curated set shown on the "All Stocks" browse page. Always polled, whether
# or not any user has added them to a watchlist. Kept to ~25 names so a full
# poll cycle stays comfortably under Finnhub's free-tier ~60 req/min cap.
STOCK_UNIVERSE = [
    "AAPL", "MSFT", "GOOGL", "AMZN", "NVDA", "META", "TSLA",
    "JPM", "V", "MA", "UNH", "HD", "PG", "JNJ", "COST",
    "ORCL", "NFLX", "ADBE", "CRM", "AMD",
    "PEP", "KO", "WMT", "DIS", "INFY",
]

# --- Polling ----------------------------------------------------------------
POLL_INTERVAL_SECONDS = 30

# Finnhub's free tier caps out around 60 req/min. Capping concurrency (rather
# than the interval) means the worker scales to more *unique* symbols across
# many users without needing config changes -- it just takes a little longer
# per cycle instead of tripping the rate limit.
MAX_CONCURRENT_REQUESTS = 5

CIRCUIT_FAILURE_THRESHOLD = 3
CIRCUIT_COOLDOWN_SECONDS = 60

# Rolling price-history length kept per symbol for the trend sparkline. At a
# 30s poll interval, 7-10 points is a ~3.5-5 minute trend -- real accumulated
# data from our own polling. Finnhub's free tier has no historical intraday
# candles (confirmed via a live 403 on /stock/candle), so this can't be
# backfilled; it builds up from the moment the server starts.
TREND_POINTS_MAX = 10

# If a real Finnhub quote comes back byte-identical to the previous poll
# (stale sandbox data / market closed), current_price would otherwise be
# perfectly flat forever -- flat deltas, flat sparklines. This caps how far
# the synthetic micro-walk (see scoring.apply_micro_fluctuation) can drift
# per poll.
MICRO_WALK_PCT = 0.0015  # +/- 0.15% per poll

# --- Company insights ---------------------------------------------------
# A company's profile/peers essentially never change intraday and news
# doesn't need per-poll freshness, so this is cached far longer than prices.
INSIGHTS_CACHE_TTL_SECONDS = 6 * 60 * 60  # 6h
