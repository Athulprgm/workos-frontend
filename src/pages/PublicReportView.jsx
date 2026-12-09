import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useTheme } from '../lib/theme';
import { useToast } from '../components/Toast';
import ReportDetailModal from '../components/ReportDetailModal';
import PublicReportHeader from '../components/public-reports/PublicReportHeader';
import PublicReportDirectory from '../components/public-reports/PublicReportDirectory';
import PublicReportDocument from '../components/public-reports/PublicReportDocument';
import {
    getItemTitle,
    getStatusInfo,
    getPublicReportUrl,
    buildShareTexts,
} from '../components/public-reports/reportUtils';

export default function PublicReportView() {
    const { token } = useParams();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const toast = useToast();
    const { isDark, toggleTheme } = useTheme();

    const workspaceIdParam = searchParams.get('workspace_id');
    const workspaceQuerySuffix = workspaceIdParam ? `?workspace_id=${encodeURIComponent(workspaceIdParam)}` : '';

    // Data states
    const [reports, setReports] = useState([]);
    const [selectedReport, setSelectedReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // View mode: 'table' (directory) or 'document'
    const [viewMode, setViewMode] = useState(token ? 'document' : 'table');

    // Directory Filters & Pagination
    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [companyFilter, setCompanyFilter] = useState('all');
    const [currentPage, setCurrentPage] = useState(1);
    const pageSize = 9;

    // Quick Peek modal & Copy states
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [activeDetailReport, setActiveDetailReport] = useState(null);
    const [copiedId, setCopiedId] = useState(null);
    const [copiedDocLink, setCopiedDocLink] = useState(false);

    // Load public reports list and/or specific report by token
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
                setSelectedReport((prev) => prev || items[0]);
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

    // Sync viewMode with route token
    useEffect(() => {
        if (token) {
            setViewMode('document');
        }
    }, [token]);

    // Reset pagination when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, typeFilter, statusFilter, companyFilter]);

    // Distinct company / workspace names
    const companies = useMemo(() => {
        const set = new Set();
        reports.forEach((r) => {
            const c = (r.company_name || r.project_name || '').trim();
            if (c) set.add(c);
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [reports]);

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
                const statusLabel = getStatusInfo(item.status).label;
                if (statusLabel.toLowerCase() !== statusFilter.toLowerCase()) {
                    return false;
                }
            }

            if (companyFilter !== 'all') {
                const itemCompany = (item.company_name || item.project_name || '').trim();
                if (itemCompany !== companyFilter) return false;
            }

            return true;
        });
    }, [reports, searchQuery, typeFilter, statusFilter, companyFilter]);

    const totalPages = Math.ceil(filteredReports.length / pageSize) || 1;
    const paginatedReports = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredReports.slice(start, start + pageSize);
    }, [filteredReports, currentPage, pageSize]);

    const hasActiveFilters = Boolean(
        searchQuery.trim() || typeFilter !== 'all' || statusFilter !== 'all' || companyFilter !== 'all'
    );

    // Handlers
    const handleClearFilters = () => {
        setSearchQuery('');
        setTypeFilter('all');
        setStatusFilter('all');
        setCompanyFilter('all');
    };

    const handleSelectDocumentView = (report) => {
        if (!report) return;
        setSelectedReport(report);
        setViewMode('document');
        const targetToken = report.share_token || report.id;
        navigate(`/reports/public/${targetToken}${workspaceQuerySuffix}`, { replace: false });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleBackToDirectory = () => {
        setViewMode('table');
        if (token) {
            navigate(`/reports/public${workspaceQuerySuffix}`, { replace: false });
        }
    };

    const handleSwitchToDocument = () => {
        if (selectedReport) {
            setViewMode('document');
        } else if (reports.length > 0) {
            handleSelectDocumentView(reports[0]);
        }
    };

    const handleOpenQuickPeek = (report) => {
        setActiveDetailReport(report);
        setShowDetailModal(true);
    };

    const handleCopyPublicLink = (report, e) => {
        if (e) e.stopPropagation();
        const url = getPublicReportUrl(report);
        navigator.clipboard.writeText(url);
        setCopiedId(report.id);
        toast?.success?.('Public link copied to clipboard.');
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleCopyDocLink = () => {
        const url = selectedReport ? getPublicReportUrl(selectedReport) : window.location.href;
        navigator.clipboard.writeText(url);
        setCopiedDocLink(true);
        toast?.success?.('Report link copied to clipboard.');
        setTimeout(() => setCopiedDocLink(false), 2000);
    };

    const handleCopyWhatsApp = (rep) => {
        const target = rep || selectedReport;
        if (!target) return;
        const { whatsapp } = buildShareTexts(target);
        navigator.clipboard.writeText(whatsapp);
        toast?.success?.('Report brief copied for WhatsApp.');
    };

    const handleCopyEmail = (rep) => {
        const target = rep || selectedReport;
        if (!target) return;
        const { email } = buildShareTexts(target);
        navigator.clipboard.writeText(email);
        toast?.success?.('Report details copied for Email.');
    };

    return (
        <div className="min-h-screen overflow-x-clip bg-surface text-ink font-sans antialiased selection:bg-accent/35 selection:text-ink-bright print:bg-white print:text-black print:p-0">
            <PublicReportHeader
                viewMode={viewMode}
                onSwitchDirectory={handleBackToDirectory}
                onSwitchDocument={handleSwitchToDocument}
                canViewDocument={Boolean(selectedReport || reports.length > 0)}
                selectedReport={selectedReport}
                isDark={isDark}
                onToggleTheme={toggleTheme}
            />

            {/* Error Alert Banner */}
            {error && (
                <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-5 print:hidden">
                    <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-300 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />
                            <span className="font-medium truncate">{error}</span>
                        </div>
                        <button
                            type="button"
                            onClick={handleBackToDirectory}
                            className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-panel border border-line text-ink hover:bg-surface-subtle cursor-pointer shrink-0 transition-colors"
                        >
                            View all public reports
                        </button>
                    </div>
                </div>
            )}

            <main className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 py-4 sm:py-8 pb-28 sm:pb-20 print:max-w-none print:p-0">
                {viewMode === 'table' ? (
                    <PublicReportDirectory
                        reports={reports}
                        filteredReports={filteredReports}
                        paginatedReports={paginatedReports}
                        loading={loading}
                        searchQuery={searchQuery}
                        onSearchChange={setSearchQuery}
                        typeFilter={typeFilter}
                        onTypeChange={setTypeFilter}
                        statusFilter={statusFilter}
                        onStatusChange={setStatusFilter}
                        companyFilter={companyFilter}
                        onCompanyChange={setCompanyFilter}
                        companies={companies}
                        hasActiveFilters={hasActiveFilters}
                        onClearFilters={handleClearFilters}
                        currentPage={currentPage}
                        totalPages={totalPages}
                        pageSize={pageSize}
                        onPageChange={setCurrentPage}
                        copiedId={copiedId}
                        onCopyPublicLink={handleCopyPublicLink}
                        onSelectDocumentView={handleSelectDocumentView}
                        onOpenQuickPeek={handleOpenQuickPeek}
                    />
                ) : loading && !selectedReport ? (
                    <div className="island-card py-24 flex flex-col items-center justify-center gap-3">
                        <Spinner className="h-7 w-7 text-ink-bright" />
                        <p className="text-xs font-medium text-muted">Loading verified report document...</p>
                    </div>
                ) : (
                    <PublicReportDocument
                        report={selectedReport}
                        reports={reports}
                        onBackToDirectory={handleBackToDirectory}
                        onSelectReport={handleSelectDocumentView}
                        onCopyDocLink={handleCopyDocLink}
                        copiedDocLink={copiedDocLink}
                        onCopyWhatsApp={handleCopyWhatsApp}
                        onCopyEmail={handleCopyEmail}
                        toast={toast}
                    />
                )}
            </main>

            {/* Quick Peek Modal from Directory */}
            <ReportDetailModal
                isOpen={showDetailModal}
                onClose={() => setShowDetailModal(false)}
                report={activeDetailReport}
                onEdit={null}
            />
        </div>
    );
}
