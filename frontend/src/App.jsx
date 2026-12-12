import { useState, useEffect, useCallback } from "react";
import { motion, MotionConfig } from "framer-motion";
import Dashboard from "./Dashboard";
import AmbientBackground from "./AmbientBackground";
import ThemeToggle from "./ThemeToggle";
import { useTheme } from "./useTheme";
import { useApiHealth } from "./useApiHealth";
import { Logo } from "./ui";
import { apiFetch, errorMessage, CONNECTION_ERROR } from "./api";

const FEATURES = [
  {
    title: "Since you last checked",
    body: "Every row is compared with a snapshot saved the last time you looked, per stock, not a generic 24h change.",
  },
  {
    title: "Attention Score",
    body: "Ranks by unusual volume, drift from the stock's own average and range breakouts, so real moves surface first.",
  },
  {
    title: "Plain-language signals",
    body: "Breakout, Volume Surge, Big Mover, Momentum or Steady: the maths translated into tags you can scan.",
  },
];

function ApiStatus({ health }) {
  const map = {
    checking: ["bg-ink-faint", "Connecting to the API…"],
    online: ["bg-up", health.demoMode ? "API online · demo market data" : "API online · live Finnhub data"],
    offline: ["bg-down", "API unreachable. A free-tier backend can take up to a minute to wake."],
  };
  const [dot, label] = map[health.status];
  return (
    <p className="flex items-center gap-2 text-[12px] text-ink-faint" role="status" aria-live="polite">
      <span className={`h-1.5 w-1.5 rounded-full ${dot} ${health.status === "checking" ? "animate-pulse" : ""}`} />
      {label}
    </p>
  );
}

