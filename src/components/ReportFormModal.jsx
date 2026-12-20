import { useState, useEffect } from 'react';
import {
    X,
    Calendar,
    FolderKanban,
    FileText,
    CheckCircle2,
    Clock,
    AlertCircle,
    ChevronDown,
    PenLine,
    ListFilter,
} from 'lucide-react';
import { Button, Textarea } from './ui';

export default function ReportFormModal({
    isOpen = false,
    onClose = () => {},
    onSubmit = async () => {},
    report = null, // null for Add, existing report object for Edit
    projects = [],
    isSubmitting = false,
}) {
    const isEdit = Boolean(report?.id);

    const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [type, setType] = useState('daily');
    const [projectName, setProjectName] = useState('');
    const [projectInputMode, setProjectInputMode] = useState('select'); // 'select' | 'custom'
    const [workDescription, setWorkDescription] = useState('');
    const [status, setStatus] = useState('Completed'); // 'Completed' | 'In Progress' | 'Pending'
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState(null);

    // Initialize or reset form when modal opens or active report changes
    useEffect(() => {
        if (!isOpen) return;

        if (report) {
            const rawDate = report.date || report.period_start || new Date().toISOString().split('T')[0];
            const formattedDate = typeof rawDate === 'string' ? rawDate.split('T')[0] : new Date().toISOString().split('T')[0];

            setDate(formattedDate);
            setType(report.type || 'daily');
            const currentProj = report.project_name || report.projects_worked?.[0]?.name || report.company_name || '';
            setProjectName(currentProj);

            // Determine if the current project exists in the projects list
            const projectExists = projects.some(
                (p) => p.name?.toLowerCase().trim() === currentProj.toLowerCase().trim()
            );
            setProjectInputMode(projectExists || projects.length > 0 ? (projectExists ? 'select' : 'custom') : 'custom');

            setWorkDescription(report.work_description || report.completed_work?.[0]?.description || report.raw_content || '');
            
            // Normalize status to our 3 values
            const rawStatus = (report.status || 'Completed').toLowerCase();
            if (rawStatus.includes('prog') || rawStatus.includes('in progress')) {
                setStatus('In Progress');
            } else if (rawStatus.includes('pend')) {
                setStatus('Pending');
            } else {
                setStatus('Completed');
            }
        } else {
            setDate(new Date().toISOString().split('T')[0]);
            setType('daily');
            if (projects.length > 0) {
                setProjectName(projects[0].name || '');
                setProjectInputMode('select');
            } else {
                setProjectName('');
                setProjectInputMode('custom');
            }
            setWorkDescription('');
            setStatus('Completed');
        }

        setErrors({});
        setFormError(null);
    }, [isOpen, report, projects]);

    // Handle Escape key
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && !isSubmitting) {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, isSubmitting, onClose]);

    if (!isOpen) return null;

    const validate = () => {
        const nextErrors = {};

        if (!date || !date.trim()) {
            nextErrors.date = 'Report date is required.';
        }

        if (!projectName || !projectName.trim()) {
            nextErrors.projectName = 'Project name is required. Select or type a project.';
        } else if (projectName.trim().length > 255) {
            nextErrors.projectName = 'Project name cannot exceed 255 characters.';
        }

        if (!workDescription || !workDescription.trim()) {
            nextErrors.workDescription = 'Please describe what you did today in the project.';
        }

        if (!['Completed', 'In Progress', 'Pending'].includes(status)) {
            nextErrors.status = 'Please choose a valid status.';
        }

        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError(null);

        if (!validate() || isSubmitting) {
            return;
        }

        const payload = {
            date: date.trim(),
            period_start: date.trim(),
            period_end: date.trim(),
            type,
            project_name: projectName.trim(),
            work_description: workDescription.trim(),
            status,
        };

        try {
            await onSubmit(payload, report?.id);
            onClose();
        } catch (err) {
            const msg = err.errors
                ? Object.values(err.errors)[0]?.[0]
                : err.message || 'Failed to save report. Please try again.';
            setFormError(msg);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
            <div
                className="fixed inset-0"
                onClick={() => !isSubmitting && onClose()}
                aria-hidden="true"
            />
            <div className="relative z-10 w-full max-w-lg rounded-2xl border border-line bg-panel p-6 shadow-2xl transition-all max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between pb-4 border-b border-line shrink-0">
                    <div>
                        <h2 className="text-base font-extrabold tracking-tight text-ink-bright">
                            {isEdit ? 'Edit Report' : 'Add Report'}
                        </h2>
                        <p className="mt-0.5 text-xs text-muted">
                            {isEdit
                                ? 'Update what you did today, project details and status.'
                                : 'Log your daily work progress, deliverables, and project status.'}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSubmitting}
                        className="rounded-full p-1.5 text-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer disabled:opacity-50"
                        title="Close (Esc)"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Form Error Notice */}
                {formError && (
                    <div className="mt-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 shrink-0">
                        <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                        <span>{formError}</span>
                    </div>
                )}

                {/* Form Body */}
                <form id="report-form" onSubmit={handleSubmit} className="mt-4 space-y-4 overflow-y-auto pr-1 flex-1">
                    {/* Report Type Selector */}
                    <div>
                        <label className="block text-[11px] font-semibold text-muted mb-1.5">
                            Report Type
                        </label>
                        <div className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-surface-subtle p-1">
                            {[
                                { id: 'daily', label: 'Daily Report' },
                                { id: 'weekly', label: 'Weekly Report' },
                                { id: 'monthly', label: 'Monthly Report' },
                            ].map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setType(item.id)}
                                    disabled={isSubmitting}
                                    className={`py-1.5 px-2 text-xs font-semibold rounded-xl transition-all cursor-pointer truncate text-center ${
                                        type === item.id
                                            ? 'bg-panel text-ink-bright shadow-xs border border-line'
                                            : 'text-muted hover:text-ink border border-transparent'
                                    }`}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* 1. Date & Status Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Date Field */}
                        <div>
                            <label htmlFor="report-date" className="block text-[11px] font-semibold text-muted mb-1.5">
                                Date <span className="text-danger">*</span>
                            </label>
                            <div className="relative">
                                <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
                                <input
                                    id="report-date"
                                    type="date"
                                    value={date}
                                    onChange={(e) => {
                                        setDate(e.target.value);
                                        if (errors.date) setErrors((prev) => ({ ...prev, date: null }));
                                    }}
                                    disabled={isSubmitting}
                                    className={`w-full rounded-2xl border bg-panel pl-9 pr-3 py-2 text-xs text-ink transition-all focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-accent/20 ${
                                        errors.date ? 'border-danger ring-1 ring-danger/30' : 'border-line'
                                    }`}
                                    required
                                />
                            </div>
                            {errors.date && <p className="mt-1 text-[11px] text-danger">{errors.date}</p>}
                        </div>

                        {/* Status (Complete / Progress / Pending) */}
                        <div>
                            <label className="block text-[11px] font-semibold text-muted mb-1.5">
                                Status <span className="text-danger">*</span>
                            </label>
                            <div className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-surface-subtle p-1">
                                {[
                                    { id: 'Completed', label: 'Complete', icon: CheckCircle2 },
                                    { id: 'In Progress', label: 'Progress', icon: Clock },
                                    { id: 'Pending', label: 'Pending', icon: AlertCircle },
                                ].map((item) => {
                                    const isSelected = status === item.id;
                                    const Icon = item.icon;
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => {
                                                setStatus(item.id);
                                                if (errors.status) setErrors((prev) => ({ ...prev, status: null }));
                                            }}
                                            disabled={isSubmitting}
                                            className={`flex items-center justify-center gap-1 py-1.5 px-1.5 text-[11px] font-semibold rounded-xl transition-all cursor-pointer truncate ${
                                                isSelected
                                                    ? 'bg-panel text-ink-bright shadow-xs border border-line'
                                                    : 'text-muted hover:text-ink border border-transparent'
                                            }`}
                                        >
                                            <Icon className={`h-3 w-3 shrink-0 ${
                                                item.id === 'Completed'
                                                    ? 'text-emerald-500'
                                                    : item.id === 'In Progress'
                                                      ? 'text-amber-500'
                                                      : 'text-slate-400'
                                            }`} />
                                            <span className="truncate">{item.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                            {errors.status && <p className="mt-1 text-[11px] text-danger">{errors.status}</p>}
                        </div>
                    </div>

                    {/* 2. Project Name or Select */}
                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label htmlFor="project-field" className="block text-[11px] font-semibold text-muted">
                                Project Name or Select <span className="text-danger">*</span>
                            </label>

                            {projects.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setProjectInputMode((prev) => (prev === 'select' ? 'custom' : 'select'));
                                        if (projectInputMode === 'custom' && projects[0]) {
                                            setProjectName(projects[0].name);
                                        }
                                    }}
                                    className="inline-flex items-center gap-1 text-[10.5px] font-medium text-accent-text hover:underline cursor-pointer"
                                >
                                    {projectInputMode === 'select' ? (
                                        <>
                                            <PenLine className="h-3 w-3" />
                                            <span>Type custom project</span>
                                        </>
                                    ) : (
                                        <>
                                            <ListFilter className="h-3 w-3" />
                                            <span>Select from projects</span>
                                        </>
                                    )}
                                </button>
                            )}
                        </div>

                        {projectInputMode === 'select' && projects.length > 0 ? (
                            <div className="relative">
                                <FolderKanban className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
                                <select
                                    id="project-field"
                                    value={projectName}
                                    onChange={(e) => {
                                        if (e.target.value === '__custom__') {
                                            setProjectInputMode('custom');
                                            setProjectName('');
                                        } else {
                                            setProjectName(e.target.value);
                                        }
                                        if (errors.projectName) setErrors((prev) => ({ ...prev, projectName: null }));
                                    }}
                                    disabled={isSubmitting}
                                    className={`w-full appearance-none rounded-2xl border bg-panel pl-9 pr-8 py-2 text-xs text-ink transition-all focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-accent/20 cursor-pointer ${
                                        errors.projectName ? 'border-danger ring-1 ring-danger/30' : 'border-line'
                                    }`}
                                >
                                    <option value="">-- Select a project --</option>
                                    {projects.map((p) => (
                                        <option key={p.id} value={p.name}>
                                            {p.name}
                                        </option>
                                    ))}
                                    <option value="__custom__">✏️ Enter a custom project name...</option>
                                </select>
                                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
                            </div>
                        ) : (
                            <div className="relative">
                                <FolderKanban className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
                                <input
                                    id="project-field"
                                    type="text"
                                    list="projects-autocomplete"
                                    value={projectName}
                                    onChange={(e) => {
                                        setProjectName(e.target.value);
                                        if (errors.projectName) setErrors((prev) => ({ ...prev, projectName: null }));
                                    }}
                                    disabled={isSubmitting}
                                    placeholder="Enter project name (e.g. Deposit Commission Management)..."
                                    className={`w-full rounded-2xl border bg-panel pl-9 pr-3 py-2 text-xs text-ink transition-all focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-accent/20 ${
                                        errors.projectName ? 'border-danger ring-1 ring-danger/30' : 'border-line'
                                    }`}
                                    required
                                />
                                <datalist id="projects-autocomplete">
                                    {projects.map((p) => (
                                        <option key={p.id} value={p.name} />
                                    ))}
                                </datalist>
                            </div>
                        )}
                        {errors.projectName && <p className="mt-1 text-[11px] text-danger">{errors.projectName}</p>}
                    </div>

                    {/* 3. What Did Today in Project */}
                    <div>
                        <Textarea
                            id="work-description"
                            label="What did you do today in the project?"
                            rows={5}
                            value={workDescription}
                            onChange={(e) => {
                                setWorkDescription(e.target.value);
                                if (errors.workDescription) setErrors((prev) => ({ ...prev, workDescription: null }));
                            }}
                            disabled={isSubmitting}
                            placeholder="Detail what was completed, key deliverables, technical changes, progress made, or blockers encountered today..."
                            error={errors.workDescription}
                            required
                        />
                    </div>
                </form>

                {/* Footer Actions */}
                <div className="mt-5 pt-4 border-t border-line flex items-center justify-end gap-2 shrink-0">
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={onClose}
                        disabled={isSubmitting}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        form="report-form"
                        variant="primary"
                        size="sm"
                        loading={isSubmitting}
                        disabled={isSubmitting}
                    >
                        {isEdit ? 'Save Changes' : 'Create Report'}
                    </Button>
                </div>
            </div>
        </div>
    );
}
