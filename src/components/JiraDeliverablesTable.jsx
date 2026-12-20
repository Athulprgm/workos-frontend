import { useState, useMemo } from 'react';
import {
    Plus,
    CheckSquare,
    Bookmark,
    Bug,
    Layers,
    Clock,
    Search,
    Filter,
    ChevronsUp,
    ChevronUp,
    Equal,
    ChevronDown,
    ChevronsDown,
    ChevronRight,
    ArrowUpDown,
    Copy,
    Check,
    Download,
    Share2,
    Calendar,
    User,
    SlidersHorizontal,
    Table as TableIcon,
    AlertCircle,
    CheckCircle2,
    Sparkles,
    ExternalLink,
    Maximize2,
    Minimize2,
    X,
} from 'lucide-react';
import { useToast } from './Toast';

// Deterministic color palette for Jira project avatars
const PROJECT_COLORS = [
    'bg-indigo-600 text-white',
    'bg-blue-600 text-white',
    'bg-teal-600 text-white',
    'bg-emerald-600 text-white',
    'bg-amber-600 text-white',
    'bg-purple-600 text-white',
    'bg-rose-600 text-white',
    'bg-cyan-600 text-white',
];

function getProjectColor(projectName = '') {
    let hash = 0;
    for (let i = 0; i < projectName.length; i++) {
        hash = projectName.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % PROJECT_COLORS.length;
    return PROJECT_COLORS[index];
}

function getProjectInitials(projectName = '') {
    const parts = projectName.trim().split(/\s+|_|-/);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return projectName.slice(0, 2).toUpperCase() || 'PR';
}

function getUserInitials(name = 'Staff') {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase() || 'U';
}

// Jira Priority icons
function JiraPriorityIcon({ priority = 'medium' }) {
    const p = String(priority).toLowerCase();
    if (p === 'urgent' || p === 'highest' || p === 'blocker') {
        return (
            <span title="Highest Priority" className="inline-flex items-center text-red-600 dark:text-red-400">
                <ChevronsUp className="h-4 w-4 stroke-[2.5]" />
            </span>
        );
    }
    if (p === 'high') {
        return (
            <span title="High Priority" className="inline-flex items-center text-orange-500 dark:text-orange-400">
                <ChevronUp className="h-4 w-4 stroke-[2.5]" />
            </span>
        );
    }
    if (p === 'low') {
        return (
            <span title="Low Priority" className="inline-flex items-center text-blue-500 dark:text-blue-400">
                <ChevronDown className="h-4 w-4 stroke-[2.5]" />
            </span>
        );
    }
    if (p === 'lowest') {
        return (
            <span title="Lowest Priority" className="inline-flex items-center text-slate-400 dark:text-slate-500">
                <ChevronsDown className="h-4 w-4 stroke-[2.5]" />
            </span>
        );
    }
    // Default Medium
    return (
        <span title="Medium Priority" className="inline-flex items-center text-amber-500 dark:text-amber-400">
            <Equal className="h-3.5 w-3.5 stroke-[2.5]" />
        </span>
    );
}

// Jira Issue Type Icon
function JiraTypeIcon({ type = 'task' }) {
    const t = String(type).toLowerCase();
    if (t === 'bug' || t === 'blocked' || t === 'issue') {
        return (
            <span title="Bug" className="inline-flex items-center justify-center h-4 w-4 rounded-xs bg-red-500/10 text-red-600 dark:text-red-400">
                <Bug className="h-3.5 w-3.5 fill-red-500/20" />
            </span>
        );
    }
    if (t === 'story') {
        return (
            <span title="User Story" className="inline-flex items-center justify-center h-4 w-4 rounded-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Bookmark className="h-3.5 w-3.5 fill-emerald-500/20" />
            </span>
        );
    }
    if (t === 'deliverable' || t === 'epic') {
        return (
            <span title="Deliverable / Epic" className="inline-flex items-center justify-center h-4 w-4 rounded-xs bg-purple-500/10 text-purple-600 dark:text-purple-400">
                <Layers className="h-3.5 w-3.5 fill-purple-500/20" />
            </span>
        );
    }
    // Default Task
    return (
        <span title="Task" className="inline-flex items-center justify-center h-4 w-4 rounded-xs bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <CheckSquare className="h-3.5 w-3.5 fill-blue-500/20" />
        </span>
    );
}

// Authentic Jira Status Lozenge (Atlassian Design System specs)
function JiraStatusLozenge({ status = 'Completed' }) {
    const s = String(status).toLowerCase();

    if (s.includes('done') || s.includes('complete')) {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-bold tracking-wider uppercase border border-[#abf5d1] bg-[#e3fcef] text-[#006644] dark:border-[#145d3b] dark:bg-[#072d1f] dark:text-[#57d9a3] shadow-2xs whitespace-nowrap">
                <CheckCircle2 className="h-2.5 w-2.5" />
                Done
            </span>
        );
    }

    if (s.includes('progress') || s.includes('review') || s.includes('active')) {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-bold tracking-wider uppercase border border-[#b3d4ff] bg-[#deebff] text-[#0747a6] dark:border-[#134880] dark:bg-[#08284d] dark:text-[#4c9aff] shadow-2xs whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400 animate-pulse" />
                In Progress
            </span>
        );
    }

    if (s.includes('block')) {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-bold tracking-wider uppercase border border-[#ffbdad] bg-[#ffebe6] text-[#bf2600] dark:border-[#6d2522] dark:bg-[#3d1311] dark:text-[#ff8f73] shadow-2xs whitespace-nowrap">
                <AlertCircle className="h-2.5 w-2.5" />
                Blocked
            </span>
        );
    }

    // Default To Do / Pending
    return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-bold tracking-wider uppercase border border-[#dfe1e6] bg-[#f4f5f7] text-[#42526e] dark:border-[#2b3952] dark:bg-[#1b2230] dark:text-[#a5b2c6] shadow-2xs whitespace-nowrap">
            <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
            To Do
        </span>
    );
}

export default function JiraDeliverablesTable({
    rows = [],
    report = null,
    companyName = '',
    periodStart = '',
    periodEnd = '',
    timeSpentMinutes = 0,
    ownerName = '',
    onRefresh = null,
    onAddDeliverable = null,
    isGenerating = false,
    className = '',
}) {
    const toast = useToast();

    // Table state
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [projectFilter, setProjectFilter] = useState('all');
    const [density, setDensity] = useState('comfortable'); // 'comfortable' | 'compact'
    const [sortField, setSortField] = useState('index');
    const [sortAsc, setSortAsc] = useState(true);
    const [selectedKeys, setSelectedKeys] = useState(new Set());
    const [expandedRowKey, setExpandedRowKey] = useState(null);
    const [copiedKey, setCopiedKey] = useState(null);

    // Add Deliverable Modal state
    const [showAddModal, setShowAddModal] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [newProject, setNewProject] = useState('');
    const [newType, setNewType] = useState('task');
    const [newStatus, setNewStatus] = useState('Completed');
    const [newPriority, setNewPriority] = useState('medium');
    const [newTimeSpent, setNewTimeSpent] = useState('');
    const [newNotes, setNewNotes] = useState('');

    // Extract unique projects
    const projectsList = useMemo(() => {
        const set = new Set();
        rows.forEach((r) => {
            if (r.project) set.add(r.project);
        });
        return Array.from(set).sort();
    }, [rows]);

    // Status breakdown metrics for Jira progress bar
    const metrics = useMemo(() => {
        let done = 0;
        let inProgress = 0;
        let todo = 0;
        let blocked = 0;

        rows.forEach((r) => {
            const s = String(r.status).toLowerCase();
            if (s.includes('done') || s.includes('complete')) done++;
            else if (s.includes('progress') || s.includes('review')) inProgress++;
            else if (s.includes('block')) blocked++;
            else todo++;
        });

        const total = rows.length;
        const donePct = total > 0 ? Math.round((done / total) * 100) : 0;
        const inProgressPct = total > 0 ? Math.round((inProgress / total) * 100) : 0;
        const todoPct = total > 0 ? Math.round((todo / total) * 100) : 0;
        const blockedPct = total > 0 ? Math.round((blocked / total) * 100) : 0;

        return { done, inProgress, todo, blocked, total, donePct, inProgressPct, todoPct, blockedPct };
    }, [rows]);

    // Sorting and filtering
    const filteredRows = useMemo(() => {
        let result = rows.filter((r) => {
            // Search match
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const matchKey = r.key && r.key.toLowerCase().includes(q);
                const matchTitle = r.title && r.title.toLowerCase().includes(q);
                const matchProject = r.project && r.project.toLowerCase().includes(q);
                const matchNotes = r.notes && r.notes.toLowerCase().includes(q);
                if (!matchKey && !matchTitle && !matchProject && !matchNotes) return false;
            }

            // Status filter
            if (statusFilter !== 'all') {
                const s = String(r.status).toLowerCase();
                if (statusFilter === 'done' && !(s.includes('done') || s.includes('complete'))) return false;
                if (statusFilter === 'in_progress' && !(s.includes('progress') || s.includes('review'))) return false;
                if (statusFilter === 'todo' && !(s.includes('pending') || s.includes('todo') || s.includes('backlog'))) return false;
                if (statusFilter === 'blocked' && !s.includes('block')) return false;
            }

            // Project filter
            if (projectFilter !== 'all') {
                if (r.project !== projectFilter) return false;
            }

            return true;
        });

        // Sort
        result.sort((a, b) => {
            let valA = a[sortField];
            let valB = b[sortField];

            if (typeof valA === 'string') valA = valA.toLowerCase();
            if (typeof valB === 'string') valB = valB.toLowerCase();

            if (valA < valB) return sortAsc ? -1 : 1;
            if (valA > valB) return sortAsc ? 1 : -1;
            return 0;
        });

        return result;
    }, [rows, searchQuery, statusFilter, projectFilter, sortField, sortAsc]);

    const handleSort = (field) => {
        if (sortField === field) {
            setSortAsc(!sortAsc);
        } else {
            setSortField(field);
            setSortAsc(true);
        }
    };

    const toggleSelectAll = () => {
        if (selectedKeys.size === filteredRows.length) {
            setSelectedKeys(new Set());
        } else {
            setSelectedKeys(new Set(filteredRows.map((r) => r.key || r.index)));
        }
    };

    const toggleSelectRow = (key, e) => {
        e.stopPropagation();
        setSelectedKeys((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const toggleExpandRow = (key) => {
        setExpandedRowKey((prev) => (prev === key ? null : key));
    };

    const copyRowKey = (key, text, e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(`${key}: ${text}`);
        setCopiedKey(key);
        toast?.success?.(`Copied ${key} to clipboard`);
        setTimeout(() => setCopiedKey(null), 2000);
    };

    const copyTableMarkdown = () => {
        const targetRows = selectedKeys.size > 0
            ? rows.filter((r) => selectedKeys.has(r.key || r.index))
            : filteredRows;

        if (targetRows.length === 0) return;

        let md = '| Key | Type | Summary | Project | Priority | Status | Time Spent | Notes |\n';
        md += '|:---|:---|:---|:---|:---|:---|:---|:---|\n';
        targetRows.forEach((r) => {
            const cleanTitle = (r.title || '').replace(/\|/g, '/');
            const cleanProject = (r.project || 'General').replace(/\|/g, '/');
            const cleanNotes = (r.notes || '').replace(/\|/g, '/');
            md += `| ${r.key || `#${r.index}`} | ${r.type || 'Task'} | ${cleanTitle} | ${cleanProject} | ${r.priority || 'Medium'} | ${r.status} | ${r.time_spent || '—'} | ${cleanNotes} |\n`;
        });

        navigator.clipboard.writeText(md);
        toast?.success?.(`Copied ${targetRows.length} deliverables in Markdown table format!`);
    };

    const copyJiraMarkup = () => {
        const targetRows = selectedKeys.size > 0
            ? rows.filter((r) => selectedKeys.has(r.key || r.index))
            : filteredRows;

        if (targetRows.length === 0) return;

        let jira = '|| Key || Type || Summary || Project || Priority || Status || Time || Notes ||\n';
        targetRows.forEach((r) => {
            const cleanTitle = (r.title || '').replace(/\|/g, '/');
            const cleanProject = (r.project || 'General').replace(/\|/g, '/');
            const cleanNotes = (r.notes || '').replace(/\|/g, '/');
            jira += `| ${r.key || `#${r.index}`} | ${r.type || 'Task'} | ${cleanTitle} | ${cleanProject} | ${r.priority || 'Medium'} | {color:${r.status === 'Completed' ? 'green' : r.status === 'In Progress' ? 'blue' : 'gray'}}${r.status}{color} | ${r.time_spent || '—'} | ${cleanNotes} |\n`;
        });

        navigator.clipboard.writeText(jira);
        toast?.success?.(`Copied ${targetRows.length} deliverables in Jira wiki markup!`);
    };

    const copyCSV = () => {
        const targetRows = selectedKeys.size > 0
            ? rows.filter((r) => selectedKeys.has(r.key || r.index))
            : filteredRows;

        if (targetRows.length === 0) return;

        let csv = 'Key,Type,Summary,Project,Priority,Status,Time Spent,Notes\n';
        targetRows.forEach((r) => {
            const escape = (str) => `"${String(str || '').replace(/"/g, '""')}"`;
            csv += [
                escape(r.key || `#${r.index}`),
                escape(r.type || 'Task'),
                escape(r.title),
                escape(r.project),
                escape(r.priority || 'Medium'),
                escape(r.status),
                escape(r.time_spent),
                escape(r.notes),
            ].join(',') + '\n';
        });

        navigator.clipboard.writeText(csv);
        toast?.success?.(`Copied ${targetRows.length} deliverables as CSV!`);
    };

    return (
        <div className={`space-y-3 font-sans ${className}`}>
            {/* Jira Board / List Header Toolbar */}
            <div className="rounded-xl border border-line bg-panel p-4 shadow-xs space-y-3.5">
                {/* Top row: Title, Sprint-like progress bar, and Quick actions */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
                            <TableIcon className="h-4 w-4" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-sm font-bold tracking-tight text-ink-bright">
                                    Work Deliverables & Issues
                                </h2>
                                <span className="inline-flex items-center rounded-full bg-surface-subtle px-2 py-0.5 text-[10px] font-mono font-bold text-muted border border-line">
                                    {metrics.total} issues
                                </span>
                            </div>
                            <p className="text-[11px] text-muted">
                                {companyName || 'Workspace'} · {periodStart || 'Period'} {periodEnd ? `→ ${periodEnd}` : ''}
                            </p>
                        </div>
                    </div>

                    {/* Jira-style resolution progress pill */}
                    <div className="flex items-center gap-3">
                        <div className="hidden sm:flex flex-col items-end gap-1">
                            <div className="flex items-center gap-2 text-[11px] font-mono font-bold">
                                <span className="text-emerald-600 dark:text-emerald-400">{metrics.donePct}% Done</span>
                                <span className="text-muted font-normal">({metrics.done}/{metrics.total})</span>
                            </div>
                            {/* Segmented Jira Progress Bar */}
                            <div className="flex h-2 w-36 overflow-hidden rounded-full bg-surface-subtle border border-line">
                                <div
                                    style={{ width: `${metrics.donePct}%` }}
                                    className="bg-emerald-500 transition-all duration-300"
                                    title={`Done: ${metrics.done}`}
                                />
                                <div
                                    style={{ width: `${metrics.inProgressPct}%` }}
                                    className="bg-blue-500 transition-all duration-300"
                                    title={`In Progress: ${metrics.inProgress}`}
                                />
                                <div
                                    style={{ width: `${metrics.todoPct}%` }}
                                    className="bg-slate-300 dark:bg-slate-700 transition-all duration-300"
                                    title={`To Do: ${metrics.todo}`}
                                />
                                <div
                                    style={{ width: `${metrics.blockedPct}%` }}
                                    className="bg-rose-500 transition-all duration-300"
                                    title={`Blocked: ${metrics.blocked}`}
                                />
                            </div>
                        </div>

                        {/* Density toggle & export dropdown */}
                        <div className="flex items-center gap-1.5 border border-line rounded-lg p-1 bg-surface-subtle/50">
                            <button
                                type="button"
                                onClick={() => setDensity('comfortable')}
                                className={`px-2 py-1 text-[11px] font-semibold rounded cursor-pointer transition-colors ${
                                    density === 'comfortable' ? 'bg-panel text-ink-bright shadow-2xs' : 'text-muted hover:text-ink'
                                }`}
                                title="Comfortable row height"
                            >
                                Comfortable
                            </button>
                            <button
                                type="button"
                                onClick={() => setDensity('compact')}
                                className={`px-2 py-1 text-[11px] font-semibold rounded cursor-pointer transition-colors ${
                                    density === 'compact' ? 'bg-panel text-ink-bright shadow-2xs' : 'text-muted hover:text-ink'
                                }`}
                                title="Compact Jira table view"
                            >
                                Compact
                            </button>
                        </div>

                        {/* Export Menu Buttons */}
                        <div className="flex items-center gap-1">
                            {onAddDeliverable && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setNewTitle('');
                                        setNewProject(projectsList[0] || 'General');
                                        setNewType('task');
                                        setNewStatus('Completed');
                                        setNewPriority('medium');
                                        setNewTimeSpent('');
                                        setNewNotes('');
                                        setShowAddModal(true);
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white cursor-pointer transition-colors shadow-2xs mr-1"
                                    title="Add a custom deliverable into this table"
                                >
                                    <Plus className="h-3 w-3" />
                                    <span>Add Deliverable</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={copyTableMarkdown}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-panel text-ink cursor-pointer transition-colors"
                                title="Copy as Markdown Table"
                            >
                                <Copy className="h-3 w-3 text-accent-text" />
                                <span className="hidden md:inline">Markdown</span>
                            </button>
                            <button
                                type="button"
                                onClick={copyJiraMarkup}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-panel text-ink cursor-pointer transition-colors"
                                title="Copy in Jira Wiki markup"
                            >
                                <Share2 className="h-3 w-3 text-blue-500" />
                                <span className="hidden md:inline">Jira Format</span>
                            </button>
                            <button
                                type="button"
                                onClick={copyCSV}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-panel text-ink cursor-pointer transition-colors"
                                title="Copy CSV"
                            >
                                <Download className="h-3 w-3 text-muted" />
                                <span className="hidden md:inline">CSV</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Bottom row: Search filter, Status quick-pills, and Project dropdown */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-line/60">
                    {/* Left: Jira live search and filter pills */}
                    <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
                        <div className="relative flex-1 max-w-xs">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted pointer-events-none" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Filter issues by key, summary, project..."
                                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-line bg-surface text-xs text-ink placeholder:text-muted-dim focus:outline-none focus:border-blue-500 transition-colors"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink text-xs cursor-pointer"
                                >
                                    ×
                                </button>
                            )}
                        </div>

                        {/* Status quick filters (Jira style) */}
                        <div className="flex items-center gap-1 overflow-x-auto py-0.5 text-[11px]">
                            {[
                                { id: 'all', label: 'All', count: metrics.total },
                                { id: 'done', label: 'Done', count: metrics.done, tone: 'text-emerald-600 dark:text-emerald-400' },
                                { id: 'in_progress', label: 'In Progress', count: metrics.inProgress, tone: 'text-blue-600 dark:text-blue-400' },
                                { id: 'todo', label: 'To Do', count: metrics.todo, tone: 'text-slate-500' },
                                { id: 'blocked', label: 'Blocked', count: metrics.blocked, tone: 'text-rose-600 dark:text-rose-400' },
                            ].map((btn) => (
                                <button
                                    key={btn.id}
                                    type="button"
                                    onClick={() => setStatusFilter(btn.id)}
                                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                                        statusFilter === btn.id
                                            ? 'bg-blue-600 text-white shadow-2xs'
                                            : 'bg-surface-subtle/80 text-muted hover:text-ink hover:bg-surface-subtle'
                                    }`}
                                >
                                    <span>{btn.label}</span>
                                    <span className={`text-[10px] font-mono px-1 rounded-full ${
                                        statusFilter === btn.id ? 'bg-white/20 text-white' : btn.tone || 'text-muted'
                                    }`}>
                                        {btn.count}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Right: Project selector filter */}
                    {projectsList.length > 1 && (
                        <div className="flex items-center gap-1.5 text-xs">
                            <span className="text-[11px] text-muted font-semibold hidden sm:inline">Project:</span>
                            <select
                                value={projectFilter}
                                onChange={(e) => setProjectFilter(e.target.value)}
                                className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-blue-500"
                            >
                                <option value="all">All Projects ({projectsList.length})</option>
                                {projectsList.map((p) => (
                                    <option key={p} value={p}>
                                        {p}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>

                {/* Batch selection bar if any rows are selected */}
                {selectedKeys.size > 0 && (
                    <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-blue-500/10 border border-blue-500/30 text-xs">
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                            {selectedKeys.size} of {filteredRows.length} deliverables selected
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={copyTableMarkdown}
                                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                                Copy Selected as Markdown
                            </button>
                            <span className="text-muted">•</span>
                            <button
                                type="button"
                                onClick={copyJiraMarkup}
                                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                                Copy in Jira format
                            </button>
                            <span className="text-muted">•</span>
                            <button
                                type="button"
                                onClick={() => setSelectedKeys(new Set())}
                                className="text-muted hover:text-ink cursor-pointer"
                            >
                                Deselect
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Jira Table */}
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161a23] shadow-xs">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        {/* Table Header: Atlassian Jira List styling */}
                        <thead className="bg-slate-50/90 dark:bg-slate-900/90 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px] select-none border-b border-slate-200 dark:border-slate-800">
                            <tr>
                                <th className="w-8 px-3 py-2.5 text-center">
                                    <input
                                        type="checkbox"
                                        checked={filteredRows.length > 0 && selectedKeys.size === filteredRows.length}
                                        onChange={toggleSelectAll}
                                        className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                        title="Select all"
                                    />
                                </th>
                                <th
                                    onClick={() => handleSort('type')}
                                    className="w-8 px-2 py-2.5 text-center cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60"
                                    title="Issue Type"
                                >
                                    T
                                </th>
                                <th
                                    onClick={() => handleSort('key')}
                                    className="w-24 px-3 py-2.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60"
                                >
                                    <div className="flex items-center gap-1">
                                        <span>Key</span>
                                        <ArrowUpDown className="h-2.5 w-2.5 opacity-60" />
                                    </div>
                                </th>
                                <th
                                    onClick={() => handleSort('title')}
                                    className="px-3.5 py-2.5 min-w-[260px] cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60"
                                >
                                    <div className="flex items-center gap-1">
                                        <span>Summary / Deliverable</span>
                                        <ArrowUpDown className="h-2.5 w-2.5 opacity-60" />
                                    </div>
                                </th>
                                <th
                                    onClick={() => handleSort('project')}
                                    className="w-36 px-3 py-2.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60"
                                >
                                    <div className="flex items-center gap-1">
                                        <span>Project</span>
                                        <ArrowUpDown className="h-2.5 w-2.5 opacity-60" />
                                    </div>
                                </th>
                                <th
                                    onClick={() => handleSort('priority')}
                                    className="w-16 px-2.5 py-2.5 text-center cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60"
                                    title="Priority"
                                >
                                    <div className="flex items-center justify-center gap-1">
                                        <span>P</span>
                                        <ArrowUpDown className="h-2.5 w-2.5 opacity-60" />
                                    </div>
                                </th>
                                <th
                                    onClick={() => handleSort('status')}
                                    className="w-32 px-3 py-2.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60"
                                >
                                    <div className="flex items-center gap-1">
                                        <span>Status</span>
                                        <ArrowUpDown className="h-2.5 w-2.5 opacity-60" />
                                    </div>
                                </th>
                                <th className="w-28 px-3 py-2.5">
                                    <span>Assignee</span>
                                </th>
                                <th
                                    onClick={() => handleSort('time_spent')}
                                    className="w-24 px-3 py-2.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60"
                                >
                                    <div className="flex items-center gap-1">
                                        <span>Time</span>
                                        <ArrowUpDown className="h-2.5 w-2.5 opacity-60" />
                                    </div>
                                </th>
                                <th className="px-3 py-2.5 min-w-[160px]">
                                    <span>Notes / Timeline</span>
                                </th>
                                <th className="w-10 px-2 py-2.5 text-center">
                                    <span className="sr-only">Actions</span>
                                </th>
                            </tr>
                        </thead>

                        {/* Table Body */}
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                            {filteredRows.length === 0 ? (
                                <tr>
                                    <td colSpan={11} className="py-12 text-center text-xs text-muted">
                                        <div className="flex flex-col items-center justify-center gap-2">
                                            <AlertCircle className="h-6 w-6 text-muted-dim" />
                                            <p className="font-semibold text-ink-bright">No matching deliverables found</p>
                                            <p className="text-[11px] text-muted max-w-xs">
                                                {searchQuery || statusFilter !== 'all' || projectFilter !== 'all'
                                                    ? 'Try resetting your search filters or status selection.'
                                                    : 'No deliverables recorded for this period yet.'}
                                            </p>
                                            {(searchQuery || statusFilter !== 'all' || projectFilter !== 'all') && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSearchQuery('');
                                                        setStatusFilter('all');
                                                        setProjectFilter('all');
                                                    }}
                                                    className="mt-1 text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                                                >
                                                    Clear all filters
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredRows.map((row) => {
                                    const rowKey = row.key || row.index;
                                    const isSelected = selectedKeys.has(rowKey);
                                    const isExpanded = expandedRowKey === rowKey;
                                    const paddingY = density === 'compact' ? 'py-1.5' : 'py-2.5';
                                    const projectInitials = getProjectInitials(row.project || 'General');
                                    const projectColor = getProjectColor(row.project || 'General');
                                    const userInitials = getUserInitials(row.assignee || ownerName || 'Staff');

                                    return (
                                        <tr
                                            key={rowKey}
                                            onClick={() => toggleExpandRow(rowKey)}
                                            className={`group transition-colors cursor-pointer border-l-3 ${
                                                isExpanded
                                                    ? 'bg-blue-50/70 dark:bg-blue-950/30 border-l-blue-600'
                                                    : isSelected
                                                    ? 'bg-blue-50/40 dark:bg-blue-950/20 border-l-blue-500'
                                                    : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40 border-l-transparent hover:border-l-blue-500'
                                            }`}
                                        >
                                            {/* Checkbox */}
                                            <td className={`px-3 ${paddingY} text-center`} onClick={(e) => e.stopPropagation()}>
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={(e) => toggleSelectRow(rowKey, e)}
                                                    className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                                />
                                            </td>

                                            {/* Type */}
                                            <td className={`px-2 ${paddingY} text-center`}>
                                                <JiraTypeIcon type={row.type} />
                                            </td>

                                            {/* Key */}
                                            <td className={`px-3 ${paddingY} whitespace-nowrap`}>
                                                <button
                                                    type="button"
                                                    onClick={(e) => copyRowKey(row.key || `#${row.index}`, row.title, e)}
                                                    className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer group-hover:text-blue-700 dark:group-hover:text-blue-300"
                                                    title={`Copy ${row.key || `#${row.index}`}`}
                                                >
                                                    {copiedKey === (row.key || `#${row.index}`) ? (
                                                        <Check className="h-3 w-3 text-emerald-500" />
                                                    ) : null}
                                                    <span>{row.key || `#${row.index}`}</span>
                                                </button>
                                            </td>

                                            {/* Summary / Deliverable Title */}
                                            <td className={`px-3.5 ${paddingY}`}>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs line-clamp-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                                        {row.title}
                                                    </span>
                                                    {row.status === 'Blocked' && (
                                                        <span className="shrink-0 rounded px-1.5 py-0.2 bg-rose-500/10 text-rose-600 text-[9px] font-bold uppercase tracking-wider">
                                                            Blocker
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Project Avatar & Name */}
                                            <td className={`px-3 ${paddingY} whitespace-nowrap`}>
                                                <div className="flex items-center gap-1.5" title={row.project || 'General'}>
                                                    <span className={`flex h-4.5 w-4.5 items-center justify-center rounded-[3px] text-[9px] font-bold ${projectColor} shrink-0`}>
                                                        {projectInitials}
                                                    </span>
                                                    <span className="text-[11px] text-slate-700 dark:text-slate-300 truncate max-w-[100px]">
                                                        {row.project || 'General'}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Priority */}
                                            <td className={`px-2.5 ${paddingY} text-center`}>
                                                <JiraPriorityIcon priority={row.priority} />
                                            </td>

                                            {/* Status Lozenge */}
                                            <td className={`px-3 ${paddingY} whitespace-nowrap`}>
                                                <JiraStatusLozenge status={row.status} />
                                            </td>

                                            {/* Assignee Avatar */}
                                            <td className={`px-3 ${paddingY} whitespace-nowrap`}>
                                                <div className="flex items-center gap-1.5">
                                                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[9px] font-bold border border-slate-300 dark:border-slate-600 shrink-0">
                                                        {userInitials}
                                                    </span>
                                                    <span className="text-[11px] text-slate-600 dark:text-slate-400 truncate max-w-[70px]">
                                                        {row.assignee || ownerName || 'Staff'}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Time Spent */}
                                            <td className={`px-3 ${paddingY} font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap`}>
                                                {row.time_spent && row.time_spent !== '—' ? (
                                                    <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold">
                                                        <Clock className="h-3 w-3" />
                                                        {row.time_spent}
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-400">—</span>
                                                )}
                                            </td>

                                            {/* Notes / Timeline */}
                                            <td className={`px-3 ${paddingY} text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[200px]`}>
                                                {row.notes || '—'}
                                            </td>

                                            {/* Expand Icon */}
                                            <td className={`px-2 ${paddingY} text-center`}>
                                                <ChevronRight
                                                    className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                                                        isExpanded ? 'rotate-90 text-blue-600' : 'group-hover:translate-x-0.5'
                                                    }`}
                                                />
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Expanded Jira Issue Details Drawer (Shown when a row is clicked) */}
                {expandedRowKey && (
                    (() => {
                        const row = rows.find((r) => (r.key || r.index) === expandedRowKey);
                        if (!row) return null;

                        return (
                            <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#12151d] p-4.5 animate-fade-in">
                                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-line/60">
                                    <div className="flex items-center gap-2">
                                        <JiraTypeIcon type={row.type} />
                                        <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                                            {row.key || `#${row.index}`}
                                        </span>
                                        <h3 className="text-sm font-bold text-ink-bright">{row.title}</h3>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <JiraStatusLozenge status={row.status} />
                                        <button
                                            type="button"
                                            onClick={() => setExpandedRowKey(null)}
                                            className="text-xs text-muted hover:text-ink font-semibold px-2 py-0.5 rounded border border-line bg-surface cursor-pointer"
                                        >
                                            Close Detail
                                        </button>
                                    </div>
                                </div>

                                <div className="mt-3 grid gap-3 sm:grid-cols-4 text-xs">
                                    <div className="p-2.5 rounded-lg border border-line bg-surface">
                                        <span className="text-[10px] font-mono uppercase text-muted">Project</span>
                                        <p className="mt-0.5 font-bold text-ink truncate">{row.project || 'General'}</p>
                                    </div>
                                    <div className="p-2.5 rounded-lg border border-line bg-surface">
                                        <span className="text-[10px] font-mono uppercase text-muted">Priority</span>
                                        <div className="mt-0.5 flex items-center gap-1 font-bold capitalize text-ink">
                                            <JiraPriorityIcon priority={row.priority} />
                                            <span>{row.priority || 'Medium'}</span>
                                        </div>
                                    </div>
                                    <div className="p-2.5 rounded-lg border border-line bg-surface">
                                        <span className="text-[10px] font-mono uppercase text-muted">Tracked Time</span>
                                        <p className="mt-0.5 font-mono font-bold text-blue-600 dark:text-blue-400">
                                            {row.time_spent || 'Not recorded'}
                                        </p>
                                    </div>
                                    <div className="p-2.5 rounded-lg border border-line bg-surface">
                                        <span className="text-[10px] font-mono uppercase text-muted">Assignee</span>
                                        <p className="mt-0.5 font-bold text-ink truncate">{row.assignee || ownerName || 'Staff'}</p>
                                    </div>
                                </div>

                                {row.notes && (
                                    <div className="mt-3 p-3 rounded-lg border border-line bg-surface text-xs">
                                        <span className="text-[10px] font-mono uppercase text-muted">Notes / Details</span>
                                        <p className="mt-1 text-ink-bright leading-relaxed">{row.notes}</p>
                                    </div>
                                )}
                            </div>
                        );
                    })()
                )}

                {/* Table Footer: Item counts and Jira shortcuts */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-50/80 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    <div className="flex items-center gap-2">
                        <span>Showing {filteredRows.length} of {rows.length} deliverables</span>
                        {filteredRows.length !== rows.length && (
                            <span className="text-blue-600 dark:text-blue-400 font-semibold">(filtered)</span>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="hidden sm:inline">Tip: Click any row to expand full Jira details</span>
                    </div>
                </div>
            </div>

            {/* Add Deliverable Modal */}
            {showAddModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fade-in">
                    <div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-panel p-6 shadow-2xl transition-all">
                        <div className="flex items-center justify-between pb-3 border-b border-line/60">
                            <div className="flex items-center gap-2">
                                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
                                    <Plus className="h-4 w-4" />
                                </div>
                                <h3 className="text-sm font-bold text-ink-bright">Add Work Deliverable</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowAddModal(false)}
                                className="rounded-lg p-1 text-muted hover:text-ink cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                if (!newTitle.trim()) return;

                                onAddDeliverable?.({
                                    title: newTitle.trim(),
                                    project: newProject.trim() || 'General',
                                    type: newType,
                                    status: newStatus,
                                    priority: newPriority,
                                    time_spent: newTimeSpent.trim() || '—',
                                    notes: newNotes.trim() || 'Manually added',
                                });

                                setShowAddModal(false);
                            }}
                            className="mt-4 space-y-3 text-xs"
                        >
                            <div>
                                <label className="block text-[11px] font-bold text-ink-bright mb-1">
                                    Deliverable Title / Summary <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={newTitle}
                                    onChange={(e) => setNewTitle(e.target.value)}
                                    placeholder="e.g. Implement user dashboard charts"
                                    className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink focus:border-blue-500 focus:outline-none"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-semibold text-muted mb-1">
                                        Project
                                    </label>
                                    <input
                                        type="text"
                                        value={newProject}
                                        onChange={(e) => setNewProject(e.target.value)}
                                        placeholder="Project name"
                                        list="jira-project-suggestions"
                                        className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-blue-500 focus:outline-none"
                                    />
                                    <datalist id="jira-project-suggestions">
                                        {projectsList.map((p) => (
                                            <option key={p} value={p} />
                                        ))}
                                    </datalist>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-semibold text-muted mb-1">
                                        Issue Type
                                    </label>
                                    <select
                                        value={newType}
                                        onChange={(e) => setNewType(e.target.value)}
                                        className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-blue-500 focus:outline-none"
                                    >
                                        <option value="task">Task</option>
                                        <option value="story">Story</option>
                                        <option value="bug">Bug</option>
                                        <option value="deliverable">Deliverable</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-semibold text-muted mb-1">
                                        Status
                                    </label>
                                    <select
                                        value={newStatus}
                                        onChange={(e) => setNewStatus(e.target.value)}
                                        className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-blue-500 focus:outline-none"
                                    >
                                        <option value="Completed">Done</option>
                                        <option value="In Progress">In Progress</option>
                                        <option value="Pending">To Do</option>
                                        <option value="Blocked">Blocked</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-semibold text-muted mb-1">
                                        Priority
                                    </label>
                                    <select
                                        value={newPriority}
                                        onChange={(e) => setNewPriority(e.target.value)}
                                        className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-blue-500 focus:outline-none"
                                    >
                                        <option value="urgent">Highest / Blocker</option>
                                        <option value="high">High</option>
                                        <option value="medium">Medium</option>
                                        <option value="low">Low</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-semibold text-muted mb-1">
                                        Time Spent
                                    </label>
                                    <input
                                        type="text"
                                        value={newTimeSpent}
                                        onChange={(e) => setNewTimeSpent(e.target.value)}
                                        placeholder="e.g. 1h 30m"
                                        className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-blue-500 focus:outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-semibold text-muted mb-1">
                                        Notes / Timeline
                                    </label>
                                    <input
                                        type="text"
                                        value={newNotes}
                                        onChange={(e) => setNewNotes(e.target.value)}
                                        placeholder="e.g. Completed today"
                                        className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-blue-500 focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-line/60">
                                <button
                                    type="button"
                                    onClick={() => setShowAddModal(false)}
                                    className="px-3 py-1.5 rounded-lg border border-line bg-surface text-ink text-xs font-semibold hover:bg-surface-subtle cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                                >
                                    Add Deliverable
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

