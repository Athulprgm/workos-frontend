import { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Plus,
    Search,
    Edit2,
    Trash2,
    Eye,
    RotateCcw,
    ExternalLink,
    FileText,
    X,
    Sparkles,
    CheckCircle2,
    Clock,
    Copy,
    Check,
    Building2,
    ChevronDown,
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
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmModal';
import { api } from '../lib/api';
import { useWorkspace } from '../lib/workspace';
import ReportFormModal from '../components/ReportFormModal';
import ReportDetailModal from '../components/ReportDetailModal';
import GenerateReportModal from '../components/GenerateReportModal';

// Format duration minutes
function formatDuration(minutes = 0) {
    if (!minutes || minutes <= 0) return '—';
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
    if (hrs > 0) return `${hrs}h`;
    return `${mins}m`;
}

export default function Reports() {
    const toast = useToast();
    const confirm = useConfirm();
    const { currentWorkspace, currentWorkspaceId } = useWorkspace();

    // Data states
    const [reports, setReports] = useState([]);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Filters and Search
    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    // Modals
    const [showFormModal, setShowFormModal] = useState(false);
    const [editingReport, setEditingReport] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [showDetailModal, setShowDetailModal] = useState(false);
    const [activeDetailReport, setActiveDetailReport] = useState(null);

    const [showGenerateModal, setShowGenerateModal] = useState(false);
    const [copiedId, setCopiedId] = useState(null);

    // Load reports and projects from API
    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);

        try {
            const [reportsRes, projectsRes] = await Promise.all([
                api.workReports.list({
                    workspace_id: currentWorkspaceId !== 'all' ? currentWorkspaceId : undefined,
                    per_page: 100,
                }),
                api.projects.list({
                    workspace_id: currentWorkspaceId !== 'all' ? currentWorkspaceId : undefined,
                }).catch(() => ({ data: [] })),
            ]);

            setReports(reportsRes.data || []);
            setProjects(projectsRes.data || []);
        } catch (err) {
            console.error('Failed to load reports:', err);
            setError(err.message || 'Failed to load reports.');
        } finally {
            setLoading(false);
        }
    }, [currentWorkspaceId]);

    useEffect(() => {
        loadData();
    }, [loadData]);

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
                const workDesc = (item.work_description || item.completed_work?.[0]?.description || item.raw_content || '').toLowerCase();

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
    const handleOpenCreate = () => {
        setEditingReport(null);
        setShowFormModal(true);
    };

    const handleOpenEdit = (report, e) => {
        if (e) e.stopPropagation();
        setEditingReport(report);
        setShowFormModal(true);
    };

    const handleOpenDetail = (report) => {
        setActiveDetailReport(report);
        setShowDetailModal(true);
    };

    const handleCopyPublicLink = (report, e) => {
        e.stopPropagation();
        const url = report.share_token
            ? `${window.location.origin}/reports/public/${report.share_token}`
            : `${window.location.origin}/reports/public/${report.id}`;
        navigator.clipboard.writeText(url);
        setCopiedId(report.id);
        toast.success('Public link copied to clipboard.');
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleFormSubmit = async (formData, reportId) => {
        setIsSubmitting(true);
        try {
            const payload = {
                ...formData,
                workspace_id: currentWorkspaceId !== 'all' ? currentWorkspaceId : undefined,
            };

            if (reportId) {
                await api.workReports.update(reportId, payload);
                toast.success('Report updated.');
            } else {
                await api.workReports.save(payload);
                toast.success('Report created.');
            }

            await loadData();
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (report, e) => {
        if (e) e.stopPropagation();
        const title = report.title || report.project_name || 'this report';
        const confirmed = await confirm({
            title: 'Delete Report',
            message: `Are you sure you want to delete "${title}"? This cannot be undone.`,
            confirmText: 'Delete',
            tone: 'danger',
        });

        if (!confirmed) return;

        try {
            await api.workReports.remove(report.id);
            toast.success('Report deleted.');
            await loadData();
        } catch (err) {
            toast.error(err.message || 'Failed to delete report.');
        }
    };

    const handleClearFilters = () => {
        setSearchQuery('');
        setTypeFilter('all');
        setStatusFilter('all');
    };

    const hasActiveFilters = Boolean(searchQuery.trim() || typeFilter !== 'all' || statusFilter !== 'all');

    // Date formatting helper
    const formatDate = (dateStr) => {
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
    };

    const getStatusTone = (status = '') => {
        const s = status.toLowerCase();
        if (s.includes('prog')) return 'warning';
        if (s.includes('pend')) return 'neutral';
        return 'success';
    };

    const getStatusLabel = (status = '') => {
        const s = status.toLowerCase();
        if (s.includes('prog')) return 'In Progress';
        if (s.includes('pend')) return 'Pending';
        return 'Completed';
    };

    return (
        <div className="flex flex-col gap-5 animate-fade-in max-w-6xl mx-auto pb-12">
            {/* Minimal Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line">
                <div>
                    <div className="flex items-center gap-2">
                        <h1 className="text-lg font-bold tracking-tight text-ink-bright">
                            Reports
                        </h1>
                        <span className="text-xs text-muted font-mono">
                            ({reports.length})
                        </span>
                    </div>
                    <p className="text-xs text-muted mt-0.5">
                        Team work reports and verified deliverables for{' '}
                        <strong className="text-ink font-semibold">{currentWorkspace?.name || 'All Workspaces'}</strong>.
                    </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {/* Live Public Portal Link */}
                    <a
                        href="/reports/public"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-line bg-panel hover:bg-surface-subtle transition-colors text-ink cursor-pointer shadow-2xs"
                        title="Open live public report portal"
                    >
                        <span>Public Portal</span>
                        <ExternalLink className="h-3 w-3 text-muted" />
                    </a>

                    {/* Auto Generate Action */}
                    <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setShowGenerateModal(true)}
                        className="text-xs"
                    >
                        <Sparkles className="h-3.5 w-3.5 mr-1 text-accent-text" /> Generate
                    </Button>

                    {/* Manual Add Action */}
                    <Button
                        size="sm"
                        onClick={handleOpenCreate}
                        className="text-xs"
                    >
                        <Plus className="h-3.5 w-3.5 mr-1" /> Add Report
                    </Button>
                </div>
            </div>

            {/* Single Unified Filter Bar */}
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
                            <TableHead className="w-20 text-right" align="right">Actions</TableHead>
                        </tr>
                    </TableHeader>

                    <TableBody>
                        {loading ? (
                            <tr>
                                <TableCell colSpan={6} className="py-16 text-center">
                                    <div className="flex flex-col items-center justify-center gap-2">
                                        <Spinner className="h-5 w-5 text-ink-bright" />
                                        <p className="text-xs text-muted">Loading reports...</p>
                                    </div>
                                </TableCell>
                            </tr>
                        ) : paginatedReports.length === 0 ? (
                            <TableEmpty
                                colSpan={6}
                                icon={FileText}
                                title={hasActiveFilters ? 'No matching reports' : 'No reports recorded'}
                                message={
                                    hasActiveFilters
                                        ? 'No reports matched your search. Try resetting filters.'
                                        : 'No work reports recorded yet for this workspace.'
                                }
                                action={
                                    hasActiveFilters ? (
                                        <Button size="sm" variant="secondary" onClick={handleClearFilters}>
                                            Reset Filters
                                        </Button>
                                    ) : (
                                        <div className="flex items-center gap-2 justify-center">
                                            <Button size="sm" variant="secondary" onClick={() => setShowGenerateModal(true)}>
                                                <Sparkles className="h-3.5 w-3.5 mr-1 text-accent-text" /> Auto Generate
                                            </Button>
                                            <Button size="sm" variant="primary" onClick={handleOpenCreate}>
                                                <Plus className="h-3.5 w-3.5 mr-1" /> Add Report
                                            </Button>
                                        </div>
                                    )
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
                                    (typeof firstItem === 'string' ? firstItem : firstItem?.title) ||
                                    report.work_description ||
                                    '—';

                                const publicUrl = report.share_token
                                    ? `/reports/public/${report.share_token}`
                                    : `/reports/public/${report.id}`;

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
                                        <TableCell className="align-top py-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                            <div className="inline-flex items-center gap-1">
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

                                                <a
                                                    href={publicUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="p-1 rounded-md text-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
                                                    title="Open in Public Portal"
                                                >
                                                    <ExternalLink className="h-3.5 w-3.5" />
                                                </a>
                                            </div>
                                        </TableCell>

                                        {/* Row Actions */}
                                        <TableCell className="align-top py-3 text-right whitespace-nowrap" align="right">
                                            <div
                                                className="inline-flex items-center gap-1"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={(e) => handleOpenEdit(report, e)}
                                                    className="p-1.5 rounded-md text-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
                                                    title="Edit Report"
                                                >
                                                    <Edit2 className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={(e) => handleDelete(report, e)}
                                                    className="p-1.5 rounded-md text-muted hover:text-danger hover:bg-rose-500/10 transition-colors cursor-pointer"
                                                    title="Delete Report"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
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

            {/* Clean Pagination */}
            {!loading && filteredReports.length > pageSize && (
                <div className="flex items-center justify-between text-xs text-muted pt-1">
                    <span>
                        Showing {Math.min((currentPage - 1) * pageSize + 1, filteredReports.length)}–
                        {Math.min(currentPage * pageSize, filteredReports.length)} of {filteredReports.length}
                    </span>

                    <div className="flex items-center gap-1">
                        <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                            disabled={currentPage === 1}
                            className="px-2.5 py-1 text-xs"
                        >
                            Previous
                        </Button>
                        <span className="px-2 font-mono text-[11px]">
                            {currentPage} / {totalPages}
                        </span>
                        <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                            disabled={currentPage === totalPages}
                            className="px-2.5 py-1 text-xs"
                        >
                            Next
                        </Button>
                    </div>
                </div>
            )}

            {/* Add / Edit Form Modal */}
            <ReportFormModal
                isOpen={showFormModal}
                onClose={() => setShowFormModal(false)}
                onSubmit={handleFormSubmit}
                report={editingReport}
                projects={projects}
                isSubmitting={isSubmitting}
            />

            {/* View Details Modal */}
            <ReportDetailModal
                isOpen={showDetailModal}
                onClose={() => setShowDetailModal(false)}
                report={activeDetailReport}
                onEdit={(rep) => handleOpenEdit(rep)}
            />

            {/* Auto Generate Report Modal */}
            <GenerateReportModal
                isOpen={showGenerateModal}
                onClose={() => setShowGenerateModal(false)}
                workspace={currentWorkspace}
                onSuccess={() => loadData()}
            />
        </div>
    );
}
