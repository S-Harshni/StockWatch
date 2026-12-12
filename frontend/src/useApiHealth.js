import { useEffect, useState } from "react";
import { apiFetch } from "./api";

// GET /health: whether the API is reachable and whether it is serving
// simulated (demo) data. Retries while offline, since a free-tier host
// may need a minute to wake up.
export function useApiHealth(enabled = true) {
  const [health, setHealth] = useState({ status: "checking", demoMode: false });

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    let timer;

    const check = async () => {
      try {
        const res = await apiFetch("/health");
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        if (!cancelled) setHealth({ status: "online", demoMode: Boolean(data.demo_mode) });
      } catch {
        if (cancelled) return;
        setHealth((prev) => ({ ...prev, status: "offline" }));
        timer = setTimeout(check, 10_000);
      }
    };

    check();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [enabled]);

  return health;
}
