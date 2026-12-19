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
const REQUEST_TIMEOUT_MS = 10_000;

const ApiHealthContext = createContext<ApiHealthContextValue | null>(null);

export interface ApiHealthProviderProps {
  children: ReactNode;
  pollIntervalMs?: number;
  requestTimeoutMs?: number;
}

export function ApiHealthProvider({
  children,
  pollIntervalMs = POLL_INTERVAL_MS,
  requestTimeoutMs = REQUEST_TIMEOUT_MS,
}: ApiHealthProviderProps) {
  const [status, setStatus] = useState<ApiHealthStatus>("checking");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);

  const loadHealth = useCallback(
    async (manual = false) => {
      requestIdRef.current += 1;
      const requestId = requestIdRef.current;

      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      const isStale = () => !mountedRef.current || requestId !== requestIdRef.current;

      if (manual) {
        setIsRefreshing(true);
      }

      const timeoutId =
        requestTimeoutMs > 0
          ? window.setTimeout(() => {
              controller.abort();
            }, requestTimeoutMs)
          : undefined;

      try {
        const response = await fetch("/health", {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });

        let payload: unknown;
        try {
          payload = await response.json();
        } catch {
          if (isStale()) return;
          setStatus("unreachable");
          setHealth(null);
          setError(`API returned non-JSON health response (HTTP ${response.status}).`);
          return;
        }

        const parsed = HealthResponseSchema.safeParse(payload);
        if (isStale()) return;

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
        if (isStale()) return;
        setStatus("unreachable");
        setHealth(null);
        setError("Unable to reach the Notifyeer API at /health.");
      } finally {
        if (timeoutId !== undefined) {
          window.clearTimeout(timeoutId);
        }
        if (controllerRef.current === controller) {
          controllerRef.current = null;
        }
        if (!isStale()) {
          setIsRefreshing(false);
        }
      }
    },
    [requestTimeoutMs],
  );

  const refresh = useCallback(async () => {
    await loadHealth(true);
  }, [loadHealth]);

  useEffect(() => {
    mountedRef.current = true;
    void loadHealth(false);

    if (pollIntervalMs <= 0) {
      return () => {
        mountedRef.current = false;
        controllerRef.current?.abort();
        controllerRef.current = null;
      };
    }

    const timer = window.setInterval(() => {
      void loadHealth(false);
    }, pollIntervalMs);

    return () => {
      mountedRef.current = false;
      controllerRef.current?.abort();
      controllerRef.current = null;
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
