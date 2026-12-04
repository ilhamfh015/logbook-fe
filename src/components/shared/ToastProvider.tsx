"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";

export type ToastTone = "success" | "error" | "info";

type ToastItem = {
  id: number;
  tone: ToastTone;
  message: string;
};

type ToastApi = {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
};

type ToastContextValue = ToastApi & {
  dismiss: (id: number) => void;
};

const fallbackToast: ToastContextValue = {
  success: () => undefined,
  error: () => undefined,
  info: () => undefined,
  dismiss: () => undefined,
};

const ToastContext = createContext<ToastContextValue>(fallbackToast);

const SUCCESS_DURATION = 5000;
const ERROR_DURATION = 8000;

const toneStyles: Record<
  ToastTone,
  { container: string; icon: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    container: "border-emerald-200 bg-emerald-50 text-emerald-900",
    icon: "text-emerald-600",
    Icon: CheckCircle2,
  },
  error: {
    container: "border-red-200 bg-red-50 text-red-900",
    icon: "text-red-600",
    Icon: XCircle,
  },
  info: {
    container: "border-blue-200 bg-blue-50 text-blue-900",
    icon: "text-brand",
    Icon: Info,
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback((tone: ToastTone, message: string) => {
    const text = message.trim();
    if (!text) return;

    const id = nextId.current;
    nextId.current += 1;
    // Batasi tumpukan agar layar tetap rapi saat beberapa operasi berjalan.
    setToasts((current) => [...current.slice(-3), { id, tone, message: text }]);
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      success: (message) => push("success", message),
      error: (message) => push("error", message),
      info: (message) => push("info", message),
      dismiss,
    }),
    [dismiss, push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-label="Notifikasi"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-full sm:max-w-sm"
      >
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: number) => void;
}) {
  const { container, icon, Icon } = toneStyles[toast.tone];

  useEffect(() => {
    const timer = window.setTimeout(
      () => onDismiss(toast.id),
      toast.tone === "error" ? ERROR_DURATION : SUCCESS_DURATION,
    );
    return () => window.clearTimeout(timer);
  }, [onDismiss, toast.id, toast.tone]);

  return (
    <div
      role={toast.tone === "error" ? "alert" : "status"}
      aria-live={toast.tone === "error" ? "assertive" : "polite"}
      aria-atomic="true"
      className={`toast-enter pointer-events-auto flex w-full items-start gap-3 rounded-xl border px-4 py-3 shadow-lg shadow-slate-900/10 ${container}`}
    >
      <Icon size={18} aria-hidden="true" className={`mt-0.5 shrink-0 ${icon}`} />
      <p className="flex-1 text-sm font-medium leading-5">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Tutup notifikasi"
        className="-mr-1 rounded-md p-1 text-current opacity-70 transition hover:bg-black/5 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
      >
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

export function useToast(): ToastApi {
  const { success, error, info } = useContext(ToastContext);
  return { success, error, info };
}
