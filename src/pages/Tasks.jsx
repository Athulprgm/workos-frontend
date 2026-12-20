import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
    CheckSquare,
    Plus,
    LayoutGrid,
    List,
    Calendar,
    Kanban,
    Clock,
    AlertCircle,
    CheckCircle2,
    RotateCcw,
    FolderKanban,
    Search,
    Filter,
    Edit2,
    Trash2,
    History,
    ChevronRight,
    ArrowRight,
    Repeat,
} from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Field, Select, Spinner, Textarea, SearchField } from '../components/ui';
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmModal';
import { api } from '../lib/api';
import { useWorkspace } from '../lib/workspace';
import { formatDate, humanise } from '../lib/format';

const STATUSES = ['backlog', 'todo', 'in_progress', 'blocked', 'review', 'done', 'cancelled'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

const STATUS_TONE = {
    backlog: 'neutral',
    todo: 'soft',
    in_progress: 'accent',
    blocked: 'accent',
    review: 'soft',
    done: 'neutral',
    cancelled: 'neutral',
};

const PRIORITY_TONE = {
    urgent: 'accent',
    high: 'soft',
    medium: 'neutral',
    low: 'neutral',
};

export default function Tasks() {
    const toast = useToast();
    const confirm = useConfirm();
    const { currentWorkspace, currentWorkspaceId, workspaces } = useWorkspace();
    const [searchParams, setSearchParams] = useSearchParams();

    const [tasks, setTasks] = useState([]);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [notice, setNotice] = useState(null);
    const [listError, setListError] = useState(null);

    // Active view mode: 'list', 'kanban', or 'calendar'
    const [layoutMode, setLayoutMode] = useState('list');

    // Quick filter views: 'all', 'today', 'upcoming', 'overdue', 'completed'
    const [activeTab, setActiveTab] = useState(searchParams.get('view') || 'all');

    // Filter states
    const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
    const [priorityFilter, setPriorityFilter] = useState(searchParams.get('priority') || '');
    const [projectFilter, setProjectFilter] = useState(searchParams.get('project_id') || '');
    const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');

    // Create / Edit modal
    const [showModal, setShowModal] = useState(false);
    const [editingTask, setEditingTask] = useState(null);
    const [form, setForm] = useState({
        project_id: '',
        title: '',
        description: '',
        priority: 'medium',
        status: 'todo',
        due_at: '',
        estimated_duration_minutes: '60',
        actual_time_spent_minutes: '0',
        completion_notes: '',
        recurring: 'none',
        tags: '',
    });
    const [saving, setSaving] = useState(false);

    // Activity history modal
    const [viewingHistoryTask, setViewingHistoryTask] = useState(null);

    const loadData = useCallback(async () => {
        setLoading(true);
        setListError(null);

        try {
            const params = {
                workspace_id: currentWorkspaceId,
                project_id: projectFilter || undefined,
                status: statusFilter || undefined,
                priority: priorityFilter || undefined,
                view: activeTab !== 'all' ? activeTab : undefined,
                q: searchQuery || undefined,
                per_page: 100,
            };

            const projectsRes = await api.projects.list({ workspace_id: currentWorkspaceId });
            const availableProjects = projectsRes.data || [];
            setProjects(availableProjects);

            if (projectFilter && !availableProjects.some((project) => String(project.id) === String(projectFilter))) {
                const nextSearchParams = new URLSearchParams(searchParams);
                nextSearchParams.delete('project_id');
                setSearchParams(nextSearchParams, { replace: true });
                setProjectFilter('');
                return;
            }

            const tasksRes = await api.tasks.list(params);
            setTasks(tasksRes.data || []);
        } catch (err) {
            setListError(err.message || 'Failed to load task queue.');
        } finally {
            setLoading(false);
        }
    }, [currentWorkspaceId, projectFilter, statusFilter, priorityFilter, activeTab, searchQuery, searchParams, setSearchParams]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const openCreate = () => {
        setEditingTask(null);
        setForm({
            project_id: projects[0]?.id || '',
            title: '',
            description: '',
            priority: 'medium',
            status: 'todo',
            due_at: new Date().toISOString().split('T')[0],
            estimated_duration_minutes: '60',
            actual_time_spent_minutes: '0',
            completion_notes: '',
            recurring: 'none',
            tags: '',
        });
        setShowModal(true);
    };

    const openEdit = (t) => {
        setEditingTask(t);
        setForm({
            project_id: t.project_id || '',
            title: t.title,
            description: t.description || '',
            priority: t.priority || 'medium',
            status: t.status || 'todo',
            due_at: t.due_at ? t.due_at.split('T')[0] : '',
            estimated_duration_minutes: String(t.estimated_duration_minutes || 60),
            actual_time_spent_minutes: String(t.actual_time_spent_minutes || 0),
            completion_notes: t.completion_notes || '',
            recurring: t.recurring || 'none',
            tags: Array.isArray(t.tags) ? t.tags.map((x) => x.name).join(', ') : '',
        });
        setShowModal(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.title.trim() || !form.project_id) return;

        setSaving(true);
        setListError(null);

        try {
            const payload = {
                title: form.title.trim(),
                description: form.description.trim() || null,
                priority: form.priority,
                status: form.status,
                due_at: form.due_at || null,
                estimated_duration_minutes: Number(form.estimated_duration_minutes) || null,
                actual_time_spent_minutes: Number(form.actual_time_spent_minutes) || 0,
                completion_notes: form.completion_notes.trim() || null,
                recurring: form.recurring || 'none',
                tags: form.tags.split(',').map((s) => s.trim()).filter(Boolean),
            };

            if (editingTask) {
                await api.tasks.update(editingTask.id, payload);
                toast.success(`Task "${form.title}" updated.`);
            } else {
                await api.tasks.create({ project_id: Number(form.project_id), ...payload });
                toast.success(`Task "${form.title}" created.`);
            }

            setShowModal(false);
            await loadData();
        } catch (err) {
            toast.error(err.message || 'Failed to save task.');
            setListError(err.message || 'Failed to save task.');
        } finally {
            setSaving(false);
        }
    };

    const handleStatusToggle = async (task) => {
        const isDone = task.status === 'done';
        const nextStatus = isDone ? 'todo' : 'done';

        try {
            await api.tasks.update(task.id, { status: nextStatus });
            toast.info(isDone ? `Reopened "${task.title}".` : `Completed "${task.title}".`);
            await loadData();
        } catch (err) {
            toast.error(err.message || 'Could not update status.');
            setListError(err.message);
        }
    };

    const handleLogTime = async (task, minutes) => {
        const currentSpent = task.actual_time_spent_minutes || 0;
        const newSpent = currentSpent + minutes;

        try {
            await api.tasks.update(task.id, { actual_time_spent_minutes: newSpent });
            // Also automatically record a real work log
            await api.workLogs.create({
                workspace_id: task.workspace_id || currentWorkspace?.id,
                project_id: task.project_id,
                task_id: task.id,
                work_description: `Worked on task: ${task.title}`,
                time_spent_minutes: minutes,
                date: new Date().toISOString().split('T')[0],
            });
            toast.success(`Logged +${minutes}m on "${task.title}".`);
            await loadData();
        } catch (err) {
            toast.error(err.message || 'Failed to log time.');
            setListError(err.message);
        }
    };

    const handleDelete = async (task) => {
        const ok = await confirm({
            title: 'Delete Task',
            message: `Are you sure you want to delete "${task.title}"? This cannot be undone.`,
            confirmText: 'Delete Task',
            tone: 'danger',
        });
        if (!ok) return;

        try {
            await api.tasks.remove(task.id);
            toast.success(`Deleted "${task.title}".`);
            await loadData();
        } catch (err) {
            toast.error(err.message || 'Failed to delete task.');
            setListError(err.message);
        }
    };

    // Filter tabs definition
    const tabs = [
        { id: 'all', label: 'All Tasks' },
        { id: 'today', label: 'Today' },
        { id: 'upcoming', label: 'Upcoming' },
        { id: 'overdue', label: 'Overdue' },
        { id: 'completed', label: 'Completed' },
    ];

    // Kanban columns
    const kanbanColumns = [
        { id: 'todo', label: 'To Do', color: 'border-indigo-500/40' },
        { id: 'in_progress', label: 'In Progress', color: 'border-teal-500/40' },
        { id: 'blocked', label: 'Blocked', color: 'border-rose-500/40' },
        { id: 'review', label: 'In Review', color: 'border-amber-500/40' },
        { id: 'done', label: 'Completed', color: 'border-emerald-500/40' },
    ];

    return (
        <div className="flex flex-col gap-6 animate-fade-in">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-line/60">
                <div>
                    <div className="flex items-center gap-2">
                        <CheckSquare className="h-5 w-5 text-accent-text" />
                        <h1 className="text-xl font-bold tracking-tight text-ink-bright">
                            Daily Task Management
                        </h1>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                        Fast execution queue, sprint tasks, and time tracking for {currentWorkspace?.name || 'All Companies'}.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    {/* Layout switcher: list, kanban, calendar */}
                    <div className="flex items-center border border-line rounded-lg p-0.5 bg-panel">
                        <button
                            type="button"
                            onClick={() => setLayoutMode('list')}
                            className={`p-1.5 rounded cursor-pointer ${
                                layoutMode === 'list' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
                            }`}
                            title="List View"
                        >
                            <List className="h-3.5 w-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setLayoutMode('kanban')}
                            className={`p-1.5 rounded cursor-pointer ${
                                layoutMode === 'kanban' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
                            }`}
                            title="Kanban Board View"
                        >
                            <Kanban className="h-3.5 w-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setLayoutMode('calendar')}
                            className={`p-1.5 rounded cursor-pointer ${
                                layoutMode === 'calendar' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
                            }`}
                            title="Calendar Schedule View"
                        >
                            <Calendar className="h-3.5 w-3.5" />
                        </button>
                    </div>

                    <Button onClick={openCreate} className="text-xs">
                        <Plus className="h-3.5 w-3.5 mr-1" /> New Task
                    </Button>
                </div>
            </div>

            {notice && <Alert tone="success">{notice}</Alert>}
            {listError && <Alert tone="error">{listError}</Alert>}

            {/* Quick View Tabs */}
            <div className="flex items-center gap-1.5 border-b border-line/60 pb-2 overflow-x-auto no-scrollbar">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-mono font-bold transition-all cursor-pointer ${
                            activeTab === tab.id
                                ? 'bg-accent text-[#111317] font-bold shadow-xs'
                                : 'text-muted hover:text-ink hover:bg-surface'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel p-3 shadow-xs">
                <div className="flex-1 min-w-[240px]">
                    <SearchField
                        placeholder="Search tasks by title, description, tags..."
                        value={searchQuery}
                        onChange={(val) => setSearchQuery(val)}
                        onClear={() => setSearchQuery('')}
                    />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Select
                        value={projectFilter}
                        onChange={(e) => setProjectFilter(e.target.value)}
                        className="text-xs font-mono"
                    >
                        <option value="">All Projects</option>
                        {projects.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.name}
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
                        value={statusFilter}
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
                </div>
            </div>

            {/* Main Content Area Based on Layout Mode */}
            {loading ? (
                <div className="flex justify-center py-20">
                    <Spinner label="Loading tasks" className="h-6 w-6 text-accent-text" />
                </div>
            ) : tasks.length === 0 ? (
                <EmptyState
                    title="No tasks match your criteria"
                    description="Create a new task, or ask Juju: 'Hey Juju, create a task to fix the login page'."
                >
                    <Button onClick={openCreate} size="sm" className="mt-3">
                        <Plus className="h-3.5 w-3.5 mr-1" /> Quick Add Task
                    </Button>
                </EmptyState>
            ) : layoutMode === 'kanban' ? (
                /* KANBAN BOARD VIEW */
                <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5 overflow-x-auto pb-4">
                    {kanbanColumns.map((col) => {
                        const colTasks = tasks.filter((t) => t.status === col.id);

                        return (
                            <div
                                key={col.id}
                                className={`flex flex-col rounded-xl border ${col.color} bg-panel/60 p-3 min-w-[220px]`}
                            >
                                <div className="flex items-center justify-between pb-2 mb-2 border-b border-line/40">
                                    <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-ink-bright">
                                        {col.label}
                                    </h3>
                                    <span className="text-[10px] font-mono text-muted bg-surface px-1.5 py-0.5 rounded border border-line">
                                        {colTasks.length}
                                    </span>
                                </div>

                                <div className="flex flex-col gap-2.5 flex-1">
                                    {colTasks.map((t) => (
                                        <div
                                            key={t.id}
                                            className="group rounded-lg border border-line bg-surface p-3 text-xs shadow-xs hover:border-accent transition-all cursor-pointer"
                                            onClick={() => openEdit(t)}
                                        >
                                            <div className="flex items-center justify-between gap-1 mb-1.5">
                                                <Badge tone={PRIORITY_TONE[t.priority] || 'neutral'} className="text-[9px] uppercase">
                                                    {t.priority}
                                                </Badge>
                                                {t.due_at && (
                                                    <span className="text-[10px] text-muted font-mono">
                                                        {formatDate(t.due_at)}
                                                    </span>
                                                )}
                                            </div>

                                            <p className="font-semibold text-ink-bright group-hover:text-accent-text">
                                                {t.title}
                                            </p>

                                            <div className="mt-2.5 flex items-center justify-between border-t border-line/40 pt-2 text-[10px] text-muted font-mono">
                                                <span className="truncate max-w-[100px]">{t.project_name || 'General'}</span>
                                                <span>{t.actual_time_spent_minutes || 0}m logged</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : layoutMode === 'calendar' ? (
                /* CALENDAR SCHEDULE VIEW */
                <div className="rounded-xl border border-line bg-panel p-5">
                    <div className="flex items-center justify-between pb-3 border-b border-line/60 mb-4">
                        <h2 className="text-sm font-bold text-ink-bright">Scheduled Tasks Timeline</h2>
                        <span className="text-xs font-mono text-muted">{tasks.length} tasks scheduled</span>
                    </div>

                    <div className="space-y-4">
                        {tasks.map((t) => (
                            <div key={t.id} className="flex items-center justify-between p-3 rounded-lg border border-line bg-surface">
                                <div className="flex items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => handleStatusToggle(t)}
                                        className="cursor-pointer text-muted hover:text-accent-text"
                                    >
                                        <CheckCircle2 className={`h-4 w-4 ${t.status === 'done' ? 'text-teal-400' : 'text-muted'}`} />
                                    </button>
                                    <div>
                                        <p className={`text-xs font-bold ${t.status === 'done' ? 'line-through text-muted' : 'text-ink-bright'}`}>
                                            {t.title}
                                        </p>
                                        <p className="text-[11px] text-muted font-mono">
                                            {t.project_name} • Due: {t.due_at ? formatDate(t.due_at) : 'No due date'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Badge tone={PRIORITY_TONE[t.priority] || 'neutral'} className="text-[10px]">
                                        {t.priority}
                                    </Badge>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                /* LIST VIEW (Default) */
                <div className="space-y-2.5">
                    {tasks.map((t) => {
                        const isDone = t.status === 'done';

                        return (
                            <div
                                key={t.id}
                                className={`group flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition-all ${
                                    isDone
                                        ? 'border-line/60 bg-panel/50 opacity-70'
                                        : t.is_overdue
                                        ? 'border-rose-500/50 bg-rose-500/5'
                                        : 'border-line bg-panel hover:border-line-strong'
                                }`}
                            >
                                <div className="flex items-center gap-3 min-w-[280px] flex-1">
                                    <button
                                        type="button"
                                        onClick={() => handleStatusToggle(t)}
                                        className="p-1 text-muted hover:text-teal-400 transition-colors cursor-pointer"
                                        title={isDone ? 'Reopen task' : 'Mark task completed'}
                                    >
                                        <CheckCircle2
                                            className={`h-5 w-5 ${
                                                isDone ? 'text-teal-400 fill-teal-400/20' : 'text-muted'
                                            }`}
                                        />
                                    </button>

                                    <div>
                                        <div className="flex items-center gap-2">
                                            <p
                                                className={`text-xs font-bold ${
                                                    isDone ? 'line-through text-muted' : 'text-ink-bright'
                                                }`}
                                            >
                                                {t.title}
                                            </p>
                                            {t.recurring && t.recurring !== 'none' && (
                                                <span className="flex items-center gap-0.5 text-[9px] font-mono text-accent-text bg-accent/10 px-1 py-0.2 rounded border border-accent/20">
                                                    <Repeat className="h-2.5 w-2.5" /> {t.recurring}
                                                </span>
                                            )}
                                        </div>

                                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted font-mono">
                                            <span className="text-accent-text">{t.project_name || 'General Project'}</span>
                                            {t.due_at && (
                                                <>
                                                    <span>•</span>
                                                    <span className={t.is_overdue ? 'text-danger font-bold' : ''}>
                                                        Due: {formatDate(t.due_at)} {t.is_overdue && '(OVERDUE)'}
                                                    </span>
                                                </>
                                            )}
                                            {t.actual_time_spent_minutes > 0 && (
                                                <>
                                                    <span>•</span>
                                                    <span>{t.actual_time_spent_minutes}m spent</span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <Badge tone={STATUS_TONE[t.status] || 'neutral'} className="text-[10px] uppercase font-mono">
                                        {humanise(t.status)}
                                    </Badge>
                                    <Badge tone={PRIORITY_TONE[t.priority] || 'neutral'} className="text-[10px] uppercase font-mono">
                                        {humanise(t.priority)}
                                    </Badge>

                                    {/* Quick log time buttons */}
                                    <div className="hidden sm:flex items-center gap-1 border-l border-line pl-2">
                                        <button
                                            type="button"
                                            onClick={() => handleLogTime(t, 15)}
                                            className="rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-mono text-muted hover:text-accent-text hover:border-accent cursor-pointer"
                                            title="Log 15 minutes of work"
                                        >
                                            +15m
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleLogTime(t, 30)}
                                            className="rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-mono text-muted hover:text-accent-text hover:border-accent cursor-pointer"
                                            title="Log 30 minutes of work"
                                        >
                                            +30m
                                        </button>
                                    </div>

                                    <div className="flex items-center gap-1 pl-1">
                                        {t.activity_history?.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => setViewingHistoryTask(t)}
                                                className="p-1 text-muted hover:text-ink cursor-pointer"
                                                title="View Activity History"
                                            >
                                                <History className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => openEdit(t)}
                                            className="p-1 text-muted hover:text-ink cursor-pointer"
                                            title="Edit Task"
                                        >
                                            <Edit2 className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(t)}
                                            className="p-1 text-muted hover:text-danger cursor-pointer"
                                            title="Delete Task"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Modal for Task Create / Edit */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fade-in">
                    <div className="w-full max-w-lg rounded-xl border border-line bg-panel p-6 shadow-2xl">
                        <h2 className="text-base font-bold text-ink-bright">
                            {editingTask ? 'Edit Task' : 'Create Daily Task'}
                        </h2>
                        <p className="mt-1 text-xs text-muted">
                            Assign to project, set priority, schedule deadlines, and record time.
                        </p>

                        <form onSubmit={handleSave} className="mt-4 space-y-3.5">
                            <Field label="Task Title">
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Fix authentication redirect bug"
                                    value={form.title}
                                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                                    className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                                />
                            </Field>

                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Associated Project">
                                    <Select
                                        value={form.project_id}
                                        onChange={(e) => setForm({ ...form, project_id: e.target.value })}
                                        className="text-xs"
                                        required
                                    >
                                        <option value="">Select Project</option>
                                        {projects.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name}
                                            </option>
                                        ))}
                                    </Select>
                                </Field>

                                <Field label="Status">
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

                                <Field label="Due Date">
                                    <input
                                        type="date"
                                        value={form.due_at}
                                        onChange={(e) => setForm({ ...form, due_at: e.target.value })}
                                        className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                                    />
                                </Field>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Estimated Duration (Minutes)">
                                    <input
                                        type="number"
                                        min="0"
                                        step="15"
                                        value={form.estimated_duration_minutes}
                                        onChange={(e) => setForm({ ...form, estimated_duration_minutes: e.target.value })}
                                        className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                                    />
                                </Field>

                                <Field label="Recurring Interval">
                                    <Select
                                        value={form.recurring}
                                        onChange={(e) => setForm({ ...form, recurring: e.target.value })}
                                        className="text-xs"
                                    >
                                        <option value="none">Does not repeat</option>
                                        <option value="daily">Daily</option>
                                        <option value="weekly">Weekly</option>
                                        <option value="monthly">Monthly</option>
                                    </Select>
                                </Field>
                            </div>

                            <Textarea
                                label="Description & Completion Notes"
                                rows={3}
                                placeholder="Task requirements, edge cases, or resolution details..."
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                            />

                            <div className="mt-5 flex items-center justify-end gap-2 border-t border-line/60 pt-4">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setShowModal(false)}
                                >
                                    Cancel
                                </Button>
                                <Button type="submit" size="sm" loading={saving}>
                                    {editingTask ? 'Save Task' : 'Create Task'}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal for Activity History */}
            {viewingHistoryTask && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fade-in">
                    <div className="w-full max-w-md rounded-xl border border-line bg-panel p-6 shadow-2xl">
                        <div className="flex items-center justify-between pb-3 border-b border-line/60">
                            <div>
                                <h2 className="text-sm font-bold text-ink-bright">Task Activity History</h2>
                                <p className="text-[11px] text-muted font-mono">{viewingHistoryTask.title}</p>
                            </div>
                            <Button size="sm" variant="secondary" onClick={() => setViewingHistoryTask(null)}>
                                Close
                            </Button>
                        </div>

                        <div className="mt-4 space-y-3 max-h-80 overflow-y-auto pr-1">
                            {viewingHistoryTask.activity_history?.map((entry, idx) => (
                                <div key={idx} className="p-3 rounded-lg bg-surface border border-line text-xs font-mono">
                                    <div className="flex items-center justify-between text-[10px] text-muted mb-1">
                                        <span className="uppercase text-accent-text font-bold">{entry.event}</span>
                                        <span>{entry.timestamp ? new Date(entry.timestamp).toLocaleString() : ''}</span>
                                    </div>
                                    <p className="text-ink">{entry.description}</p>
                                    {entry.user && <p className="text-[10px] text-muted mt-1">By: {entry.user}</p>}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
