import { useCallback, useEffect, useState } from 'react';
import { Bug, CheckSquare, GitPullRequest, Link2, RefreshCw, Trash2 } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Field, Modal, Select, Spinner } from '../components/ui';
import { useConfirm } from './ConfirmModal';
import { useToast } from './Toast';
import { api } from '../lib/api';

export default function GithubProjectLinks({ repositories = [] }) {
    const confirm = useConfirm();
    const toast = useToast();
    const [links, setLinks] = useState([]);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [notice, setNotice] = useState(null);

    const [linkForm, setLinkForm] = useState({ project_id: '', repository: '' });
    const [linking, setLinking] = useState(false);

    const [selectedLink, setSelectedLink] = useState(null);
    const [issues, setIssues] = useState([]);
    const [loadingIssues, setLoadingIssues] = useState(false);
    const [linkedItems, setLinkedItems] = useState([]);

    const [associating, setAssociating] = useState(null);
    const [localType, setLocalType] = useState('bug');
    const [localId, setLocalId] = useState('');
    const [bugs, setBugs] = useState([]);
    const [tasks, setTasks] = useState([]);
    const [loadingRecords, setLoadingRecords] = useState(false);
    const [savingAssociation, setSavingAssociation] = useState(false);

    const loadLinks = useCallback(async () => {
        setLoading(true);
        try {
            const [linksRes, projectsRes, itemsRes] = await Promise.all([
                api.github.links(),
                api.projects.list({ per_page: 100 }),
                api.github.linkedItems(),
            ]);
            setLinks(linksRes.data || []);
            setProjects(projectsRes.data || []);
            setLinkedItems(itemsRes.data || []);
        } catch (err) {
            setError(err.message || 'Failed to load repository links.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadLinks();
    }, [loadLinks]);

    async function createLink(event) {
        event.preventDefault();
        if (!linkForm.project_id || !linkForm.repository) return;

        const repo = repositories.find((item) => item.full_name === linkForm.repository);
        if (!repo) {
            setError('Select an authorized repository.');
            return;
        }

        setLinking(true);
        setError(null);
        try {
            await api.github.createLink({
                project_id: Number(linkForm.project_id),
                owner: repo.owner?.login || repo.full_name.split('/')[0],
                repo: repo.name,
            });
            setLinkForm({ project_id: '', repository: '' });
            setNotice(`Linked ${repo.full_name} to a Work OS project.`);
            await loadLinks();
        } catch (err) {
            setError(err.message || 'Failed to link the repository.');
        } finally {
            setLinking(false);
        }
    }

    async function toggleSetting(link, changes) {
        try {
            await api.github.updateLink(link.id, changes);
            await loadLinks();
            setNotice('Synchronization settings updated.');
        } catch (err) {
            setError(err.message || 'Failed to update the repository link.');
        }
    }

    async function removeLink(link) {
        const ok = await confirm({
            title: 'Unlink Repository',
            message: `Unlink ${link.full_name} from ${link.project?.name}? Imported tasks and bugs are preserved.`,
            confirmText: 'Unlink Repository',
            tone: 'danger',
        });
        if (!ok) return;

        try {
            await api.github.deleteLink(link.id);
            if (selectedLink?.id === link.id) {
                setSelectedLink(null);
                setIssues([]);
            }
            setNotice('Repository unlinked. Work OS records were preserved.');
            toast.success('Repository unlinked successfully.');
            await loadLinks();
        } catch (err) {
            setError(err.message || 'Failed to unlink the repository.');
            toast.error(err.message || 'Failed to unlink the repository.');
        }
    }

    async function openIssues(link) {
        setSelectedLink(link);
        setLoadingIssues(true);
        setError(null);
        try {
            const res = await api.github.linkIssues(link.id, { per_page: 50 });
            setIssues(res.data || []);
        } catch (err) {
            setIssues([]);
            setError(err.message || 'Failed to load GitHub issues.');
        } finally {
            setLoadingIssues(false);
        }
    }

    async function openAssociation(issue) {
        setAssociating(issue);
        setLocalType('bug');
        setLocalId('');
        setLoadingRecords(true);
        try {
            const [bugsRes, tasksRes] = await Promise.all([
                api.testing.bugs.list({ project_id: selectedLink?.project?.id, per_page: 100 }),
                api.tasks.list({ project_id: selectedLink?.project?.id, per_page: 100 }),
            ]);
            setBugs(bugsRes.data || []);
            setTasks(tasksRes.data || []);
        } catch (err) {
            setError(err.message || 'Failed to load local records.');
        } finally {
            setLoadingRecords(false);
        }
    }

    async function saveAssociation(event) {
        event.preventDefault();
        if (!associating || !localId || !selectedLink) return;

        setSavingAssociation(true);
        setError(null);
        try {
            await api.github.linkItem(selectedLink.id, {
                github_type: 'issue',
                github_number: associating.number,
                title: associating.title,
                state: associating.state,
                html_url: associating.html_url,
                local_type: localType,
                local_id: Number(localId),
            });
            setAssociating(null);
            setNotice(`GitHub issue #${associating.number} linked to the selected ${localType}.`);
            await openIssues(selectedLink);
            await loadLinks();
        } catch (err) {
            setError(err.message || 'Failed to associate the issue.');
        } finally {
            setSavingAssociation(false);
        }
    }

    async function removeAssociation(issue) {
        if (!selectedLink || !issue.linked_to?.id) return;

        try {
            await api.github.unlinkItem(selectedLink.id, issue.linked_to.id);
            setNotice(`Removed the link for issue #${issue.number}.`);
            await openIssues(selectedLink);
            await loadLinks();
        } catch (err) {
            setError(err.message || 'Failed to remove the association.');
        }
    }

    const unlinkedRepositories = repositories.filter(
        (repo) => !links.some((link) => link.full_name === repo.full_name),
    );

    return (
        <div className="flex flex-col gap-6">
            {notice && <Alert tone="success">{notice}</Alert>}
            {error && <Alert tone="error">{error}</Alert>}

            <Card title="Link a repository to a Work OS project" description="Only repositories already authorized for your GitHub account can be linked.">
                <form onSubmit={createLink} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                    <Select
                        label="Work OS project"
                        id="github-link-project"
                        value={linkForm.project_id}
                        onChange={(event) => setLinkForm({ ...linkForm, project_id: event.target.value })}
                        required
                    >
                        <option value="">Select a project</option>
                        {projects.map((project) => (
                            <option key={project.id} value={project.id}>{project.name}</option>
                        ))}
                    </Select>
                    <Select
                        label="GitHub repository"
                        id="github-link-repo"
                        value={linkForm.repository}
                        onChange={(event) => setLinkForm({ ...linkForm, repository: event.target.value })}
                        required
                    >
                        <option value="">Select a repository</option>
                        {unlinkedRepositories.map((repo) => (
                            <option key={repo.id} value={repo.full_name}>{repo.full_name}</option>
                        ))}
                    </Select>
                    <Button type="submit" loading={linking} disabled={!linkForm.project_id || !linkForm.repository}>
                        <Link2 className="h-3.5 w-3.5" /> Link repository
                    </Button>
                </form>
            </Card>

            <Card
                title="Linked repositories"
                description="Webhook deliveries for these repositories update associated bugs and tasks."
                actions={
                    <Button size="sm" variant="secondary" onClick={loadLinks} loading={loading}>
                        <RefreshCw className="h-3.5 w-3.5" /> Refresh
                    </Button>
                }
            >
                {loading ? (
                    <div className="flex justify-center py-10"><Spinner label="Loading repository links" className="h-5 w-5 text-accent-text" /></div>
                ) : links.length === 0 ? (
                    <EmptyState title="No repositories linked" description="Link a repository above to display issues and receive webhook updates." icon={<Link2 className="mx-auto h-5 w-5" />} />
                ) : (
                    <div className="flex flex-col gap-3">
                        {links.map((link) => (
                            <div key={link.id} className="rounded-2xl border border-line bg-surface-subtle/40 p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="font-mono text-xs font-bold text-ink-bright">{link.full_name}</p>
                                            <Badge tone="soft">{link.project?.name}</Badge>
                                            <Badge tone={link.last_sync_status === 'success' ? 'success' : link.last_sync_status === 'error' ? 'danger' : 'neutral'}>
                                                {link.last_sync_status === 'never' ? 'No webhook activity' : link.last_sync_status}
                                            </Badge>
                                        </div>
                                        <p className="mt-1 text-[11px] text-muted">
                                            Default branch {link.default_branch || 'main'} · {link.links_count || 0} association(s) ·{' '}
                                            {link.last_synced_at ? `last event ${new Date(link.last_synced_at).toLocaleString()}` : 'awaiting first event'}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <Button size="sm" variant="secondary" onClick={() => openIssues(link)}>
                                            <GitPullRequest className="h-3.5 w-3.5" /> Issues & links
                                        </Button>
                                        <Button size="sm" variant="danger" onClick={() => removeLink(link)}>
                                            <Trash2 className="h-3.5 w-3.5" /> Unlink
                                        </Button>
                                    </div>
                                </div>

                                <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-line/50 pt-3 text-[11px] text-muted">
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={link.sync_issues}
                                            onChange={(event) => toggleSetting(link, { sync_issues: event.target.checked })}
                                            className="h-4 w-4 accent-[#111317]"
                                        />
                                        Sync issue state to bugs
                                    </label>
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={link.sync_pull_requests}
                                            onChange={(event) => toggleSetting(link, { sync_pull_requests: event.target.checked })}
                                            className="h-4 w-4 accent-[#111317]"
                                        />
                                        Sync pull requests
                                    </label>
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={link.auto_sync}
                                            onChange={(event) => toggleSetting(link, { auto_sync: event.target.checked })}
                                            className="h-4 w-4 accent-[#111317]"
                                        />
                                        Auto-sync on webhook
                                    </label>
                                </div>
                                {link.last_sync_error && (
                                    <p className="mt-2 text-[11px] text-danger">{link.last_sync_error}</p>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </Card>

            {selectedLink && (
                <Card
                    title={`Issues · ${selectedLink.full_name}`}
                    description="Associate issues with a bug or task. Closing an issue marks the linked bug Fixed; reopening restores Open."
                    actions={
                        <Button size="sm" variant="secondary" onClick={() => openIssues(selectedLink)} loading={loadingIssues}>
                            <RefreshCw className="h-3.5 w-3.5" /> Refresh issues
                        </Button>
                    }
                >
                    {loadingIssues ? (
                        <div className="flex justify-center py-10"><Spinner label="Loading issues" className="h-5 w-5 text-accent-text" /></div>
                    ) : issues.length === 0 ? (
                        <EmptyState title="No issues found" description="This repository has no accessible issues." icon={<Bug className="mx-auto h-5 w-5" />} />
                    ) : (
                        <div className="divide-y divide-line/60 text-xs">
                            {issues.map((issue) => (
                                <div key={issue.number} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-mono text-muted">#{issue.number}</span>
                                            <a href={issue.html_url} target="_blank" rel="noreferrer" className="truncate font-semibold text-ink-bright hover:text-accent-text">
                                                {issue.title}
                                            </a>
                                            <Badge tone={issue.state === 'open' ? 'accent' : 'neutral'}>{issue.state}</Badge>
                                            {issue.linked && (
                                                <Badge tone="success">
                                                    Linked to {issue.linked_to?.local_type} #{issue.linked_to?.local_id}
                                                </Badge>
                                            )}
                                        </div>
                                        <p className="mt-1 text-[11px] text-muted">by @{issue.author?.login || 'unknown'} · {issue.comments || 0} comments</p>
                                    </div>
                                    <div className="flex gap-2">
                                        {issue.linked ? (
                                            <Button size="sm" variant="secondary" onClick={() => removeAssociation(issue)}>Remove link</Button>
                                        ) : (
                                            <Button size="sm" onClick={() => openAssociation(issue)}>Associate</Button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>
            )}

            <Card title="Recent GitHub associations" description="Issues and pull requests currently connected to Work OS records.">
                {linkedItems.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted">No associations yet. Open issues above and link one.</p>
                ) : (
                    <div className="divide-y divide-line/60 text-xs">
                        {linkedItems.slice(0, 20).map((item) => (
                            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                                <div className="flex items-center gap-2">
                                    {item.local_type === 'bug' ? <Bug className="h-3.5 w-3.5 text-rose-500" /> : <CheckSquare className="h-3.5 w-3.5 text-emerald-500" />}
                                    <span className="font-mono text-muted">{item.github_type === 'issue' ? 'ISSUE' : 'PR'} #{item.github_number}</span>
                                    <span className="font-semibold text-ink-bright">{item.title}</span>
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-muted">
                                    <Badge tone={item.state === 'open' ? 'accent' : item.state === 'merged' ? 'success' : 'neutral'}>{item.state}</Badge>
                                    <span>{item.local_type} #{item.local_id}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>

            <Modal isOpen={Boolean(associating)} onClose={() => setAssociating(null)} title={associating ? `Associate issue #${associating.number}` : ''}>
                <form onSubmit={saveAssociation} className="flex flex-col gap-4">
                    <p className="line-clamp-2 text-xs text-muted">{associating?.title}</p>
                    <Select
                        label="Work OS record type"
                        id="github-association-type"
                        value={localType}
                        onChange={(event) => {
                            setLocalType(event.target.value);
                            setLocalId('');
                        }}
                    >
                        <option value="bug">Bug</option>
                        <option value="task">Task</option>
                    </Select>
                    <Select
                        label={localType === 'bug' ? 'Bug' : 'Task'}
                        id="github-association-record"
                        value={localId}
                        onChange={(event) => setLocalId(event.target.value)}
                        disabled={loadingRecords}
                        required
                    >
                        <option value="">{loadingRecords ? 'Loading records…' : 'Select a record'}</option>
                        {(localType === 'bug' ? bugs : tasks).map((record) => (
                            <option key={record.id} value={record.id}>
                                {localType === 'bug' ? `${record.bug_id} · ${record.title}` : record.title}
                            </option>
                        ))}
                    </Select>
                    <div className="flex justify-end gap-2 border-t border-line pt-3">
                        <Button type="button" variant="secondary" onClick={() => setAssociating(null)}>Cancel</Button>
                        <Button type="submit" loading={savingAssociation} disabled={!localId}>Save association</Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
