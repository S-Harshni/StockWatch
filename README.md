# StockWatch

[![CI](https://github.com/S-Harshni/StockWatch/actions/workflows/ci.yml/badge.svg)](https://github.com/S-Harshni/StockWatch/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.167-009688?logo=fastapi&logoColor=white)
![License: MIT](https://img.shields.io/badge/license-MIT-f5b342)

**A market watchlist that tells you what changed since you last looked, ranked by how unusual today is for each stock.**

**Live demo:** [stock-watch-one-pi.vercel.app](https://stock-watch-one-pi.vercel.app). Press **Try it as a guest** to get a temporary watchlist. The API runs on Render's free tier, so the first request after a quiet spell can take up to a minute while it wakes. The login page shows the API status while it connects.

Built for the **CODE 2026** hackathon. The brief was a smart watchlist that surfaces what has *meaningfully* changed in a user's tracked stocks since they last checked, so they don't have to re-scan every ticker.

![All stocks ranked by Attention Score (desktop, dark theme)](docs/screenshots/all-stocks-desktop.png)

| Phone (375 px) | Tablet (768 px) | Stock detail |
|---|---|---|
| ![Watchlist on a phone](docs/screenshots/watchlist-mobile.png) | ![Watchlist on a tablet](docs/screenshots/watchlist-tablet.png) | ![Stock detail dialog](docs/screenshots/stock-detail-desktop.png) |

More in [`docs/screenshots/`](docs/screenshots): login at three widths and the light theme. All screenshots were taken in offline demo mode (simulated prices).

## The idea

1. **"Since you last checked" is a first-class concept.** Every watchlist row and every stock detail view is compared with a snapshot saved the last time *this user* looked at it, not a generic 24h change.
2. **Attention Score ranks "worth a look", not just "moved a lot".** It blends how unusual today's volume is for the stock (RVOL), how far price has drifted from its own recent average (z-score), and whether it broke out of its recent range. A quiet stock making a real move can outrank a volatile stock doing its normal thing.

## What's real data and what's estimated

- **Real Finnhub data (when a key is set):** current price, day open/high/low, previous close, company profile, peers and recent news. The trend sparkline is built from the backend's own 30-second polling history.
- **Estimated:** Finnhub's free tier doesn't expose intraday candles or trade volume (it returns 403 on `/stock/candle`). Volume, RVOL, Attention Score and the signal tags are derived from the real price and range data, with baselines from a deterministic stand-in. If a real quote comes back unchanged between polls (market closed), a small capped random walk keeps deltas moving. All of this is in [`backend/app/scoring.py`](backend/app/scoring.py) with the reasoning inline, and the UI labels volume as an estimate.
- **Demo mode (no key):** everything, prices included, is simulated by [`backend/app/demo_market.py`](backend/app/demo_market.py). The UI shows a **Demo data** badge, demo headlines start with `[Demo]`, and `GET /health` returns `"demo_mode": true`.

This is a hackathon project, not investment advice.

## Features

- **Per-stock "since you last checked" deltas** (`snapshot_repository.py`), plus a whole-watchlist baseline saved at each login.
- **Attention Score ranking** with plain-language signals: Breakout, Volume Surge, Above-Avg Volume, Big Mover, Momentum, Steady.
- **Market pulse strip**: top attention, biggest move since your last visit, how many stocks are flagged, and when you last visited, all computed from the live watchlist payload.
- **All Stocks** (25 always-polled large caps) and **My Watchlist** (any valid ticker).
- **Stock detail dialog** with profile, peers (click to jump) and news.
- **Sort and column pickers**, drag-to-reorder rows and columns (Pointer Events, works on touch), arrow-key row reordering on desktop, and up/down buttons on phones.
- **Bullish/bearish browser notifications** when a watchlisted stock crosses the Attention Score threshold.
- **Data-status pill and banner**: a per-symbol circuit breaker falls back to `delayed`/`cached` data and the UI says so.
- **Guest login**: one click creates a clearly labelled `guest-xxxxxx` session with a starter watchlist.
- **Responsive and accessible**: a semantic table (caption, column and row headers) from 1024 px and cards below it; tabs with arrow-key navigation; a dialog with a focus trap, Escape and focus return; visible focus rings; 44 px touch targets on mobile; `prefers-reduced-motion` respected.
- Dark-first "terminal" theme (graphite, signal amber, mint and coral kept for up/down) with a light theme toggle.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["React + Vite (Vercel)"]
    UI[Dashboard / tables / detail dialog]
    API[src/api.js<br/>VITE_API_BASE_URL]
    UI --> API
  end

  subgraph Backend["FastAPI (Render)"]
    R[routes: /auth, /watchlist, /stocks]
    S[stock_service<br/>payload shaping + deltas]
    C[(market_cache<br/>in-memory + circuit breakers)]
    P[poller<br/>every 30 s]
    SC[scoring<br/>RVOL, z-score, tags]
    I[insights<br/>6 h cache]
    DB[(SQLite<br/>watchlists, snapshots, views)]
    R --> S --> C
    S --> DB
    R --> I
    P --> SC --> C
  end

  F{{Finnhub API<br/>or demo_market}}
  API -- "JWT bearer" --> R
  P --> F
  I --> F
```

| Backend module | Responsibility |
|---|---|
| `main.py` | App, CORS, lifespan-managed poller, `/health` |
| `config.py` | Settings from env (JWT secret, CORS, DB path) and the Finnhub or demo client |
| `auth.py`, `routes/auth.py` | JWT issue/verify, `POST /auth`, `POST /auth/guest` |
| `watchlist_repository.py`, `snapshot_repository.py` | SQLite CRUD for watchlists and the two "last looked" checkpoints |
| `market_cache.py`, `poller.py`, `scoring.py` | Live cache, circuit breaker, polling loop, estimated metrics |
| `insights.py`, `stock_service.py` | Profile/peers/news cache and API payload assembly |

| Frontend file | Responsibility |
|---|---|
| `api.js` | The single API base URL, fetch helper, poll intervals |
| `App.jsx` | Login (user ID or guest), API health |
| `Dashboard.jsx` | Header, market pulse, tabs, add-ticker form |
| `StockTable.jsx` | Shared table/card renderer used by `WatchlistTable` and `AllStocksTable` |
| `StockDetailModal.jsx`, `useFocusTrap.js` | Accessible detail dialog |
| `useWatchlistStore.js`, `useStockUniverse.js` | Polling with stale-response guards |

## API

All routes except `/auth`, `/auth/guest` and `/health` need `Authorization: Bearer <token>`.

| Method and path | Purpose |
|---|---|
| `POST /auth` | `{ "user_id": "trader_01" }` returns `{ access_token, user_id }`. IDs are 1-40 chars of letters, digits, `_ . -`. First login seeds a starter watchlist. |
| `POST /auth/guest` | Creates a `guest-xxxxxx` ID and returns its token (`is_guest: true`). |
| `GET /watchlist` | Watchlist sorted by Attention Score with `delta` against the login snapshot. |
| `POST /watchlist` | `{ "symbol": "AMD" }` adds a ticker. |
| `DELETE /watchlist/{symbol}` | Removes a ticker. |
| `GET /stocks` | The 25-stock browse universe with day change and `in_watchlist`. |
| `GET /stocks/{symbol}` | Detail compared with this user's last view of the symbol (and re-checkpoints it). |
| `GET /stocks/{symbol}/insights` | Profile, peers and news. |
| `GET /health` | `{ status, demo_mode, environment }` |

**About auth:** this is demo authentication. There are no passwords; a user ID is just the name of a watchlist, and anyone who types the same ID opens the same watchlist. The JWT only proves which ID this browser picked. The UI says this on the login screen.

## Running locally

**Backend** (Python 3.11+)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env               # optional: add FINNHUB_API_KEY for live data
uvicorn app.main:app --port 8000
```

Without `FINNHUB_API_KEY` the API starts in demo mode. Without `JWT_SECRET` it uses a development key and logs a warning; with `APP_ENV=production` it refuses to start instead.

**Frontend** (Node 20+)

```bash
cd frontend
npm install
cp .env.example .env               # VITE_API_BASE_URL=http://localhost:8000
npm run dev
```

Open http://localhost:5173 and press **Try it as a guest**.

### Environment variables

| Variable | Where | Default | Notes |
|---|---|---|---|
| `FINNHUB_API_KEY` | backend | unset (demo mode) | Free key from [finnhub.io](https://finnhub.io). Never commit it. |
| `JWT_SECRET` | backend | dev key with a warning | Required (32+ chars) when `APP_ENV=production`. |
| `APP_ENV` | backend | `development` | `production` turns insecure fallbacks into startup errors. |
| `CORS_ORIGINS` | backend | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated. |
| `CORS_ORIGIN_REGEX` | backend | unset | e.g. Vercel preview URLs. |
| `DB_PATH` | backend | `stockwatch.db` | SQLite file (gitignored). |
| `VITE_API_BASE_URL` | frontend (build time) | `http://localhost:8000` | Backend URL, no trailing slash. |

## Tests and checks

```bash
cd backend && ruff check . && pytest -q                 # 39 tests
cd frontend && npm run lint && npm test && npm run build  # 8 unit tests
```

Backend tests cover the Attention Score formula, signal tags, volume estimate, snapshot and "since last checked" deltas, the JWT secret policy, and the API end to end (auth, guest login, add/remove, deltas against the login snapshot and the last detail view, insights) against the demo market. Frontend unit tests cover formatting and sorting.

`npm run screenshots` (with both servers running, `APP_URL` pointing at the frontend) drives the app with Playwright at 375, 768 and 1280 px: guest login, both tabs, add and remove a ticker, an invalid ticker, the detail dialog's focus trap and Escape, logout. It fails on any console error or horizontal scroll, and writes the screenshots in `docs/screenshots/`.

CI (`.github/workflows/ci.yml`) runs ruff and pytest for the backend and lint, tests and build for the frontend.

## Deployment

- **Backend on Render:** [`render.yaml`](render.yaml) is a Blueprint for a free Python web service (`rootDir: backend`, generated `JWT_SECRET`, `APP_ENV=production`, health check on `/health`). Add `FINNHUB_API_KEY` in the dashboard for live data. The free tier sleeps when idle and its disk is ephemeral, so SQLite watchlists reset on redeploys.
- **Frontend on Vercel:** [`frontend/vercel.json`](frontend/vercel.json) sets the Vite build, SPA rewrites and security headers. Set the Vercel project's root directory to `frontend` and `VITE_API_BASE_URL` to the Render URL.

## Limitations

- Demo auth only (see above). Fine for a watchlist demo, not for anything private.
- Volume, RVOL and Attention Score are estimates on Finnhub's free tier (see "What's real data").
- The sparkline only has history since the backend process started (at most 10 points, 30 s apart).
- SQLite on a free host is not durable across redeploys.
- Browser notifications need the tab open; there is no push service.

## Credits

- Market data: [Finnhub](https://finnhub.io) via [finnhub-python](https://github.com/Finnhub-Stock-API/finnhub-python).
- Fonts: [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk), [Inter](https://rsms.me/inter/) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) via Google Fonts.
- Built with FastAPI, React, Vite, Tailwind CSS and Framer Motion.

## License

[MIT](LICENSE) © S Harshni

---

Built by S Harshni for CODE 2026. Portfolio: [s-harshni.github.io/S-Harshni](https://s-harshni.github.io/S-Harshni/)
