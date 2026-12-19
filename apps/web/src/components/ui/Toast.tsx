import { AlertTriangle, CheckCircle2, Info, X, XOctagon } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "../../lib/cn";

export type ToastVariant = "info" | "success" | "warning" | "error";

export interface ToastInput {
  variant: ToastVariant;
  title: string;
  description?: string;
  durationMs?: number;
}

export interface ToastItem extends ToastInput {
  id: string;
}

interface ToastContextValue {
  toasts: ReadonlyArray<ToastItem>;
  toast: (input: ToastInput) => string;
  dismiss: (id: string) => void;
}

const DEFAULT_DURATION_MS = 5_000;
const MAX_VISIBLE_TOASTS = 5;

const ToastContext = createContext<ToastContextValue | null>(null);

const variantStyles: Record<
  ToastVariant,
  { container: string; icon: typeof Info; role: "status" | "alert"; live: "polite" | "assertive" }
> = {
  info: {
    container: "bg-info-surface border-info-border text-info-ink",
    icon: Info,
    role: "status",
    live: "polite",
  },
  success: {
    container: "bg-success-surface border-success-border text-success-ink",
    icon: CheckCircle2,
    role: "status",
    live: "polite",
  },
  warning: {
    container: "bg-warning-surface border-warning-border text-warning-ink",
    icon: AlertTriangle,
    role: "status",
    live: "polite",
  },
  error: {
    container: "bg-danger-surface border-danger-border text-danger-ink",
    icon: XOctagon,
    role: "alert",
    live: "assertive",
  },
};

export interface ToastProviderProps {
  children: ReactNode;
}

export function ToastProvider({ children }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());
  const counterRef = useRef(0);

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (input: ToastInput): string => {
      counterRef.current += 1;
      const id = `toast-${counterRef.current}`;
      const item: ToastItem = { ...input, id };

      setToasts((current) => {
        const next = [...current, item];
        if (next.length <= MAX_VISIBLE_TOASTS) {
          return next;
        }
        const dropped = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
        for (const removed of dropped) {
          const existingTimer = timersRef.current.get(removed.id);
          if (existingTimer !== undefined) {
            window.clearTimeout(existingTimer);
            timersRef.current.delete(removed.id);
          }
        }
        return next.slice(-MAX_VISIBLE_TOASTS);
      });

      if (input.variant !== "error") {
        const timeout = input.durationMs ?? DEFAULT_DURATION_MS;
        if (timeout > 0) {
          const timer = window.setTimeout(() => {
            dismiss(id);
          }, timeout);
          timersRef.current.set(id, timer);
        }
      }

      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const politeToasts = toasts.filter((item) => item.variant !== "error");
  const assertiveToasts = toasts.filter((item) => item.variant === "error");

  return (
    <ToastContext.Provider value={{ toasts, toast, dismiss }}>
      {children}
      <section
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
        <div aria-live="polite" aria-atomic="false" className="flex flex-col gap-2">
          {politeToasts.map((item) => (
            <ToastCard key={item.id} item={item} onDismiss={dismiss} />
          ))}
        </div>
        <div aria-live="assertive" aria-atomic="false" className="flex flex-col gap-2">
          {assertiveToasts.map((item) => (
            <ToastCard key={item.id} item={item} onDismiss={dismiss} />
          ))}
        </div>
      </section>
    </ToastContext.Provider>
  );
}

interface ToastCardProps {
  item: ToastItem;
  onDismiss: (id: string) => void;
}

function ToastCard({ item, onDismiss }: ToastCardProps) {
  const style = variantStyles[item.variant];
  const Icon = style.icon;

  return (
    <div
      role={style.role}
      aria-live={style.live}
      className={cn(
        "pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg animate-fade-in",
        style.container,
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-5">{item.title}</p>
        {item.description && (
          <p className="mt-0.5 text-xs leading-5 opacity-95">{item.description}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label={`Dismiss ${item.title}`}
        className={cn(
          "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md opacity-80 hover:opacity-100 cursor-pointer",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        )}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
