import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, ChevronUp, ChevronDown, Check } from 'lucide-react';

const BUTTON_VARIANTS = {
    primary:
        'bg-[#111317] hover:bg-black text-white font-bold shadow-xs active:scale-[0.98] cursor-pointer dark:bg-[#d8f95a] dark:text-[#111317] dark:hover:bg-[#c9eb47]',
    secondary:
        'bg-panel hover:bg-panel-hover text-ink border border-line hover:border-line-strong active:scale-[0.98] cursor-pointer shadow-xs',
    ghost:
        'text-muted hover:text-ink-bright hover:bg-surface-subtle active:scale-[0.98] cursor-pointer',
    danger:
        'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 active:scale-[0.98] font-medium cursor-pointer',
    soft:
        'bg-[#d8f95a] hover:bg-[#c9eb47] text-[#111317] font-bold shadow-xs active:scale-[0.98] cursor-pointer',
    outline:
        'bg-transparent text-ink border border-line hover:border-line-strong font-medium cursor-pointer',
};

export function Button({ variant = 'primary', size = 'md', loading = false, children, className = '', ...props }) {
    const sizeClasses = {
        sm: 'px-3 py-1.5 text-xs rounded-full',
        md: 'px-4 py-2 text-xs rounded-full',
        lg: 'px-5 py-2.5 text-sm rounded-full',
    };

    return (
        <button
            {...props}
            disabled={props.disabled || loading}
            aria-busy={loading || undefined}
            className={`inline-flex items-center justify-center gap-1.5 font-semibold
                transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent
                disabled:cursor-not-allowed disabled:opacity-50 ${sizeClasses[size] || sizeClasses.md} ${BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary} ${className}`}
        >
            {loading && <Spinner className="h-3.5 w-3.5" />}
            {children}
        </button>
    );
}

export function Spinner({ className = 'h-4 w-4', label = 'Loading' }) {
    return (
        <span role="status" aria-live="polite" className="inline-flex">
            <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
                <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <span className="sr-only">{label}</span>
        </span>
    );
}

export function Field({ label, id, error, hint, children, className = '', ...props }) {
    const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined;

    return (
        <div className={`transition-colors ${className}`}>
            {label && (
                <label htmlFor={id} className="block text-[11px] font-semibold text-muted mb-1.5">
                    {label}
                </label>
            )}
            {children ? (
                children
            ) : (
                <input
                    {...props}
                    id={id}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={describedBy}
                    className={`w-full rounded-2xl border bg-panel px-4 py-2.5 text-sm text-ink
                        placeholder:text-muted-dim transition-all duration-150 focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-accent/30
                        ${error ? 'border-danger' : 'border-line'}`}
                />
            )}
            {hint && !error && (
                <p id={`${id}-hint`} className="mt-1 text-[11px] text-muted">
                    {hint}
                </p>
            )}
            {error && (
                <p id={`${id}-error`} className="mt-1 text-xs font-medium text-danger">
                    {error}
                </p>
            )}
        </div>
    );
}

export function Select({ label, id, error, hint, children, className = '', ...props }) {
    const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined;

    return (
        <div className={`transition-colors ${className}`}>
            {label && (
                <label htmlFor={id} className="block text-[11px] font-semibold text-muted mb-1.5">
                    {label}
                </label>
            )}
            <div className="relative">
                <select
                    {...props}
                    id={id}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={describedBy}
                    className={`w-full appearance-none rounded-2xl border bg-panel pl-4 pr-9 py-2.5 text-sm text-ink truncate
                        focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-accent/30 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${error ? 'border-danger' : 'border-line'}`}
                >
                    {children}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-muted">
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                </div>
            </div>
            {hint && !error && (
                <p id={`${id}-hint`} className="mt-1 text-[11px] text-muted">
                    {hint}
                </p>
            )}
            {error && (
                <p id={`${id}-error`} className="mt-1 text-xs font-medium text-danger">
                    {error}
                </p>
            )}
        </div>
    );
}

