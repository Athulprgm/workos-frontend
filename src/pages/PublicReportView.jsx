import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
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
    ExternalLink,
    Share2,
    Printer,
    Sun,
    Moon,
    Eye,
    ArrowLeft,
    Building2,
    Calendar,
    Table as TableIcon,
    LayoutList,
    FileCheck2,
} from 'lucide-react';
import {
    Button,
    Badge,
    TableContainer,
    Table,
    TableHeader,
    TableHead,
    TableBody,
    TableRow,
    TableCell,
    TableEmpty,
    Spinner,
} from '../components/ui';
import { api } from '../lib/api';
import { useTheme } from '../lib/theme';
import { useToast } from '../components/Toast';
import ReportDetailModal from '../components/ReportDetailModal';

// Format duration minutes
function formatDuration(minutes = 0) {
    if (!minutes || minutes <= 0) return '—';
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
    if (hrs > 0) return `${hrs}h`;
    return `${mins}m`;
}

function formatDate(dateStr) {
    if (!dateStr) return '—';
    try {
        const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
        return d.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
    } catch {
        return dateStr;
    }
}

function getItemTitle(item) {
    if (!item) return '';
    if (typeof item === 'string') return item;
    return item.title || item.name || item.task || item.description || '';
}

function getItemDesc(item) {
    if (!item || typeof item === 'string') return '';
    return item.description || item.notes || '';
}

function getItemProject(item) {
    if (!item || typeof item === 'string') return '';
    return item.project || item.project_name || '';
}

function getItemTime(item) {
    if (!item || typeof item === 'string') return '';
    return item.time_spent || item.time || '';
}

function getBlockerReason(item) {
    if (!item || typeof item === 'string') return '';
    return item.reason || item.notes || item.description || '';
}

