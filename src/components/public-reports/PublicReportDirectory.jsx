import { useState, useMemo } from 'react';
import {
    Search,
    X,
    RotateCcw,
    ChevronDown,
    CheckCircle2,
    Clock,
    AlertTriangle,
    FileText,
    Copy,
    Check,
    Eye,
    ArrowRight,
    Building2,
    Calendar,
    LayoutGrid,
    Table as TableIcon,
    Sparkles,
    Layers,
} from 'lucide-react';
import {
    Button,
    Badge,
    ProgressBar,
    TableContainer,
    Table,
    TableHeader,
    TableHead,
    TableBody,
    TableRow,
    TableCell,
    Spinner,
} from '../ui';
import {
    formatDuration,
    formatPeriodRange,
    getItemTitle,
    getStatusInfo,
    computeReportMetrics,
} from './reportUtils';

export default function PublicReportDirectory({
    reports,
    filteredReports,
    paginatedReports,
    loading,
    searchQuery,
    onSearchChange,
    typeFilter,
    onTypeChange,
    statusFilter,
    onStatusChange,
    companyFilter,
    onCompanyChange,
    companies,
    hasActiveFilters,
    onClearFilters,
    currentPage,
    totalPages,
    pageSize,
    onPageChange,
    copiedId,
    onCopyPublicLink,
    onSelectDocumentView,
    onOpenQuickPeek,
}) {
    const [layoutMode, setLayoutMode] = useState('cards'); // 'cards' | 'table'

    // Aggregate metrics across all loaded public reports
    const portfolioStats = useMemo(() => {
        let totalMinutes = 0;
        let totalDeliverables = 0;
        let completedReports = 0;
        let inProgressReports = 0;
        let pendingReports = 0;

        reports.forEach((rep) => {
            totalMinutes += Number(rep.time_spent_minutes || 0);
            const metrics = computeReportMetrics(rep);
            totalDeliverables += metrics.completedCount;

            const statusLabel = getStatusInfo(rep.status).label;
            if (statusLabel === 'Completed') completedReports += 1;
            else if (statusLabel === 'In Progress') inProgressReports += 1;
            else pendingReports += 1;
        });

        const total = reports.length || 1;
        return {
            totalReports: reports.length,
            totalMinutes,
            totalDeliverables,
            completedReports,
            inProgressReports,
            pendingReports,
            completedPct: Math.round((completedReports / total) * 100),
            inProgressPct: Math.round((inProgressReports / total) * 100),
            pendingPct: Math.round((pendingReports / total) * 100),
        };
    }, [reports]);

    const latestReport = reports[0] || null;

    return (
        <div className="space-y-4 sm:space-y-6 animate-fade-in">
            {/* ─────────────────────────────────────────────────────────── */}
            {/* BENTO HERO STRIP                                           */}
            {/* ─────────────────────────────────────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-stretch">
                {/* Left: Signature Lime Hero Island */}
                <section className="lg:col-span-7 rounded-[1.5rem] sm:rounded-[2rem] bg-[#d8f95a] p-5 sm:p-8 text-[#111317] flex flex-col justify-between shadow-[var(--card-shadow)] relative overflow-hidden">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/30 blur-2xl"
                    />
                    <div className="relative space-y-3 sm:space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#111317]/10 px-2.5 sm:px-3 py-1 text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wider text-[#111317]">
                                <Sparkles className="h-3 w-3" />
                                Public Deliverables Portal
                            </span>
                            <span className="font-mono text-[11px] sm:text-xs font-bold text-[#111317]/75">
                                {portfolioStats.totalReports} Published
                            </span>
                        </div>

                        <div>
                            <h1 className="text-[1.45rem] sm:text-4xl font-extrabold tracking-tight leading-[1.15] text-[#111317]">
                                Verified Work &amp; Delivery Reports
                            </h1>
                            <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm font-medium text-[#111317]/75 max-w-xl leading-relaxed">
                                Transparent progress briefings, completed milestones, and tracked effort prepared for stakeholders and clients.
                            </p>
                        </div>
                    </div>

                    <div className="relative mt-5 sm:mt-6 pt-4 sm:pt-5 border-t border-[#111317]/15 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div className="grid grid-cols-3 gap-3 sm:gap-7">
                            <div>
                                <p className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-[#111317]/65">
                                    Reports
                                </p>
                                <p className="text-lg sm:text-2xl font-extrabold tabular-nums text-[#111317]">
                                    {portfolioStats.totalReports}
                                </p>
                            </div>
                            <div>
                                <p className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-[#111317]/65">
                                    Delivered
                                </p>
                                <p className="text-lg sm:text-2xl font-extrabold tabular-nums text-[#111317]">
                                    {portfolioStats.totalDeliverables}
                                </p>
                            </div>
                            <div>
                                <p className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-[#111317]/65">
                                    Logged Time
                                </p>
                                <p className="text-lg sm:text-2xl font-extrabold tabular-nums text-[#111317]">
                                    {formatDuration(portfolioStats.totalMinutes)}
                                </p>
                            </div>
                        </div>

                        {latestReport && (
                            <button
                                type="button"
                                onClick={() => onSelectDocumentView(latestReport)}
                                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#111317] hover:bg-black text-white px-4 py-3 sm:py-2.5 text-xs font-bold shadow-sm transition-all active:scale-[0.98] cursor-pointer shrink-0 min-h-[44px] sm:min-h-0"
                            >
                                <span>Open Latest Report</span>
                                <ArrowRight className="h-3.5 w-3.5 text-[#d8f95a]" />
                            </button>
                        )}
                    </div>
                </section>

                {/* Right: Portfolio Health & Companies Bento Tile */}
                <section className="lg:col-span-5 island-card rounded-[1.5rem] sm:rounded-[2rem] p-4 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5">
                    <div className="space-y-3 sm:space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-xs sm:text-sm font-extrabold tracking-tight text-ink-bright">
                                    Delivery Status Mix
                                </h2>
                                <p className="text-[11px] text-muted mt-0.5">
                                    Live snapshot across public reports
                                </p>
                            </div>
                            <span className="h-8 w-8 rounded-full bg-surface-subtle border border-line flex items-center justify-center text-muted">
                                <Layers className="h-4 w-4" />
                            </span>
                        </div>

                        {/* Stacked proportion bar */}
                        <div className="space-y-2.5">
                            <div className="h-2.5 w-full rounded-full bg-surface-subtle overflow-hidden flex gap-0.5 p-0.5">
                                {portfolioStats.completedReports > 0 && (
                                    <div
                                        className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                                        style={{ width: `${portfolioStats.completedPct}%` }}
                                        title={`Completed: ${portfolioStats.completedReports}`}
                                    />
                                )}
                                {portfolioStats.inProgressReports > 0 && (
                                    <div
                                        className="h-full rounded-full bg-amber-400 transition-all duration-500"
                                        style={{ width: `${portfolioStats.inProgressPct}%` }}
                                        title={`In Progress: ${portfolioStats.inProgressReports}`}
                                    />
                                )}
                                {portfolioStats.pendingReports > 0 && (
                                    <div
                                        className="h-full rounded-full bg-slate-400 transition-all duration-500"
                                        style={{ width: `${portfolioStats.pendingPct}%` }}
                                        title={`Pending: ${portfolioStats.pendingReports}`}
                                    />
                                )}
                            </div>

                            <div className="grid grid-cols-3 gap-2 text-xs">
                                <div className="rounded-xl border border-line bg-surface/60 px-2.5 sm:px-3 py-2">
                                    <div className="flex items-center gap-1.5 text-[10px] sm:text-[10.5px] font-semibold text-muted">
                                        <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                                        Done
                                    </div>
                                    <p className="mt-0.5 text-sm font-extrabold text-ink-bright tabular-nums">
                                        {portfolioStats.completedReports}
                                    </p>
                                </div>
                                <div className="rounded-xl border border-line bg-surface/60 px-2.5 sm:px-3 py-2">
                                    <div className="flex items-center gap-1.5 text-[10px] sm:text-[10.5px] font-semibold text-muted">
                                        <span className="h-2 w-2 rounded-full bg-amber-400 shrink-0" />
                                        Active
                                    </div>
                                    <p className="mt-0.5 text-sm font-extrabold text-ink-bright tabular-nums">
                                        {portfolioStats.inProgressReports}
                                    </p>
                                </div>
                                <div className="rounded-xl border border-line bg-surface/60 px-2.5 sm:px-3 py-2">
                                    <div className="flex items-center gap-1.5 text-[10px] sm:text-[10.5px] font-semibold text-muted">
                                        <span className="h-2 w-2 rounded-full bg-slate-400 shrink-0" />
                                        Pending
                                    </div>
                                    <p className="mt-0.5 text-sm font-extrabold text-ink-bright tabular-nums">
                                        {portfolioStats.pendingReports}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Organizations Quick Filter Pills (horizontal swipe on mobile) */}
                    <div className="pt-3 sm:pt-4 border-t border-line/70">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider text-muted">
                                Workspaces &amp; Clients
                            </span>
                            {companyFilter !== 'all' && (
                                <button
                                    type="button"
                                    onClick={() => onCompanyChange('all')}
                                    className="text-[11px] font-semibold text-accent-text hover:underline cursor-pointer"
                                >
                                    Show all
                                </button>
                            )}
                        </div>
                        <div className="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                            {companies.length === 0 ? (
                                <span className="text-xs text-muted">All active workspaces</span>
                            ) : (
                                companies.slice(0, 8).map((comp) => {
                                    const active = companyFilter === comp;
                                    return (
                                        <button
                                            key={comp}
                                            type="button"
                                            onClick={() => onCompanyChange(active ? 'all' : comp)}
                                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 sm:py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer shrink-0 ${
                                                active
                                                    ? 'bg-[#111317] text-white border-[#111317] dark:bg-[#d8f95a] dark:text-[#111317] dark:border-[#d8f95a]'
                                                    : 'bg-surface-subtle/70 border-line text-ink hover:border-line-strong'
                                            }`}
                                        >
                                            <Building2 className="h-3 w-3 opacity-70 shrink-0" />
                                            <span className="truncate max-w-[140px]">{comp}</span>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </section>
            </div>

            {/* ─────────────────────────────────────────────────────────── */}
            {/* MOBILE-FIRST FILTER & LAYOUT TOOLBAR                       */}
            {/* ─────────────────────────────────────────────────────────── */}
            <div className="rounded-2xl border border-line bg-panel p-3 sm:p-3.5 shadow-2xs space-y-2.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
                {/* Search Input (16px on mobile prevents iOS Safari auto-zoom) */}
                <div className="relative w-full sm:min-w-[240px] sm:flex-1 sm:max-w-sm">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-3.5 sm:w-3.5 text-muted pointer-events-none" />
                    <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder="Search reports, companies, projects..."
                        className="w-full rounded-full border border-line bg-surface/60 pl-10 sm:pl-9 pr-9 py-2.5 sm:py-2 text-base sm:text-xs text-ink placeholder:text-muted focus:bg-panel focus:border-line-strong focus:outline-none transition-all"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => onSearchChange('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink cursor-pointer p-1.5 sm:p-0.5 rounded-full hover:bg-surface-subtle"
                            aria-label="Clear search"
                        >
                            <X className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        </button>
                    )}
                </div>

                {/* Horizontally Swipeable Filters on Mobile */}
                <div className="flex items-center justify-between gap-2 sm:flex-1 sm:justify-end">
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 flex-1 sm:flex-initial">
                        {/* Type Filter Pills */}
                        <div className="inline-flex items-center rounded-full border border-line bg-surface-subtle/60 p-0.5 text-xs shrink-0">
                            {[
                                { id: 'all', label: 'All' },
                                { id: 'daily', label: 'Daily' },
                                { id: 'weekly', label: 'Weekly' },
                                { id: 'monthly', label: 'Monthly' },
                            ].map((t) => (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => onTypeChange(t.id)}
                                    className={`px-3 py-1.5 sm:py-1 rounded-full text-xs font-semibold cursor-pointer transition-all shrink-0 ${
                                        typeFilter === t.id
                                            ? 'bg-panel text-ink-bright shadow-2xs'
                                            : 'text-muted hover:text-ink-bright'
                                    }`}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>

                        {/* Company Select (when multiple) */}
                        {companies.length > 1 && (
                            <div className="relative shrink-0">
                                <select
                                    value={companyFilter}
                                    onChange={(e) => onCompanyChange(e.target.value)}
                                    className="appearance-none rounded-full border border-line bg-surface/60 pl-3 pr-7 py-2 sm:py-1.5 text-base sm:text-xs font-medium text-ink cursor-pointer focus:outline-none focus:border-line-strong max-w-[155px] truncate"
                                    title="Filter by company or workspace"
                                >
                                    <option value="all">All Companies</option>
                                    {companies.map((c) => (
                                        <option key={c} value={c}>
                                            {c}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
                            </div>
                        )}

                        {/* Status Select */}
                        <div className="relative shrink-0">
                            <select
                                value={statusFilter}
                                onChange={(e) => onStatusChange(e.target.value)}
                                className="appearance-none rounded-full border border-line bg-surface/60 pl-3 pr-7 py-2 sm:py-1.5 text-base sm:text-xs font-medium text-ink cursor-pointer focus:outline-none focus:border-line-strong"
                                title="Filter by status"
                            >
                                <option value="all">All Status</option>
                                <option value="Completed">Completed</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Pending">Pending</option>
                            </select>
                            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
                        </div>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={onClearFilters}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-ink-bright px-2.5 py-1.5 rounded-full hover:bg-surface-subtle transition-colors cursor-pointer shrink-0"
                            >
                                <RotateCcw className="h-3 w-3" />
                                <span>Reset</span>
                            </button>
                        )}
                    </div>

                    {/* Right: Result Count + Cards/Table Switcher */}
                    <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden sm:inline text-xs text-muted font-mono">
                            {filteredReports.length} {filteredReports.length === 1 ? 'report' : 'reports'}
                        </span>
                        <div className="inline-flex items-center rounded-full border border-line bg-surface-subtle/60 p-0.5">
                            <button
                                type="button"
                                onClick={() => setLayoutMode('cards')}
                                className={`p-2 sm:p-1.5 rounded-full cursor-pointer transition-all ${
                                    layoutMode === 'cards'
                                        ? 'bg-panel text-ink-bright shadow-2xs'
                                        : 'text-muted hover:text-ink'
                                }`}
                                title="Card grid"
                                aria-label="Card grid layout"
                            >
                                <LayoutGrid className="h-3.5 w-3.5" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setLayoutMode('table')}
                                className={`p-2 sm:p-1.5 rounded-full cursor-pointer transition-all ${
                                    layoutMode === 'table'
                                        ? 'bg-panel text-ink-bright shadow-2xs'
                                        : 'text-muted hover:text-ink'
                                }`}
                                title="Compact table view"
                                aria-label="Table layout"
                            >
                                <TableIcon className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* ─────────────────────────────────────────────────────────── */}
            {/* DIRECTORY CONTENT: LOADING / EMPTY / CARDS / TABLE         */}
            {/* ─────────────────────────────────────────────────────────── */}
            {loading ? (
                <div className="island-card rounded-[1.5rem] sm:rounded-[2rem] py-16 sm:py-20 flex flex-col items-center justify-center gap-3">
                    <Spinner className="h-6 w-6 text-ink-bright" />
                    <p className="text-xs font-medium text-muted">Loading verified public reports...</p>
                </div>
            ) : paginatedReports.length === 0 ? (
                <div className="island-card rounded-[1.5rem] sm:rounded-[2rem] p-8 sm:p-12 text-center">
                    <div className="mx-auto h-12 w-12 rounded-2xl bg-surface-subtle border border-line flex items-center justify-center text-muted mb-3">
                        <FileText className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm font-bold text-ink-bright">
                        {hasActiveFilters ? 'No matching reports found' : 'No public reports available yet'}
                    </h3>
                    <p className="mt-1 text-xs text-muted max-w-md mx-auto">
                        {hasActiveFilters
                            ? 'Try adjusting your search keywords, company filter, or status selection.'
                            : 'Published client and stakeholder reports will appear here once shared.'}
                    </p>
                    {hasActiveFilters && (
                        <div className="mt-4">
                            <Button size="sm" variant="secondary" onClick={onClearFilters}>
                                Reset Filters
                            </Button>
                        </div>
                    )}
                </div>
            ) : layoutMode === 'cards' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
                    {paginatedReports.map((report) => {
                        const dateLabel = formatPeriodRange(report);
                        const company = report.company_name || report.project_name || 'General';
                        const reportTitle = report.title || `${company} Report`;
                        const reportType = (report.type || 'daily').toUpperCase();
                        const statusInfo = getStatusInfo(report.status);
                        const metrics = computeReportMetrics(report);

                        const firstItem = report.completed_work?.[0] || report.work_in_progress?.[0] || report.pending_tasks?.[0];
                        const snippet = report.work_description || getItemTitle(firstItem) || 'Verified deliverable report.';

                        return (
                            <article
                                key={report.id}
                                onClick={() => onSelectDocumentView(report)}
                                className="group rounded-[1.35rem] sm:rounded-[1.75rem] border border-line bg-panel p-4 sm:p-6 shadow-[var(--card-shadow)] hover:border-line-strong active:scale-[0.99] sm:hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-3.5 sm:gap-4 cursor-pointer"
                            >
                                <div className="space-y-3">
                                    {/* Top Metadata Row */}
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-surface-subtle border border-line text-ink">
                                                {reportType}
                                            </span>
                                            <Badge tone={statusInfo.tone}>
                                                <span className={`h-1.5 w-1.5 rounded-full mr-1.5 ${statusInfo.dotClass}`} />
                                                {statusInfo.label}
                                            </Badge>
                                        </div>

                                        <span className="text-[11px] font-mono font-semibold text-muted shrink-0">
                                            {formatDuration(report.time_spent_minutes)}
                                        </span>
                                    </div>

                                    {/* Title & Company/Date */}
                                    <div className="space-y-1">
                                        <h3 className="text-[15px] sm:text-base font-extrabold tracking-tight text-ink-bright group-hover:text-accent-text transition-colors line-clamp-2 leading-snug break-words">
                                            {reportTitle}
                                        </h3>
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted font-medium">
                                            <span className="inline-flex items-center gap-1 truncate max-w-[170px]">
                                                <Building2 className="h-3 w-3 shrink-0" />
                                                {company}
                                            </span>
                                            <span className="text-line-strong">•</span>
                                            <span className="inline-flex items-center gap-1">
                                                <Calendar className="h-3 w-3 shrink-0" />
                                                {dateLabel}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Executive Snippet */}
                                    <p className="text-xs text-muted leading-relaxed line-clamp-2 break-words">
                                        {snippet}
                                    </p>

                                    {/* Project Tags */}
                                    {metrics.projects.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5">
                                            {metrics.projects.slice(0, 3).map((proj) => (
                                                <span
                                                    key={proj.name}
                                                    className="px-2 py-0.5 rounded-md bg-surface-subtle/80 border border-line text-[10.5px] font-medium text-ink truncate max-w-[150px]"
                                                >
                                                    {proj.name}
                                                </span>
                                            ))}
                                            {metrics.projects.length > 3 && (
                                                <span className="px-2 py-0.5 rounded-md bg-surface-subtle text-[10.5px] font-mono text-muted">
                                                    +{metrics.projects.length - 3}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Bottom Progress & Touch Actions */}
                                <div className="space-y-3 pt-3 border-t border-line/60">
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between text-[11px]">
                                            <div className="flex items-center gap-2.5 flex-wrap">
                                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                                                    <CheckCircle2 className="h-3 w-3" />
                                                    {metrics.completedCount} done
                                                </span>
                                                {metrics.wipCount > 0 && (
                                                    <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                                                        <Clock className="h-3 w-3" />
                                                        {metrics.wipCount} active
                                                    </span>
                                                )}
                                                {metrics.blockerCount > 0 && (
                                                    <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                                                        <AlertTriangle className="h-3 w-3" />
                                                        {metrics.blockerCount}
                                                    </span>
                                                )}
                                            </div>
                                            <span className="font-mono font-bold text-ink-bright">
                                                {metrics.completionRate}%
                                            </span>
                                        </div>
                                        <ProgressBar
                                            value={metrics.completionRate}
                                            tone={metrics.blockerCount > 0 ? 'danger' : 'accent'}
                                        />
                                    </div>

                                    <div
                                        className="flex items-center justify-between gap-2 pt-1"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={(e) => onCopyPublicLink(report, e)}
                                                className="inline-flex items-center gap-1 px-3 py-2 sm:py-1.5 rounded-full border border-line bg-surface/70 hover:bg-surface-subtle text-[11px] font-semibold text-ink transition-colors cursor-pointer min-h-[36px] sm:min-h-0"
                                                title="Copy public link"
                                            >
                                                {copiedId === report.id ? (
                                                    <>
                                                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                                                        <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Copy className="h-3.5 w-3.5 text-muted" />
                                                        <span>Copy</span>
                                                    </>
                                                )}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => onOpenQuickPeek(report)}
                                                className="inline-flex items-center gap-1 px-3 py-2 sm:py-1.5 rounded-full border border-line bg-surface/70 hover:bg-surface-subtle text-[11px] font-semibold text-muted hover:text-ink transition-colors cursor-pointer min-h-[36px] sm:min-h-0"
                                                title="Quick summary modal"
                                            >
                                                <Eye className="h-3.5 w-3.5" />
                                                <span>Peek</span>
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => onSelectDocumentView(report)}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-full bg-[#111317] text-white dark:bg-[#d8f95a] dark:text-[#111317] text-[11px] font-bold transition-transform group-hover:translate-x-0.5 cursor-pointer min-h-[36px] sm:min-h-0"
                                        >
                                            <span>Open</span>
                                            <ArrowRight className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            ) : (
                <div className="space-y-1.5">
                    <p className="sm:hidden text-[11px] text-muted text-right px-1">
                        Swipe table horizontally →
                    </p>
                    <TableContainer>
                        <Table>
                            <TableHeader>
                                <tr>
                                    <TableHead className="min-w-[200px] sm:w-80">Report</TableHead>
                                    <TableHead className="min-w-[180px]">Deliverables</TableHead>
                                    <TableHead className="w-28">Status</TableHead>
                                    <TableHead className="w-20 text-right font-mono">Time</TableHead>
                                    <TableHead className="w-32 text-right" align="right">Actions</TableHead>
                                </tr>
                            </TableHeader>
                            <TableBody>
                                {paginatedReports.map((report) => {
                                    const dateLabel = formatPeriodRange(report);
                                    const company = report.company_name || report.project_name || 'General';
                                    const reportTitle = report.title || `${company} Report`;
                                    const reportType = (report.type || 'daily').toUpperCase();
                                    const statusInfo = getStatusInfo(report.status);
                                    const metrics = computeReportMetrics(report);
                                    const firstItem = report.completed_work?.[0] || report.work_in_progress?.[0];
                                    const snippet = getItemTitle(firstItem) || report.work_description || '—';

                                    return (
                                        <TableRow
                                            key={report.id}
                                            onClick={() => onSelectDocumentView(report)}
                                            className="group cursor-pointer hover:bg-surface-subtle/50 transition-colors"
                                        >
                                            <TableCell className="align-top py-3.5">
                                                <div className="space-y-0.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-mono font-bold uppercase bg-surface-subtle border border-line text-muted">
                                                            {reportType}
                                                        </span>
                                                        <span className="text-xs font-bold text-ink-bright group-hover:text-accent-text transition-colors line-clamp-1">
                                                            {reportTitle}
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] text-muted font-medium truncate">
                                                        {company} · {dateLabel}
                                                    </p>
                                                </div>
                                            </TableCell>

                                            <TableCell className="align-top py-3.5 max-w-sm">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        {metrics.completedCount > 0 && (
                                                            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                                                                <CheckCircle2 className="h-3 w-3" />
                                                                {metrics.completedCount} done
                                                            </span>
                                                        )}
                                                        {metrics.wipCount > 0 && (
                                                            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-amber-600 dark:text-amber-400">
                                                                <Clock className="h-3 w-3" />
                                                                {metrics.wipCount} active
                                                            </span>
                                                        )}
                                                        {metrics.blockerCount > 0 && (
                                                            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-rose-600 dark:text-rose-400">
                                                                <AlertTriangle className="h-3 w-3" />
                                                                {metrics.blockerCount} blocked
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="line-clamp-1 text-xs text-muted">{snippet}</p>
                                                </div>
                                            </TableCell>

                                            <TableCell className="align-top py-3.5 whitespace-nowrap">
                                                <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
                                            </TableCell>

                                            <TableCell className="align-top py-3.5 text-right whitespace-nowrap font-mono text-xs text-muted">
                                                {formatDuration(report.time_spent_minutes)}
                                            </TableCell>

                                            <TableCell
                                                className="align-top py-3.5 text-right whitespace-nowrap"
                                                align="right"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={(e) => onCopyPublicLink(report, e)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-line bg-panel hover:bg-surface-subtle text-[11px] font-semibold text-ink transition-colors cursor-pointer"
                                                        title="Copy public link"
                                                    >
                                                        {copiedId === report.id ? (
                                                            <Check className="h-3 w-3 text-emerald-500" />
                                                        ) : (
                                                            <Copy className="h-3 w-3 text-muted" />
                                                        )}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => onOpenQuickPeek(report)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-line bg-panel hover:bg-surface-subtle text-[11px] font-semibold text-muted hover:text-ink transition-colors cursor-pointer"
                                                        title="Quick summary modal"
                                                    >
                                                        <Eye className="h-3 w-3" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => onSelectDocumentView(report)}
                                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#111317] text-white dark:bg-[#d8f95a] dark:text-[#111317] text-[11px] font-bold cursor-pointer"
                                                    >
                                                        <span>Open</span>
                                                        <ArrowRight className="h-3 w-3" />
                                                    </button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </div>
            )}

            {/* Pagination */}
            {!loading && filteredReports.length > pageSize && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted pt-1">
                    <p className="text-center sm:text-left">
                        Showing <strong className="text-ink-bright font-semibold">{(currentPage - 1) * pageSize + 1}</strong> to{' '}
                        <strong className="text-ink-bright font-semibold">
                            {Math.min(currentPage * pageSize, filteredReports.length)}
                        </strong>{' '}
                        of <strong className="text-ink-bright font-semibold">{filteredReports.length}</strong> reports
                    </p>
                    <div className="flex items-center gap-2 w-full sm:w-auto justify-center">
                        <Button
                            size="sm"
                            variant="secondary"
                            className="flex-1 sm:flex-initial min-h-[40px] sm:min-h-0"
                            disabled={currentPage <= 1}
                            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                        >
                            Previous
                        </Button>
                        <span className="px-3 py-1 font-mono text-ink-bright text-xs font-semibold shrink-0">
                            {currentPage} / {totalPages}
                        </span>
                        <Button
                            size="sm"
                            variant="secondary"
                            className="flex-1 sm:flex-initial min-h-[40px] sm:min-h-0"
                            disabled={currentPage >= totalPages}
                            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                        >
                            Next
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
