import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Clipboard, ExternalLink, Eye, EyeOff, Pencil, ShieldCheck, TestTube, Trash2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { Badge, Button, Card, EmptyState, Field, Modal, Spinner, Textarea } from '../components/ui';
import { useAuth } from '../lib/auth';
import { isTester } from '../lib/roles';
import { toast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmModal';

const STATES = ['not_tested', 'testing', 'passed', 'failed', 'blocked'];
const LABELS = { ready_for_qa: 'Ready for QA', testing: 'Testing', changes_required: 'Changes Required', ready_for_retest: 'Ready for Retest', retesting: 'Retesting', qa_passed: 'QA Passed' };

export default function TestBuilds() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [builds, setBuilds] = useState([]);
    const [projects, setProjects] = useState([]);
    const [build, setBuild] = useState(null);
    const [credentials, setCredentials] = useState(null);
    const [showPasswords, setShowPasswords] = useState(false);
    const [loading, setLoading] = useState(true);
    const [qaNotes, setQaNotes] = useState('');
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [issueModule, setIssueModule] = useState(null);
    const [issue, setIssue] = useState({ title: '', details: '', priority: 'medium' });
    const [editingBuild, setEditingBuild] = useState(null);
    const [editForm, setEditForm] = useState(null);
    const [availableTesters, setAvailableTesters] = useState([]);
    const [savingEdit, setSavingEdit] = useState(false);
    const { user } = useAuth();
    const confirm = useConfirm();
    const testerMode = isTester(user);

    const loadList = useCallback(async () => {
        setLoading(true);
        const [buildsResult, projectsResult] = await Promise.allSettled([
            api.testing.builds.list(),
            testerMode ? Promise.resolve({ data: [] }) : api.projects.list({ per_page: 100 }),
        ]);
        if (buildsResult.status === 'fulfilled') {
            setBuilds(buildsResult.value.data || []);
        } else {
            toast.error(buildsResult.reason?.message || 'Could not load test builds.');
        }
        if (projectsResult.status === 'fulfilled') {
            setProjects((projectsResult.value.data || []).filter((project) => ['completed', 'ready_for_delivery'].includes(project.status)));
        }
        setLoading(false);
    }, [testerMode]);

    const openBuild = useCallback(async (id) => {
        setLoading(true);
        try {
            const response = await api.testing.builds.get(id);
            setBuild(response.data);
            setCredentials(null);
            setShowPasswords(false);
            setSearchParams({ build: String(id) });
        } catch (error) { toast.error(error.message || 'Could not open this build.'); }
        finally { setLoading(false); }
    }, [setSearchParams]);

    useEffect(() => { loadList(); }, [loadList]);
    useEffect(() => { const id = searchParams.get('build'); if (id) openBuild(id); }, []);

    async function updateModule(module, status, notes) {
        try {
            const response = await api.testing.builds.updateModule(build.id, module, { status, notes });
            setBuild(response.data);
        } catch (error) { toast.error(error.message || 'Could not update module.'); }
    }

    async function revealCredentials() {
        try {
            const response = await api.testing.builds.credentials(build.id);
            setCredentials(response.data || []);
        } catch (error) { toast.error(error.message || 'Credentials are unavailable.'); }
    }

    async function markPassed() {
        try {
            const response = await api.testing.builds.pass(build.id, { qa_notes: qaNotes });
            setBuild(response.data);
            toast.success('QA marked passed.');
        } catch (error) { toast.error(error.message || 'QA pass requirements are not met.'); }
    }

    async function reportIssue(event) {
        event.preventDefault();
        try {
            const payload = new FormData();
            Object.entries({ project_id: build.project_id, test_build_id: build.id, title: issue.title,
                module: issueModule, details: issue.details, priority: issue.priority }).forEach(([key, value]) => payload.append(key, value));
            if (issue.screenshot) payload.append('screenshot', issue.screenshot);
            await api.testing.bugs.create(payload);
            setIssueModule(null);
            setIssue({ title: '', details: '', priority: 'medium' });
            await openBuild(build.id);
            toast.success('Issue reported.');
        } catch (error) { toast.error(error.message || 'Could not report issue.'); }
    }

    async function copy(value) {
        try { await navigator.clipboard.writeText(value || ''); toast.success('Copied.'); }
        catch { toast.error('Clipboard access is unavailable.'); }
    }

    async function startEdit(item) {
        setEditingBuild(item);
        setAvailableTesters([]);
        setEditForm({
            version: item.version || '',
            environment: item.environment || 'staging',
            priority: item.priority || 'medium',
            due_date: item.due_date || '',
            tester_id: item.tester?.id ? String(item.tester.id) : '',
            testing_url: item.links?.[0]?.url || '',
            instructions: item.instructions || '',
            release_notes: item.release_notes || '',
            changes: item.changes || '',
            known_issues: item.known_issues || '',
        });
        try {
            const response = await api.testing.testers(item.project_id);
            setAvailableTesters(response.data || []);
        } catch (error) {
            setAvailableTesters([]);
            toast.error(error.message || 'Could not load testers for this project.');
        }
    }

    async function saveBuild(event) {
        event.preventDefault();
        if (!editingBuild || !editForm) return;
        setSavingEdit(true);
        try {
            const links = (editingBuild.links || []).map((link, index) => index === 0
                ? { ...link, name: link.name || 'Application', type: link.type || 'website', url: editForm.testing_url.trim() }
                : link);
            if (!links.length) links.push({ name: 'Application', type: 'website', url: editForm.testing_url.trim() });
            const response = await api.testing.builds.update(editingBuild.id, {
                version: editForm.version.trim(),
                environment: editForm.environment,
                priority: editForm.priority,
                due_date: editForm.due_date || null,
                tester_id: editForm.tester_id ? Number(editForm.tester_id) : null,
                links,
                instructions: editForm.instructions.trim(),
                release_notes: editForm.release_notes || null,
                changes: editForm.changes || null,
                known_issues: editForm.known_issues || null,
            });
            setBuilds((current) => current.map((item) => item.id === editingBuild.id ? response.data : item));
            if (build?.id === editingBuild.id) setBuild(response.data);
            setEditingBuild(null);
            setEditForm(null);
            toast.success('Test build updated.');
        } catch (error) {
            toast.error(error.message || 'Could not update this test build.');
        } finally {
            setSavingEdit(false);
        }
    }

    async function deleteBuild(item) {
        const ok = await confirm({
            title: 'Delete Test Build',
            message: `Permanently delete ${item.project?.name || 'this project'} build ${item.version}?`,
            confirmText: 'Delete Build',
            tone: 'danger',
        });
        if (!ok) return;
        try {
            await api.testing.builds.remove(item.id);
            setBuilds((current) => current.filter((buildItem) => buildItem.id !== item.id));
            if (build?.id === item.id) {
                setBuild(null);
                setSearchParams({});
            }
            toast.success('Test build deleted.');
        } catch (error) {
            toast.error(error.message || 'Could not delete this test build.');
        }
    }

    const statusTone = (status) => status === 'qa_passed' || status === 'passed' ? 'success' : ['changes_required', 'failed', 'blocked'].includes(status) ? 'danger' : 'warning';
    const visibleBuilds = builds.filter((item) => (!statusFilter || item.status === statusFilter) && `${item.project?.name} ${item.version}`.toLowerCase().includes(search.trim().toLowerCase()));

    return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
            <div><Link to="/testing" className="mb-2 inline-flex items-center gap-1 text-xs text-muted hover:text-ink"><ArrowLeft className="h-3.5 w-3.5" /> Testing</Link><h1 className="flex items-center gap-2 text-xl font-bold text-ink-bright"><TestTube className="h-5 w-5 text-accent" /> Test Builds</h1><p className="mt-1 text-xs text-muted">QA release history and module results</p></div>
            {!build && <Button variant="secondary" size="sm" onClick={loadList}>Refresh</Button>}
        </div>
        {loading && <div className="flex justify-center py-12"><Spinner /></div>}
        {!loading && !build && <>
            <div className="flex flex-wrap gap-2">
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search project or build" className="min-w-48 flex-1 rounded-xl border border-line bg-panel px-3 py-2 text-xs text-ink" />
                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border border-line bg-panel px-3 py-2 text-xs text-ink"><option value="">All statuses</option>{Object.entries(LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
            </div>
            {!testerMode && projects.length > 0 && <Card title="Completed projects" subtitle="These projects are ready to send to QA." className="p-4"><div className="divide-y divide-line/60">{projects.map((project) => <div key={project.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="text-sm font-semibold text-ink-bright">{project.name}</p><p className="text-xs text-muted">{project.status === 'ready_for_delivery' ? 'Ready for Delivery' : 'Completed'}</p></div><Link to="/projects/testing-handoffs" className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-accent hover:border-accent/50">Prepare QA build</Link></div>)}</div></Card>}
            {visibleBuilds.length === 0 ? <EmptyState title="No test builds found" description="Choose a completed project above to prepare its first QA build." /> : <div className="grid gap-3">{visibleBuilds.map((item) => <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-panel p-4 transition hover:border-accent/50">
                <button type="button" onClick={() => openBuild(item.id)} className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 text-left">
                    <div><p className="text-sm font-bold text-ink-bright">{item.project?.name} / {item.version}</p><p className="mt-1 text-xs text-muted">{item.environment.replace('_', ' ')} / {item.tester?.name || 'Unassigned'} / {item.sent_at ? new Date(item.sent_at).toLocaleDateString() : '-'}</p></div>
                    <Badge tone={statusTone(item.status)}>{LABELS[item.status] || item.status}</Badge>
                </button>
                {!testerMode && <div className="flex shrink-0 gap-2"><Button size="sm" variant="secondary" onClick={() => startEdit(item)}><Pencil className="h-3.5 w-3.5" /> Edit</Button><Button size="sm" variant="danger" onClick={() => deleteBuild(item)}><Trash2 className="h-3.5 w-3.5" /> Delete</Button></div>}
            </div>)}</div>}
        </>}
        {!loading && build && <div className="space-y-4">
            <Card className="p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-muted">{build.project?.name}</p><h2 className="mt-1 text-lg font-bold text-ink-bright">{build.version} <span className="text-sm font-medium text-muted">· {build.environment.replace('_', ' ')}</span></h2><p className="mt-1 text-xs text-muted">Assigned to {build.tester?.name || 'Unassigned'} · Due {build.due_date || '—'}</p></div><Badge tone={statusTone(build.status)}>{LABELS[build.status] || build.status}</Badge></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-subtle"><div className="h-full rounded-full bg-accent" style={{ width: `${build.progress}%` }} /></div><p className="mt-1 text-xs text-muted">{build.passed} / {build.total} modules passed · {build.progress}%</p></Card>
            <div className="grid gap-4 lg:grid-cols-2">
                <Card className="space-y-3 p-4"><h3 className="font-semibold text-ink-bright">Overview</h3><p className="whitespace-pre-wrap text-xs text-muted">{build.changes || build.release_notes || 'No release notes.'}</p><Field label="Testing instructions"><p className="whitespace-pre-wrap text-xs text-ink">{build.instructions}</p></Field>{build.known_issues && <Field label="Known issues"><p className="whitespace-pre-wrap text-xs text-muted">{build.known_issues}</p></Field>}
                    <div className="flex flex-wrap gap-2">{(build.links || []).map((link) => <a key={`${link.name}-${link.url}`} href={link.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs text-accent">{link.name}<ExternalLink className="h-3 w-3" /></a>)}</div>
                    <div><Button variant="secondary" size="sm" onClick={credentials ? () => setCredentials(null) : revealCredentials}>{credentials ? <EyeOff className="mr-1 h-3.5 w-3.5" /> : <Eye className="mr-1 h-3.5 w-3.5" />}{credentials ? 'Hide credentials' : 'View credentials'}</Button>{credentials && <div className="mt-3 space-y-2">{credentials.map((entry, index) => <div key={`${entry.label}-${index}`} className="rounded-xl border border-line p-3 text-xs"><p className="font-semibold">{entry.label} {entry.role && `· ${entry.role}`}</p>{entry.login_url && <a href={entry.login_url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-accent">Open login</a>}<p className="mt-1">{entry.username || '—'} <button className="ml-2 text-accent" onClick={() => copy(entry.username)}><Clipboard className="inline h-3 w-3" /> Copy</button></p><p className="mt-1">{showPasswords ? entry.password : '••••••••'} <button className="ml-2 text-accent" onClick={() => setShowPasswords(!showPasswords)}>{showPasswords ? 'Hide' : 'Show'}</button><button className="ml-2 text-accent" onClick={() => copy(entry.password)}><Clipboard className="inline h-3 w-3" /> Copy</button><button className="ml-2 text-accent" onClick={() => copy(`Login: ${entry.login_url || ''}\nUsername: ${entry.username || ''}\nPassword: ${entry.password || ''}`)}>Copy login details</button></p></div>)}</div>}</div>
                </Card>
                <Card className="space-y-3 p-4"><h3 className="font-semibold text-ink-bright">Modules</h3>{build.modules.map((module) => <div key={module.id} className="space-y-2 rounded-xl border border-line p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-medium text-ink">{module.module}</p>{module.tested_at && <p className="text-[10px] text-muted">Updated {new Date(module.tested_at).toLocaleString()}</p>}</div><div className="flex gap-2"><select value={module.status} disabled={isTester(user) && build.tester?.id !== user.id} onChange={(event) => updateModule(module.module, event.target.value, module.notes)} className="rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink">{STATES.map((state) => <option value={state} key={state}>{state.replace('_', ' ')}</option>)}</select>{module.status === 'failed' && <Button variant="secondary" size="sm" disabled={isTester(user) && build.tester?.id !== user.id} onClick={() => setIssueModule(module.module)}>Report issue</Button>}</div></div><textarea disabled={isTester(user) && build.tester?.id !== user.id} defaultValue={module.notes || ''} onBlur={(event) => { if (event.target.value !== (module.notes || '')) updateModule(module.module, module.status, event.target.value); }} placeholder="Tester notes" rows={2} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink" /></div>)}
                    <Textarea label="QA notes" rows={3} value={qaNotes} onChange={(event) => setQaNotes(event.target.value)} /><Button onClick={markPassed} disabled={build.status === 'qa_passed'}><ShieldCheck className="mr-1 h-4 w-4" /> Mark QA Passed</Button>
                </Card>
            </div>
            <Card className="p-4"><h3 className="font-semibold text-ink-bright">Issues</h3>{build.issues?.length ? <ul className="mt-2 space-y-2">{build.issues.map((item) => <li key={item.id} className="flex justify-between rounded-lg border border-line p-2 text-xs"><span>{item.title}</span><Badge tone={statusTone(item.status)}>{item.status}</Badge></li>)}</ul> : <p className="mt-2 text-xs text-muted">No open issues for this build.</p>}</Card>
            <Card className="p-4"><h3 className="font-semibold text-ink-bright">Build activity</h3><ul className="mt-2 space-y-2">{(build.activity || []).map((item) => <li key={item.id} className="text-xs text-muted">{item.user || 'System'} · {item.event.replaceAll('_', ' ')}{item.subject ? ` · ${item.subject}` : ''} · {new Date(item.created_at).toLocaleString()}</li>)}</ul></Card>
            <Card className="p-4"><h3 className="font-semibold text-ink-bright">Build history</h3>{build.build_history?.length ? <ul className="mt-2 space-y-2">{build.build_history.map((item) => <li key={item.id}><button onClick={() => openBuild(item.id)} className="flex w-full items-center justify-between rounded-lg border border-line px-3 py-2 text-xs hover:border-accent"><span>{item.version} · {item.environment}</span><Badge tone={statusTone(item.status)}>{LABELS[item.status] || item.status}</Badge></button></li>)}</ul> : <p className="mt-2 text-xs text-muted">This is the first build for this project.</p>}</Card>
            <Button variant="secondary" size="sm" onClick={() => { setBuild(null); setSearchParams({}); loadList(); }}>Back to build list</Button>
        </div>}
        <Modal isOpen={Boolean(editingBuild && editForm)} onClose={() => { setEditingBuild(null); setEditForm(null); }} title={editingBuild ? "Edit QA build - " + editingBuild.version : "Edit QA build"}>
            {editForm && <form onSubmit={saveBuild} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Version / build"><input required maxLength={80} value={editForm.version} onChange={(event) => setEditForm({ ...editForm, version: event.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink" /></Field>
                    <Field label="Environment"><select value={editForm.environment} onChange={(event) => setEditForm({ ...editForm, environment: event.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink"><option value="developer">Developer</option><option value="staging">Staging</option><option value="uat">UAT</option><option value="live">Live</option><option value="production">Production</option><option value="production_like">Production-like</option><option value="other">Other</option></select></Field>
                    <Field label="Priority"><select value={editForm.priority} onChange={(event) => setEditForm({ ...editForm, priority: event.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select></Field>
                    <Field label="Due date"><input type="date" value={editForm.due_date} onChange={(event) => setEditForm({ ...editForm, due_date: event.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink" /></Field>
                    <Field label="Assigned tester"><select value={editForm.tester_id} onChange={(event) => setEditForm({ ...editForm, tester_id: event.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink"><option value="">Unassigned</option>{availableTesters.map((tester) => <option key={tester.id} value={tester.id}>{tester.name} ({tester.email})</option>)}</select></Field>
                    <Field label="Test link"><input required type="url" value={editForm.testing_url} onChange={(event) => setEditForm({ ...editForm, testing_url: event.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink" /></Field>
                </div>
                <Textarea label="Testing instructions" required rows={4} value={editForm.instructions} onChange={(event) => setEditForm({ ...editForm, instructions: event.target.value })} />
                <div className="grid gap-3 sm:grid-cols-2"><Textarea label="Release notes" rows={3} value={editForm.release_notes} onChange={(event) => setEditForm({ ...editForm, release_notes: event.target.value })} /><Textarea label="What changed?" rows={3} value={editForm.changes} onChange={(event) => setEditForm({ ...editForm, changes: event.target.value })} /><Textarea label="Known issues" rows={3} value={editForm.known_issues} onChange={(event) => setEditForm({ ...editForm, known_issues: event.target.value })} /></div>
                <div className="flex justify-end gap-2 border-t border-line pt-3"><Button type="button" variant="secondary" onClick={() => { setEditingBuild(null); setEditForm(null); }}>Cancel</Button><Button type="submit" loading={savingEdit}>Save changes</Button></div>
            </form>}
        </Modal>
        {issueModule && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"><form onSubmit={reportIssue} className="w-full max-w-lg space-y-3 rounded-2xl border border-line bg-panel p-5"><h3 className="font-bold text-ink-bright">Report issue · {issueModule}</h3><Field label="Title"><input required value={issue.title} onChange={(event) => setIssue({ ...issue, title: event.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm" /></Field><Textarea label="Description and reproduction steps" required rows={5} value={issue.details} onChange={(event) => setIssue({ ...issue, details: event.target.value })} /><Field label="Priority"><select value={issue.priority} onChange={(event) => setIssue({ ...issue, priority: event.target.value })} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></Field><Field label="Screenshot"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => setIssue({ ...issue, screenshot: event.target.files?.[0] || null })} className="text-xs" /></Field><div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setIssueModule(null)}>Cancel</Button><Button type="submit">Submit issue</Button></div></form></div>}
    </div>;
}
