import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Clipboard, ExternalLink, Eye, EyeOff, ShieldCheck, Sparkles, TestTube, Trash2 } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { Alert, Badge, Button, Card, EmptyState, Field, Modal, SearchField, Select, Spinner, Textarea } from '../components/ui';
import { useConfirm } from '../components/ConfirmModal';
import { useAuth } from '../lib/auth';
import { isTester } from '../lib/roles';
import { useToast } from '../components/Toast';

const STATES = ['not_tested', 'testing', 'passed', 'failed', 'blocked'];
const LABELS = {
    ready_for_qa: 'Ready for QA',
    testing: 'Testing',
    changes_required: 'Changes Required',
    ready_for_retest: 'Ready for Retest',
    retesting: 'Retesting',
    qa_passed: 'QA Passed',
};
const ACCEPTED_SCREENSHOT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
const EMPTY_ISSUE = { title: '', details: '', priority: 'medium', screenshot: null };

async function copyToClipboard(value) {
    if (!value) return false;
    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(value);
            return true;
        } catch {
            // Fall through to legacy copy below.
        }
    }
    try {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(textarea);
        return copied;
    } catch {
        return false;
    }
}

export default function TestBuilds() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const buildParam = searchParams.get('build');
    const toast = useToast();
    const confirm = useConfirm();
    const { user } = useAuth();
    const testerMode = isTester(user);
    const [deletingBuild, setDeletingBuild] = useState(false);

    const requestIdRef = useRef(0);

    const [builds, setBuilds] = useState([]);
    const [projects, setProjects] = useState([]);
    const [build, setBuild] = useState(null);
    const [credentials, setCredentials] = useState(null);
    const [credentialsLoading, setCredentialsLoading] = useState(false);
    const [showPasswords, setShowPasswords] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [qaNotes, setQaNotes] = useState('');
    const [moduleNotes, setModuleNotes] = useState({});
    const [updatingModule, setUpdatingModule] = useState(null);
    const [passing, setPassing] = useState(false);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [issueModule, setIssueModule] = useState(null);
    const [issue, setIssue] = useState(EMPTY_ISSUE);
    const [issueErrors, setIssueErrors] = useState({});
    const [submittingIssue, setSubmittingIssue] = useState(false);

    const syncBuildState = useCallback((nextBuild) => {
        setBuild(nextBuild);
        setQaNotes(nextBuild?.qa_notes || '');
        const notesMap = {};
        (nextBuild?.modules || []).forEach((module) => {
            notesMap[module.module] = module.notes || '';
        });
        setModuleNotes(notesMap);
    }, []);

    const loadList = useCallback(async () => {
        const requestId = ++requestIdRef.current;
        setLoading(true);
        setError(null);
        const [buildsResult, projectsResult] = await Promise.allSettled([
            api.testing.builds.list(),
            testerMode ? Promise.resolve({ data: [] }) : api.projects.list({ per_page: 100 }),
        ]);
        if (requestId !== requestIdRef.current) return;

        if (buildsResult.status === 'fulfilled') {
            setBuilds(buildsResult.value.data || []);
        } else {
            const msg = buildsResult.reason?.message || 'Could not load test builds.';
            setError(msg);
            toast.error(msg);
        }
        if (projectsResult.status === 'fulfilled') {
            setProjects((projectsResult.value.data || []).filter((project) => ['completed', 'ready_for_delivery'].includes(project.status)));
        }
        setLoading(false);
    }, [testerMode, toast]);

    const loadBuild = useCallback(async (id, { updateUrl = false } = {}) => {
        const requestId = ++requestIdRef.current;
        setLoading(true);
        setError(null);
        try {
            const response = await api.testing.builds.get(id);
            if (requestId !== requestIdRef.current) return;
            syncBuildState(response.data);
            setCredentials(null);
            setShowPasswords(false);
            if (updateUrl) {
                setSearchParams({ build: String(id) });
            }
        } catch (err) {
            if (requestId !== requestIdRef.current) return;
            const msg = err.message || 'Could not open this build.';
            setError(msg);
            toast.error(msg);
            syncBuildState(null);
        } finally {
            if (requestId === requestIdRef.current) {
                setLoading(false);
            }
        }
    }, [setSearchParams, syncBuildState, toast]);

    useEffect(() => {
        if (buildParam) {
            if (String(build?.id) !== String(buildParam)) {
                loadBuild(buildParam);
            }
        } else {
            setBuild(null);
            setCredentials(null);
            setShowPasswords(false);
            loadList();
        }
        // Only react to URL parameter changes so local updates do not loop.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [buildParam]);

    const openBuild = useCallback((id) => {
        setSearchParams({ build: String(id) });
    }, [setSearchParams]);

    const backToList = useCallback(() => {
        setSearchParams({});
    }, [setSearchParams]);

    const filteredBuilds = useMemo(() => {
        const term = search.trim().toLowerCase();
        return builds.filter((item) => {
            if (statusFilter && item.status !== statusFilter) return false;
            if (!term) return true;
            return `${item.project?.name || ''} ${item.version || ''} ${item.environment || ''}`.toLowerCase().includes(term);
        });
    }, [builds, search, statusFilter]);

    const canEditBuild = !testerMode || (build && Number(build.tester?.id) === Number(user?.id));
    const isBuildLocked = build?.status === 'qa_passed';

    async function deleteBuild() {
        if (!build || testerMode) return;
        const ok = await confirm({
            title: `Delete build ${build.version}?`,
            description: 'This permanently removes this test build and its module results. Linked bugs will stay in the Testing module.',
            confirmLabel: 'Delete build',
            tone: 'danger',
        });
        if (!ok) return;
        setDeletingBuild(true);
        try {
            await api.testing.builds.remove(build.id);
            toast.success(`Build ${build.version} deleted.`);
            syncBuildState(null);
            setSearchParams({});
            await loadList();
        } catch (err) {
            toast.error(err.message || 'Could not delete this build.');
        } finally {
            setDeletingBuild(false);
        }
    }

    async function updateModule(moduleName, status, notes) {
        if (!build) return;
        setUpdatingModule(moduleName);
        try {
            const response = await api.testing.builds.updateModule(build.id, moduleName, { status, notes });
            syncBuildState(response.data);
            toast.success(`${moduleName} updated.`);
        } catch (err) {
            toast.error(err.message || 'Could not update module.');
        } finally {
            setUpdatingModule(null);
        }
    }

    async function revealCredentials() {
        if (!build) return;
        if (credentials !== null) {
            setCredentials(null);
            setShowPasswords(false);
            return;
        }
        setCredentialsLoading(true);
        try {
            const response = await api.testing.builds.credentials(build.id);
            setCredentials(response.data || []);
        } catch (err) {
            toast.error(err.message || 'Credentials are unavailable.');
        } finally {
            setCredentialsLoading(false);
        }
    }

    async function markPassed() {
        if (!build) return;
        setPassing(true);
        try {
            // Flush any edited module notes before requesting QA sign-off.
            for (const mod of build.modules || []) {
                const draft = moduleNotes[mod.module] ?? mod.notes ?? '';
                if (draft !== (mod.notes || '')) {
                    await api.testing.builds.updateModule(build.id, mod.module, { status: mod.status, notes: draft });
                }
            }
            const response = await api.testing.builds.pass(build.id, { qa_notes: qaNotes });
            syncBuildState(response.data);
            toast.success('QA marked passed.');
        } catch (err) {
            toast.error(err.message || 'QA pass requirements are not met.');
        } finally {
            setPassing(false);
        }
    }

    function openIssueModal(moduleName) {
        setIssueErrors({});
        setIssue(EMPTY_ISSUE);
        setIssueModule(moduleName);
    }

    function closeIssueModal() {
        if (submittingIssue) return;
        setIssueModule(null);
        setIssueErrors({});
        setIssue(EMPTY_ISSUE);
    }

    function handleIssueScreenshotChange(event) {
        const file = event.target.files?.[0] || null;
        if (!file) {
            setIssue((current) => ({ ...current, screenshot: null }));
            return;
        }
        if (!ACCEPTED_SCREENSHOT_TYPES.includes(file.type)) {
            setIssueErrors((current) => ({ ...current, screenshot: ['Please select a PNG, JPG, WEBP, or GIF image.'] }));
            event.target.value = '';
            return;
        }
        if (file.size > MAX_SCREENSHOT_BYTES) {
            setIssueErrors((current) => ({ ...current, screenshot: ['Screenshot must be 5 MB or smaller.'] }));
            event.target.value = '';
            return;
        }
        setIssueErrors((current) => {
            if (!current.screenshot) return current;
            const next = { ...current };
            delete next.screenshot;
            return next;
        });
        setIssue((current) => ({ ...current, screenshot: file }));
    }

    async function reportIssue(event) {
        event.preventDefault();
        if (!build || !issueModule) return;
        setSubmittingIssue(true);
        setIssueErrors({});
        try {
            const payload = new FormData();
            payload.append('project_id', String(build.project_id));
            payload.append('test_build_id', String(build.id));
            payload.append('title', issue.title.trim());
            payload.append('module', issueModule);
            payload.append('details', issue.details.trim());
            payload.append('priority', issue.priority);
            if (issue.screenshot) payload.append('screenshot', issue.screenshot);
            await api.testing.bugs.create(payload);
            setIssueModule(null);
            setIssue(EMPTY_ISSUE);
            await loadBuild(build.id);
            toast.success('Issue reported.');
        } catch (err) {
            setIssueErrors(err.errors ?? {});
            toast.error(err.message || 'Could not report issue.');
        } finally {
            setSubmittingIssue(false);
        }
    }

    async function copy(value, label = 'Value') {
        const ok = await copyToClipboard(value || '');
        if (ok) {
            toast.success(`${label} copied.`);
        } else {
            toast.error('Clipboard access is unavailable.');
        }
    }

    const statusTone = (status) => (
        status === 'qa_passed' || status === 'passed'
            ? 'success'
            : ['changes_required', 'failed', 'blocked'].includes(status)
                ? 'danger'
                : 'warning'
    );

    const formatLabel = (value) => String(value || '').replace(/_/g, ' ');

    return (
        <div className="flex flex-col gap-5 animate-fade-in">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line/60 pb-4">
                <div>
                    <Link to="/testing" className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink-bright">
                        <ArrowLeft className="h-3.5 w-3.5" /> Testing
                    </Link>
                    <h1 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink-bright">
                        <TestTube className="h-5 w-5 text-accent-text" /> Test Builds
                    </h1>
                    <p className="mt-1 text-xs text-muted">QA release history, credentials, and module results.</p>
                </div>
                {!build ? (
                    <div className="flex flex-wrap items-center gap-2">
                        {!testerMode && (
                            <Button variant="secondary" size="sm" onClick={() => navigate('/testing/fix-prompt')}>
                                <Sparkles className="h-3.5 w-3.5" /> Fix prompt
                            </Button>
                        )}
                        <Button variant="secondary" size="sm" onClick={loadList} loading={loading}>Refresh</Button>
                    </div>
                ) : (
                    <div className="flex flex-wrap items-center gap-2">
                        {!testerMode && (
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => navigate(`/testing/fix-prompt?project=${encodeURIComponent(build.project_id)}&build=${encodeURIComponent(build.id)}`)}
                            >
                                <Sparkles className="h-3.5 w-3.5" /> Fix prompt
                            </Button>
                        )}
                        {!testerMode && (
                            <Button variant="danger" size="sm" onClick={deleteBuild} loading={deletingBuild}>
                                <Trash2 className="h-3.5 w-3.5" /> Delete build
                            </Button>
                        )}
                        <Button variant="secondary" size="sm" onClick={backToList}>Back to build list</Button>
                    </div>
                )}
            </div>

            {error && (
                <Alert tone="error">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>{error}</span>
                        <div className="flex items-center gap-2">
                            {buildParam && (
                                <Button size="sm" variant="secondary" onClick={() => loadBuild(buildParam)}>Retry</Button>
                            )}
                            {buildParam && !build && (
                                <Button size="sm" variant="ghost" onClick={backToList}>Back to builds</Button>
                            )}
                        </div>
                    </div>
                </Alert>
            )}

            {loading && (
                <div className="flex justify-center py-12">
                    <Spinner label="Loading test builds" className="h-5 w-5 text-accent-text" />
                </div>
            )}

            {!loading && !build && (
                <>
                    <div className="grid gap-3 sm:grid-cols-3">
                        <SearchField
                            value={search}
                            onChange={setSearch}
                            onClear={() => setSearch('')}
                            placeholder="Search project, version, or environment…"
                            className="sm:col-span-2"
                            inputClassName="rounded-2xl py-2.5 text-sm"
                        />
                        <Select
                            aria-label="Filter by status"
                            value={statusFilter}
                            onChange={(event) => setStatusFilter(event.target.value)}
                        >
                            <option value="">All statuses</option>
                            {Object.entries(LABELS).map(([key, label]) => (
                                <option key={key} value={key}>{label}</option>
                            ))}
                        </Select>
                    </div>

                    {!testerMode && projects.length > 0 && (
                        <Card title="Completed projects" description="These projects are ready to send to QA.">
                            <div className="divide-y divide-line/60">
                                {projects.map((project) => (
                                    <div key={project.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                                        <div>
                                            <p className="text-sm font-semibold text-ink-bright">{project.name}</p>
                                            <p className="text-xs text-muted">
                                                {project.status === 'ready_for_delivery' ? 'Ready for Delivery' : 'Completed'}
                                            </p>
                                        </div>
                                        <Link
                                            to="/projects/testing-handoffs"
                                            className="rounded-full border border-line bg-panel px-3 py-1.5 text-xs font-semibold text-accent-text transition-colors hover:border-line-strong"
                                        >
                                            Prepare QA build
                                        </Link>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    )}

                    <div className="grid gap-3">
                        {filteredBuilds.length === 0 ? (
                            <EmptyState
                                title="No test builds found"
                                description={
                                    testerMode
                                        ? 'No test builds have been assigned to you yet.'
                                        : 'Choose a completed project above to prepare its first QA build.'
                                }
                                icon={<TestTube className="mx-auto h-5 w-5" />}
                            />
                        ) : (
                            filteredBuilds.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => openBuild(item.id)}
                                    className="rounded-2xl border border-line bg-panel p-4 text-left shadow-xs transition hover:border-line-strong cursor-pointer"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-ink-bright">
                                                {item.project?.name} <span className="text-muted">·</span> {item.version}
                                            </p>
                                            <p className="mt-1 text-xs text-muted">
                                                {formatLabel(item.environment)} · {item.tester?.name || 'Unassigned'} · {item.sent_at ? new Date(item.sent_at).toLocaleDateString() : '—'}
                                                {item.issue_count > 0 ? ` · ${item.issue_count} open ${item.issue_count === 1 ? 'issue' : 'issues'}` : ''}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[11px] font-medium tabular-nums text-muted">{item.passed}/{item.total} passed</span>
                                            <Badge tone={statusTone(item.status)}>{LABELS[item.status] || item.status}</Badge>
                                        </div>
                                    </div>
                                </button>
                            ))
                        )}
                    </div>
                </>
            )}

            {!loading && build && (
                <div className="space-y-4">
                    <Card>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <p className="text-xs text-muted">{build.project?.name}</p>
                                <h2 className="mt-1 text-lg font-extrabold text-ink-bright">
                                    {build.version} <span className="text-sm font-medium text-muted">· {formatLabel(build.environment)}</span>
                                </h2>
                                <p className="mt-1 text-xs text-muted">
                                    Assigned to {build.tester?.name || 'Unassigned'} · Due {build.due_date || '—'}
                                    {build.issue_count > 0 ? ` · ${build.issue_count} open ${build.issue_count === 1 ? 'issue' : 'issues'}` : ''}
                                </p>
                            </div>
                            <Badge tone={statusTone(build.status)}>{LABELS[build.status] || build.status}</Badge>
                        </div>
                        <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-subtle">
                            <div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: `${build.progress || 0}%` }} />
                        </div>
                        <p className="mt-1.5 text-xs tabular-nums text-muted">{build.passed} / {build.total} modules passed · {build.progress || 0}%</p>
                    </Card>

                    <div className="grid gap-4 lg:grid-cols-2">
                        <Card title="Overview">
                            <div className="space-y-3">
                                <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted">{build.changes || build.release_notes || 'No release notes.'}</p>
                                <Field label="Testing instructions">
                                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink">{build.instructions || '—'}</p>
                                </Field>
                                {build.known_issues && (
                                    <Field label="Known issues">
                                        <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted">{build.known_issues}</p>
                                    </Field>
                                )}
                                {(build.links || []).length > 0 && (
                                    <div className="flex flex-wrap gap-2">
                                        {build.links.map((link) => (
                                            <a
                                                key={`${link.name}-${link.url}`}
                                                href={link.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface-subtle/60 px-3 py-2 text-xs font-semibold text-accent-text hover:border-line-strong"
                                            >
                                                {link.name}
                                                <ExternalLink className="h-3 w-3" />
                                            </a>
                                        ))}
                                    </div>
                                )}
                                <div>
                                    <Button variant="secondary" size="sm" loading={credentialsLoading} onClick={revealCredentials}>
                                        {credentials !== null ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                        {credentials !== null ? 'Hide credentials' : 'View credentials'}
                                    </Button>
                                    {credentials !== null && (
                                        credentials.length > 0 ? (
                                            <div className="mt-3 space-y-2">
                                                {credentials.map((entry, index) => (
                                                    <div key={`${entry.label || 'cred'}-${index}`} className="rounded-xl border border-line bg-surface-subtle/60 p-3 text-xs">
                                                        <p className="font-semibold text-ink-bright">
                                                            {entry.label}{entry.role ? ` · ${entry.role}` : ''}
                                                        </p>
                                                        {entry.login_url && (
                                                            <a href={entry.login_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-accent-text hover:underline">
                                                                Open login <ExternalLink className="h-3 w-3" />
                                                            </a>
                                                        )}
                                                        <p className="mt-1.5 flex flex-wrap items-center gap-2 text-ink">
                                                            <span className="font-mono">{entry.username || '—'}</span>
                                                            {entry.username && (
                                                                <button type="button" className="inline-flex items-center gap-1 text-accent-text hover:underline cursor-pointer" onClick={() => copy(entry.username, 'Username')}>
                                                                    <Clipboard className="h-3 w-3" /> Copy
                                                                </button>
                                                            )}
                                                        </p>
                                                        <p className="mt-1 flex flex-wrap items-center gap-2 text-ink">
                                                            <span className="font-mono">{showPasswords ? (entry.password || '—') : '••••••••'}</span>
                                                            {entry.password && (
                                                                <>
                                                                    <button type="button" className="text-accent-text hover:underline cursor-pointer" onClick={() => setShowPasswords((prev) => !prev)}>
                                                                        {showPasswords ? 'Hide' : 'Show'}
                                                                    </button>
                                                                    <button type="button" className="inline-flex items-center gap-1 text-accent-text hover:underline cursor-pointer" onClick={() => copy(entry.password, 'Password')}>
                                                                        <Clipboard className="h-3 w-3" /> Copy
                                                                    </button>
                                                                </>
                                                            )}
                                                            <button
                                                                type="button"
                                                                className="text-accent-text hover:underline cursor-pointer"
                                                                onClick={() => copy(`Login: ${entry.login_url || ''}\nUsername: ${entry.username || ''}\nPassword: ${entry.password || ''}`, 'Login details')}
                                                            >
                                                                Copy login details
                                                            </button>
                                                        </p>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="mt-2 text-xs text-muted">No credentials saved for this build.</p>
                                        )
                                    )}
                                </div>
                            </div>
                        </Card>

                        <Card title="Modules">
                            <div className="space-y-3">
                                {(build.modules || []).map((module) => {
                                    const currentNotes = moduleNotes[module.module] ?? module.notes ?? '';
                                    const isSavingThis = updatingModule === module.module;
                                    return (
                                        <div key={module.id} className="space-y-2 rounded-2xl border border-line bg-surface-subtle/40 p-3.5">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div>
                                                    <p className="text-sm font-semibold text-ink-bright">{module.module}</p>
                                                    {module.tested_at && (
                                                        <p className="text-[10px] text-muted">Updated {new Date(module.tested_at).toLocaleString()}</p>
                                                    )}
                                                </div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <select
                                                        value={module.status}
                                                        disabled={!canEditBuild || isBuildLocked || isSavingThis}
                                                        onChange={(event) => updateModule(module.module, event.target.value, currentNotes)}
                                                        className="rounded-xl border border-line bg-panel px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-line-strong disabled:opacity-60"
                                                    >
                                                        {STATES.map((state) => (
                                                            <option value={state} key={state}>{formatLabel(state)}</option>
                                                        ))}
                                                    </select>
                                                    {module.status === 'failed' && !isBuildLocked && (
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            size="sm"
                                                            disabled={!canEditBuild}
                                                            onClick={() => openIssueModal(module.module)}
                                                        >
                                                            Report issue
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                            <textarea
                                                disabled={!canEditBuild || isBuildLocked || isSavingThis}
                                                value={currentNotes}
                                                onChange={(event) => setModuleNotes((prev) => ({ ...prev, [module.module]: event.target.value }))}
                                                onBlur={() => {
                                                    if (!isBuildLocked && !isSavingThis && currentNotes !== (module.notes || '')) {
                                                        updateModule(module.module, module.status, currentNotes);
                                                    }
                                                }}
                                                placeholder="Tester notes"
                                                rows={2}
                                                className="w-full rounded-xl border border-line bg-panel px-3 py-2 text-xs text-ink placeholder:text-muted-dim focus:outline-none focus:border-line-strong disabled:opacity-60"
                                            />
                                        </div>
                                    );
                                })}

                                <div className="space-y-3 border-t border-line/60 pt-3">
                                    <Textarea
                                        id="qa-notes"
                                        label="QA notes"
                                        rows={3}
                                        value={qaNotes}
                                        disabled={!canEditBuild || build.status === 'qa_passed'}
                                        onChange={(event) => setQaNotes(event.target.value)}
                                        placeholder="Summary of verification results and sign-off notes…"
                                    />
                                    <Button onClick={markPassed} loading={passing} disabled={!canEditBuild || build.status === 'qa_passed'}>
                                        <ShieldCheck className="h-4 w-4" /> {build.status === 'qa_passed' ? 'QA Passed' : 'Mark QA Passed'}
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    </div>

                    <Card title="Issues">
                        {build.issues?.length ? (
                            <ul className="space-y-2">
                                {build.issues.map((item) => (
                                    <li key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-subtle/40 px-3 py-2.5 text-xs">
                                        <Link
                                            to={`/testing?bug=${encodeURIComponent(item.id)}&project=${encodeURIComponent(build.project_id)}`}
                                            className="min-w-0 truncate font-medium text-ink-bright hover:text-accent-text hover:underline"
                                        >
                                            {item.bug_id ? <span className="mr-1.5 font-mono text-[11px] font-bold text-accent-text">{item.bug_id}</span> : null}
                                            {item.title}
                                        </Link>
                                        <div className="flex shrink-0 items-center gap-2">
                                            {item.priority && <Badge tone={item.priority === 'critical' ? 'danger' : item.priority === 'high' ? 'warning' : 'neutral'}>{formatLabel(item.priority)}</Badge>}
                                            <Badge tone={statusTone(item.status)}>{formatLabel(item.status)}</Badge>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-xs text-muted">No open issues for this build.</p>
                        )}
                    </Card>

                    <Card title="Build activity">
                        {(build.activity || []).length > 0 ? (
                            <ul className="space-y-2">
                                {build.activity.map((item) => (
                                    <li key={item.id} className="text-xs text-muted">
                                        <span className="font-medium text-ink">{item.user || 'System'}</span> · {formatLabel(item.event)}
                                        {item.subject ? ` · ${item.subject}` : ''} · {item.created_at ? new Date(item.created_at).toLocaleString() : '—'}
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-xs text-muted">No activity recorded yet.</p>
                        )}
                    </Card>

                    <Card title="Build history">
                        {build.build_history?.length ? (
                            <ul className="space-y-2">
                                {build.build_history.map((item) => (
                                    <li key={item.id}>
                                        <button
                                            type="button"
                                            onClick={() => openBuild(item.id)}
                                            className="flex w-full items-center justify-between rounded-xl border border-line bg-surface-subtle/40 px-3 py-2.5 text-xs transition-colors hover:border-line-strong cursor-pointer"
                                        >
                                            <span className="font-medium text-ink-bright">{item.version} · {formatLabel(item.environment)}</span>
                                            <Badge tone={statusTone(item.status)}>{LABELS[item.status] || item.status}</Badge>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-xs text-muted">This is the first build for this project.</p>
                        )}
                    </Card>
                </div>
            )}

            <Modal
                isOpen={Boolean(issueModule)}
                onClose={closeIssueModal}
                title={issueModule ? `Report issue · ${issueModule}` : 'Report issue'}
                footer={
                    <>
                        <Button type="button" variant="secondary" disabled={submittingIssue} onClick={closeIssueModal}>Cancel</Button>
                        <Button type="submit" form="build-issue-form" loading={submittingIssue}>Submit issue</Button>
                    </>
                }
            >
                <form id="build-issue-form" onSubmit={reportIssue} className="space-y-4">
                    <Field
                        id="build-issue-title"
                        label="Title"
                        required
                        value={issue.title}
                        onChange={(event) => setIssue((current) => ({ ...current, title: event.target.value }))}
                        error={issueErrors.title?.[0]}
                        placeholder="Short summary of what failed"
                    />
                    <Textarea
                        id="build-issue-details"
                        label="Description and reproduction steps"
                        required
                        rows={5}
                        value={issue.details}
                        onChange={(event) => setIssue((current) => ({ ...current, details: event.target.value }))}
                        error={issueErrors.details?.[0]}
                        placeholder="Steps to reproduce, expected vs actual result…"
                    />
                    <Select
                        id="build-issue-priority"
                        label="Priority"
                        value={issue.priority}
                        onChange={(event) => setIssue((current) => ({ ...current, priority: event.target.value }))}
                        error={issueErrors.priority?.[0]}
                    >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="critical">Critical</option>
                    </Select>
                    <div>
                        <label htmlFor="build-issue-screenshot" className="mb-1.5 block text-[11px] font-semibold text-muted">
                            Screenshot (optional)
                        </label>
                        <input
                            id="build-issue-screenshot"
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            onChange={handleIssueScreenshotChange}
                            className="block w-full text-xs text-muted file:mr-3 file:rounded-full file:border file:border-line file:bg-panel file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink hover:file:border-line-strong"
                        />
                        {issueErrors.screenshot?.[0] && (
                            <p className="mt-1 text-xs font-medium text-danger">{issueErrors.screenshot[0]}</p>
                        )}
                    </div>
                </form>
            </Modal>
        </div>
    );
}
