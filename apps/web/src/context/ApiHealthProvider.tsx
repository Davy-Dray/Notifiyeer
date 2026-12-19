import { type HealthResponse, HealthResponseSchema } from "@notifyeer/shared";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type ApiHealthStatus = "checking" | "healthy" | "degraded" | "unreachable";

export interface ApiHealthContextValue {
  status: ApiHealthStatus;
  health: HealthResponse | null;
  error: string | null;
  isRefreshing: boolean;
  refresh: () => Promise<void>;
}

const POLL_INTERVAL_MS = 30_000;

const ApiHealthContext = createContext<ApiHealthContextValue | null>(null);

export interface ApiHealthProviderProps {
  children: ReactNode;
  pollIntervalMs?: number;
}

export function ApiHealthProvider({
  children,
  pollIntervalMs = POLL_INTERVAL_MS,
}: ApiHealthProviderProps) {
  const [status, setStatus] = useState<ApiHealthStatus>("checking");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const mountedRef = useRef(true);

  const loadHealth = useCallback(async (manual = false) => {
    if (manual) {
      setIsRefreshing(true);
    }

    try {
      const response = await fetch("/health", {
        headers: { Accept: "application/json" },
      });

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        if (!mountedRef.current) return;
        setStatus("unreachable");
        setHealth(null);
        setError(`API returned non-JSON health response (HTTP ${response.status}).`);
        return;
      }

      const parsed = HealthResponseSchema.safeParse(payload);
      if (!mountedRef.current) return;

      if (!parsed.success) {
        setStatus("unreachable");
        setHealth(null);
        setError("API returned an unexpected health payload.");
        return;
      }

      setHealth(parsed.data);
      setError(null);
      setStatus(parsed.data.status === "ok" ? "healthy" : "degraded");
    } catch {
      if (!mountedRef.current) return;
      setStatus("unreachable");
      setHealth(null);
      setError("Unable to reach the Notifyeer API at /health.");
    } finally {
      if (mountedRef.current && manual) {
        setIsRefreshing(false);
      }
    }
  }, []);

  const refresh = useCallback(async () => {
    await loadHealth(true);
  }, [loadHealth]);

  useEffect(() => {
    mountedRef.current = true;
    void loadHealth(false);

    if (pollIntervalMs <= 0) {
      return () => {
        mountedRef.current = false;
      };
    }

    const timer = window.setInterval(() => {
      void loadHealth(false);
    }, pollIntervalMs);

    return () => {
      mountedRef.current = false;
      window.clearInterval(timer);
    };
  }, [loadHealth, pollIntervalMs]);

  return (
    <ApiHealthContext.Provider value={{ status, health, error, isRefreshing, refresh }}>
      {children}
    </ApiHealthContext.Provider>
  );
}

export function useApiHealth(): ApiHealthContextValue {
  const context = useContext(ApiHealthContext);
  if (!context) {
    throw new Error("useApiHealth must be used within an ApiHealthProvider");
  }
  return context;
}
