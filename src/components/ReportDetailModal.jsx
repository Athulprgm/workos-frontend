import { useState } from 'react';
import {
    X,
    Calendar,
    FolderKanban,
    Copy,
    Check,
    ExternalLink,
    Globe2,
    Share2,
    Edit2,
    CheckCircle2,
    Clock,
    AlertTriangle,
    ArrowRight,
    Building2,
    FileText,
    Printer,
} from 'lucide-react';
import { Badge, Button } from './ui';
import { useToast } from './Toast';

// Format duration minutes
function formatDuration(minutes = 0) {
    if (!minutes || minutes <= 0) return '—';
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
    if (hrs > 0) return `${hrs}h`;
    return `${mins}m`;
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

export default function ReportDetailModal({
    isOpen = false,
    onClose = () => {},
    report = null,
    onEdit = null,
}) {
    const toast = useToast();
    const [copiedLink, setCopiedLink] = useState(false);
    const [activeTab, setActiveTab] = useState('deliverables'); // 'deliverables' | 'raw'

    if (!isOpen || !report) return null;

    const reportDate = report.date || report.period_start || '—';
    const dateRange = report.period_start && report.period_end && report.period_start !== report.period_end
        ? `${report.period_start} → ${report.period_end}`
        : reportDate;

    const companyName = report.company_name || 'General';
    const reportTitle = report.title || `${companyName} Work Report`;
    const reportType = (report.type || 'daily').toUpperCase();

    const statusRaw = report.status || 'Completed';
    const statusLabel = statusRaw.toLowerCase().includes('prog')
        ? 'In Progress'
        : statusRaw.toLowerCase().includes('pend')
          ? 'Pending'
          : 'Completed';

    const statusTone = statusLabel === 'Completed' ? 'success' : statusLabel === 'In Progress' ? 'warning' : 'neutral';

    const publicUrl = report.share_token
        ? `${window.location.origin}/reports/public/${report.share_token}`
        : `${window.location.origin}/reports/public/${report.id}`;

    const completed = report.completed_work || [];
    const inProgress = report.work_in_progress || [];
    const blocked = report.issues_blockers || [];
    const nextSteps = report.next_steps || [];
    const duration = formatDuration(report.time_spent_minutes);

    const handleCopyPublicLink = () => {
        navigator.clipboard.writeText(publicUrl);
        setCopiedLink(true);
        toast.success('Public share link copied to clipboard.');
        setTimeout(() => setCopiedLink(false), 2500);
    };

    const handleCopyWhatsApp = () => {
        const text = `📊 *Work Report: ${reportTitle}*\n🏢 *Company:* ${companyName}\n📅 *Period:* ${dateRange}\n⚡ *Status:* ${statusLabel}\n\n*Public Link:*\n${publicUrl}`;
        navigator.clipboard.writeText(text);
        toast.success('Report summary copied for WhatsApp.');
    };

    const handleCopyEmail = () => {
        const text = `Subject: Work Report - ${reportTitle} (${dateRange})\n\nReport: ${reportTitle}\nCompany: ${companyName}\nDate: ${dateRange}\nStatus: ${statusLabel}\n\nPublic Report Link:\n${publicUrl}`;
        navigator.clipboard.writeText(text);
        toast.success('Report details copied for Email.');
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
            <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
            <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-line bg-panel p-6 shadow-2xl transition-all max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="flex items-start justify-between pb-4 border-b border-line shrink-0 gap-3">
                    <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wider bg-surface-subtle border border-line text-muted">
                                {reportType}
                            </span>
                            <Badge tone={statusTone}>{statusLabel}</Badge>
                            {report.owner?.name && (
                                <span className="text-[11px] text-muted">
                                    By <strong className="text-ink font-semibold">{report.owner.name}</strong>
                                </span>
                            )}
                        </div>
                        <h2 className="text-base sm:text-lg font-bold tracking-tight text-ink-bright truncate">
                            {reportTitle}
                        </h2>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-full p-1.5 text-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer shrink-0"
                        title="Close (Esc)"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Content */}
                <div className="mt-4 space-y-4 overflow-y-auto pr-1 flex-1 text-xs">
                    {/* Key Metadata Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-surface-subtle/60 border border-line">
                        <div>
                            <p className="text-[10px] uppercase font-bold tracking-wider text-muted">Company</p>
                            <p className="text-xs font-semibold text-ink-bright mt-0.5 truncate">{companyName}</p>
                        </div>
                        <div>
                            <p className="text-[10px] uppercase font-bold tracking-wider text-muted">Period</p>
                            <p className="text-xs font-semibold text-ink-bright mt-0.5 truncate">{dateRange}</p>
                        </div>
                        <div>
                            <p className="text-[10px] uppercase font-bold tracking-wider text-muted">Deliverables</p>
                            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                                {completed.length} completed
                            </p>
                        </div>
                        <div>
                            <p className="text-[10px] uppercase font-bold tracking-wider text-muted">Tracked Time</p>
                            <p className="text-xs font-semibold text-ink-bright mt-0.5 font-mono">{duration}</p>
                        </div>
                    </div>

                    {/* View Switcher Tabs */}
                    <div className="flex items-center gap-1 border-b border-line pb-1">
                        <button
                            type="button"
                            onClick={() => setActiveTab('deliverables')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                                activeTab === 'deliverables'
                                    ? 'bg-panel text-ink-bright shadow-2xs border border-line'
                                    : 'text-muted hover:text-ink'
                            }`}
                        >
                            Deliverables ({completed.length + inProgress.length + blocked.length})
                        </button>
                        {report.raw_content && (
                            <button
                                type="button"
                                onClick={() => setActiveTab('raw')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                                    activeTab === 'raw'
                                        ? 'bg-panel text-ink-bright shadow-2xs border border-line'
                                        : 'text-muted hover:text-ink'
                                }`}
                            >
                                Summary Notes
                            </button>
                        )}
                    </div>

                    {/* Deliverables Tab Content */}
                    {activeTab === 'deliverables' && (
                        <div className="space-y-4">
                            {/* Completed Deliverables */}
                            {completed.length > 0 && (
                                <div className="space-y-2">
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        <span>Completed Deliverables ({completed.length})</span>
                                    </div>
                                    <div className="divide-y divide-line/60 rounded-xl border border-line bg-surface/50 overflow-hidden">
                                        {completed.map((item, idx) => {
                                            const title = getItemTitle(item);
                                            const desc = getItemDesc(item);
                                            const project = getItemProject(item);
                                            const time = getItemTime(item);

                                            return (
                                                <div key={idx} className="p-3 space-y-1">
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <span className="font-semibold text-ink-bright text-xs">{title}</span>
                                                        <div className="flex items-center gap-1.5 shrink-0">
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
                                                        <p className="text-[11px] text-muted leading-relaxed font-normal">
                                                            {desc}
                                                        </p>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* In Progress */}
                            {inProgress.length > 0 && (
                                <div className="space-y-2">
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                                        <Clock className="h-3.5 w-3.5" />
                                        <span>In Progress ({inProgress.length})</span>
                                    </div>
                                    <div className="divide-y divide-line/60 rounded-xl border border-line bg-surface/50 overflow-hidden">
                                        {inProgress.map((item, idx) => {
                                            const title = getItemTitle(item);
                                            const project = getItemProject(item);

                                            return (
                                                <div key={idx} className="p-3 space-y-1">
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <span className="font-semibold text-ink-bright text-xs">{title}</span>
                                                        {project && (
                                                            <span className="text-[10px] px-2 py-0.5 rounded bg-surface-subtle border border-line text-muted">
                                                                {project}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Blockers */}
                            {blocked.length > 0 && (
                                <div className="space-y-2">
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
                                        <AlertTriangle className="h-3.5 w-3.5" />
                                        <span>Blockers & Issues ({blocked.length})</span>
                                    </div>
                                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 space-y-1">
                                        {blocked.map((item, idx) => {
                                            const title = getItemTitle(item);
                                            const reason = getBlockerReason(item);

                                            return (
                                                <div key={idx} className="space-y-0.5">
                                                    <p className="font-semibold text-rose-700 dark:text-rose-300 text-xs">{title}</p>
                                                    {reason && <p className="text-[11px] text-rose-600/90 dark:text-rose-400/90">{reason}</p>}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Fallback description if no deliverables arrays */}
                            {completed.length === 0 && inProgress.length === 0 && (
                                <div>
                                    <p className="text-[10.5px] uppercase font-bold tracking-wider text-muted mb-1.5">
                                        Work Description
                                    </p>
                                    <div className="p-3.5 rounded-xl border border-line bg-surface/50 whitespace-pre-wrap leading-relaxed text-ink text-xs font-mono">
                                        {report.work_description || report.raw_content || 'No details recorded.'}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Summary Notes Tab Content */}
                    {activeTab === 'raw' && report.raw_content && (
                        <div className="p-3.5 rounded-xl border border-line bg-surface/50 whitespace-pre-wrap leading-relaxed text-ink text-xs font-mono">
                            {report.raw_content}
                        </div>
                    )}

                    {/* Quick Sharing Strip */}
                    <div className="pt-2">
                        <p className="text-[10px] uppercase font-bold tracking-wider text-muted mb-2">
                            Share & Export Options
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={handleCopyPublicLink}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-panel hover:bg-surface-subtle text-xs font-medium text-ink cursor-pointer transition-colors shadow-2xs"
                            >
                                {copiedLink ? (
                                    <>
                                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Link Copied!</span>
                                    </>
                                ) : (
                                    <>
                                        <Globe2 className="h-3.5 w-3.5 text-muted" />
                                        <span>Copy Public Link</span>
                                    </>
                                )}
                            </button>
                            <a
                                href={publicUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-panel hover:bg-surface-subtle text-xs font-medium text-ink cursor-pointer transition-colors shadow-2xs"
                            >
                                <ExternalLink className="h-3.5 w-3.5 text-muted" />
                                <span>Open Public Portal</span>
                            </a>
                            <button
                                type="button"
                                onClick={handleCopyWhatsApp}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-panel hover:bg-surface-subtle text-xs font-medium text-ink cursor-pointer transition-colors shadow-2xs"
                            >
                                <Share2 className="h-3.5 w-3.5 text-muted" />
                                <span>WhatsApp Text</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleCopyEmail}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-panel hover:bg-surface-subtle text-xs font-medium text-ink cursor-pointer transition-colors shadow-2xs"
                            >
                                <Copy className="h-3.5 w-3.5 text-muted" />
                                <span>Email Text</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="mt-5 pt-4 border-t border-line flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-2">
                        {onEdit && (
                            <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                    onClose();
                                    onEdit(report);
                                }}
                            >
                                <Edit2 className="h-3.5 w-3.5 mr-1" /> Edit Report
                            </Button>
                        )}
                        <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => window.print()}
                            title="Print this report"
                        >
                            <Printer className="h-3.5 w-3.5 mr-1" /> Print
                        </Button>
                    </div>

                    <Button size="sm" variant="primary" onClick={onClose}>
                        Close
                    </Button>
                </div>
            </div>
        </div>
    );
}
