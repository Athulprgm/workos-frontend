import { testAccounts } from '../lib/testAccounts';
import { useCallback, useEffect, useState, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
    FolderKanban,
    Plus,
    LayoutGrid,
    List,
    Search,
    Calendar,
    Clock,
    CheckCircle2,
    AlertCircle,
    Archive,
    RotateCcw,
    Edit2,
    Trash2,
    ExternalLink,
    Building2,
    ArrowUpDown,
} from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Field, ProgressBar, Select, Spinner, SearchField, Textarea } from '../components/ui';
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmModal';
import { api } from '../lib/api';
import { useWorkspace } from '../lib/workspace';
import { formatDate, humanise } from '../lib/format';

const STATUSES = ['planning', 'in_progress', 'on_hold', 'completed', 'ready_for_delivery', 'cancelled'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

const STATUS_TONE = {
    planning: 'soft',
    in_progress: 'accent',
    on_hold: 'neutral',
    completed: 'neutral',
    ready_for_delivery: 'soft',
    cancelled: 'neutral',
    active: 'accent',
    paused: 'soft',
    archived: 'neutral',
};

const PRIORITY_TONE = {
    urgent: 'accent',
    high: 'soft',
    medium: 'neutral',
    low: 'neutral',
};

export default function Projects() {
    const toast = useToast();
    const confirm = useConfirm();
    const location = useLocation();
    const navigate = useNavigate();
    const handoffsPage = location.pathname.endsWith('/testing-handoffs');
    const { currentWorkspace, currentWorkspaceId, workspaces } = useWorkspace();
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [notice, setNotice] = useState(null);
    const [listError, setListError] = useState(null);

    // Filter & view mode states
    const [viewMode, setViewMode] = useState(handoffsPage ? 'handoffs' : 'grid'); // 'grid', 'table', or 'handoffs'
    const [statusFilter, setStatusFilter] = useState('');
    const [priorityFilter, setPriorityFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [includeArchived, setIncludeArchived] = useState(false);
    const [sortBy, setSortBy] = useState('-created_at');

    // Create / Edit modal
    const [handoff, setHandoff] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [editingProject, setEditingProject] = useState(null);
    const [form, setForm] = useState({
        name: '',
        description: '',
        workspace_id: '',
        status: 'in_progress',
        priority: 'medium',
        tech_stack: '',
        start_date: '',
        due_at: '',
        notes: '',
        testing_url: '',
        testing_modules: [],
        accounts: [],
        testing_notes: '',
        build_version: 'v1.0',
        environment: 'staging',
        build_priority: 'medium',
        build_due_date: '',
        tester_id: '',
        release_notes: '',
        changes: '',
        instructions: '',
        known_issues: '',
        readiness_checklist: { deployment: false, url: false, login: false },
        extra_links: [],
    });
    const [saving, setSaving] = useState(false);
    const [availableTesters, setAvailableTesters] = useState([]);

    useEffect(() => {
        setViewMode(handoffsPage ? 'handoffs' : 'grid');
    }, [handoffsPage]);

    const load = useCallback(async () => {
        setLoading(true);
        setListError(null);

        try {
            const params = {
                workspace_id: currentWorkspaceId,
                status: viewMode === 'handoffs' ? 'completed' : statusFilter || undefined,
                priority: priorityFilter || undefined,
                q: searchQuery || undefined,
                // Laravel's boolean validator accepts 1/0 query strings, but not "true".
                include_archived: includeArchived ? 1 : undefined,
                sort: sortBy,
                per_page: 50,
            };

            const { data } = await api.projects.list(params);
            setProjects(data || []);
        } catch (error) {
            setListError(error.message);
        } finally {
            setLoading(false);
        }
    }, [viewMode, currentWorkspaceId, statusFilter, priorityFilter, searchQuery, includeArchived, sortBy]);

    useEffect(() => {
        load();
    }, [load]);

    const openCreate = () => {
        setHandoff(false);
        setEditingProject(null);
        setForm({
            name: '',
            description: '',
            workspace_id: currentWorkspace?.id !== 'all' ? currentWorkspace?.id : workspaces[0]?.id || '',
            status: 'in_progress',
            priority: 'medium',
            tech_stack: 'React, Laravel',
            start_date: new Date().toISOString().split('T')[0],
            due_at: '',
            notes: '',
            testing_url: '',
            testing_modules: [],
            accounts: [],
            testing_notes: '',
            build_version: 'v1.0', environment: 'staging', build_priority: 'medium', build_due_date: '', tester_id: '',
            release_notes: '', changes: '', instructions: '', known_issues: '',
            readiness_checklist: { deployment: false, url: false, login: false }, extra_links: [],
        });
        setAvailableTesters([]);
        setShowModal(true);
    };

    const openEdit = (p, forTesting = false) => {
        setHandoff(forTesting);
        setEditingProject(p);
        setForm({
            name: p.name,
            description: p.description || '',
            workspace_id: p.workspace_id || currentWorkspace?.id || '',
            status: p.status || 'in_progress',
            priority: p.priority || 'medium',
            tech_stack: Array.isArray(p.tech_stack) ? p.tech_stack.join(', ') : '',
            start_date: p.start_date ? p.start_date.split('T')[0] : '',
            due_at: p.due_at ? p.due_at.split('T')[0] : '',
            notes: p.notes || '',
            testing_url: p.testing_url || '',
            testing_modules: Array.isArray(p.testing_modules) ? p.testing_modules : [],
            accounts: testAccounts(p.testing_credentials).map(account => ({ ...account, key: crypto.randomUUID() })),
            testing_notes: p.testing_notes || '',
            build_version: 'v1.0', environment: 'staging', build_priority: 'medium', build_due_date: '', tester_id: '',
            release_notes: '', changes: '', instructions: '', known_issues: '',
            readiness_checklist: { deployment: false, url: false, login: false }, extra_links: [],
        });
        if (forTesting) {
            api.testing.testers(p.id).then((response) => setAvailableTesters(response.data || [])).catch(() => setAvailableTesters([]));
        }
        setShowModal(true);
    };

    const addModule = () => {
        if (form.testing_modules.length >= 100) return;
        const nextNumber = form.testing_modules.length + 1;
        let name = `Module ${nextNumber}`;
        while (form.testing_modules.includes(name)) name = `Module ${Number(name.replace('Module ', '')) + 1}`;
        setForm((current) => ({ ...current, testing_modules: [...current.testing_modules, name] }));
    };

    const addModuleCredential = (module) => {
        if (form.accounts.length >= 50) return;
        setForm((current) => ({ ...current, accounts: [...current.accounts, { key: crypto.randomUUID(), label: '', module, role: '', login_url: '', username: '', password: '', notes: '' }] }));
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.name.trim()) return;

        setSaving(true);
        setListError(null);

        try {
            if (handoff) {
                const links = [{ name: 'Application', type: 'website', url: form.testing_url.trim() }];
                await api.projects.createTestBuild(editingProject.id, {
                    version: form.build_version.trim(), environment: form.environment, priority: form.build_priority,
                    due_date: form.build_due_date || null, tester_id: form.tester_id ? Number(form.tester_id) : null,
                    links: [...links, ...form.extra_links.filter((link) => link.url.trim()).map(({ name, type, url }) => ({ name, type, url: url.trim() }))],
                    modules: form.testing_modules,
                    credentials: form.accounts.map(({ label, username, password, module, role, login_url, notes }) => ({ label, username, password, module: module || null, role, login_url, notes })),
                    release_notes: form.release_notes || null, changes: form.changes || null,
                    instructions: form.instructions.trim(), known_issues: form.known_issues || null,
                    readiness_checklist: form.readiness_checklist,
                });
                toast.success('Test build sent to QA.');
                setShowModal(false);
                await load();
                return;
            }
            const payload = {
                name: form.name.trim(),
                description: form.description.trim() || null,
                workspace_id: form.workspace_id ? Number(form.workspace_id) : undefined,
                status: form.status,
                priority: form.priority,
                tech_stack: form.tech_stack
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                start_date: form.start_date || null,
                due_at: form.due_at || null,
                notes: form.notes || null,
            };

            if (editingProject) {
                await api.projects.update(editingProject.id, payload);
                toast.success(`Project "${form.name}" updated.`);
            } else {
                await api.projects.create(payload);
                toast.success(`Project "${form.name}" created.`);
            }

            setShowModal(false);
            await load();
        } catch (error) {
            toast.error(error.message || 'Failed to save project.');
            setListError(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleArchiveToggle = async (p) => {
        const isArchiving = !p.archived_at;
        try {
            await api.projects.update(p.id, {
                archived_at: isArchiving ? new Date().toISOString() : null,
            });
            toast.info(isArchiving ? `Archived "${p.name}".` : `Restored "${p.name}".`);
            await load();
        } catch (err) {
            toast.error(err.message || 'Failed to update project status.');
            setListError(err.message);
        }
    };

    const remove = async (p) => {
        const ok = await confirm({
            title: 'Delete Project',
            message: `Are you sure you want to delete "${p.name}" and all associated tasks? This cannot be undone.`,
            confirmText: 'Delete Project',
            tone: 'danger',
        });
        if (!ok) return;

        try {
            await api.projects.remove(p.id);
            toast.success(`Deleted project "${p.name}".`);
            await load();
        } catch (err) {
            toast.error(err.message || 'Failed to delete project.');
            setListError(err.message);
        }
    };

    return (
        <div className="flex flex-col gap-6 animate-fade-in">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-line/60">
                <div>
                    <div className="flex items-center gap-2">
                        <FolderKanban className="h-5 w-5 text-accent-text" />
                        <h1 className="text-xl font-bold tracking-tight text-ink-bright">
                            {handoffsPage ? 'Testing handoffs' : 'Projects Portfolio'}
                        </h1>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                        {handoffsPage
                            ? 'Share completed builds, test accounts, and instructions with assigned testers.'
                            : `Active repositories, sprint deliverables, and milestone telemetry for ${currentWorkspace?.name || 'All Companies'}.`}
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    {/* View Switcher */}
                    {!handoffsPage && <div className="flex items-center border border-line rounded-lg p-0.5 bg-panel">
                        <button
                            type="button"
                            onClick={() => setViewMode('grid')}
                            className={`p-1.5 rounded cursor-pointer ${
                                viewMode === 'grid' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
                            }`}
                            title="Grid View"
                        >
                            <LayoutGrid className="h-3.5 w-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('table')}
                            className={`p-1.5 rounded cursor-pointer ${
                                viewMode === 'table' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
                            }`}
                            title="Table View"
                        >
                            <List className="h-3.5 w-3.5" />
                        </button>
                    </div>}

                    <Button variant="secondary" onClick={() => navigate(handoffsPage ? '/projects' : '/projects/testing-handoffs')}>{handoffsPage ? 'All projects' : 'Testing handoffs'}</Button>
                    {!handoffsPage && <Button onClick={openCreate} className="text-xs">
                        <Plus className="h-3.5 w-3.5 mr-1" /> New Project
                    </Button>}
                </div>
            </div>

            {notice && <Alert tone="success">{notice}</Alert>}
            {listError && <Alert tone="error">{listError}</Alert>}

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel p-3 shadow-xs">
                <div className="flex-1 min-w-[240px]">
                    <SearchField
                        placeholder="Search projects by name, description, tech stack..."
                        value={searchQuery}
                        onChange={(val) => setSearchQuery(val)}
                        onClear={() => setSearchQuery('')}
                    />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Select
                        disabled={viewMode === 'handoffs'} value={viewMode === 'handoffs' ? 'completed' : statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="text-xs font-mono"
                    >
                        <option value="">All Statuses</option>
                        {STATUSES.map((s) => (
                            <option key={s} value={s}>
                                {humanise(s)}
                            </option>
                        ))}
                    </Select>

                    <Select
                        value={priorityFilter}
                        onChange={(e) => setPriorityFilter(e.target.value)}
                        className="text-xs font-mono"
                    >
                        <option value="">All Priorities</option>
                        {PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                                {humanise(p)}
                            </option>
                        ))}
                    </Select>

                    <Select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="text-xs font-mono"
                    >
                        <option value="-created_at">Newest First</option>
                        <option value="name">Name (A-Z)</option>
                        <option value="due_at">Upcoming Deadline</option>
                    </Select>

                    <label className="flex items-center gap-1.5 text-xs text-muted cursor-pointer font-mono px-1">
                        <input
                            type="checkbox"
                            checked={includeArchived}
                            onChange={(e) => setIncludeArchived(e.target.checked)}
                            className="rounded border-line"
                        />
                        <span>Archived</span>
                    </label>
                </div>
            </div>

            {/* Projects List / Grid */}
            {loading ? (
                <div className="flex justify-center py-20">
                    <Spinner label="Loading projects" className="h-6 w-6 text-accent-text" />
                </div>
            ) : viewMode === 'handoffs' ? (
                <Card title="Completed projects" description="Send a completed build to its assigned testers.">
                    {!projects.length && <p>No completed projects match these filters.</p>}
                    {projects.filter(p => p.status === 'completed').map(p => (
                        <div key={p.id} className="flex items-center justify-between gap-3 border-b border-line py-3">
                            <span>{p.name}</span>
                            <Button size="sm" onClick={() => openEdit(p, true)}>{p.testing_url ? 'Update handoff' : 'Send to testing'}</Button>
                        </div>
                    ))}
                </Card>
            ) : projects.length === 0 ? (
                <EmptyState
                    title="No projects found"
                    description="Get started by creating your first software project, or tell Juju: 'Create a project called E-commerce Platform'."
                >
                    <Button onClick={openCreate} size="sm" className="mt-3">
                        <Plus className="h-3.5 w-3.5 mr-1" /> Create Project
                    </Button>
                </EmptyState>
            ) : viewMode === 'grid' ? (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {projects.map((p) => {
                        const progress = p.progress || 0;

                        return (
                            <div
                                key={p.id}
                                className="group relative flex flex-col justify-between rounded-xl border border-line bg-panel p-5 transition-all hover:border-line-strong hover:shadow-md"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        <Badge tone={STATUS_TONE[p.status] || 'neutral'} className="text-[10px] uppercase font-mono">
                                            {humanise(p.status)}
                                        </Badge>
                                        <Badge tone={PRIORITY_TONE[p.priority] || 'neutral'} className="text-[10px] uppercase font-mono">
                                            {humanise(p.priority || 'medium')}
                                        </Badge>
                                    </div>

                                    <h2 className="mt-3 text-base font-bold text-ink-bright group-hover:text-accent-text transition-colors">
                                        {p.name}
                                    </h2>

                                    {p.description && (
                                        <p className="mt-1 text-xs text-muted line-clamp-2 leading-relaxed font-sans">
                                            {p.description}
                                        </p>
                                    )}

                                    {/* Tech Stack Chips */}
                                    {p.tech_stack?.length > 0 && (
                                        <div className="mt-3 flex flex-wrap gap-1">
                                            {p.tech_stack.map((t) => (
                                                <span key={t} className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-mono text-muted border border-line">
                                                    {t}
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    {/* Progress Bar calculated from actual tasks */}
                                    <div className="mt-4 border-t border-line/60 pt-3">
                                        <div className="flex items-center justify-between text-[11px] font-mono mb-1.5">
                                            <span className="text-muted">Progress ({p.completed_tasks_count || 0}/{p.tasks_count || 0} tasks)</span>
                                            <span className="font-bold text-accent-text">{progress}%</span>
                                        </div>
                                        <div className="h-1.5 w-full rounded-full bg-surface overflow-hidden border border-line">
                                            <div
                                                className="h-full bg-gradient-to-r from-indigo-500 to-teal-400 transition-all duration-500"
                                                style={{ width: `${progress}%` }}
                                            />
                                        </div>
                                    </div>

                                    {/* Due date info */}
                                    {p.due_at && (
                                        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-muted font-mono">
                                            <Calendar className="h-3 w-3 text-muted" />
                                            <span>Deadline: {formatDate(p.due_at)}</span>
                                        </div>
                                    )}
                                </div>

                                <div className="mt-5 flex items-center justify-between gap-2 border-t border-line/60 pt-3">
                                    <Link to={`/tasks?project_id=${p.id}`} className="text-xs font-mono font-bold text-accent-text hover:underline flex items-center gap-1">
                                        View Tasks ({p.tasks_count || 0}) <ExternalLink className="h-3 w-3" />
                                    </Link>

                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => openEdit(p)}
                                            className="p-1.5 text-muted hover:text-ink rounded cursor-pointer"
                                            title="Edit Project"
                                        >
                                            <Edit2 className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleArchiveToggle(p)}
                                            className="p-1.5 text-muted hover:text-ink rounded cursor-pointer"
                                            title={p.archived_at ? 'Restore' : 'Archive'}
                                        >
                                            {p.archived_at ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => remove(p)}
                                            className="p-1.5 text-muted hover:text-danger rounded cursor-pointer"
                                            title="Delete Project"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                /* Table View */
                <div className="overflow-x-auto rounded-xl border border-line bg-panel">
                    <table className="w-full text-left text-xs font-mono">
                        <thead className="border-b border-line bg-surface/50 text-[10px] uppercase text-muted">
                            <tr>
                                <th className="px-4 py-3">Project Name</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Priority</th>
                                <th className="px-4 py-3">Progress</th>
                                <th className="px-4 py-3">Deadline</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line/40">
                            {projects.map((p) => (
                                <tr key={p.id} className="hover:bg-surface-subtle transition-colors">
                                    <td className="px-4 py-3">
                                        <p className="font-bold text-ink-bright">{p.name}</p>
                                        <p className="text-[11px] text-muted truncate max-w-xs">{p.description || 'No description'}</p>
                                    </td>
                                    <td className="px-4 py-3">
                                        <Badge tone={STATUS_TONE[p.status] || 'neutral'} className="text-[10px] uppercase">
                                            {humanise(p.status)}
                                        </Badge>
                                    </td>
                                    <td className="px-4 py-3">
                                        <Badge tone={PRIORITY_TONE[p.priority] || 'neutral'} className="text-[10px] uppercase">
                                            {humanise(p.priority || 'medium')}
                                        </Badge>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-2">
                                            <div className="h-1.5 w-24 rounded-full bg-surface overflow-hidden border border-line">
                                                <div className="h-full bg-accent" style={{ width: `${p.progress || 0}%` }} />
                                            </div>
                                            <span>{p.progress || 0}%</span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-muted">
                                        {p.due_at ? formatDate(p.due_at) : '—'}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <div className="flex items-center justify-end gap-1">
                                            <Link to={`/tasks?project_id=${p.id}`} className="p-1 text-muted hover:text-accent-text">
                                                <ExternalLink className="h-3.5 w-3.5" />
                                            </Link>
                                            <button onClick={() => openEdit(p)} className="p-1 text-muted hover:text-ink cursor-pointer">
                                                <Edit2 className="h-3.5 w-3.5" />
                                            </button>
                                            <button onClick={() => remove(p)} className="p-1 text-muted hover:text-danger cursor-pointer">
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Modal for Project Create / Edit */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs animate-fade-in sm:p-5">
                    <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-line bg-panel shadow-2xl">
                        <div className="shrink-0 border-b border-line/70 px-5 py-4 sm:px-6">
                        <h2 className="text-base font-bold text-ink-bright">
                            {handoff ? `Send to testing: ${editingProject.name}` : editingProject ? `Edit "${editingProject.name}"` : 'Create Software Project'}
                        </h2>
                        <p className="mt-1 text-xs text-muted">
                            {handoff ? 'Publish these details to assigned testers. Manage assignments in Testing > Tester access.' : 'Define project scope, company workspace, technology stack, and milestones.'}
                        </p>
                        </div>

                        <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col overflow-hidden">
                            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4 sm:px-6">
                            {!handoff && <>
                            <Field label="Project Name">
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Banking Software, E-commerce API"
                                    value={form.name}
                                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                                />
                            </Field>

                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Workspace / Company">
                                    <Select
                                        value={form.workspace_id}
                                        onChange={(e) => setForm({ ...form, workspace_id: e.target.value })}
                                        className="text-xs"
                                    >
                                        {workspaces.map((w) => (
                                            <option key={w.id} value={w.id}>
                                                {w.name} ({w.company_type?.replace('_', ' ')})
                                            </option>
                                        ))}
                                    </Select>
                                </Field>

                                <Field label="Project Status">
                                    <Select
                                        value={form.status}
                                        onChange={(e) => setForm({ ...form, status: e.target.value })}
                                        className="text-xs"
                                    >
                                        {STATUSES.map((s) => (
                                            <option key={s} value={s}>
                                                {humanise(s)}
                                            </option>
                                        ))}
                                    </Select>
                                </Field>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Priority">
                                    <Select
                                        value={form.priority}
                                        onChange={(e) => setForm({ ...form, priority: e.target.value })}
                                        className="text-xs"
                                    >
                                        {PRIORITIES.map((p) => (
                                            <option key={p} value={p}>
                                                {humanise(p)}
                                            </option>
                                        ))}
                                    </Select>
                                </Field>

                                <Field label="Tech Stack (Comma-separated)">
                                    <input
                                        type="text"
                                        placeholder="Laravel, React, PostgreSQL"
                                        value={form.tech_stack}
                                        onChange={(e) => setForm({ ...form, tech_stack: e.target.value })}
                                        className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                                    />
                                </Field>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Start Date">
                                    <input
                                        type="date"
                                        value={form.start_date}
                                        onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                                        className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                                    />
                                </Field>

                                <Field label="Target Deadline">
                                    <input
                                        type="date"
                                        value={form.due_at}
                                        onChange={(e) => setForm({ ...form, due_at: e.target.value })}
                                        className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                                    />
                                </Field>
                            </div>

                            <Textarea
                                label="Description"
                                rows={3}
                                placeholder="High-level architecture, business goals, and deliverables..."
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                            />

                                <Textarea label="Project notes" rows={2} placeholder="General context or extra notes..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                            </>}
                            {handoff && <div className="space-y-3 rounded-xl border border-line bg-surface-subtle/60 p-4">
                                <div>
                                    <h3 className="text-xs font-bold text-ink-bright">Tester handoff</h3>
                                    <p className="mt-1 text-[11px] text-muted">These details appear only in the Testing area for testers assigned to this project. Login credentials are encrypted at rest.</p>
                                </div>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <Field label="Version / build"><input required value={form.build_version} onChange={(e) => setForm({ ...form, build_version: e.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink" /></Field>
                                    <Field label="Environment"><select value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink"><option value="developer">Developer</option><option value="staging">Staging</option><option value="uat">UAT</option><option value="live">Live</option><option value="production">Production</option><option value="production_like">Production-like</option><option value="other">Other</option></select></Field>
                                    <Field label="Tester"><select value={form.tester_id} onChange={(e) => setForm({ ...form, tester_id: e.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink"><option value="">Unassigned</option>{availableTesters.map((tester) => <option key={tester.id} value={tester.id}>{tester.name} · {tester.email}</option>)}</select></Field>
                                    <Field label="Priority"><select value={form.build_priority} onChange={(e) => setForm({ ...form, build_priority: e.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select></Field>
                                    <Field label="Due date"><input type="date" value={form.build_due_date} onChange={(e) => setForm({ ...form, build_due_date: e.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink" /></Field>
                                    <Field label="Test app link">
                                        <input required type="url" placeholder="https://staging.example.com" value={form.testing_url} onChange={(e) => setForm({ ...form, testing_url: e.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none" />
                                    </Field>
                                </div>
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between gap-3"><div className="min-w-0"><h4 className="text-xs font-semibold text-ink-bright">Modules and credentials</h4><p className="mt-1 text-[11px] text-muted">Keep each module’s test accounts together. You can add more than one account per module.</p></div><Button type="button" variant="secondary" className="shrink-0 whitespace-nowrap" disabled={form.testing_modules.length >= 100} onClick={addModule}>+ Add module</Button></div>
                                    {!form.testing_modules.length && <p className="rounded-lg border border-dashed border-line p-4 text-xs text-muted">No modules added yet. Add a module to enter its testing credentials.</p>}
                                    {form.testing_modules.map((module, moduleIndex) => <section key={moduleIndex} className="space-y-3 rounded-xl border border-line bg-panel/50 p-4">
                                        <div className="flex items-end gap-2"><Field label={`Module ${moduleIndex + 1}`}><input value={module} onChange={(event) => { const name = event.target.value; setForm((current) => ({ ...current, testing_modules: current.testing_modules.map((item, index) => index === moduleIndex ? name : item), accounts: current.accounts.map((account) => account.module === module ? { ...account, module: name } : account) })); }} placeholder="e.g. Admin dashboard" className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink" /></Field><Button type="button" variant="ghost" onClick={() => setForm((current) => ({ ...current, testing_modules: current.testing_modules.filter((_, index) => index !== moduleIndex), accounts: current.accounts.map((account) => account.module === module ? { ...account, module: '' } : account) }))}>Remove module</Button></div>
                                        {form.accounts.filter((account) => account.module === module).map((account, accountIndex) => <fieldset key={account.key} className="space-y-3 rounded-lg border border-line/70 bg-surface/50 p-3"><legend className="px-1 text-[11px] font-semibold text-muted">{module || `Module ${moduleIndex + 1}`} credential {accountIndex + 1}</legend><div className="grid gap-3 sm:grid-cols-2">{Object.entries({ label: 'Credential label', role: 'Role', login_url: 'Login URL', username: 'Username, email or phone', password: 'Password', notes: 'Credential notes' }).map(([name, label]) => <Field key={name} id={account.key + name} label={label} required={name === 'label'} type={name === 'password' ? 'password' : name === 'login_url' ? 'url' : 'text'} value={account[name] ?? ''} onChange={(event) => setForm((current) => ({ ...current, accounts: current.accounts.map((item) => item.key === account.key ? { ...item, [name]: event.target.value } : item) }))} />)}</div><Button type="button" variant="ghost" onClick={() => setForm((current) => ({ ...current, accounts: current.accounts.filter((item) => item.key !== account.key) }))}>Remove credential</Button></fieldset>)}
                                        <Button type="button" variant="secondary" disabled={form.accounts.length >= 50} onClick={() => addModuleCredential(module)}>+ Add credentials for {module || `Module ${moduleIndex + 1}`}</Button>
                                    </section>)}
                                    {form.accounts.some((account) => !account.module || !form.testing_modules.includes(account.module)) && <section className="space-y-3 rounded-xl border border-line bg-panel/50 p-4"><h5 className="text-xs font-semibold text-muted">General access credentials</h5>{form.accounts.filter((account) => !account.module || !form.testing_modules.includes(account.module)).map((account, index) => <div key={account.key} className="grid gap-3 rounded-lg border border-line/70 p-3 sm:grid-cols-2">{Object.entries({ label: 'Credential label', role: 'Role', login_url: 'Login URL', username: 'Username, email or phone', password: 'Password', notes: 'Credential notes' }).map(([name, label]) => <Field key={name} id={account.key + name} label={label} required={name === 'label'} type={name === 'password' ? 'password' : name === 'login_url' ? 'url' : 'text'} value={account[name] ?? ''} onChange={(event) => setForm((current) => ({ ...current, accounts: current.accounts.map((item) => item.key === account.key ? { ...item, [name]: event.target.value } : item) }))} />)}<Button type="button" variant="ghost" onClick={() => setForm((current) => ({ ...current, accounts: current.accounts.filter((item) => item.key !== account.key) }))}>Remove credential {index + 1}</Button></div>)}</section>}
                                </div>
                                <div className="space-y-2"><h4 className="text-xs font-semibold">Additional testing links</h4>{form.extra_links.map((link) => <div key={link.key} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-3"><input placeholder="Name" value={link.name} onChange={(e) => setForm({ ...form, extra_links: form.extra_links.map((item) => item.key === link.key ? { ...item, name: e.target.value } : item) })} className="rounded-lg border border-line bg-surface px-3 py-2 text-xs" /><input placeholder="Type" value={link.type} onChange={(e) => setForm({ ...form, extra_links: form.extra_links.map((item) => item.key === link.key ? { ...item, type: e.target.value } : item) })} className="rounded-lg border border-line bg-surface px-3 py-2 text-xs" /><input type="url" placeholder="https://..." value={link.url} onChange={(e) => setForm({ ...form, extra_links: form.extra_links.map((item) => item.key === link.key ? { ...item, url: e.target.value } : item) })} className="rounded-lg border border-line bg-surface px-3 py-2 text-xs" /><button type="button" onClick={() => setForm({ ...form, extra_links: form.extra_links.filter((item) => item.key !== link.key) })} className="text-left text-xs text-danger">Remove link</button></div>)}<Button type="button" variant="secondary" onClick={() => setForm({ ...form, extra_links: [...form.extra_links, { key: crypto.randomUUID(), name: '', type: 'website', url: '' }] })}>+ Add testing link</Button></div>
                                <div className="grid gap-3 sm:grid-cols-2"><Textarea label="Release notes" rows={3} value={form.release_notes} onChange={(e) => setForm({ ...form, release_notes: e.target.value })} /><Textarea label="What changed in this build?" rows={3} value={form.changes} onChange={(e) => setForm({ ...form, changes: e.target.value })} /><Textarea label="Testing instructions" required rows={3} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} /><Textarea label="Known issues / limitations" rows={3} value={form.known_issues} onChange={(e) => setForm({ ...form, known_issues: e.target.value })} /></div>
                                <fieldset className="space-y-2"><legend className="text-xs font-semibold">Readiness checklist</legend>{Object.entries({ deployment: 'Deployment completed', url: 'Testing URL verified', login: 'Login verified' }).map(([key, label]) => <label key={key} className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={form.readiness_checklist[key]} onChange={(e) => setForm({ ...form, readiness_checklist: { ...form.readiness_checklist, [key]: e.target.checked } })} />{label}</label>)}</fieldset>
                            </div>

                            }
                            </div>
                            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line/60 bg-panel px-5 py-3 sm:px-6">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setShowModal(false)}
                                >
                                    Cancel
                                </Button>
                                <Button type="submit" size="sm" loading={saving}>
                                    {handoff ? 'Send to testing' : editingProject ? 'Save Changes' : 'Create Project'}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
