import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, HelpCircle, ShieldAlert, X } from 'lucide-react';
import { Button } from './ui';

const ConfirmContext = createContext(null);

let globalConfirmHandler = null;

/**
 * Imperative confirm call that can be triggered from anywhere.
 * Resolves to true if user clicks confirm, false if cancelled.
 */
export function confirmAction(options) {
    if (globalConfirmHandler) {
        return globalConfirmHandler(options);
    }
    // Fallback to browser confirm if provider is somehow not mounted
    return Promise.resolve(window.confirm(options.message || options.title || 'Are you sure?'));
}

export function useConfirm() {
    const context = useContext(ConfirmContext);
    if (!context) {
        return confirmAction;
    }
    return context;
}

const TONE_CONFIG = {
    danger: {
        icon: ShieldAlert,
        iconBg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20',
        confirmVariant: 'danger',
        confirmButtonClass: 'bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-md shadow-rose-600/20',
    },
    warning: {
        icon: AlertTriangle,
        iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20',
        confirmVariant: 'soft',
        confirmButtonClass: 'bg-amber-500 hover:bg-amber-600 text-black font-bold shadow-md shadow-amber-500/20',
    },
    primary: {
        icon: HelpCircle,
        iconBg: 'bg-[#d8f95a]/20 text-[#365314] dark:text-[#d8f95a] border border-[#d8f95a]/30',
        confirmVariant: 'primary',
        confirmButtonClass: 'bg-[#111317] hover:bg-black text-white dark:bg-[#d8f95a] dark:text-[#111317] font-bold shadow-md',
    },
};

export function ConfirmProvider({ children }) {
    const [state, setState] = useState({
        isOpen: false,
        title: '',
        message: '',
        confirmText: 'Confirm',
        cancelText: 'Cancel',
        tone: 'danger',
        resolve: null,
    });

    const confirmButtonRef = useRef(null);

    const openConfirm = useCallback((options) => {
        return new Promise((resolve) => {
            setState({
                isOpen: true,
                title: options.title || 'Are you sure?',
                message: options.message || '',
                confirmText: options.confirmText || (options.tone === 'danger' ? 'Delete' : 'Confirm'),
                cancelText: options.cancelText || 'Cancel',
                tone: options.tone || 'danger',
                resolve,
            });
        });
    }, []);

    useEffect(() => {
        globalConfirmHandler = openConfirm;
        return () => {
            globalConfirmHandler = null;
        };
    }, [openConfirm]);

    // Auto-focus confirm button on open
    useEffect(() => {
        if (state.isOpen) {
            const timer = setTimeout(() => confirmButtonRef.current?.focus(), 50);
            return () => clearTimeout(timer);
        }
    }, [state.isOpen]);

    // Escape key closes modal as Cancel
    useEffect(() => {
        if (!state.isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                handleCancel();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [state.isOpen]);

    const handleConfirm = () => {
        state.resolve?.(true);
        setState((prev) => ({ ...prev, isOpen: false, resolve: null }));
    };

    const handleCancel = () => {
        state.resolve?.(false);
        setState((prev) => ({ ...prev, isOpen: false, resolve: null }));
    };

    const toneConfig = TONE_CONFIG[state.tone] || TONE_CONFIG.danger;
    const Icon = toneConfig.icon;

    return (
        <ConfirmContext.Provider value={openConfirm}>
            {children}

            {state.isOpen && (
                <div
                    className="fixed inset-0 z-[9998] flex items-center justify-center p-4 select-none"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="confirm-modal-title"
                    aria-describedby="confirm-modal-desc"
                >
                    {/* Backdrop */}
                    <div
                        className="fixed inset-0 bg-black/60 backdrop-blur-md transition-opacity animate-fade-in"
                        onClick={handleCancel}
                        aria-hidden="true"
                    />

                    {/* Dialog Container */}
                    <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-line bg-panel p-6 shadow-2xl backdrop-blur-2xl transition-all duration-200 animate-scale-in">
                        {/* Header with tone icon */}
                        <div className="flex items-start gap-3.5 mb-4">
                            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${toneConfig.iconBg}`}>
                                <Icon className="h-5 w-5" />
                            </div>

                            <div className="min-w-0 flex-1 pt-0.5">
                                <h3
                                    id="confirm-modal-title"
                                    className="text-base font-extrabold tracking-tight text-ink-bright"
                                >
                                    {state.title}
                                </h3>
                                {state.message && (
                                    <p
                                        id="confirm-modal-desc"
                                        className="mt-1.5 text-xs text-muted leading-relaxed select-text"
                                    >
                                        {state.message}
                                    </p>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={handleCancel}
                                className="shrink-0 p-1 rounded-lg text-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
                                aria-label="Cancel"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Actions */}
                        <div className="mt-6 flex items-center justify-end gap-2.5 pt-4 border-t border-line/60">
                            <Button
                                variant="secondary"
                                size="md"
                                onClick={handleCancel}
                            >
                                {state.cancelText}
                            </Button>
                            <button
                                ref={confirmButtonRef}
                                type="button"
                                onClick={handleConfirm}
                                className={`inline-flex items-center justify-center px-5 py-2 text-xs rounded-full font-bold cursor-pointer transition-all active:scale-[0.98] ${toneConfig.confirmButtonClass}`}
                            >
                                {state.confirmText}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </ConfirmContext.Provider>
    );
}