export default function PublicReportView() {
    const { token } = useParams();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const toast = useToast();
    const { isDark, toggleTheme } = useTheme();

    const workspaceIdParam = searchParams.get('workspace_id');

    // Data states
    const [reports, setReports] = useState([]);
    const [selectedReport, setSelectedReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // View mode: 'table' or 'document'
    const [viewMode, setViewMode] = useState(token ? 'document' : 'table');

    // Filters and Search (matching /reports)
    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    // Detail modal in table view
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [activeDetailReport, setActiveDetailReport] = useState(null);
    const [copiedId, setCopiedId] = useState(null);
    const [copiedDocLink, setCopiedDocLink] = useState(false);

    // Load public reports list and initial report
    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);

        try {
            const res = await api.workReports.publicList({
                workspace_id: workspaceIdParam || undefined,
                per_page: 100,
            });

            const items = res.data || [];
            setReports(items);

            if (token) {
                const found = items.find((r) => String(r.share_token) === token || String(r.id) === token);
                if (found) {
                    setSelectedReport(found);
                } else {
                    try {
                        const singleRes = await api.workReports.publicView(token);
                        setSelectedReport(singleRes.data);
                    } catch (singleErr) {
                        setError(singleErr.message || 'Report not found or link has expired.');
                    }
                }
            } else if (items.length > 0) {
                setSelectedReport(items[0]);
            }
        } catch (err) {
            console.error('Failed to load public reports:', err);
            if (token) {
                try {
                    const singleRes = await api.workReports.publicView(token);
                    setSelectedReport(singleRes.data);
                    setReports([singleRes.data]);
                } catch (singleErr) {
                    setError(singleErr.message || 'Unable to load report.');
                }
            } else {
                setError(err.message || 'Failed to load public reports.');
            }
        } finally {
            setLoading(false);
        }
    }, [token, workspaceIdParam]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    // Switch view mode when token changes
    useEffect(() => {
        if (token) {
            setViewMode('document');
        }
    }, [token]);

    // Reset pagination to page 1 on filter changes
    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, typeFilter, statusFilter]);

    // Filtered reports
    const filteredReports = useMemo(() => {
        return reports.filter((item) => {
            if (searchQuery.trim()) {
                const query = searchQuery.toLowerCase().trim();
                const title = (item.title || '').toLowerCase();
                const company = (item.company_name || '').toLowerCase();
                const projectName = (item.project_name || item.projects_worked?.[0]?.name || '').toLowerCase();
                const workDesc = (
                    item.work_description ||
                    getItemTitle(item.completed_work?.[0]) ||
                    item.raw_content ||
                    ''
                ).toLowerCase();

                const matchesQuery =
                    title.includes(query) ||
                    company.includes(query) ||
                    projectName.includes(query) ||
                    workDesc.includes(query);

                if (!matchesQuery) return false;
            }

            if (typeFilter !== 'all') {
                const itemType = (item.type || 'daily').toLowerCase();
                if (itemType !== typeFilter.toLowerCase()) return false;
            }

            if (statusFilter !== 'all') {
                const itemStatus = item.status || 'Completed';
                if (itemStatus.toLowerCase() !== statusFilter.toLowerCase()) {
                    return false;
                }
            }

            return true;
        });
    }, [reports, searchQuery, typeFilter, statusFilter]);

    // Pagination slice
    const totalPages = Math.ceil(filteredReports.length / pageSize) || 1;
    const paginatedReports = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredReports.slice(start, start + pageSize);
    }, [filteredReports, currentPage, pageSize]);

    // Actions
    const handleOpenDetail = (report) => {
        setActiveDetailReport(report);
        setShowDetailModal(true);
    };

    const handleSelectDocumentView = (report) => {
        setSelectedReport(report);
        setViewMode('document');
        const targetToken = report.share_token || report.id;
        navigate(`/reports/public/${targetToken}`, { replace: false });
    };

    const handleBackToTable = () => {
        setViewMode('table');
        if (token) {
            navigate('/reports/public', { replace: false });
        }
    };

    const handleCopyPublicLink = (report, e) => {
        if (e) e.stopPropagation();
        const url = report.share_token
            ? `${window.location.origin}/reports/public/${report.share_token}`
            : `${window.location.origin}/reports/public/${report.id}`;
        navigator.clipboard.writeText(url);
        setCopiedId(report.id);
        toast?.success?.('Public link copied to clipboard.');
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleCopyDocLink = () => {
        const url = window.location.href;
        navigator.clipboard.writeText(url);
        setCopiedDocLink(true);
        toast?.success?.('Report link copied to clipboard.');
        setTimeout(() => setCopiedDocLink(false), 2000);
    };

    const handleCopyWhatsApp = (rep) => {
        const target = rep || selectedReport;
        if (!target) return;
        const reportTitle = target.title || 'Work Report';
        const companyName = target.company_name || 'General';
        const dateRange =
            target.period_start && target.period_end && target.period_start !== target.period_end
                ? `${target.period_start} → ${target.period_end}`
                : target.date || target.period_start || '—';
        const publicUrl = target.share_token
            ? `${window.location.origin}/reports/public/${target.share_token}`
            : `${window.location.origin}/reports/public/${target.id}`;

        const text = `📊 *Work Report: ${reportTitle}*\n🏢 *Company:* ${companyName}\n📅 *Period:* ${dateRange}\n⚡ *Status:* ${target.status || 'Completed'}\n\n*Public Link:*\n${publicUrl}`;
        navigator.clipboard.writeText(text);
        toast?.success?.('Report summary copied for WhatsApp.');
    };

    const handleCopyEmail = (rep) => {
        const target = rep || selectedReport;
        if (!target) return;
        const reportTitle = target.title || 'Work Report';
        const companyName = target.company_name || 'General';
        const dateRange =
            target.period_start && target.period_end && target.period_start !== target.period_end
                ? `${target.period_start} → ${target.period_end}`
                : target.date || target.period_start || '—';
        const publicUrl = target.share_token
            ? `${window.location.origin}/reports/public/${target.share_token}`
            : `${window.location.origin}/reports/public/${target.id}`;

        const text = `Subject: Work Report - ${reportTitle} (${dateRange})\n\nReport: ${reportTitle}\nCompany: ${companyName}\nDate: ${dateRange}\nStatus: ${target.status || 'Completed'}\n\nPublic Report Link:\n${publicUrl}`;
        navigator.clipboard.writeText(text);
        toast?.success?.('Report details copied for Email.');
    };

    const handleClearFilters = () => {
        setSearchQuery('');
        setTypeFilter('all');
        setStatusFilter('all');
    };

    const hasActiveFilters = Boolean(searchQuery.trim() || typeFilter !== 'all' || statusFilter !== 'all');

    const getStatusTone = (status = '') => {
        const s = String(status).toLowerCase();
        if (s.includes('prog')) return 'warning';
        if (s.includes('pend')) return 'neutral';
        return 'success';
    };

    const getStatusLabel = (status = '') => {
        const s = String(status).toLowerCase();
        if (s.includes('prog')) return 'In Progress';
        if (s.includes('pend')) return 'Pending';
        return 'Completed';
    };

    return (
        <div className="min-h-screen bg-surface text-ink font-sans antialiased selection:bg-accent/30 selection:text-ink-bright print:bg-white print:p-0">
            {/* Top Unified Header */}
            <header className="sticky top-0 z-30 border-b border-line/70 bg-panel/85 backdrop-blur-md print:hidden">
                <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
                    {/* Left: Brand & Navigation */}
                    <div className="flex items-center gap-2.5 min-w-0">
                        <Link
                            to="/reports/public"
                            onClick={() => setViewMode('table')}
                            className="flex items-center gap-2 text-ink-bright hover:opacity-85 transition-opacity shrink-0"
                            title="WorkOS Public Portal"
                        >
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-surface-subtle text-xs font-black tracking-tight text-ink-bright shadow-2xs">
                                W
                            </span>
                            <span className="font-extrabold text-sm tracking-tight hidden sm:inline">
                                WorkOS
                            </span>
                        </Link>

                        <span className="px-2 py-0.5 rounded text-[10.5px] font-mono font-semibold uppercase bg-surface-subtle border border-line text-muted">
                            Public Portal
                        </span>

                        {viewMode === 'document' && selectedReport && (
                            <div className="hidden md:flex items-center gap-2 text-xs text-muted min-w-0 truncate">
                                <span>/</span>
                                <span className="font-semibold text-ink-bright truncate max-w-xs">
                                    {selectedReport.title || selectedReport.company_name}
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Right: View switcher, theme toggle & print */}
                    <div className="flex items-center gap-1.5 shrink-0">
                        {/* View Switcher Pills */}
                        <div className="flex items-center rounded-lg border border-line bg-surface-subtle/60 p-0.5 text-xs">
                            <button
                                type="button"
                                onClick={handleBackToTable}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                                    viewMode === 'table'
                                        ? 'bg-panel text-ink-bright shadow-2xs'
                                        : 'text-muted hover:text-ink'
                                }`}
                                title="Browse all reports in table view"
                            >
                                <TableIcon className="h-3 w-3" />
                                <span className="hidden xs:inline">Table</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    if (selectedReport) setViewMode('document');
                                    else if (reports.length > 0) handleSelectDocumentView(reports[0]);
                                }}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                                    viewMode === 'document'
                                        ? 'bg-panel text-ink-bright shadow-2xs'
                                        : 'text-muted hover:text-ink'
                                }`}
                                title="Read formatted report document"
                            >
                                <FileText className="h-3 w-3" />
                                <span className="hidden xs:inline">Document</span>
                            </button>
                        </div>

                        {/* Print */}
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="p-1.5 rounded-lg border border-line bg-panel hover:bg-surface-subtle text-muted hover:text-ink cursor-pointer transition-colors shadow-2xs"
                            title="Print report"
                        >
                            <Printer className="h-3.5 w-3.5" />
                        </button>

                        {/* Theme Toggle */}
                        <button
                            type="button"
                            onClick={toggleTheme}
                            className="p-1.5 rounded-lg border border-line bg-panel hover:bg-surface-subtle text-muted hover:text-ink cursor-pointer transition-colors shadow-2xs"
                            title="Toggle dark/light theme"
                        >
                            {isDark ? <Sun className="h-3.5 w-3.5 text-amber-500" /> : <Moon className="h-3.5 w-3.5" />}
                        </button>

                        {/* Subtle Staff Link */}
                        <Link
                            to="/login"
                            className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-muted hover:text-ink-bright px-2 py-1 rounded-md hover:bg-surface-subtle transition-colors ml-1"
                        >
                            <span>Staff sign in</span>
                        </Link>
                    </div>
                </div>
            </header>

            {/* Error banner when single token failed but we can view list */}
            {error && (
                <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-4">
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />
                            <span className="truncate">{error}</span>
                        </div>
                        <button
                            type="button"
                            onClick={handleBackToTable}
                            className="px-2.5 py-1 rounded-md text-xs font-semibold bg-panel border border-line text-ink hover:bg-surface-subtle cursor-pointer shrink-0"
                        >
                            View all public reports
                        </button>
                    </div>
                </div>
            )}

            {/* Main Content Area */}
            <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 pb-16 space-y-5 animate-fade-in">
                {/* ─────────────────────────────────────────────────────────── */}
                {/* MODE 1: TABLE VIEW (Identical to http://localhost:5173/reports) */}
                {/* ─────────────────────────────────────────────────────────── */}
                {viewMode === 'table' && (
                    <div className="flex flex-col gap-5">
                        {/* Minimal Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h1 className="text-lg font-bold tracking-tight text-ink-bright">
                                        Public Reports
                                    </h1>
                                    <span className="text-xs text-muted font-mono">
                                        ({reports.length})
                                    </span>
                                </div>
                                <p className="text-xs text-muted mt-0.5">
                                    Verified deliverables, project milestones, and client progress reports.
                                </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                {reports.length > 0 && (
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => handleSelectDocumentView(reports[0])}
                                        className="text-xs"
                                    >
                                        <FileText className="h-3.5 w-3.5 mr-1 text-accent" /> Read Latest
                                    </Button>
                                )}
                            </div>
                        </div>

                        {/* Single Unified Filter Bar (matching Reports.jsx) */}
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                                {/* Compact Search */}
                                <div className="relative min-w-[200px] max-w-xs flex-1">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted pointer-events-none" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search reports..."
                                        className="w-full rounded-lg border border-line bg-panel pl-8.5 pr-7 py-1.5 text-xs text-ink placeholder:text-muted focus:border-line-strong focus:outline-none transition-colors"
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setSearchQuery('')}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink cursor-pointer"
                                        >
                                            <X className="h-3 w-3" />
                                        </button>
                                    )}
                                </div>

                                {/* Type Filter Pills */}
                                <div className="flex items-center rounded-lg border border-line bg-surface-subtle/50 p-0.5 text-xs">
                                    {[
                                        { id: 'all', label: 'All' },
                                        { id: 'daily', label: 'Daily' },
                                        { id: 'weekly', label: 'Weekly' },
                                        { id: 'monthly', label: 'Monthly' },
                                    ].map((t) => (
                                        <button
                                            key={t.id}
                                            type="button"
                                            onClick={() => setTypeFilter(t.id)}
                                            className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                                                typeFilter === t.id
                                                    ? 'bg-panel text-ink-bright font-semibold shadow-2xs'
                                                    : 'text-muted hover:text-ink'
                                            }`}
                                        >
                                            {t.label}
                                        </button>
                                    ))}
                                </div>

                                {/* Status Dropdown */}
                                <div className="relative">
                                    <select
                                        value={statusFilter}
                                        onChange={(e) => setStatusFilter(e.target.value)}
                                        className="rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs text-ink cursor-pointer focus:outline-none focus:border-line-strong pr-7"
                                        title="Filter by status"
                                    >
                                        <option value="all">All Status</option>
                                        <option value="Completed">Completed</option>
                                        <option value="In Progress">In Progress</option>
                                        <option value="Pending">Pending</option>
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted" />
                                </div>

                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        onClick={handleClearFilters}
                                        className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink px-2 py-1 rounded-md hover:bg-surface-subtle transition-colors cursor-pointer"
                                    >
                                        <RotateCcw className="h-3 w-3" />
                                        <span>Reset</span>
                                    </button>
                                )}
                            </div>

                            <div className="text-xs text-muted font-mono shrink-0">
                                {filteredReports.length} {filteredReports.length === 1 ? 'report' : 'reports'}
                            </div>
                        </div>

                        {/* Minimal Reports Table */}
                        <TableContainer>
                            <Table>
                                <TableHeader>
                                    <tr>
                                        <TableHead className="w-80">Report</TableHead>
                                        <TableHead>Deliverables</TableHead>
                                        <TableHead className="w-28">Status</TableHead>
                                        <TableHead className="w-24 text-right font-mono">Time</TableHead>
                                        <TableHead className="w-28 text-center">Share</TableHead>
                                        <TableHead className="w-24 text-right" align="right">View</TableHead>
                                    </tr>
                                </TableHeader>

                                <TableBody>
                                    {loading ? (
                                        <tr>
                                            <TableCell colSpan={6} className="py-16 text-center">
                                                <div className="flex flex-col items-center justify-center gap-2">
                                                    <Spinner className="h-5 w-5 text-ink-bright" />
                                                    <p className="text-xs text-muted">Loading public reports...</p>
                                                </div>
                                            </TableCell>
                                        </tr>
                                    ) : paginatedReports.length === 0 ? (
                                        <TableEmpty
                                            colSpan={6}
                                            icon={FileText}
                                            title={hasActiveFilters ? 'No matching reports' : 'No public reports available'}
                                            message={
                                                hasActiveFilters
                                                    ? 'No reports matched your filters. Try resetting search.'
                                                    : 'No public reports have been published yet.'
                                            }
                                            action={
                                                hasActiveFilters ? (
                                                    <Button size="sm" variant="secondary" onClick={handleClearFilters}>
                                                        Reset Filters
                                                    </Button>
                                                ) : null
                                            }
                                        />
                                    ) : (
                                        paginatedReports.map((report) => {
                                            const reportDate = report.date || report.period_start;
                                            const dateLabel =
                                                report.period_start && report.period_end && report.period_start !== report.period_end
                                                    ? `${formatDate(report.period_start)} — ${formatDate(report.period_end)}`
                                                    : formatDate(reportDate);

                                            const company = report.company_name || report.project_name || 'General';
                                            const reportTitle = report.title || `${company} Report`;
                                            const reportType = (report.type || 'daily').toUpperCase();

                                            const completedCount = report.completed_work?.length || (report.status === 'Completed' ? 1 : 0);
                                            const wipCount = report.work_in_progress?.length || 0;
                                            const firstItem = report.completed_work?.[0] || report.work_in_progress?.[0];
                                            const snippet =
                                                getItemTitle(firstItem) ||
                                                report.work_description ||
                                                '—';

                                            return (
                                                <TableRow
                                                    key={report.id}
                                                    onClick={() => handleOpenDetail(report)}
                                                    className="group cursor-pointer hover:bg-surface-subtle/50 transition-colors"
                                                >
                                                    {/* Report & Subtitle */}
                                                    <TableCell className="align-top py-3">
                                                        <div className="space-y-0.5">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold uppercase bg-surface-subtle border border-line text-muted">
                                                                    {reportType}
                                                                </span>
                                                                <span className="text-xs font-bold text-ink-bright group-hover:text-ink transition-colors line-clamp-1">
                                                                    {reportTitle}
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] text-muted font-medium truncate">
                                                                {company} · {dateLabel}
                                                            </p>
                                                        </div>
                                                    </TableCell>

                                                    {/* Deliverables snippet */}
                                                    <TableCell className="align-top py-3 max-w-sm">
                                                        <div className="space-y-0.5">
                                                            <div className="flex items-center gap-1.5">
                                                                {completedCount > 0 && (
                                                                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                                                        <CheckCircle2 className="h-2.5 w-2.5" />
                                                                        {completedCount} done
                                                                    </span>
                                                                )}
                                                                {wipCount > 0 && (
                                                                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                                                                        <Clock className="h-2.5 w-2.5" />
                                                                        {wipCount} active
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="line-clamp-1 text-xs text-muted font-normal">
                                                                {snippet}
                                                            </p>
                                                        </div>
                                                    </TableCell>

                                                    {/* Status */}
                                                    <TableCell className="align-top py-3 whitespace-nowrap">
                                                        <Badge tone={getStatusTone(report.status)}>
                                                            {getStatusLabel(report.status)}
                                                        </Badge>
                                                    </TableCell>

                                                    {/* Time Logged */}
                                                    <TableCell className="align-top py-3 text-right whitespace-nowrap font-mono text-xs text-muted">
                                                        {formatDuration(report.time_spent_minutes)}
                                                    </TableCell>

                                                    {/* Share Link Actions */}
                                                    <TableCell
                                                        className="align-top py-3 text-center whitespace-nowrap"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={(e) => handleCopyPublicLink(report, e)}
                                                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-line bg-panel hover:bg-surface-subtle text-[11px] font-medium text-ink transition-colors cursor-pointer shadow-2xs"
                                                            title="Copy public link"
                                                        >
                                                            {copiedId === report.id ? (
                                                                <>
                                                                    <Check className="h-3 w-3 text-emerald-500" />
                                                                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-[10px]">Copied</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Copy className="h-3 w-3 text-muted" />
                                                                    <span className="text-[10px]">Copy</span>
                                                                </>
                                                            )}
                                                        </button>
                                                    </TableCell>

                                                    {/* Row Actions: View Detail */}
                                                    <TableCell className="align-top py-3 text-right whitespace-nowrap" align="right">
                                                        <div
                                                            className="inline-flex items-center gap-1"
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            <button
                                                                type="button"
                                                                onClick={() => handleSelectDocumentView(report)}
                                                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
                                                                title="View full report document"
                                                            >
                                                                <Eye className="h-3.5 w-3.5" />
                                                                <span>View</span>
                                                            </button>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    )}
                                </TableBody>
                            </Table>
                        </TableContainer>

                        {/* Pagination */}
                        {!loading && filteredReports.length > pageSize && (
                            <div className="flex items-center justify-between text-xs text-muted pt-1">
                                <p>
                                    Showing <strong className="text-ink font-semibold">{(currentPage - 1) * pageSize + 1}</strong> to{' '}
                                    <strong className="text-ink font-semibold">
                                        {Math.min(currentPage * pageSize, filteredReports.length)}
                                    </strong>{' '}
                                    of <strong className="text-ink font-semibold">{filteredReports.length}</strong> reports
                                </p>
                                <div className="flex items-center gap-1">
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        disabled={currentPage <= 1}
                                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                        className="text-xs"
                                    >
                                        Previous
                                    </Button>
                                    <span className="px-2 py-1 font-mono text-ink text-xs">
                                        {currentPage} / {totalPages}
                                    </span>
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        disabled={currentPage >= totalPages}
                                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                        className="text-xs"
                                    >
                                        Next
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* ─────────────────────────────────────────────────────────── */}
                {/* MODE 2: DOCUMENT VIEW (Readable, clean, printable report) */}
                {/* ─────────────────────────────────────────────────────────── */}
                {viewMode === 'document' && (
                    <div className="space-y-6">
                        {/* Navigation Sub-header */}
                        <div className="flex items-center justify-between gap-3 pb-3 border-b border-line print:hidden">
                            <button
                                type="button"
                                onClick={handleBackToTable}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink-bright px-2.5 py-1.5 rounded-lg border border-line bg-panel hover:bg-surface-subtle transition-colors cursor-pointer shadow-2xs"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                <span>Back to All Reports</span>
                            </button>

                            {reports.length > 1 && (
                                <div className="relative flex items-center min-w-0">
                                    <select
                                        value={selectedReport?.id || ''}
                                        onChange={(e) => {
                                            const f = reports.find((r) => String(r.id) === String(e.target.value));
                                            if (f) handleSelectDocumentView(f);
                                        }}
                                        className="text-xs font-semibold text-ink-bright bg-panel border border-line rounded-lg px-2.5 py-1.5 pr-7 cursor-pointer focus:outline-none truncate max-w-xs shadow-2xs"
                                        title="Switch report"
                                    >
                                        {reports.map((r) => (
                                            <option key={r.id} value={r.id}>
                                                {r.company_name || 'Report'} · {r.period_end || r.date}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted" />
                                </div>
                            )}
                        </div>

                        {selectedReport ? (
                            <article className="island-card p-6 sm:p-10 space-y-8 animate-fade-in shadow-sm">
                                {/* 1. Document Header */}
                                <div className="space-y-3 pb-6 border-b border-line/60">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted font-mono uppercase tracking-wider">
                                            <span className="px-2 py-0.5 rounded bg-surface-subtle border border-line font-bold text-ink-bright">
                                                {(selectedReport.type || 'daily').toUpperCase()}
                                            </span>
                                            <Badge tone={getStatusTone(selectedReport.status)}>
                                                {getStatusLabel(selectedReport.status)}
                                            </Badge>
                                            <span>•</span>
                                            <span>{selectedReport.company_name || 'General'}</span>
                                            <span>•</span>
                                            <span>
                                                {selectedReport.period_start && selectedReport.period_end && selectedReport.period_start !== selectedReport.period_end
                                                    ? `${formatDate(selectedReport.period_start)} — ${formatDate(selectedReport.period_end)}`
                                                    : formatDate(selectedReport.date || selectedReport.period_start)}
                                            </span>
                                        </div>

                                        {/* Action buttons on document */}
                                        <div className="flex items-center gap-1.5 print:hidden">
                                            <button
                                                type="button"
                                                onClick={handleCopyDocLink}
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-ink cursor-pointer transition-colors"
                                                title="Copy public link"
                                            >
                                                {copiedDocLink ? (
                                                    <>
                                                        <Check className="h-3 w-3 text-emerald-500" />
                                                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-[11px]">Copied</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Share2 className="h-3 w-3 text-muted" />
                                                        <span className="text-[11px]">Share</span>
                                                    </>
                                                )}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleCopyWhatsApp(selectedReport)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-ink cursor-pointer transition-colors"
                                                title="Copy for WhatsApp"
                                            >
                                                <span className="text-[11px]">WhatsApp</span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleCopyEmail(selectedReport)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line bg-surface hover:bg-surface-subtle text-xs font-medium text-ink cursor-pointer transition-colors"
                                                title="Copy for Email"
                                            >
                                                <span className="text-[11px]">Email</span>
                                            </button>
                                        </div>
                                    </div>

                                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink-bright">
                                        {selectedReport.title || `${selectedReport.company_name || 'Work'} Report`}
                                    </h1>

                                    {/* Stats Strip */}
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-surface-subtle/60 border border-line text-xs">
                                        <div>
                                            <p className="text-[10px] uppercase font-bold tracking-wider text-muted">Company</p>
                                            <p className="text-xs font-semibold text-ink-bright mt-0.5 truncate">
                                                {selectedReport.company_name || 'General'}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] uppercase font-bold tracking-wider text-muted">Period</p>
                                            <p className="text-xs font-semibold text-ink-bright mt-0.5 truncate">
                                                {selectedReport.period_start && selectedReport.period_end && selectedReport.period_start !== selectedReport.period_end
                                                    ? `${formatDate(selectedReport.period_start)} — ${formatDate(selectedReport.period_end)}`
                                                    : formatDate(selectedReport.date || selectedReport.period_start)}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] uppercase font-bold tracking-wider text-muted">Deliverables</p>
                                            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                                                {(selectedReport.completed_work || []).length} completed
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] uppercase font-bold tracking-wider text-muted">Logged Time</p>
                                            <p className="text-xs font-semibold text-ink-bright mt-0.5 font-mono">
                                                {formatDuration(selectedReport.time_spent_minutes)}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* 2. Work Summary / Description */}
                                {selectedReport.work_description && (
                                    <div className="space-y-1.5">
                                        <h3 className="text-xs uppercase font-bold tracking-wider text-muted">
                                            Summary & Highlights
                                        </h3>
                                        <div className="p-4 rounded-xl border border-line bg-surface/40 text-xs text-ink/90 leading-relaxed whitespace-pre-wrap font-sans">
                                            {selectedReport.work_description}
                                        </div>
                                    </div>
                                )}

                                {/* 3. Completed Deliverables */}
                                <section className="space-y-3">
                                    <div className="flex items-center justify-between text-xs pb-1 border-b border-line/60">
                                        <span className="font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 text-xs">
                                            <CheckCircle2 className="h-4 w-4" />
                                            Completed Deliverables ({(selectedReport.completed_work || []).length})
                                        </span>
                                    </div>

                                    {(selectedReport.completed_work || []).length === 0 ? (
                                        <p className="text-xs text-muted italic">No deliverables recorded for this period.</p>
                                    ) : (
                                        <div className="divide-y divide-line/60 rounded-xl border border-line bg-surface/50 overflow-hidden shadow-2xs">
                                            {(selectedReport.completed_work || []).map((item, idx) => {
                                                const title = getItemTitle(item);
                                                const desc = getItemDesc(item);
                                                const project = getItemProject(item);
                                                const time = getItemTime(item);

                                                return (
                                                    <div key={idx} className="p-3.5 sm:p-4 space-y-1 hover:bg-surface-subtle/30 transition-colors">
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <div className="flex items-start gap-2 min-w-0 flex-1">
                                                                <span className="font-mono text-xs text-muted-dim pt-0.5">
                                                                    {idx + 1}.
                                                                </span>
                                                                <span className="font-semibold text-xs text-ink-bright leading-snug">
                                                                    {title}
                                                                </span>
                                                            </div>

                                                            <div className="flex items-center gap-2 shrink-0">
                                                                {project && (
                                                                    <span className="text-[10px] px-2 py-0.5 rounded bg-surface-subtle border border-line text-muted">
                                                                        {project}
                                                                    </span>
                                                                )}
                                                                {time && (
                                                                    <span className="text-[10px] font-mono text-muted">
                                                                        {time}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {desc && (
                                                            <p className="text-[11px] text-muted leading-relaxed font-normal pl-4 pt-0.5">
                                                                {desc}
                                                            </p>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </section>

                                {/* 4. Work In Progress (if any) */}
                                {(selectedReport.work_in_progress || []).length > 0 && (
                                    <section className="space-y-3">
                                        <div className="flex items-center justify-between text-xs pb-1 border-b border-line/60">
                                            <span className="font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5 text-xs">
                                                <Clock className="h-4 w-4" />
                                                In Progress ({(selectedReport.work_in_progress || []).length})
                                            </span>
                                        </div>

                                        <div className="divide-y divide-line/60 rounded-xl border border-line bg-surface/50 overflow-hidden shadow-2xs">
                                            {selectedReport.work_in_progress.map((item, idx) => {
                                                const title = getItemTitle(item);
                                                const project = getItemProject(item);

                                                return (
                                                    <div key={idx} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse shrink-0" />
                                                            <span className="font-medium text-ink-bright truncate">{title}</span>
                                                        </div>
                                                        {project && (
                                                            <span className="text-[10px] px-2 py-0.5 rounded bg-surface-subtle border border-line text-muted shrink-0">
                                                                {project}
                                                            </span>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </section>
                                )}

                                {/* 5. Blockers & Issues (if any) */}
                                {(selectedReport.issues_blockers || []).length > 0 && (
                                    <section className="space-y-3">
                                        <div className="flex items-center justify-between text-xs pb-1 border-b border-line/60">
                                            <span className="font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1.5 text-xs">
                                                <AlertTriangle className="h-4 w-4" />
                                                Issues & Blockers ({(selectedReport.issues_blockers || []).length})
                                            </span>
                                        </div>

                                        <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-2">
                                            {selectedReport.issues_blockers.map((item, idx) => {
                                                const title = getItemTitle(item);
                                                const reason = getBlockerReason(item);

                                                return (
                                                    <div key={idx} className="space-y-0.5">
                                                        <p className="font-semibold text-rose-700 dark:text-rose-300 text-xs">
                                                            {title}
                                                        </p>
                                                        {reason && (
                                                            <p className="text-[11px] text-rose-600/90 dark:text-rose-400/90">
                                                                {reason}
                                                            </p>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </section>
                                )}

                                {/* 6. Next Steps (if any) */}
                                {(selectedReport.next_steps || []).length > 0 && (
                                    <section className="space-y-3">
                                        <div className="text-xs pb-1 border-b border-line/60 font-bold uppercase tracking-wider text-ink-bright">
                                            Next Steps & Milestones
                                        </div>

                                        <ul className="space-y-1.5 text-xs text-ink/90 pl-1">
                                            {selectedReport.next_steps.map((step, idx) => (
                                                <li key={idx} className="flex items-start gap-2">
                                                    <span className="text-muted font-mono text-xs pt-0.5">•</span>
                                                    <span className="leading-relaxed">
                                                        {typeof step === 'string' ? step : step.step || step.title || JSON.stringify(step)}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </section>
                                )}

                                {/* 7. Raw Content Summary (if available) */}
                                {selectedReport.raw_content && (
                                    <div className="space-y-1.5">
                                        <h3 className="text-xs uppercase font-bold tracking-wider text-muted">
                                            Detailed Notes
                                        </h3>
                                        <div className="rounded-xl border border-line bg-surface/50 p-4 font-mono text-xs text-ink whitespace-pre-wrap leading-relaxed">
                                            {selectedReport.raw_content}
                                        </div>
                                    </div>
                                )}

                                {/* Document Footer */}
                                <footer className="pt-8 border-t border-line/60 flex items-center justify-between text-xs text-muted">
                                    <div className="flex items-center gap-1.5">
                                        <FileCheck2 className="h-3.5 w-3.5 text-emerald-500" />
                                        <span>WorkOS Verified Public Report</span>
                                    </div>
                                    <span className="font-mono text-[11px]">
                                        {formatDate(selectedReport.period_end || selectedReport.date)}
                                    </span>
                                </footer>
                            </article>
                        ) : (
                            <div className="island-card p-12 text-center text-xs text-muted">
                                No report selected.
                            </div>
                        )}
                    </div>
                )}
            </main>

            {/* Interactive Detail Modal when clicked from Table View */}
            <ReportDetailModal
                isOpen={showDetailModal}
                onClose={() => setShowDetailModal(false)}
                report={activeDetailReport}
                onEdit={null}
            />
        </div>
    );
}
