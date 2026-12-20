import { useState, useMemo, useEffect } from 'react';
import {
    ArrowLeft,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CheckCircle2,
    Clock,
    AlertTriangle,
    CircleDot,
    ListTodo,
    Share2,
    Check,
    Copy,
    Printer,
    Download,
    Mail,
    MessageSquare,
    Building2,
    Calendar,
    UserCheck,
    FolderKanban,
    FileCheck2,
    FileText,
    Table as TableIcon,
    LayoutList,
    Sparkles,
    ChevronUp,
} from 'lucide-react';
import {
    Badge,
    ProgressBar,
    TableContainer,
    Table,
    TableHeader,
    TableHead,
    TableBody,
    TableRow,
    TableCell,
} from '../ui';
import {
    formatDuration,
    formatDate,
    formatPeriodRange,
    getPeriodDayCount,
    getItemTitle,
    getItemDesc,
    getItemProject,
    getItemTime,
    getBlockerReason,
    getStatusInfo,
    computeReportMetrics,
    buildTableRows,
    buildShareTexts,
    downloadReportMarkdown,
} from './reportUtils';

function DeliverablesDonut({ metrics, compact = false }) {
    const { completedCount, wipCount, pendingCount, blockerCount, totalTasks, completionRate } = metrics;
    const size = compact ? 92 : 124;
    const strokeWidth = compact ? 10 : 13;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;

    const segments = useMemo(() => {
        if (totalTasks === 0) return [];
        const raw = [
            { key: 'completed', label: 'Completed', count: completedCount, color: '#22c55e' },
            { key: 'wip', label: 'In Progress', count: wipCount, color: '#f59e0b' },
            { key: 'pending', label: 'Pending', count: pendingCount, color: '#94a3b8' },
            { key: 'blocked', label: 'Blocked', count: blockerCount, color: '#ef4444' },
        ].filter((s) => s.count > 0);

        let offset = 0;
        return raw.map((seg) => {
            const fraction = seg.count / totalTasks;
            const dash = fraction * circumference;
            const item = {
                ...seg,
                dasharray: `${dash} ${circumference - dash}`,
                dashoffset: -offset,
            };
            offset += dash;
            return item;
        });
    }, [completedCount, wipCount, pendingCount, blockerCount, totalTasks, circumference]);

    return (
        <div className="flex items-center gap-4 sm:gap-5">
            <div className={`relative shrink-0 ${compact ? 'h-[92px] w-[92px]' : 'h-[124px] w-[124px]'}`}>
                <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90" aria-hidden="true">
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={strokeWidth}
                        className="text-surface-subtle"
                    />
                    {segments.map((seg) => (
                        <circle
                            key={seg.key}
                            cx={size / 2}
                            cy={size / 2}
                            r={radius}
                            fill="none"
                            stroke={seg.color}
                            strokeWidth={strokeWidth}
                            strokeDasharray={seg.dasharray}
                            strokeDashoffset={seg.dashoffset}
                            strokeLinecap={segments.length === 1 ? 'round' : 'butt'}
                            className="transition-all duration-500"
                        />
                    ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className={`${compact ? 'text-lg' : 'text-2xl'} font-extrabold tracking-tight text-ink-bright tabular-nums`}>
                        {completionRate}%
                    </span>
                    <span className="text-[9.5px] font-bold uppercase tracking-wider text-muted">
                        Done
                    </span>
                </div>
            </div>

            <div className="flex-1 grid grid-cols-2 lg:grid-cols-1 gap-x-4 gap-y-1.5 sm:gap-y-2 text-xs min-w-0">
                {[
                    { label: 'Completed', count: completedCount, dot: 'bg-emerald-500' },
                    { label: 'In Progress', count: wipCount, dot: 'bg-amber-400' },
                    { label: 'Pending', count: pendingCount, dot: 'bg-slate-400' },
                    { label: 'Blocked', count: blockerCount, dot: 'bg-rose-500' },
                ].map((row) => (
                    <div key={row.label} className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 sm:gap-2 text-muted font-medium truncate">
                            <span className={`h-2 w-2 rounded-full shrink-0 ${row.dot}`} />
                            <span className="truncate">{row.label}</span>
                        </span>
                        <span className="font-mono font-bold text-ink-bright tabular-nums">{row.count}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function PublicReportDocument({
    report,
    reports,
    onBackToDirectory,
    onSelectReport,
    onCopyDocLink,
    copiedDocLink,
    onCopyWhatsApp,
    onCopyEmail,
    toast,
}) {
    const [deliverablesLayout, setDeliverablesLayout] = useState('cards'); // 'cards' | 'matrix'
    const [activeProjectFilter, setActiveProjectFilter] = useState('all');
    const [notesExpanded, setNotesExpanded] = useState(false);
    const [copiedNotes, setCopiedNotes] = useState(false);

    useEffect(() => {
        setActiveProjectFilter('all');
        setNotesExpanded(false);
    }, [report?.id]);

    const metrics = useMemo(() => computeReportMetrics(report), [report]);
    const tableRows = useMemo(() => buildTableRows(report), [report]);

    const currentIndex = useMemo(() => {
        if (!report || !reports?.length) return -1;
        return reports.findIndex((r) => String(r.id) === String(report.id));
    }, [report, reports]);

    const prevReport = currentIndex > 0 ? reports[currentIndex - 1] : null;
    const nextReport = currentIndex >= 0 && currentIndex < reports.length - 1 ? reports[currentIndex + 1] : null;

    if (!report) {
        return (
            <div className="island-card rounded-[1.5rem] sm:rounded-[2rem] p-8 sm:p-12 text-center space-y-3">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-surface-subtle border border-line flex items-center justify-center text-muted">
                    <FileText className="h-5 w-5" />
                </div>
                <h2 className="text-base font-bold text-ink-bright">No report selected</h2>
                <p className="text-xs text-muted">Choose a report from the directory to view its full deliverables.</p>
                <button
                    type="button"
                    onClick={onBackToDirectory}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#111317] text-white dark:bg-[#d8f95a] dark:text-[#111317] text-xs font-bold cursor-pointer min-h-[42px]"
                >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Browse Directory</span>
                </button>
            </div>
        );
    }

    const statusInfo = getStatusInfo(report.status);
    const periodLabel = formatPeriodRange(report);
    const dayCount = getPeriodDayCount(report);
    const companyName = report.company_name || report.project_name || 'General';
    const reportTitle = report.title || `${companyName} Work Report`;
    const reportType = (report.type || 'daily').toUpperCase();

    const filterByProject = (items = []) => {
        if (activeProjectFilter === 'all') return items;
        return items.filter((item) => {
            const proj = getItemProject(item) || report.project_name || '';
            return proj.toLowerCase() === activeProjectFilter.toLowerCase();
        });
    };

    const completedItems = filterByProject(report.completed_work || []);
    const wipItems = filterByProject(report.work_in_progress || []);
    const pendingItems = filterByProject(report.pending_tasks || []);
    const blockerItems = filterByProject(report.issues_blockers || []);
    const nextSteps = report.next_steps || [];

    const filteredTableRows =
        activeProjectFilter === 'all'
            ? tableRows
            : tableRows.filter((row) => (row.project || '').toLowerCase() === activeProjectFilter.toLowerCase());

    const hasStructuredItems =
        (report.completed_work || []).length > 0 ||
        (report.work_in_progress || []).length > 0 ||
        (report.pending_tasks || []).length > 0 ||
        (report.issues_blockers || []).length > 0;

    const showNotesInitially = notesExpanded || !hasStructuredItems;

    const outlineSections = [
        report.work_description ? { id: 'section-summary', label: 'Summary', fullLabel: 'Executive Summary', count: null } : null,
        completedItems.length > 0 ? { id: 'section-completed', label: 'Done', fullLabel: 'Completed Deliverables', count: completedItems.length } : null,
        wipItems.length > 0 ? { id: 'section-wip', label: 'Active', fullLabel: 'In Progress', count: wipItems.length } : null,
        pendingItems.length > 0 ? { id: 'section-pending', label: 'Pending', fullLabel: 'Pending Tasks', count: pendingItems.length } : null,
        blockerItems.length > 0 ? { id: 'section-blockers', label: 'Blockers', fullLabel: 'Issues & Blockers', count: blockerItems.length } : null,
        nextSteps.length > 0 ? { id: 'section-next-steps', label: 'Next', fullLabel: 'Next Steps', count: nextSteps.length } : null,
        report.raw_content ? { id: 'section-notes', label: 'Notes', fullLabel: 'Detailed Notes', count: null } : null,
    ].filter(Boolean);

    const handleCopyNotes = () => {
        if (!report.raw_content) return;
        navigator.clipboard.writeText(report.raw_content);
        setCopiedNotes(true);
        toast?.success?.('Detailed notes copied to clipboard.');
        setTimeout(() => setCopiedNotes(false), 2000);
    };

    const scrollToSection = (id) => {
        const el = document.getElementById(id);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    const { publicUrl } = buildShareTexts(report);

    const handleNativeOrCopyShare = async () => {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            try {
                await navigator.share({
                    title: reportTitle,
                    text: `${companyName} · ${periodLabel}`,
                    url: publicUrl,
                });
                return;
            } catch (err) {
                if (err?.name === 'AbortError') return;
            }
        }
        onCopyDocLink();
    };

    return (
        <div className="space-y-4 sm:space-y-6 animate-fade-in">
            {/* ─────────────────────────────────────────────────────────── */}
            {/* DOCUMENT ACTION & STEPPER BAR                              */}
            {/* ─────────────────────────────────────────────────────────── */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pb-3 border-b border-line/70 print:hidden">
                <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0 w-full sm:w-auto">
                    <button
                        type="button"
                        onClick={onBackToDirectory}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink hover:text-ink-bright px-3 sm:px-3.5 py-2 rounded-full border border-line bg-panel hover:bg-panel-hover hover:border-line-strong transition-all cursor-pointer shadow-2xs shrink-0 min-h-[38px]"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span className="sm:hidden">All</span>
                        <span className="hidden sm:inline">All Reports</span>
                    </button>

                    {reports.length > 1 && (
                        <div className="flex items-center gap-1 min-w-0 flex-1 sm:flex-initial justify-end sm:justify-start">
                            <button
                                type="button"
                                disabled={!prevReport}
                                onClick={() => prevReport && onSelectReport(prevReport)}
                                className="h-9 w-9 sm:h-8 sm:w-8 rounded-full border border-line bg-panel hover:bg-panel-hover flex items-center justify-center text-ink disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors shrink-0"
                                title="Newer report"
                                aria-label="Previous report"
                            >
                                <ChevronLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                            </button>

                            <div className="relative flex items-center min-w-0 flex-1 sm:flex-initial max-w-[210px] sm:max-w-xs">
                                <select
                                    value={report.id}
                                    onChange={(e) => {
                                        const found = reports.find((r) => String(r.id) === String(e.target.value));
                                        if (found) onSelectReport(found);
                                    }}
                                    className="w-full appearance-none text-base sm:text-xs font-semibold text-ink-bright bg-panel border border-line rounded-full pl-3.5 pr-8 py-1.5 cursor-pointer focus:outline-none focus:border-line-strong truncate shadow-2xs"
                                    title="Switch published report"
                                >
                                    {reports.map((r) => (
                                        <option key={r.id} value={r.id}>
                                            {r.title || r.company_name || 'Report'} · {r.period_end || r.date}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
                            </div>

                            <button
                                type="button"
                                disabled={!nextReport}
                                onClick={() => nextReport && onSelectReport(nextReport)}
                                className="h-9 w-9 sm:h-8 sm:w-8 rounded-full border border-line bg-panel hover:bg-panel-hover flex items-center justify-center text-ink disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors shrink-0"
                                title="Older report"
                                aria-label="Next report"
                            >
                                <ChevronRight className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                            </button>
                        </div>
                    )}
                </div>

                {/* Desktop / Tablet Quick Export & Share Actions */}
                <div className="hidden sm:flex flex-wrap items-center gap-1.5">
                    <button
                        type="button"
                        onClick={onCopyDocLink}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-line bg-panel hover:bg-panel-hover text-xs font-semibold text-ink cursor-pointer transition-all shadow-2xs"
                        title="Copy shareable public URL"
                    >
                        {copiedDocLink ? (
                            <>
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                                <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                            </>
                        ) : (
                            <>
                                <Share2 className="h-3.5 w-3.5 text-muted" />
                                <span>Copy Link</span>
                            </>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => onCopyWhatsApp(report)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-line bg-panel hover:bg-panel-hover text-xs font-semibold text-ink cursor-pointer transition-all shadow-2xs"
                        title="Copy formatted brief for WhatsApp"
                    >
                        <MessageSquare className="h-3.5 w-3.5 text-emerald-500" />
                        <span>WhatsApp</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => onCopyEmail(report)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-line bg-panel hover:bg-panel-hover text-xs font-semibold text-ink cursor-pointer transition-all shadow-2xs"
                        title="Copy formatted brief for Email"
                    >
                        <Mail className="h-3.5 w-3.5 text-muted" />
                        <span>Email</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            downloadReportMarkdown(report);
                            toast?.success?.('Markdown report downloaded.');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-line bg-panel hover:bg-panel-hover text-xs font-semibold text-ink cursor-pointer transition-all shadow-2xs"
                        title="Download report as Markdown (.md)"
                    >
                        <Download className="h-3.5 w-3.5 text-muted" />
                        <span className="hidden md:inline">.MD</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#111317] text-white dark:bg-[#d8f95a] dark:text-[#111317] text-xs font-bold cursor-pointer transition-all shadow-xs"
                        title="Print or save as PDF"
                    >
                        <Printer className="h-3.5 w-3.5" />
                        <span>Print / PDF</span>
                    </button>
                </div>
            </div>

            {/* Mobile Sticky Quick-Jump Section Pill Strip */}
            {outlineSections.length > 1 && (
                <nav
                    aria-label="Mobile quick jump"
                    className="lg:hidden sticky top-14 z-20 -mx-3.5 px-3.5 py-2 bg-surface/90 backdrop-blur-md border-b border-line/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar print:hidden"
                >
                    {outlineSections.map((sec) => (
                        <button
                            key={sec.id}
                            type="button"
                            onClick={() => scrollToSection(sec.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-panel border border-line text-[11.5px] font-semibold text-ink hover:text-ink-bright active:scale-[0.97] transition-all cursor-pointer shrink-0 shadow-2xs"
                        >
                            <span>{sec.label}</span>
                            {sec.count !== null && (
                                <span className="px-1.5 py-0.2 rounded-full bg-surface-subtle font-mono text-[10px] font-bold text-ink-bright">
                                    {sec.count}
                                </span>
                            )}
                        </button>
                    ))}
                </nav>
            )}

            {/* Print-Only Formal Letterhead */}
            <div className="hidden print:flex items-center justify-between pb-4 mb-4 border-b-2 border-black">
                <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-neutral-500">WorkOS Verified Deliverable Report</p>
                    <p className="text-lg font-extrabold text-black">{companyName}</p>
                </div>
                <div className="text-right text-xs text-neutral-600 font-mono">
                    <p>{reportType} REPORT</p>
                    <p>{periodLabel}</p>
                </div>
            </div>

            {/* ─────────────────────────────────────────────────────────── */}
            {/* MAIN 2-COLUMN EDITORIAL + BENTO DOSSIER                    */}
            {/* ─────────────────────────────────────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
                {/* LEFT COLUMN: PRIMARY REPORT DOCUMENT */}
                <article className="lg:col-span-8 space-y-4 sm:space-y-6 print:col-span-12 min-w-0">
                    {/* 1. HERO DOSSIER HEADER CARD */}
                    <section className="island-card rounded-[1.5rem] sm:rounded-[2rem] p-4 sm:p-8 space-y-5 sm:space-y-6 print:shadow-none print:border-neutral-300 print:rounded-xl">
                        <div className="space-y-3 sm:space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                    <span className="px-2.5 py-1 rounded-full bg-[#d8f95a] text-[#111317] text-[10px] sm:text-[10.5px] font-extrabold uppercase tracking-wider">
                                        {reportType}
                                    </span>
                                    <Badge tone={statusInfo.tone}>
                                        <span className={`h-1.5 w-1.5 rounded-full mr-1.5 ${statusInfo.dotClass}`} />
                                        {statusInfo.label}
                                    </Badge>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-subtle border border-line text-[11px] font-semibold text-ink max-w-[180px] truncate">
                                        <Building2 className="h-3 w-3 text-muted shrink-0" />
                                        <span className="truncate">{companyName}</span>
                                    </span>
                                </div>

                                {report.share_token && (
                                    <span className="font-mono text-[10px] sm:text-[10.5px] text-muted bg-surface-subtle/70 border border-line px-2 py-0.5 rounded-full">
                                        #{String(report.share_token).slice(0, 8)}
                                    </span>
                                )}
                            </div>

                            <div>
                                <h1 className="text-[1.45rem] sm:text-3xl lg:text-[2.1rem] font-extrabold tracking-tight leading-[1.18] text-ink-bright break-words">
                                    {reportTitle}
                                </h1>

                                <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-muted">
                                    <span className="inline-flex items-center gap-1.5 font-medium">
                                        <Calendar className="h-3.5 w-3.5 text-muted shrink-0" />
                                        <span>{periodLabel}</span>
                                        {dayCount > 1 && (
                                            <span className="px-1.5 py-0.5 rounded bg-surface-subtle border border-line text-[10px] font-mono text-ink">
                                                {dayCount}d
                                            </span>
                                        )}
                                    </span>

                                    {report.owner?.name && (
                                        <span className="inline-flex items-center gap-1.5 font-medium">
                                            <UserCheck className="h-3.5 w-3.5 text-muted shrink-0" />
                                            <span>
                                                By <strong className="text-ink-bright font-semibold">{report.owner.name}</strong>
                                            </span>
                                        </span>
                                    )}

                                    {report.gm?.name && (
                                        <span className="inline-flex items-center gap-1.5 font-medium">
                                            <Sparkles className="h-3.5 w-3.5 text-accent-text shrink-0" />
                                            <span>
                                                Shared with <strong className="text-ink-bright font-semibold">{report.gm.name}</strong>
                                            </span>
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 4-Tile KPI Bento Strip */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 pt-1">
                            <div className="rounded-2xl border border-line bg-surface/60 p-3 sm:p-3.5 space-y-1">
                                <p className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-muted">
                                    Deliverables
                                </p>
                                <p className="text-base sm:text-xl font-extrabold text-ink-bright tabular-nums">
                                    {metrics.completedCount}
                                    {metrics.totalTasks > 0 && (
                                        <span className="text-xs font-semibold text-muted ml-1">
                                            / {metrics.totalTasks}
                                        </span>
                                    )}
                                </p>
                                <ProgressBar value={metrics.completionRate} tone="accent" />
                            </div>

                            <div className="rounded-2xl border border-line bg-surface/60 p-3 sm:p-3.5 space-y-1">
                                <p className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-muted">
                                    Logged Effort
                                </p>
                                <p className="text-base sm:text-xl font-extrabold text-ink-bright font-mono tabular-nums">
                                    {formatDuration(report.time_spent_minutes)}
                                </p>
                                <p className="text-[10.5px] sm:text-[11px] text-muted">Tracked time</p>
                            </div>

                            <div className="rounded-2xl border border-line bg-surface/60 p-3 sm:p-3.5 space-y-1">
                                <p className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-muted">
                                    Projects
                                </p>
                                <p className="text-base sm:text-xl font-extrabold text-ink-bright tabular-nums">
                                    {metrics.projects.length || 1}
                                </p>
                                <p className="text-[10.5px] sm:text-[11px] text-muted truncate">
                                    {metrics.projects[0]?.name || report.project_name || 'General'}
                                </p>
                            </div>

                            <div className="rounded-2xl border border-line bg-surface/60 p-3 sm:p-3.5 space-y-1">
                                <p className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-muted">
                                    Blockers
                                </p>
                                <p
                                    className={`text-base sm:text-xl font-extrabold tabular-nums ${
                                        metrics.blockerCount > 0
                                            ? 'text-rose-600 dark:text-rose-400'
                                            : 'text-emerald-600 dark:text-emerald-400'
                                    }`}
                                >
                                    {metrics.blockerCount}
                                </p>
                                <p className="text-[10.5px] sm:text-[11px] text-muted">
                                    {metrics.blockerCount > 0 ? 'Needs attention' : 'All clear'}
                                </p>
                            </div>
                        </div>

                        {/* Mobile-only inline Completion Breakdown ring */}
                        <div className="lg:hidden pt-4 border-t border-line/60 print:hidden">
                            <DeliverablesDonut metrics={metrics} compact />
                        </div>
                    </section>

                    {/* 2. EXECUTIVE SUMMARY */}
                    {report.work_description && (
                        <section
                            id="section-summary"
                            className="island-card rounded-[1.5rem] sm:rounded-[2rem] p-4 sm:p-7 space-y-2.5 sm:space-y-3 scroll-mt-28 lg:scroll-mt-20 print:shadow-none print:border-neutral-300 print:rounded-xl"
                        >
                            <h2 className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-muted">
                                Executive Summary &amp; Highlights
                            </h2>
                            <div className="relative pl-3.5 sm:pl-4 border-l-[3px] border-[#d8f95a] dark:border-[#d8f95a]">
                                <p className="text-[13.5px] sm:text-sm text-ink leading-relaxed whitespace-pre-wrap break-words">
                                    {report.work_description}
                                </p>
                            </div>
                        </section>
                    )}

                    {/* 3. PROJECTS COVERED FILTER STRIP (swipeable on mobile) */}
                    {metrics.projects.length > 0 && (
                        <section className="rounded-2xl border border-line bg-panel px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 shadow-2xs print:shadow-none">
                            <div className="flex items-center gap-2 text-xs font-bold text-ink-bright shrink-0">
                                <FolderKanban className="h-4 w-4 text-accent-text" />
                                <span>Projects Covered</span>
                            </div>
                            <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                                {metrics.projects.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => setActiveProjectFilter('all')}
                                        className={`px-3 py-1.5 sm:py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer shrink-0 print:hidden ${
                                            activeProjectFilter === 'all'
                                                ? 'bg-[#111317] text-white border-[#111317] dark:bg-[#d8f95a] dark:text-[#111317] dark:border-[#d8f95a]'
                                                : 'bg-surface-subtle/60 border-line text-muted hover:text-ink'
                                        }`}
                                    >
                                        All ({metrics.totalTasks})
                                    </button>
                                )}
                                {metrics.projects.map((proj) => {
                                    const active = activeProjectFilter.toLowerCase() === proj.name.toLowerCase();
                                    return (
                                        <button
                                            key={proj.name}
                                            type="button"
                                            onClick={() =>
                                                metrics.projects.length > 1 &&
                                                setActiveProjectFilter(active ? 'all' : proj.name)
                                            }
                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-1 rounded-full text-[11px] font-semibold border transition-all shrink-0 ${
                                                metrics.projects.length > 1 ? 'cursor-pointer' : 'cursor-default'
                                            } ${
                                                active
                                                    ? 'bg-[#111317] text-white border-[#111317] dark:bg-[#d8f95a] dark:text-[#111317] dark:border-[#d8f95a]'
                                                    : 'bg-surface-subtle/70 border-line text-ink hover:border-line-strong'
                                            }`}
                                        >
                                            <span>{proj.name}</span>
                                            {proj.tasksCount > 0 && (
                                                <span className="font-mono text-[10px] opacity-70">{proj.tasksCount}</span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* 4. DELIVERABLES WORKSPACE (CARDS OR MATRIX TABLE) */}
                    <section className="island-card rounded-[1.5rem] sm:rounded-[2rem] p-4 sm:p-8 space-y-5 sm:space-y-6 print:shadow-none print:border-neutral-300 print:rounded-xl">
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 sm:pb-4 border-b border-line/70">
                            <div className="min-w-0">
                                <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-ink-bright">
                                    Deliverables &amp; Activity Log
                                </h2>
                                <p className="text-[11px] sm:text-xs text-muted mt-0.5">
                                    {activeProjectFilter !== 'all'
                                        ? `Filtered by project: ${activeProjectFilter}`
                                        : 'Completed work, active items, and open tasks'}
                                </p>
                            </div>

                            {tableRows.length > 0 && (
                                <div className="inline-flex items-center rounded-full border border-line bg-surface-subtle/70 p-0.5 text-xs print:hidden">
                                    <button
                                        type="button"
                                        onClick={() => setDeliverablesLayout('cards')}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-1 rounded-full font-semibold cursor-pointer transition-all ${
                                            deliverablesLayout === 'cards'
                                                ? 'bg-panel text-ink-bright shadow-2xs'
                                                : 'text-muted hover:text-ink'
                                        }`}
                                    >
                                        <LayoutList className="h-3.5 w-3.5" />
                                        <span>Cards</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDeliverablesLayout('matrix')}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-1 rounded-full font-semibold cursor-pointer transition-all ${
                                            deliverablesLayout === 'matrix'
                                                ? 'bg-panel text-ink-bright shadow-2xs'
                                                : 'text-muted hover:text-ink'
                                        }`}
                                    >
                                        <TableIcon className="h-3.5 w-3.5" />
                                        <span>Matrix</span>
                                    </button>
                                </div>
                            )}
                        </div>

                        {deliverablesLayout === 'matrix' && filteredTableRows.length > 0 ? (
                            <div className="space-y-1.5">
                                <p className="sm:hidden text-[11px] text-muted text-right">
                                    Swipe table horizontally →
                                </p>
                                <TableContainer className="shadow-none">
                                    <Table>
                                        <TableHeader>
                                            <tr>
                                                <TableHead className="w-10">#</TableHead>
                                                <TableHead className="min-w-[180px]">Deliverable</TableHead>
                                                <TableHead className="min-w-[110px]">Project</TableHead>
                                                <TableHead className="w-28">Status</TableHead>
                                                <TableHead className="w-20 text-right font-mono">Time</TableHead>
                                                <TableHead className="min-w-[130px]">Notes</TableHead>
                                            </tr>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredTableRows.map((row, idx) => (
                                                <TableRow key={idx} isHoverable>
                                                    <TableCell className="font-mono text-xs text-muted">
                                                        {row.index ?? idx + 1}
                                                    </TableCell>
                                                    <TableCell className="font-semibold text-ink-bright text-xs">
                                                        {row.title}
                                                    </TableCell>
                                                    <TableCell>
                                                        <span className="px-2 py-0.5 rounded-md bg-surface-subtle border border-line text-[10.5px] font-medium text-ink">
                                                            {row.project || 'General'}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge tone={row.status_tone || getStatusInfo(row.status).tone}>
                                                            {row.status}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right font-mono text-xs text-muted">
                                                        {row.time_spent || '—'}
                                                    </TableCell>
                                                    <TableCell className="text-[11px] text-muted max-w-[180px] truncate">
                                                        {row.notes || '—'}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            </div>
                        ) : (
                            <div className="space-y-6 sm:space-y-7">
                                {/* Completed Work */}
                                <div id="section-completed" className="space-y-2.5 sm:space-y-3 scroll-mt-28 lg:scroll-mt-20">
                                    <h3 className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                                        <span>Completed Deliverables ({completedItems.length})</span>
                                    </h3>

                                    {completedItems.length === 0 ? (
                                        <p className="text-xs text-muted italic py-2">
                                            No completed deliverables recorded for this selection.
                                        </p>
                                    ) : (
                                        <div className="space-y-2.5">
                                            {completedItems.map((item, idx) => {
                                                const title = getItemTitle(item);
                                                const desc = getItemDesc(item);
                                                const project = getItemProject(item);
                                                const time = getItemTime(item);
                                                const completedAt = typeof item === 'object' ? item?.completed_at || item?.date : '';

                                                return (
                                                    <div
                                                        key={idx}
                                                        className="rounded-2xl border border-line bg-surface/50 p-3.5 sm:p-4 hover:border-line-strong transition-colors"
                                                    >
                                                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                                                            <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
                                                                <span className="mt-0.5 h-6 w-6 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                                                                    {idx + 1}
                                                                </span>
                                                                <div className="space-y-1 min-w-0 flex-1">
                                                                    <p className="text-[13.5px] sm:text-sm font-bold text-ink-bright leading-snug break-words">
                                                                        {title}
                                                                    </p>
                                                                    {desc && (
                                                                        <p className="text-xs text-muted leading-relaxed break-words">
                                                                            {desc}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            {(project || time || completedAt) && (
                                                                <div className="flex flex-wrap items-center gap-1.5 pl-8.5 sm:pl-0 shrink-0">
                                                                    {project && (
                                                                        <span className="px-2.5 py-0.5 rounded-full bg-panel border border-line text-[10.5px] font-semibold text-ink">
                                                                            {project}
                                                                        </span>
                                                                    )}
                                                                    {time && (
                                                                        <span className="px-2 py-0.5 rounded-full bg-surface-subtle font-mono text-[10.5px] font-semibold text-muted">
                                                                            {time}
                                                                        </span>
                                                                    )}
                                                                    {completedAt && (
                                                                        <span className="font-mono text-[10.5px] text-muted">
                                                                            {formatDate(completedAt, { month: 'short', day: 'numeric' })}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>

                                {/* Work In Progress */}
                                {wipItems.length > 0 && (
                                    <div id="section-wip" className="space-y-2.5 sm:space-y-3 scroll-mt-28 lg:scroll-mt-20">
                                        <h3 className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                                            <Clock className="h-4 w-4 shrink-0" />
                                            <span>In Progress ({wipItems.length})</span>
                                        </h3>

                                        <div className="space-y-2">
                                            {wipItems.map((item, idx) => {
                                                const title = getItemTitle(item);
                                                const desc = getItemDesc(item);
                                                const project = getItemProject(item);
                                                const dueAt = typeof item === 'object' ? item?.due_at : '';
                                                const priority = typeof item === 'object' ? item?.priority : '';

                                                return (
                                                    <div
                                                        key={idx}
                                                        className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3"
                                                    >
                                                        <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
                                                            <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
                                                            <div className="space-y-1 min-w-0 flex-1">
                                                                <p className="text-[13.5px] sm:text-sm font-bold text-ink-bright leading-snug break-words">
                                                                    {title}
                                                                </p>
                                                                {desc && <p className="text-xs text-muted leading-relaxed break-words">{desc}</p>}
                                                            </div>
                                                        </div>

                                                        {(project || priority || dueAt) && (
                                                            <div className="flex flex-wrap items-center gap-1.5 pl-5 sm:pl-0 shrink-0">
                                                                {project && (
                                                                    <span className="px-2.5 py-0.5 rounded-full bg-panel border border-line text-[10.5px] font-semibold text-ink">
                                                                        {project}
                                                                    </span>
                                                                )}
                                                                {priority && <Badge tone="warning">{priority}</Badge>}
                                                                {dueAt && (
                                                                    <span className="px-2 py-0.5 rounded-full bg-surface-subtle font-mono text-[10.5px] text-muted">
                                                                        Due {formatDate(dueAt, { month: 'short', day: 'numeric' })}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {/* Pending Tasks */}
                                {pendingItems.length > 0 && (
                                    <div id="section-pending" className="space-y-2.5 sm:space-y-3 scroll-mt-28 lg:scroll-mt-20">
                                        <h3 className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-muted">
                                            <CircleDot className="h-4 w-4 shrink-0" />
                                            <span>Pending / Queued ({pendingItems.length})</span>
                                        </h3>

                                        <div className="space-y-2">
                                            {pendingItems.map((item, idx) => {
                                                const title = getItemTitle(item);
                                                const desc = getItemDesc(item);
                                                const project = getItemProject(item);
                                                const priority = typeof item === 'object' ? item?.priority : '';

                                                return (
                                                    <div
                                                        key={idx}
                                                        className="rounded-2xl border border-dashed border-line-strong bg-surface/40 p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                                                    >
                                                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                                            <span className="mt-1.5 h-2 w-2 rounded-full border-2 border-muted shrink-0" />
                                                            <div className="space-y-0.5 min-w-0 flex-1">
                                                                <p className="text-[13px] sm:text-sm font-semibold text-ink-bright break-words">{title}</p>
                                                                {desc && <p className="text-xs text-muted break-words">{desc}</p>}
                                                            </div>
                                                        </div>

                                                        {(project || priority) && (
                                                            <div className="flex flex-wrap items-center gap-1.5 pl-4.5 sm:pl-0 shrink-0">
                                                                {project && (
                                                                    <span className="px-2 py-0.5 rounded-full bg-panel border border-line text-[10.5px] font-medium text-muted">
                                                                        {project}
                                                                    </span>
                                                                )}
                                                                {priority && <Badge tone="neutral">{priority}</Badge>}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {/* Blockers & Issues */}
                                {blockerItems.length > 0 && (
                                    <div id="section-blockers" className="space-y-2.5 sm:space-y-3 scroll-mt-28 lg:scroll-mt-20">
                                        <h3 className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                                            <AlertTriangle className="h-4 w-4 shrink-0" />
                                            <span>Issues &amp; Blockers ({blockerItems.length})</span>
                                        </h3>

                                        <div className="space-y-2.5">
                                            {blockerItems.map((item, idx) => {
                                                const title = getItemTitle(item);
                                                const reason = getBlockerReason(item);
                                                const project = getItemProject(item);

                                                return (
                                                    <div
                                                        key={idx}
                                                        className="rounded-2xl border border-rose-500/30 bg-rose-500/8 p-3.5 sm:p-4 space-y-1.5"
                                                    >
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <p className="text-[13.5px] sm:text-sm font-bold text-rose-700 dark:text-rose-300 break-words">
                                                                {title}
                                                            </p>
                                                            {project && (
                                                                <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-[10.5px] font-semibold text-rose-700 dark:text-rose-300">
                                                                    {project}
                                                                </span>
                                                            )}
                                                        </div>
                                                        {reason && (
                                                            <p className="text-xs text-rose-700/85 dark:text-rose-300/90 leading-relaxed break-words">
                                                                {reason}
                                                            </p>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </section>

                    {/* 5. NEXT STEPS & MILESTONES */}
                    {nextSteps.length > 0 && (
                        <section
                            id="section-next-steps"
                            className="island-card rounded-[1.5rem] sm:rounded-[2rem] p-4 sm:p-7 space-y-3.5 sm:space-y-4 scroll-mt-28 lg:scroll-mt-20 print:shadow-none print:border-neutral-300 print:rounded-xl"
                        >
                            <h2 className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-ink-bright">
                                <ListTodo className="h-4 w-4 text-accent-text shrink-0" />
                                <span>Next Steps &amp; Upcoming Milestones</span>
                            </h2>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {nextSteps.map((step, idx) => {
                                    const text =
                                        typeof step === 'string'
                                            ? step
                                            : step?.step || step?.title || JSON.stringify(step);
                                    return (
                                        <div
                                            key={idx}
                                            className="rounded-2xl border border-line bg-surface/50 p-3.5 flex items-start gap-3"
                                        >
                                            <span className="h-6 w-6 rounded-full bg-[#d8f95a] text-[#111317] font-mono text-[11px] font-extrabold flex items-center justify-center shrink-0">
                                                {idx + 1}
                                            </span>
                                            <p className="text-[13px] sm:text-sm font-medium text-ink leading-relaxed pt-0.5 break-words">
                                                {text}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* 6. DETAILED NOTES / APPENDIX */}
                    {report.raw_content && (
                        <section
                            id="section-notes"
                            className="island-card rounded-[1.5rem] sm:rounded-[2rem] p-4 sm:p-7 space-y-3 scroll-mt-28 lg:scroll-mt-20 print:shadow-none print:border-neutral-300 print:rounded-xl"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <button
                                    type="button"
                                    onClick={() => setNotesExpanded((prev) => !prev)}
                                    className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-muted hover:text-ink-bright cursor-pointer print:cursor-default text-left"
                                >
                                    <span>Detailed Notes &amp; Log</span>
                                    {hasStructuredItems && (
                                        showNotesInitially ? (
                                            <ChevronUp className="h-3.5 w-3.5 print:hidden shrink-0" />
                                        ) : (
                                            <ChevronDown className="h-3.5 w-3.5 print:hidden shrink-0" />
                                        )
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={handleCopyNotes}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-line bg-surface/60 hover:bg-surface-subtle text-[11px] font-semibold text-ink cursor-pointer print:hidden shrink-0"
                                >
                                    {copiedNotes ? (
                                        <>
                                            <Check className="h-3 w-3 text-emerald-500" />
                                            <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="h-3 w-3 text-muted" />
                                            <span>Copy</span>
                                        </>
                                    )}
                                </button>
                            </div>

                            {showNotesInitially ? (
                                <div className="rounded-2xl border border-line bg-surface/60 p-3.5 sm:p-4 font-mono text-xs text-ink whitespace-pre-wrap break-words overflow-x-auto leading-relaxed">
                                    {report.raw_content}
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setNotesExpanded(true)}
                                    className="w-full rounded-2xl border border-dashed border-line bg-surface/40 hover:bg-surface-subtle/50 px-4 py-3 text-xs font-semibold text-muted hover:text-ink transition-colors cursor-pointer text-left print:hidden"
                                >
                                    Tap to expand detailed engineering log ({report.raw_content.length} chars)
                                </button>
                            )}
                        </section>
                    )}

                    {/* DOCUMENT VERIFICATION FOOTER */}
                    <footer className="rounded-2xl border border-line bg-panel/70 px-4 sm:px-5 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted print:border-neutral-300">
                        <div className="flex items-center gap-2 min-w-0">
                            <FileCheck2 className="h-4 w-4 text-emerald-500 shrink-0" />
                            <span className="font-semibold text-ink-bright truncate">WorkOS Verified Public Report</span>
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    downloadReportMarkdown(report);
                                    toast?.success?.('Markdown report downloaded.');
                                }}
                                className="sm:hidden inline-flex items-center gap-1 text-[11px] font-semibold text-ink hover:underline cursor-pointer print:hidden"
                            >
                                <Download className="h-3 w-3" />
                                <span>Download .MD</span>
                            </button>
                            <span className="font-mono text-[11px]">
                                {formatDate(report.shared_at || report.period_end || report.date)}
                            </span>
                        </div>
                    </footer>
                </article>

                {/* RIGHT COLUMN: STICKY CONTEXT & ANALYTICS RAIL (hidden redundancy on mobile donut) */}
                <aside className="lg:col-span-4 space-y-4 sm:space-y-5 lg:sticky lg:top-24 print:hidden">
                    {/* 1. Deliverables Health Ring (desktop; mobile renders inline in hero) */}
                    <section className="hidden lg:block island-card p-6 space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-sm font-extrabold tracking-tight text-ink-bright">
                                    Completion Breakdown
                                </h2>
                                <p className="text-[11px] text-muted">
                                    {metrics.totalTasks} total tracked items
                                </p>
                            </div>
                            <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
                        </div>

                        <DeliverablesDonut metrics={metrics} />
                    </section>

                    {/* 2. Section Outline (desktop) */}
                    {outlineSections.length > 1 && (
                        <section className="hidden lg:block island-card p-5 space-y-3">
                            <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-muted">
                                On This Report
                            </h2>
                            <nav aria-label="Report sections" className="space-y-1">
                                {outlineSections.map((sec) => (
                                    <button
                                        key={sec.id}
                                        type="button"
                                        onClick={() => scrollToSection(sec.id)}
                                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-ink hover:text-ink-bright hover:bg-surface-subtle transition-colors cursor-pointer text-left"
                                    >
                                        <span>{sec.fullLabel}</span>
                                        {sec.count !== null && (
                                            <span className="px-2 py-0.5 rounded-full bg-surface-subtle border border-line font-mono text-[10px] text-muted">
                                                {sec.count}
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </nav>
                        </section>
                    )}

                    {/* 3. Dossier Metadata & Share Card */}
                    <section className="island-card rounded-[1.5rem] sm:rounded-[2rem] p-4 sm:p-5 space-y-4">
                        <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-muted">
                            Report Verification &amp; Share
                        </h2>

                        <dl className="space-y-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                                <dt className="text-muted">Organization</dt>
                                <dd className="font-semibold text-ink-bright truncate max-w-[180px]">{companyName}</dd>
                            </div>
                            {report.owner?.name && (
                                <div className="flex items-center justify-between gap-2">
                                    <dt className="text-muted">Author</dt>
                                    <dd className="font-semibold text-ink-bright truncate max-w-[180px]">{report.owner.name}</dd>
                                </div>
                            )}
                            {report.gm?.name && (
                                <div className="flex items-center justify-between gap-2">
                                    <dt className="text-muted">Reviewer / GM</dt>
                                    <dd className="font-semibold text-ink-bright truncate max-w-[180px]">{report.gm.name}</dd>
                                </div>
                            )}
                            <div className="flex items-center justify-between gap-2">
                                <dt className="text-muted">Updated</dt>
                                <dd className="font-mono text-[11px] text-ink">{formatDate(report.updated_at || report.period_end || report.date)}</dd>
                            </div>
                        </dl>

                        <div className="hidden sm:grid pt-3 border-t border-line/70 grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={onCopyDocLink}
                                className="col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-[#111317] text-white dark:bg-[#d8f95a] dark:text-[#111317] text-xs font-bold cursor-pointer transition-all hover:opacity-90"
                            >
                                {copiedDocLink ? (
                                    <>
                                        <Check className="h-3.5 w-3.5" />
                                        <span>Public Link Copied</span>
                                    </>
                                ) : (
                                    <>
                                        <Copy className="h-3.5 w-3.5" />
                                        <span>Copy Public URL</span>
                                    </>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={() => onCopyWhatsApp(report)}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full border border-line bg-surface/60 hover:bg-surface-subtle text-xs font-semibold text-ink cursor-pointer transition-colors"
                            >
                                <MessageSquare className="h-3.5 w-3.5 text-emerald-500" />
                                <span>WhatsApp</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => onCopyEmail(report)}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full border border-line bg-surface/60 hover:bg-surface-subtle text-xs font-semibold text-ink cursor-pointer transition-colors"
                            >
                                <Mail className="h-3.5 w-3.5 text-muted" />
                                <span>Email</span>
                            </button>
                        </div>
                    </section>
                </aside>
            </div>

            {/* ─────────────────────────────────────────────────────────── */}
            {/* STICKY MOBILE BOTTOM THUMB ACTION DOCK                     */}
            {/* ─────────────────────────────────────────────────────────── */}
            <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 border-t border-line/80 bg-panel/92 backdrop-blur-xl px-3 pt-2 pb-safe shadow-[0_-10px_30px_rgba(0,0,0,0.08)] print:hidden">
                <div className="grid grid-cols-4 gap-2 max-w-md mx-auto">
                    <button
                        type="button"
                        onClick={handleNativeOrCopyShare}
                        className="flex flex-col items-center justify-center gap-1 py-2 rounded-2xl bg-[#111317] text-white dark:bg-[#d8f95a] dark:text-[#111317] text-[10.5px] font-bold active:scale-[0.97] transition-transform cursor-pointer min-h-[46px]"
                    >
                        {copiedDocLink ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                        <span>{copiedDocLink ? 'Copied' : 'Share'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => onCopyWhatsApp(report)}
                        className="flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border border-line bg-surface/70 text-ink text-[10.5px] font-semibold active:scale-[0.97] transition-transform cursor-pointer min-h-[46px]"
                    >
                        <MessageSquare className="h-4 w-4 text-emerald-500" />
                        <span>WhatsApp</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => onCopyEmail(report)}
                        className="flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border border-line bg-surface/70 text-ink text-[10.5px] font-semibold active:scale-[0.97] transition-transform cursor-pointer min-h-[46px]"
                    >
                        <Mail className="h-4 w-4 text-muted" />
                        <span>Email</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border border-line bg-surface/70 text-ink text-[10.5px] font-semibold active:scale-[0.97] transition-transform cursor-pointer min-h-[46px]"
                    >
                        <Printer className="h-4 w-4 text-muted" />
                        <span>PDF</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