export function Stat({ label, value, hint, tone = 'neutral', trend = null, icon: Icon = null }) {
    const toneStyles = {
        neutral: 'text-ink-bright',
        accent: 'text-[#435e02] dark:text-[#d8f95a]',
        soft: 'text-[#557503] dark:text-[#d8f95a]',
        success: 'text-emerald-600 dark:text-emerald-400',
        danger: 'text-rose-600 dark:text-rose-400',
    };

    return (
        <div className="flex h-full flex-col justify-between rounded-2xl bg-panel p-5 shadow-[var(--card-shadow)] border border-line transition-all duration-200 hover:border-line-strong">
            <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-muted">{label}</p>
                {Icon ? <Icon className="h-4 w-4 text-muted shrink-0" /> : null}
            </div>
            <div>
                <p className={`mt-2 text-3xl font-extrabold tracking-tight tabular-nums ${toneStyles[tone] || toneStyles.neutral}`}>{value}</p>
                <div className="mt-2 flex items-center justify-between gap-2">
                    {hint && <p className="text-[11px] text-muted">{hint}</p>}
                    {trend && <span className="text-[11px] font-semibold text-muted">{trend}</span>}
                </div>
            </div>
        </div>
    );
}

export function Card({ title, subtitle, description, actions, children, className = '' }) {
    const desc = subtitle || description;
    return (
        <section className={`rounded-[1.75rem] bg-panel p-5 sm:p-6 shadow-[var(--card-shadow)] border border-line ${className}`}>
            {(title || actions) && (
                <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4 mb-4">
                    <div className="min-w-0 flex-1">
                        {title && <h2 className="text-lg font-extrabold tracking-tight text-ink-bright">{title}</h2>}
                        {desc && <p className="mt-0.5 text-xs text-muted">{desc}</p>}
                    </div>
                    {actions && <div className="flex w-full sm:w-auto flex-wrap items-center gap-2 sm:shrink-0 max-w-full">{actions}</div>}
                </div>
            )}
            {children}
        </section>
    );
}

const ALERT_TONES = {
    error: 'border-rose-200 bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    info: 'border-line bg-surface-subtle text-ink',
};

export function Alert({ tone = 'error', children, className = '' }) {
    return (
        <div
            role={tone === 'error' ? 'alert' : 'status'}
            className={`rounded-2xl border px-4 py-3 text-xs font-medium ${ALERT_TONES[tone] || ALERT_TONES.info} ${className}`}
        >
            {children}
        </div>
    );
}

const BADGE_TONES = {
    neutral: 'border border-line bg-surface-subtle text-muted',
    accent: 'border border-[#b8dd3a]/60 bg-[#d8f95a] text-[#111317] font-bold shadow-xs',
    soft: 'border border-[#d8f95a]/40 bg-[#d8f95a]/25 text-[#365314] dark:text-[#d8f95a] font-semibold',
    success: 'border border-emerald-500/30 bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
    danger: 'border border-rose-500/30 bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
    warning: 'border border-amber-500/30 bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
    purple: 'border border-violet-500/30 bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
};

