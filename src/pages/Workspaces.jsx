import { useState, useEffect, useCallback } from 'react';
import {
    Building2,
    Briefcase,
    User,
    Plus,
    Archive,
    RotateCcw,
    Check,
    Edit2,
    FolderKanban,
    CheckSquare,
    ExternalLink,
    AlertCircle,
    Sliders,
} from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Field, Modal, Select, Spinner } from '../components/ui';
import { useConfirm } from '../components/ConfirmModal';
import { useToast } from '../components/Toast';
import { api } from '../lib/api';
import { useWorkspace } from '../lib/workspace';

const COMPANY_TYPES = [
    { value: 'external', label: 'External Company (Client / Employer)' },
    { value: 'my_company', label: 'My Company (Own Startup / Agency)' },
    { value: 'personal', label: 'Personal Workspace' },
    { value: 'client', label: 'Client Workspace' },
];

const PRESET_COLORS = ['#6366F1', '#2DD4BF', '#F59E0B', '#EC4899', '#3B82F6', '#10B981', '#8B5CF6'];

export default function Workspaces() {
    const { workspaces, currentWorkspaceId, switchWorkspace, reloadWorkspaces } = useWorkspace();
    const confirm = useConfirm();
    const toast = useToast();
    const [loading, setLoading] = useState(false);
    const [notice, setNotice] = useState(null);
    const [error, setError] = useState(null);

    // Modal / form states
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [editingWs, setEditingWs] = useState(null);
    const [form, setForm] = useState({
        name: '',
        company_type: 'my_company',
        color: '#6366F1',
        role: '',
    });
    const [saving, setSaving] = useState(false);

    const openCreate = () => {
        setEditingWs(null);
        setForm({
            name: '',
            company_type: 'my_company',
            color: '#6366F1',
            role: '',
        });
        setShowCreateModal(true);
    };

    const openEdit = (ws) => {
        setEditingWs(ws);
        setForm({
            name: ws.name,
            company_type: ws.company_type || 'my_company',
            color: ws.color || '#6366F1',
            role: ws.settings?.role || '',
        });
        setShowCreateModal(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.name.trim()) return;

        setSaving(true);
        setError(null);

        try {
            const payload = {
                name: form.name.trim(),
                company_type: form.company_type,
                color: form.color,
                settings: {
                    role: form.role,
                },
            };

            if (editingWs) {
                await api.workspaces.update(editingWs.id, payload);
                setNotice(`Workspace "${form.name}" updated.`);
                toast.success(`Workspace "${form.name}" updated.`);
            } else {
                const res = await api.workspaces.create(payload);
                setNotice(`Workspace "${form.name}" created.`);
                toast.success(`Workspace "${form.name}" created.`);
                switchWorkspace(res.data.id);
            }

            setShowCreateModal(false);
            await reloadWorkspaces();
        } catch (err) {
            setError(err.message || 'Failed to save workspace.');
            toast.error(err.message || 'Failed to save workspace.');
        } finally {
            setSaving(false);
        }
    };

    const handleArchiveToggle = async (ws) => {
        const isArchiving = !ws.is_archived;
        const confirmed = await confirm({
            title: isArchiving ? 'Archive Workspace' : 'Restore Workspace',
            message: isArchiving
                ? `Archive workspace "${ws.name}"? Active tasks and projects will be hidden from daily view.`
                : `Restore workspace "${ws.name}" to active status?`,
            confirmText: isArchiving ? 'Archive Workspace' : 'Restore Workspace',
            tone: isArchiving ? 'danger' : 'primary',
        });

        if (!confirmed) return;

        try {
            await api.workspaces.update(ws.id, { archived: isArchiving });
            const msg = isArchiving ? `Workspace "${ws.name}" archived.` : `Workspace "${ws.name}" restored.`;
            setNotice(msg);
            toast.success(msg);
            await reloadWorkspaces();
        } catch (err) {
            setError(err.message || 'Operation failed.');
            toast.error(err.message || 'Operation failed.');
        }
    };

    return (
        <div className="flex flex-col gap-6 animate-fade-in">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-line/60">
                <div>
                    <div className="flex items-center gap-2">
                        <Building2 className="h-5 w-5 text-accent-text" />
                        <h1 className="text-xl font-bold tracking-tight text-ink-bright">
                            Multi-Company Workspaces
                        </h1>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                        Isolate projects, tasks, work logs, and reports between External Companies, My Company, and Personal projects.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <Button onClick={openCreate} className="text-xs">
                        <Plus className="h-3.5 w-3.5 mr-1" /> New Workspace
                    </Button>
                </div>
            </div>

            {notice && <Alert tone="success">{notice}</Alert>}
            {error && <Alert tone="error">{error}</Alert>}

            {/* Combined View Banner */}
            <div
                onClick={() => switchWorkspace('all')}
                className={`relative flex items-center justify-between rounded-xl border p-4 transition-all cursor-pointer ${
                    currentWorkspaceId === 'all'
                        ? 'border-accent bg-accent/10 shadow-sm ring-1 ring-accent'
                        : 'border-line bg-surface hover:border-line-strong hover:bg-surface-subtle'
                }`}
            >
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
                        <Briefcase className="h-5 w-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-ink-bright">Combined Dashboard & Workload</h3>
                            {currentWorkspaceId === 'all' && (
                                <Badge tone="accent" className="text-[10px]">CURRENT VIEW</Badge>
                            )}
                        </div>
                        <p className="text-xs text-muted">
                            Consolidated telemetry across all active companies, projects, and deadlines.
                        </p>
                    </div>
                </div>

                <Button variant={currentWorkspaceId === 'all' ? 'primary' : 'secondary'} size="sm" className="text-xs">
                    {currentWorkspaceId === 'all' ? 'Active' : 'Switch to Combined'}
                </Button>
            </div>

            {/* Workspaces Grid */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {workspaces.map((ws) => {
                    const isSelected = String(ws.id) === String(currentWorkspaceId);

                    return (
                        <div
                            key={ws.id}
                            className={`relative flex flex-col justify-between rounded-xl border p-5 transition-all ${
                                isSelected
                                    ? 'border-accent bg-panel shadow-md ring-1 ring-accent'
                                    : 'border-line bg-panel hover:border-line-strong'
                            }`}
                        >
                            <div>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <span
                                            className="h-3 w-3 rounded-full shadow-xs"
                                            style={{ backgroundColor: ws.color || '#6366F1' }}
                                        />
                                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted">
                                            {ws.company_type?.replace('_', ' ')}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        {isSelected && (
                                            <span className="flex items-center gap-1 text-[10px] font-mono font-bold text-accent-text">
                                                <Check className="h-3 w-3" /> ACTIVE
                                            </span>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => openEdit(ws)}
                                            className="p-1 text-muted hover:text-ink rounded cursor-pointer"
                                            title="Edit Workspace"
                                        >
                                            <Edit2 className="h-3 w-3" />
                                        </button>
                                    </div>
                                </div>

                                <h2 className="mt-2 text-base font-bold text-ink-bright">{ws.name}</h2>
                                {ws.settings?.role && (
                                    <p className="text-xs text-muted font-mono mt-0.5">{ws.settings.role}</p>
                                )}

                                {/* Telemetry stats */}
                                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line/60 pt-3 text-xs">
                                    <div className="flex items-center gap-2 text-muted">
                                        <FolderKanban className="h-3.5 w-3.5 text-accent-text" />
                                        <span>{ws.projects_count || 0} Projects</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-muted">
                                        <CheckSquare className="h-3.5 w-3.5 text-teal-400" />
                                        <span>{ws.active_tasks_count || 0} Open Tasks</span>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-5 flex items-center justify-between gap-2 border-t border-line/60 pt-3">
                                <Button
                                    variant={isSelected ? 'secondary' : 'primary'}
                                    size="sm"
                                    onClick={() => switchWorkspace(ws.id)}
                                    className="text-xs flex-1"
                                >
                                    {isSelected ? 'Currently Viewing' : 'Switch Workspace'}
                                </Button>

                                <button
                                    type="button"
                                    onClick={() => handleArchiveToggle(ws)}
                                    className="p-1.5 text-muted hover:text-danger rounded border border-line cursor-pointer"
                                    title={ws.is_archived ? 'Restore' : 'Archive'}
                                >
                                    {ws.is_archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Modal for Create / Edit */}
            <Modal
                isOpen={showCreateModal}
                onClose={() => setShowCreateModal(false)}
                title={editingWs ? `Edit "${editingWs.name}"` : 'Create Workspace'}
                description="Configure company branding, type, and operational isolation settings."
            >
                <form onSubmit={handleSave} className="space-y-4">
                    <Field label="Company / Workspace Name" required>
                        <input
                            type="text"
                            required
                            placeholder="e.g. Stripe, My Agency, Personal"
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            className="w-full rounded-2xl border border-line bg-surface-subtle/80 px-4 py-2.5 text-xs text-ink placeholder:text-muted-dim focus:border-line-strong focus:bg-panel focus:outline-none"
                        />
                    </Field>

                    <Select
                        label="Company Type"
                        value={form.company_type}
                        onChange={(e) => setForm({ ...form, company_type: e.target.value })}
                        className="text-xs"
                    >
                        {COMPANY_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                                {t.label}
                            </option>
                        ))}
                    </Select>

                    <Field label="Your Role or Function">
                        <input
                            type="text"
                            placeholder="e.g. Lead Software Engineer, Founder"
                            value={form.role}
                            onChange={(e) => setForm({ ...form, role: e.target.value })}
                            className="w-full rounded-2xl border border-line bg-surface-subtle/80 px-4 py-2.5 text-xs text-ink placeholder:text-muted-dim focus:border-line-strong focus:bg-panel focus:outline-none"
                        />
                    </Field>

                    <Field label="Theme Color">
                        <div className="flex items-center gap-2">
                            {PRESET_COLORS.map((col) => (
                                <button
                                    key={col}
                                    type="button"
                                    onClick={() => setForm({ ...form, color: col })}
                                    className={`h-6 w-6 rounded-full border-2 transition-transform cursor-pointer ${
                                        form.color === col ? 'border-white scale-110 shadow-md' : 'border-transparent'
                                    }`}
                                    style={{ backgroundColor: col }}
                                />
                            ))}
                        </div>
                    </Field>

                    <div className="mt-6 flex items-center justify-end gap-2 border-t border-line/60 pt-4">
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setShowCreateModal(false)}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" size="sm" loading={saving}>
                            {editingWs ? 'Save Changes' : 'Create Workspace'}
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
