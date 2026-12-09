import { Link } from 'react-router-dom';
import { FileText, LayoutGrid, Printer, Sun, Moon, ShieldCheck, ArrowUpRight } from 'lucide-react';

function WorkOSLogoMark() {
    return (
        <svg viewBox="0 0 512 512" className="h-8 w-8 shrink-0 rounded-xl shadow-xs" aria-hidden="true">
            <rect width="512" height="512" rx="128" fill="#05070e" />
            <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="60">
                <path d="M112 202 180 330" stroke="#ffffff" />
                <path d="M234 202 304 330" stroke="#ffffff" />
                <path d="m304 330 96-132" stroke="#d8f95a" />
            </g>
        </svg>
    );
}

export default function PublicReportHeader({
    viewMode,
    onSwitchDirectory,
    onSwitchDocument,
    canViewDocument,
    selectedReport,
    isDark,
    onToggleTheme,
}) {
    return (
        <header className="sticky top-0 z-30 border-b border-line/70 bg-panel/85 backdrop-blur-xl pt-safe print:hidden">
            <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
                {/* Left: Brand & Portal Context */}
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <Link
                        to="/reports/public"
                        onClick={onSwitchDirectory}
                        className="flex items-center gap-2 text-ink-bright hover:opacity-90 transition-opacity shrink-0 group"
                        title="WorkOS Public Deliverables Portal"
                    >
                        <WorkOSLogoMark />
                        <div className="flex flex-col leading-none">
                            <span className="font-extrabold text-sm tracking-tight text-ink-bright">
                                WorkOS
                            </span>
                            <span className="text-[9.5px] sm:text-[10px] font-semibold text-muted tracking-wide uppercase mt-0.5">
                                Reports
                            </span>
                        </div>
                    </Link>

                    <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 shrink-0">
                        <ShieldCheck className="h-3 w-3" />
                        Verified Live
                    </span>

                    {viewMode === 'document' && selectedReport && (
                        <div className="hidden lg:flex items-center gap-2 text-xs text-muted min-w-0 pl-1">
                            <span className="text-line-strong">/</span>
                            <span className="font-medium text-muted truncate max-w-[140px]">
                                {selectedReport.company_name || 'General'}
                            </span>
                            <span className="text-line-strong">/</span>
                            <span className="font-semibold text-ink-bright truncate max-w-[240px]">
                                {selectedReport.title || 'Work Report'}
                            </span>
                        </div>
                    )}
                </div>

                {/* Right: View Switcher & Utilities */}
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    {/* Directory / Document Pill Switcher */}
                    <div
                        role="tablist"
                        aria-label="Report view mode"
                        className="inline-flex items-center rounded-full border border-line bg-surface-subtle/85 p-0.5 sm:p-1 text-xs"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={viewMode === 'table'}
                            onClick={onSwitchDirectory}
                            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-1 rounded-full text-[11.5px] sm:text-xs font-semibold cursor-pointer transition-all min-h-[32px] ${
                                viewMode === 'table'
                                    ? 'bg-panel text-ink-bright shadow-xs'
                                    : 'text-muted hover:text-ink-bright'
                            }`}
                            title="Browse all published reports"
                        >
                            <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                            <span className="sm:hidden">List</span>
                            <span className="hidden sm:inline">Directory</span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={viewMode === 'document'}
                            disabled={!canViewDocument}
                            onClick={onSwitchDocument}
                            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-1 rounded-full text-[11.5px] sm:text-xs font-semibold cursor-pointer transition-all min-h-[32px] disabled:opacity-40 disabled:cursor-not-allowed ${
                                viewMode === 'document'
                                    ? 'bg-[#111317] text-white dark:bg-[#d8f95a] dark:text-[#111317] shadow-xs'
                                    : 'text-muted hover:text-ink-bright'
                            }`}
                            title="Read formatted report document"
                        >
                            <FileText className="h-3.5 w-3.5 shrink-0" />
                            <span className="sm:hidden">Report</span>
                            <span className="hidden sm:inline">Document</span>
                        </button>
                    </div>

                    {/* Print / PDF (desktop/tablet; on mobile it lives in bottom dock) */}
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="hidden sm:inline-flex items-center justify-center h-9 px-3 gap-1.5 rounded-full border border-line bg-panel hover:bg-panel-hover hover:border-line-strong text-xs font-semibold text-ink cursor-pointer transition-all shadow-2xs"
                        title="Print or save as PDF"
                    >
                        <Printer className="h-3.5 w-3.5 text-muted" />
                        <span className="hidden md:inline">Print</span>
                    </button>

                    {/* Theme Toggle */}
                    <button
                        type="button"
                        onClick={onToggleTheme}
                        className="inline-flex items-center justify-center h-9 w-9 rounded-full border border-line bg-panel hover:bg-panel-hover hover:border-line-strong text-muted hover:text-ink-bright cursor-pointer transition-all shadow-2xs"
                        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                        aria-label="Toggle theme"
                    >
                        {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
                    </button>

                    {/* Subtle Staff Sign In */}
                    <Link
                        to="/login"
                        className="hidden md:inline-flex items-center gap-1 h-9 px-3.5 rounded-full border border-line bg-surface-subtle/60 hover:bg-panel text-xs font-semibold text-ink hover:text-ink-bright transition-all"
                    >
                        <span>Staff</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-muted" />
                    </Link>
                </div>
            </div>
        </header>
    );
}