export default function App() {
  const [theme, toggleTheme] = useTheme();
  const [token, setToken] = useState(() => localStorage.getItem("stockwatch_token"));
  const [userId, setUserId] = useState(() => localStorage.getItem("stockwatch_user") || "");
  const [isGuest, setIsGuest] = useState(() => localStorage.getItem("stockwatch_guest") === "1");
  const [pending, setPending] = useState(null); // "user" | "guest" | null
  const [authError, setAuthError] = useState(null);
  const health = useApiHealth(!token);

  useEffect(() => {
    if (token) {
      localStorage.setItem("stockwatch_token", token);
      localStorage.setItem("stockwatch_user", userId);
      localStorage.setItem("stockwatch_guest", isGuest ? "1" : "0");
    } else {
      localStorage.removeItem("stockwatch_token");
      localStorage.removeItem("stockwatch_guest");
    }
  }, [token, userId, isGuest]);

  const authenticate = async (kind) => {
    setPending(kind);
    setAuthError(null);
    try {
      const res =
        kind === "guest"
          ? await apiFetch("/auth/guest", { method: "POST" })
          : await apiFetch("/auth", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ user_id: userId.trim() }),
            });
      if (!res.ok) throw new Error(await errorMessage(res, `Login failed (${res.status})`));
      const data = await res.json();
      // Older backends (before guest login) don't echo user_id back.
      setUserId(data.user_id ?? userId.trim());
      setIsGuest(Boolean(data.is_guest));
      setToken(data.access_token);
    } catch (err) {
      setAuthError(err instanceof TypeError ? CONNECTION_ERROR : err.message);
    } finally {
      setPending(null);
    }
  };

  const handleLogin = (e) => {
    e.preventDefault();
    if (userId.trim()) authenticate("user");
  };

  const handleLogout = useCallback(() => setToken(null), []);

  return (
    <MotionConfig reducedMotion="user">
      {token ? (
        <Dashboard
          token={token}
          userId={userId}
          isGuest={isGuest}
          onLogout={handleLogout}
          theme={theme}
          toggleTheme={toggleTheme}
        />
      ) : (
        <div className="min-h-screen w-full">
          <AmbientBackground />
          <header className="max-w-6xl mx-auto px-5 py-5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Logo className="h-8 w-8" />
              <span className="font-display text-[17px] font-semibold tracking-tight">StockWatch</span>
            </div>
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
          </header>

          <main className="max-w-6xl mx-auto px-5 pb-16 pt-4 md:pt-10 grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-start">
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              aria-labelledby="hero-title"
            >
              <p className="num text-[11.5px] uppercase tracking-[0.18em] text-brand-dark mb-4">
                Market watchlist · CODE 2026
              </p>
              <h1
                id="hero-title"
                className="font-display text-[34px] sm:text-[44px] leading-[1.05] font-semibold tracking-tight text-ink max-w-xl"
              >
                Know what changed <span className="text-brand">since you last looked.</span>
              </h1>
              <p className="mt-4 text-[15px] leading-relaxed text-ink-soft max-w-lg">
                StockWatch ranks your tickers by how unusual today is for each one, and compares every price with your own
                last visit, so you don&apos;t have to re-scan the list.
              </p>

              <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                {FEATURES.map((feature, i) => (
                  <li
                    key={feature.title}
                    className={`rounded-xl border border-line bg-card/80 backdrop-blur p-4 shadow-card ${
                      i === 0 ? "sm:col-span-2" : ""
                    }`}
                  >
                    <p className="font-display text-[14.5px] font-semibold text-ink">{feature.title}</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{feature.body}</p>
                  </li>
                ))}
              </ul>
            </motion.section>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: "easeOut", delay: 0.08 }}
              className="w-full max-w-md lg:justify-self-end"
            >
              <form
                onSubmit={handleLogin}
                className="rounded-2xl border border-line bg-card shadow-card p-6 sm:p-7"
                aria-labelledby="login-title"
              >
                <h2 id="login-title" className="font-display text-[18px] font-semibold text-ink">
                  Open your watchlist
                </h2>
                <p className="text-[13px] text-ink-soft mt-1 mb-6">
                  Use the same ID on any device to pick up where you left off.
                </p>

                <label className="block text-[12.5px] font-medium text-ink-soft mb-1.5" htmlFor="user_id">
                  User ID
                </label>
                <input
                  id="user_id"
                  type="text"
                  autoComplete="username"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="e.g. trader_01"
                  maxLength={40}
                  aria-describedby="user_id_help"
                  className="w-full rounded-lg bg-paper border border-line text-ink text-[15px] px-3.5 py-2.5 outline-none focus:border-brand focus:ring-2 focus:ring-brand/25 transition-shadow"
                />
                <p id="user_id_help" className="text-[12px] text-ink-faint mt-1.5 mb-4">
                  Letters, digits, <span className="num">_ . -</span>, up to 40 characters.
                </p>

                {authError && (
                  <p
                    role="alert"
                    className="text-[13px] text-down bg-down-soft border border-down/30 rounded-lg px-3 py-2 mb-4"
                  >
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={pending !== null || !userId.trim()}
                  className="w-full min-h-[44px] rounded-lg bg-brand hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-on-brand text-[14px] font-semibold transition cursor-pointer"
                >
                  {pending === "user" ? "Opening…" : "Continue"}
                </button>

                <div className="flex items-center gap-3 my-4" aria-hidden="true">
                  <span className="h-px flex-1 bg-line" />
                  <span className="text-[11px] uppercase tracking-wider text-ink-faint">or</span>
                  <span className="h-px flex-1 bg-line" />
                </div>

                <button
                  type="button"
                  onClick={() => authenticate("guest")}
                  disabled={pending !== null}
                  aria-describedby="guest_help"
                  className="w-full min-h-[44px] rounded-lg border border-line bg-card-alt hover:border-brand/50 disabled:opacity-50 disabled:cursor-not-allowed text-ink text-[14px] font-semibold transition cursor-pointer"
                >
                  {pending === "guest" ? "Creating guest session…" : "Try it as a guest"}
                </button>
                <p id="guest_help" className="text-[12px] text-ink-faint mt-2">
                  Guest mode creates a temporary <span className="num">guest-xxxxxx</span> ID with a starter watchlist.
                </p>

                <div className="mt-6 pt-4 border-t border-line space-y-2">
                  <ApiStatus health={health} />
                  <p className="text-[12px] text-ink-faint leading-relaxed">
                    Demo authentication: there are no passwords, so any ID opens that ID&apos;s watchlist. Don&apos;t store
                    anything private here.
                  </p>
                </div>
              </form>
            </motion.div>
          </main>
        </div>
      )}
    </MotionConfig>
  );
}