export function Badge({ tone = 'neutral', children, className = '' }) {
    return (
        <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${BADGE_TONES[tone] || BADGE_TONES.neutral} ${className}`}>
            {children}
        </span>
    );
}

export function EmptyState({ title, description, icon, children }) {
    return (
        <div className="rounded-3xl border border-dashed border-line bg-panel/50 p-8 text-center">
            {icon ? <div className="mx-auto mb-2 text-xl text-muted">{icon}</div> : null}
            <p className="text-sm font-bold text-ink-bright">{title}</p>
            {description && <p className="mx-auto mt-1 max-w-sm text-xs text-muted">{description}</p>}
            {children && <div className="mt-4 flex justify-center">{children}</div>}
        </div>
    );
}

export function ProgressBar({ value = 0, max = 100, tone = 'accent', className = '' }) {
    const percentage = Math.min(100, Math.max(0, Math.round((value / max) * 100)));
    const tones = {
        accent: 'bg-[#111317] dark:bg-[#d8f95a]',
        soft: 'bg-[#d8f95a]',
        success: 'bg-success',
        danger: 'bg-danger',
    };

    return (
        <div className={`h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10 ${className}`}>
            <div
                className={`h-full rounded-full ${tones[tone] || tones.accent}`}
                style={{ width: `${percentage}%` }}
                role="progressbar"
                aria-valuenow={value}
                aria-valuemin="0"
                aria-valuemax={max}
            />
        </div>
    );
}

export function Tabs({ tabs, activeTab, onChange, className = '' }) {
    return (
        <div
            role="tablist"
            className={`inline-flex max-w-full items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-full bg-surface-subtle border border-line ${className}`}
        >
            {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                    <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => onChange(tab.id)}
                        className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 py-1.5 text-xs font-semibold rounded-full cursor-pointer transition-all ${
                            isActive ? 'bg-panel text-ink-bright shadow-sm' : 'text-muted hover:text-ink'
                        }`}
                    >
                        {tab.icon && <span className="shrink-0">{tab.icon}</span>}
                        <span>{tab.label}</span>
                        {tab.badge !== undefined && tab.badge !== null && tab.badge !== '' && (
                            <span
                                className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums ${
                                    isActive ? 'bg-[#d8f95a] text-[#111317]' : 'bg-panel/80 text-muted border border-line'
                                }`}
                            >
                                {tab.badge}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}

const MODAL_SIZES = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
};

const modalStack = [];
let scrollLockSnapshot = null;

function lockBackgroundScroll() {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;
    const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);

    scrollLockSnapshot = {
        htmlOverflow: html.style.overflow,
        htmlOverscroll: html.style.overscrollBehavior,
        bodyOverflow: body.style.overflow,
        bodyPaddingRight: body.style.paddingRight,
        bodyOverscroll: body.style.overscrollBehavior,
    };

    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';

    if (scrollbarWidth > 0) {
        const currentPadding = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
        body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
    }
}

function unlockBackgroundScroll() {
    if (typeof document === 'undefined' || !scrollLockSnapshot) return;
    const html = document.documentElement;
    const body = document.body;

    html.style.overflow = scrollLockSnapshot.htmlOverflow;
    html.style.overscrollBehavior = scrollLockSnapshot.htmlOverscroll;
    body.style.overflow = scrollLockSnapshot.bodyOverflow;
    body.style.paddingRight = scrollLockSnapshot.bodyPaddingRight;
    body.style.overscrollBehavior = scrollLockSnapshot.bodyOverscroll;
    scrollLockSnapshot = null;
}

export function Modal({ isOpen, onClose, title, size = 'md', footer = null, children }) {
    const titleId = useId();
    const dialogRef = useRef(null);
    const previousFocusRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return;

        previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;

        const token = Symbol('modal');
        if (modalStack.length === 0) {
            lockBackgroundScroll();
        }
        modalStack.push(token);

        const focusTimer = window.requestAnimationFrame(() => {
            const container = dialogRef.current;
            if (!container) return;
            const focusable = container.querySelector(
                'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            );
            (focusable || container).focus();
        });

        function handleKeyDown(event) {
            if (modalStack[modalStack.length - 1] !== token) return;
            if (event.key === 'Escape') {
                onClose?.();
                return;
            }
            if (event.key === 'Tab' && dialogRef.current) {
                const nodes = Array.from(
                    dialogRef.current.querySelectorAll(
                        'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
                    ),
                ).filter((el) => el.offsetParent !== null);
                if (!nodes.length) {
                    event.preventDefault();
                    return;
                }
                const first = nodes[0];
                const last = nodes[nodes.length - 1];
                if (event.shiftKey && (document.activeElement === first || !dialogRef.current.contains(document.activeElement))) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current.contains(document.activeElement))) {
                    event.preventDefault();
                    first.focus();
                }
            }
        }
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.cancelAnimationFrame(focusTimer);
            window.removeEventListener('keydown', handleKeyDown);
            const idx = modalStack.indexOf(token);
            if (idx !== -1) {
                modalStack.splice(idx, 1);
            }
            if (modalStack.length === 0) {
                unlockBackgroundScroll();
            }
            if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
                previousFocusRef.current.focus();
            }
        };
    }, [isOpen, onClose]);

    if (!isOpen || typeof document === 'undefined') return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[9990] flex items-center justify-center overflow-hidden overscroll-none p-3 sm:p-6"
            style={{
                paddingTop: 'max(0.75rem, env(safe-area-inset-top, 0.75rem))',
                paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0.75rem))',
            }}
        >
            <div className="fixed inset-0 bg-black/65 backdrop-blur-md touch-none overscroll-none" onClick={onClose} aria-hidden="true" />
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className={`relative z-10 flex w-full ${MODAL_SIZES[size] || MODAL_SIZES.md} max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] flex-col overflow-hidden island-card p-0 animate-fade-in shadow-2xl focus:outline-none`}
            >
                <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line/60 px-5 pt-5 pb-3.5 sm:px-6 sm:pt-6">
                    <h3 id={titleId} className="min-w-0 break-words text-base sm:text-lg font-extrabold tracking-tight text-ink-bright">{title}</h3>
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-8 w-8 shrink-0 rounded-full bg-surface-subtle border border-line flex items-center justify-center text-muted hover:text-ink hover:border-line-strong cursor-pointer transition-colors"
                        aria-label="Close dialog"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
                <div className="modal-scroll min-h-0 flex-1 px-5 py-4 sm:px-6 sm:py-5">{children}</div>
                {footer && (
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line/60 bg-panel px-5 py-3.5 sm:px-6">
                        {footer}
                    </div>
                )}
            </div>
        </div>,
        document.body,
    );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Modern Table Components
// ─────────────────────────────────────────────────────────────────────────────

export function TableContainer({ children, className = '' }) {
    return (
        <div className={`w-full overflow-hidden rounded-2xl border border-line bg-panel shadow-xs transition-colors ${className}`}>
            <div className="overflow-x-auto scrollbar-thin">{children}</div>
        </div>
    );
}

export function Table({ children, className = '' }) {
    return <table className={`w-full text-left border-collapse text-xs ${className}`}>{children}</table>;
}

export function TableHeader({ children, className = '' }) {
    return (
        <thead className={`bg-surface-subtle/70 border-b border-line text-muted uppercase text-[10.5px] font-bold tracking-wider select-none ${className}`}>
            {children}
        </thead>
    );
}

export function TableHead({ children, className = '', align = 'left', sortable = false, sorted = null, onSort }) {
    const alignClass = align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';

    return (
        <th
            scope="col"
            onClick={sortable ? onSort : undefined}
            className={`px-4 py-3.5 ${alignClass} ${sortable ? 'cursor-pointer hover:text-ink-bright transition-colors select-none' : ''} ${className}`}
        >
            <div className={`inline-flex items-center gap-1.5 ${align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'}`}>
                <span>{children}</span>
                {sortable && (
                    <span className="shrink-0 text-muted/60">
                        {sorted === 'asc' ? (
                            <ChevronUp className="h-3 w-3 text-ink-bright" />
                        ) : sorted === 'desc' ? (
                            <ChevronDown className="h-3 w-3 text-ink-bright" />
                        ) : (
                            <div className="flex flex-col -space-y-1">
                                <ChevronUp className="h-2.5 w-2.5" />
                                <ChevronDown className="h-2.5 w-2.5" />
                            </div>
                        )}
                    </span>
                )}
            </div>
        </th>
    );
}

export function TableBody({ children, className = '' }) {
    return <tbody className={`divide-y divide-line/60 ${className}`}>{children}</tbody>;
}

export function TableRow({ children, className = '', isHoverable = true, isSelected = false, onClick }) {
    const hoverClass = isHoverable ? 'hover:bg-surface-subtle/50 transition-colors' : '';
    const selectedClass = isSelected ? 'bg-surface-subtle/80' : '';
    const clickClass = onClick ? 'cursor-pointer' : '';

    return (
        <tr onClick={onClick} className={`${hoverClass} ${selectedClass} ${clickClass} ${className}`}>
            {children}
        </tr>
    );
}

export function TableCell({ children, className = '', align = 'left' }) {
    const alignClass = align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';
    return <td className={`px-4 py-3.5 text-ink align-middle font-normal ${alignClass} ${className}`}>{children}</td>;
}

export function TableEmpty({ title = 'No data available', message = 'There are no records to display.', icon: Icon = null, action = null, colSpan = 1 }) {
    return (
        <tr>
            <td colSpan={colSpan} className="py-12 px-4 text-center">
                <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                    {Icon ? (
                        <div className="h-10 w-10 rounded-2xl bg-surface-subtle border border-line flex items-center justify-center text-muted mb-3">
                            <Icon className="h-5 w-5" />
                        </div>
                    ) : null}
                    <h4 className="text-xs font-bold text-ink-bright">{title}</h4>
                    {message && <p className="mt-1 text-[11px] text-muted leading-relaxed">{message}</p>}
                    {action && <div className="mt-4">{action}</div>}
                </div>
            </td>
        </tr>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Modern Form Components
// ─────────────────────────────────────────────────────────────────────────────

export function Textarea({ label, id, error, hint, required = false, rows = 3, className = '', ...props }) {
    const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined;

    return (
        <div className={`transition-colors ${className}`}>
            {label && (
                <label htmlFor={id} className="block text-[11px] font-semibold text-muted mb-1.5">
                    {label}
                    {required && <span className="text-danger ml-0.5">*</span>}
                </label>
            )}
            <textarea
                {...props}
                id={id}
                rows={rows}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                className={`w-full rounded-2xl border bg-panel px-4 py-2.5 text-sm text-ink
                    placeholder:text-muted-dim transition-all duration-150 focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-accent/30 resize-y
                    ${error ? 'border-danger' : 'border-line'}`}
            />
            {hint && !error && (
                <p id={`${id}-hint`} className="mt-1 text-[11px] text-muted">
                    {hint}
                </p>
            )}
            {error && (
                <p id={`${id}-error`} className="mt-1 text-xs font-medium text-danger">
                    {error}
                </p>
            )}
        </div>
    );
}

export function Switch({ checked = false, onChange, label, description, disabled = false, className = '' }) {
    return (
        <label className={`flex items-start gap-3 select-none ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${className}`}>
            <div className="relative inline-flex shrink-0 mt-0.5">
                <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => !disabled && onChange?.(e.target.checked)}
                    disabled={disabled}
                    className="sr-only"
                />
                <div
                    className={`h-5 w-9 rounded-full transition-colors duration-200 border ${
                        checked ? 'bg-[#111317] dark:bg-[#d8f95a] border-transparent' : 'bg-surface-subtle border-line'
                    }`}
                >
                    <div
                        className={`h-4 w-4 rounded-full shadow-xs transition-transform duration-200 mt-0.5 ${
                            checked
                                ? 'translate-x-4 bg-white dark:bg-[#111317]'
                                : 'translate-x-0.5 bg-white dark:bg-slate-300'
                        }`}
                    />
                </div>
            </div>
            {(label || description) && (
                <div className="min-w-0 flex-1">
                    {label && <p className="text-xs font-semibold text-ink-bright">{label}</p>}
                    {description && <p className="text-[11px] text-muted leading-tight mt-0.5">{description}</p>}
                </div>
            )}
        </label>
    );
}

export function SearchField({
    value = '',
    onChange,
    onClear,
    placeholder = 'Search...',
    className = '',
    inputClassName = 'rounded-full py-1.5 text-xs',
    ...props
}) {
    return (
        <div className={`relative flex items-center ${className}`}>
            <Search className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-muted" />
            <input
                type="text"
                value={value}
                onChange={(e) => onChange?.(e.target.value)}
                placeholder={placeholder}
                className={`w-full border border-line bg-panel pl-9 pr-8 text-ink placeholder:text-muted transition-all focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-accent/20 ${inputClassName}`}
                {...props}
            />
            {value && (
                <button
                    type="button"
                    onClick={() => {
                        onChange?.('');
                        onClear?.();
                    }}
                    className="absolute right-2.5 p-0.5 rounded-full text-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
                    aria-label="Clear search"
                >
                    <X className="h-3 w-3" />
                </button>
            )}
        </div>
    );
}

export function ButtonGroup({ options = [], value, onChange, size = 'sm', className = '' }) {
    const sizeClasses = {
        sm: 'px-3 py-1 text-xs',
        md: 'px-4 py-1.5 text-xs',
    };

    return (
        <div className={`inline-flex items-center gap-0.5 rounded-full border border-line bg-surface-subtle p-0.5 shadow-2xs ${className}`}>
            {options.map((opt) => {
                const isSelected = value === opt.value;
                return (
                    <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChange?.(opt.value)}
                        className={`inline-flex items-center gap-1.5 rounded-full font-bold cursor-pointer transition-all ${
                            sizeClasses[size] || sizeClasses.sm
                        } ${
                            isSelected
                                ? 'bg-panel text-ink-bright shadow-xs'
                                : 'text-muted hover:text-ink'
                        }`}
                    >
                        {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                        <span>{opt.label}</span>
                    </button>
                );
            })}
        </div>
    );
}
