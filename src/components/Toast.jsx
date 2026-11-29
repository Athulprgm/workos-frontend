import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

let globalToastHandler = null;

/**
 * Imperative toast triggers that can be used outside React components.
 */
export const toast = {
    success: (message, options = {}) => globalToastHandler?.('success', message, options),
    error: (message, options = {}) => globalToastHandler?.('error', message, options),
    warning: (message, options = {}) => globalToastHandler?.('warning', message, options),
    info: (message, options = {}) => globalToastHandler?.('info', message, options),
    custom: (options = {}) => globalToastHandler?.('custom', options.message, options),
};

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) {
        return toast;
    }
    return context;
}

const TOAST_ICONS = {
    success: CheckCircle2,
    error: AlertCircle,
    warning: AlertTriangle,
    info: Info,
};

const TOAST_STYLES = {
    success: {
        border: 'border-emerald-500/30 dark:border-emerald-500/40',
        bg: 'bg-white/95 dark:bg-[#161b22]/95',
        glow: 'shadow-[0_10px_30px_-5px_rgba(16,185,129,0.25)]',
        iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
        progress: 'bg-emerald-500',
        title: 'Success',
    },
    error: {
        border: 'border-rose-500/30 dark:border-rose-500/40',
        bg: 'bg-white/95 dark:bg-[#161b22]/95',
        glow: 'shadow-[0_10px_30px_-5px_rgba(244,63,94,0.25)]',
        iconBg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
        badge: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20',
        progress: 'bg-rose-500',
        title: 'Error',
    },
    warning: {
        border: 'border-amber-500/30 dark:border-amber-500/40',
        bg: 'bg-white/95 dark:bg-[#161b22]/95',
        glow: 'shadow-[0_10px_30px_-5px_rgba(245,158,11,0.25)]',
        iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
        badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
        progress: 'bg-amber-500',
        title: 'Warning',
    },
    info: {
        border: 'border-cyan-500/30 dark:border-cyan-500/40',
        bg: 'bg-white/95 dark:bg-[#161b22]/95',
        glow: 'shadow-[0_10px_30px_-5px_rgba(6,182,212,0.25)]',
        iconBg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
        badge: 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/20',
        progress: 'bg-cyan-500',
        title: 'Notice',
    },
};

function ToastItem({ toast: item, onDismiss }) {
    const [progress, setProgress] = useState(100);
    const [isPaused, setIsPaused] = useState(false);
    const style = TOAST_STYLES[item.type] || TOAST_STYLES.info;
    const Icon = TOAST_ICONS[item.type] || Info;
    const duration = item.duration || 4500;

    useEffect(() => {
        if (duration === Infinity) return;
        const startTime = Date.now();
        let remaining = duration;
        let timer = null;

        const interval = setInterval(() => {
            if (!isPaused) {
                const elapsed = Date.now() - startTime;
                const pct = Math.max(0, 100 - (elapsed / duration) * 100);
                setProgress(pct);
                if (pct <= 0) {
                    clearInterval(interval);
                    onDismiss(item.id);
                }
            }
        }, 30);

        return () => clearInterval(interval);
    }, [item.id, duration, isPaused, onDismiss]);

    return (
        <div
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            className={`pointer-events-auto relative w-88 overflow-hidden rounded-2xl border backdrop-blur-xl transition-all duration-300 animate-slide-in-right ${style.border} ${style.bg} ${style.glow}`}
            role="status"
            aria-live="polite"
        >
            <div className="flex items-start gap-3 p-4">
                <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${style.iconBg}`}>
                    <Icon className="h-4.5 w-4.5" />
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs font-bold text-ink-bright tracking-tight">
                            {item.title || style.title}
                        </span>
                        {item.tag && (
                            <span className={`text-[10px] font-semibold px-1.5 py-0.2 rounded-full border ${style.badge}`}>
                                {item.tag}
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-muted leading-relaxed select-text font-normal">
                        {item.message}
                    </p>
                    {item.action && (
                        <div className="mt-2.5">
                            <button
                                type="button"
                                onClick={() => {
                                    item.action.onClick?.();
                                    onDismiss(item.id);
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-ink-bright hover:underline cursor-pointer"
                            >
                                {item.action.label} →
                            </button>
                        </div>
                    )}
                </div>

                <button
                    type="button"
                    onClick={() => onDismiss(item.id)}
                    className="shrink-0 p-1 rounded-lg text-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
                    aria-label="Dismiss notification"
                >
                    <X className="h-3.5 w-3.5" />
                </button>
            </div>

            {/* Progress Bar */}
            {duration !== Infinity && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-black/5 dark:bg-white/5">
                    <div
                        className={`h-full transition-all duration-75 ${style.progress}`}
                        style={{ width: `${progress}%` }}
                    />
                </div>
            )}
        </div>
    );
}

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);

    const dismiss = useCallback((id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const addToast = useCallback((type, message, options = {}) => {
        const id = options.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const newToast = {
            id,
            type,
            message,
            title: options.title,
            tag: options.tag,
            action: options.action,
            duration: options.duration ?? 4500,
        };

        setToasts((prev) => {
            // Keep at most 5 toasts visible at once
            const filtered = prev.filter((t) => t.id !== id);
            return [newToast, ...filtered].slice(0, 5);
        });

        return id;
    }, []);

    useEffect(() => {
        globalToastHandler = addToast;
        return () => {
            globalToastHandler = null;
        };
    }, [addToast]);

    const contextValue = {
        success: (msg, opts) => addToast('success', msg, opts),
        error: (msg, opts) => addToast('error', msg, opts),
        warning: (msg, opts) => addToast('warning', msg, opts),
        info: (msg, opts) => addToast('info', msg, opts),
        custom: (opts) => addToast('custom', opts?.message, opts),
        dismiss,
    };

    return (
        <ToastContext.Provider value={contextValue}>
            {children}
            {/* Toast Container */}
            <div
                className="fixed top-5 right-5 z-[9999] flex flex-col gap-2.5 pointer-events-none select-none max-sm:left-5 max-sm:right-5 max-sm:top-3"
                aria-live="polite"
            >
                {toasts.map((t) => (
                    <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
                ))}
            </div>
        </ToastContext.Provider>
    );
}
