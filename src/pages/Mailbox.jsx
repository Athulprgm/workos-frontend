import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Archive,
    Bug,
    CheckCircle2,
    CheckSquare,
    Clock,
    FileEdit,
    Inbox,
    Mail,
    MailOpen,
    MailPlus,
    Paperclip,
    RefreshCw,
    Reply,
    RotateCcw,
    Search,
    Send,
    Star,
    Trash2,
    X,
} from 'lucide-react';
import Avatar from '../components/Avatar';
import { useConfirm } from '../components/ConfirmModal';
import { useToast } from '../components/Toast';
import { Alert, Badge, Button, EmptyState, Field, Modal, Select, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate, humanise } from '../lib/format';
import { useWorkspace } from '../lib/workspace';

const FOLDERS = [
    { id: 'inbox', label: 'Inbox', icon: Inbox, countKey: 'unread' },
    { id: 'starred', label: 'Starred', icon: Star, countKey: 'starred' },
    { id: 'sent', label: 'Sent', icon: Send, countKey: 'sent' },
    { id: 'drafts', label: 'Drafts', icon: FileEdit, countKey: 'drafts' },
    { id: 'archive', label: 'Archive', icon: Archive, countKey: 'archive' },
    { id: 'trash', label: 'Trash', icon: Trash2, countKey: 'trash' },
    { id: 'all', label: 'All Mail', icon: Mail, countKey: null },
];

const DELIVERY_BADGES = {
    internal: { label: 'Internal', tone: 'soft' },
    sent: { label: 'Sent via SMTP', tone: 'success' },
    logged: { label: 'Logged (Local)', tone: 'warning' },
    draft: { label: 'Draft', tone: 'neutral' },
    failed: { label: 'Delivery failed', tone: 'danger' },
};

function notifyMailboxUpdated() {
    window.dispatchEvent(new CustomEvent('mailbox-updated'));
}

function formatDateTime(value) {
    if (!value) return '';
    return new Date(value).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

function RecipientPicker({ label, id, recipients, onChange, suggestions, placeholder }) {
    const [input, setInput] = useState('');

    function addEmail(raw) {
        const cleaned = raw.trim().replace(/,+$/, '').toLowerCase();
        if (!cleaned) return;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) return;
        if (!recipients.includes(cleaned)) {
            onChange([...recipients, cleaned]);
        }
        setInput('');
    }

    function handleKeyDown(event) {
        if (event.key === 'Enter' || event.key === ',' || event.key === 'Tab') {
            if (input.trim()) {
                event.preventDefault();
                addEmail(input);
            }
        } else if (event.key === 'Backspace' && !input && recipients.length > 0) {
            onChange(recipients.slice(0, -1));
        }
    }

    const filteredSuggestions = suggestions.filter(
        (s) =>
            !recipients.includes(s.email.toLowerCase()) &&
            (!input.trim() ||
                s.name.toLowerCase().includes(input.toLowerCase()) ||
                s.email.toLowerCase().includes(input.toLowerCase())),
    );

    return (
        <div>
            <label htmlFor={id} className="block text-[11px] font-semibold text-muted mb-1.5">
                {label}
            </label>
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-line bg-panel px-3 py-2 focus-within:border-line-strong focus-within:ring-2 focus-within:ring-accent/30">
                {recipients.map((email) => (
                    <span
                        key={email}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-ink"
                    >
                        <span>{email}</span>
                        <button
                            type="button"
                            onClick={() => onChange(recipients.filter((item) => item !== email))}
                            className="text-muted hover:text-danger cursor-pointer"
                            aria-label={`Remove ${email}`}
                        >
                            <X className="h-3 w-3" />
                        </button>
                    </span>
                ))}
                <input
                    id={id}
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onBlur={() => addEmail(input)}
                    placeholder={recipients.length === 0 ? placeholder : 'Add another email...'}
                    className="min-w-[160px] flex-1 bg-transparent py-0.5 text-sm text-ink placeholder:text-muted-dim focus:outline-none"
                />
            </div>
            {filteredSuggestions.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-dim">Team:</span>
                    {filteredSuggestions.slice(0, 6).map((person) => (
                        <button
                            key={person.id}
                            type="button"
                            onClick={() => addEmail(person.email)}
                            className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-subtle px-2 py-0.5 text-[11px] text-muted hover:border-line-strong hover:text-ink cursor-pointer transition-colors"
                        >
                            <span className="font-semibold text-ink-bright">{person.name}</span>
                            <span className="text-[10px] text-muted-dim">({person.email})</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

export default function Mailbox() {
    const { user } = useAuth();
    const { workspaces, currentWorkspaceId } = useWorkspace();
    const confirm = useConfirm();
    const toast = useToast();
    const navigate = useNavigate();

    const [status, setStatus] = useState(null);
    const [folder, setFolder] = useState('inbox');
    const [unreadOnly, setUnreadOnly] = useState(false);
    const [searchInput, setSearchInput] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    const [threads, setThreads] = useState([]);
    const [threadsLoading, setThreadsLoading] = useState(true);
    const [selectedThreadId, setSelectedThreadId] = useState(null);
    const [selectedThread, setSelectedThread] = useState(null);
    const [threadLoading, setThreadLoading] = useState(false);

    const [projects, setProjects] = useState([]);
    const [recipientsList, setRecipientsList] = useState([]);
    const [error, setError] = useState(null);

    // Compose / Draft edit modal state
    const [composeOpen, setComposeOpen] = useState(false);
    const [editingDraftId, setEditingDraftId] = useState(null);
    const [composeTo, setComposeTo] = useState([]);
    const [composeCc, setComposeCc] = useState([]);
    const [showCc, setShowCc] = useState(false);
    const [composeSubject, setComposeSubject] = useState('');
    const [composeBody, setComposeBody] = useState('');
    const [composeWorkspaceId, setComposeWorkspaceId] = useState('');
    const [composeProjectId, setComposeProjectId] = useState('');
    const [composeSendExternal, setComposeSendExternal] = useState(true);
    const [composeSubmitting, setComposeSubmitting] = useState(false);
    const [composeError, setComposeError] = useState(null);

    // Inline reply state
    const [replyBody, setReplyBody] = useState('');
    const [replySendExternal, setReplySendExternal] = useState(true);
    const [replySubmitting, setReplySubmitting] = useState(false);

    // Convert to Task / Bug modal state
    const [convertTaskMsg, setConvertTaskMsg] = useState(null);
    const [taskForm, setTaskForm] = useState({ project_id: '', title: '', description: '', priority: 'medium', status: 'todo', due_at: '' });
    const [convertingTask, setConvertingTask] = useState(false);

    const [convertBugMsg, setConvertBugMsg] = useState(null);
    const [bugForm, setBugForm] = useState({ project_id: '', title: '', module: '', details: '', priority: 'medium', status: 'open' });
    const [convertingBug, setConvertingBug] = useState(false);

    useEffect(() => {
        const timer = window.setTimeout(() => setSearchQuery(searchInput.trim()), 250);
        return () => window.clearTimeout(timer);
    }, [searchInput]);

    const loadMeta = useCallback(async () => {
        try {
            const [statusRes, projectsRes, recipientsRes] = await Promise.all([
                api.mailbox.status({ workspace_id: currentWorkspaceId }),
                api.projects.list({ workspace_id: currentWorkspaceId, per_page: 100 }),
                api.mailbox.recipients(),
            ]);
            setStatus(statusRes.data);
            setProjects(projectsRes.data || []);
            setRecipientsList(recipientsRes.data || []);
        } catch (err) {
            setError(err.message || 'Failed to load mailbox metadata.');
        }
    }, [currentWorkspaceId]);

    const loadThreads = useCallback(async () => {
        setThreadsLoading(true);
        setError(null);
        try {
            const res = await api.mailbox.threads({
                folder,
                workspace_id: currentWorkspaceId,
                unread: unreadOnly ? 1 : undefined,
                q: searchQuery || undefined,
                per_page: 50,
            });
            setThreads(res.data || []);
        } catch (err) {
            setError(err.message || 'Failed to load mailbox threads.');
        } finally {
            setThreadsLoading(false);
        }
    }, [folder, currentWorkspaceId, unreadOnly, searchQuery]);

    const loadThread = useCallback(async (threadId) => {
        if (!threadId) {
            setSelectedThread(null);
            return;
        }
        setThreadLoading(true);
        try {
            const res = await api.mailbox.getThread(threadId);
            setSelectedThread(res.data);
            // Refresh folder unread badges & thread read state locally
            setThreads((prev) => prev.map((t) => (t.id === threadId ? { ...t, is_read: true } : t)));
            const statusRes = await api.mailbox.status({ workspace_id: currentWorkspaceId });
            setStatus(statusRes.data);
            notifyMailboxUpdated();
        } catch (err) {
            toast.error(err.message || 'Could not open email thread.');
        } finally {
            setThreadLoading(false);
        }
    }, [currentWorkspaceId, toast]);

    useEffect(() => {
        loadMeta();
    }, [loadMeta]);

    useEffect(() => {
        loadThreads();
    }, [loadThreads]);

    useEffect(() => {
        if (selectedThreadId) {
            loadThread(selectedThreadId);
        } else {
            setSelectedThread(null);
        }
    }, [selectedThreadId, loadThread]);

    const filteredProjects = useMemo(() => {
        if (!composeWorkspaceId) return projects;
        return projects.filter((p) => String(p.workspace_id) === String(composeWorkspaceId));
    }, [projects, composeWorkspaceId]);

    function openNewCompose() {
        setEditingDraftId(null);
        setComposeTo([]);
        setComposeCc([]);
        setShowCc(false);
        setComposeSubject('');
        setComposeBody('');
        setComposeWorkspaceId(currentWorkspaceId !== 'all' ? String(currentWorkspaceId) : '');
        setComposeProjectId('');
        setComposeSendExternal(true);
        setComposeError(null);
        setComposeOpen(true);
    }

    function openDraftInCompose(message) {
        setEditingDraftId(message.id);
        setComposeTo((message.to_emails || []).map((r) => r.email));
        const ccList = (message.cc_emails || []).map((r) => r.email);
        setComposeCc(ccList);
        setShowCc(ccList.length > 0);
        setComposeSubject(message.subject === '(No subject)' ? '' : (message.subject || ''));
        setComposeBody(message.body || '');
        setComposeWorkspaceId(selectedThread?.workspace_id ? String(selectedThread.workspace_id) : '');
        setComposeProjectId(selectedThread?.project_id ? String(selectedThread.project_id) : '');
        setComposeSendExternal(true);
        setComposeError(null);
        setComposeOpen(true);
    }

    async function handleComposeSubmit(isDraft) {
        setComposeError(null);
        if (!isDraft && composeTo.length === 0) {
            setComposeError('Add at least one recipient email address.');
            return;
        }
        if (!isDraft && !composeBody.trim()) {
            setComposeError('Write a message body before sending.');
            return;
        }

        setComposeSubmitting(true);
        try {
            if (editingDraftId) {
                await api.mailbox.updateMessage(editingDraftId, {
                    to: composeTo,
                    cc: composeCc,
                    subject: composeSubject,
                    body: composeBody,
                    workspace_id: composeWorkspaceId || null,
                    project_id: composeProjectId || null,
                    send: !isDraft,
                    send_external: composeSendExternal,
                });
                toast.success(isDraft ? 'Draft updated.' : 'Email sent.');
            } else {
                const res = await api.mailbox.createThread({
                    to: composeTo,
                    cc: composeCc,
                    subject: composeSubject,
                    body: composeBody,
                    workspace_id: composeWorkspaceId || null,
                    project_id: composeProjectId || null,
                    is_draft: isDraft,
                    send_external: composeSendExternal,
                });
                if (!isDraft && res.data?.id) {
                    setSelectedThreadId(res.data.id);
                }
                toast.success(isDraft ? 'Draft saved.' : 'Email sent.');
            }
            setComposeOpen(false);
            await Promise.all([loadMeta(), loadThreads()]);
            if (selectedThreadId) {
                await loadThread(selectedThreadId);
            }
            notifyMailboxUpdated();
        } catch (err) {
            const firstFieldErr = Object.values(err.errors || {})[0]?.[0];
            setComposeError(firstFieldErr || err.message || 'Could not process email.');
        } finally {
            setComposeSubmitting(false);
        }
    }

    async function handleReply(isDraft = false) {
        if (!selectedThread) return;
        if (!isDraft && !replyBody.trim()) {
            toast.error('Please write a reply first.');
            return;
        }
        setReplySubmitting(true);
        try {
            await api.mailbox.reply(selectedThread.id, {
                body: replyBody,
                is_draft: isDraft,
                send_external: replySendExternal,
            });
            setReplyBody('');
            toast.success(isDraft ? 'Reply draft saved.' : 'Reply sent.');
            await Promise.all([loadMeta(), loadThreads(), loadThread(selectedThread.id)]);
            notifyMailboxUpdated();
        } catch (err) {
            toast.error(err.message || 'Failed to send reply.');
        } finally {
            setReplySubmitting(false);
        }
    }

    async function handleSendDraftInline(messageId) {
        try {
            await api.mailbox.sendDraft(messageId, { send_external: true });
            toast.success('Draft sent.');
            await Promise.all([loadMeta(), loadThreads(), loadThread(selectedThreadId)]);
            notifyMailboxUpdated();
        } catch (err) {
            toast.error(err.message || 'Could not send draft.');
        }
    }

    async function handleDeleteDraft(messageId) {
        const ok = await confirm({
            title: 'Discard draft?',
            message: 'This draft message will be permanently deleted.',
            confirmText: 'Discard',
            tone: 'danger',
        });
        if (!ok) return;
        try {
            await api.mailbox.deleteMessage(messageId);
            toast.info('Draft discarded.');
            await Promise.all([loadMeta(), loadThreads()]);
            if (selectedThread?.messages?.length <= 1) {
                setSelectedThreadId(null);
            } else if (selectedThreadId) {
                await loadThread(selectedThreadId);
            }
            notifyMailboxUpdated();
        } catch (err) {
            toast.error(err.message || 'Could not discard draft.');
        }
    }

    async function handleUpdateThread(threadId, payload, feedback) {
        try {
            const res = await api.mailbox.updateThread(threadId, payload);
            if (selectedThread?.id === threadId) {
                setSelectedThread(res.data);
            }
            await Promise.all([loadMeta(), loadThreads()]);
            if (feedback) toast.success(feedback);
            notifyMailboxUpdated();
        } catch (err) {
            toast.error(err.message || 'Could not update thread.');
        }
    }

    async function handleTrashOrDelete(thread) {
        if (thread.is_trashed) {
            const ok = await confirm({
                title: 'Delete forever?',
                message: 'This removes the thread permanently from your mailbox.',
                confirmText: 'Delete forever',
                tone: 'danger',
            });
            if (!ok) return;
        }
        try {
            await api.mailbox.deleteThread(thread.id);
            toast.info(thread.is_trashed ? 'Thread permanently deleted.' : 'Thread moved to Trash.');
            if (selectedThreadId === thread.id) {
                setSelectedThreadId(null);
            }
            await Promise.all([loadMeta(), loadThreads()]);
            notifyMailboxUpdated();
        } catch (err) {
            toast.error(err.message || 'Could not delete thread.');
        }
    }

    function openConvertToTask(message) {
        const defaultProjectId = selectedThread?.project_id || projects[0]?.id || '';
        setTaskForm({
            project_id: defaultProjectId ? String(defaultProjectId) : '',
            title: message.subject || '',
            description: `From: ${message.sender_name} <${message.sender_email}>\n\n${message.body}`,
            priority: 'medium',
            status: 'todo',
            due_at: '',
        });
        setConvertTaskMsg(message);
    }

    async function submitConvertToTask(event) {
        event.preventDefault();
        if (!convertTaskMsg) return;
        if (!taskForm.project_id) {
            toast.error('Select a project first.');
            return;
        }
        setConvertingTask(true);
        try {
            await api.mailbox.convertToTask(convertTaskMsg.id, {
                project_id: Number(taskForm.project_id),
                title: taskForm.title,
                description: taskForm.description,
                priority: taskForm.priority,
                status: taskForm.status,
                due_at: taskForm.due_at || null,
            });
            toast.success('Task created from email.');
            setConvertTaskMsg(null);
            await Promise.all([loadThreads(), loadThread(selectedThreadId)]);
        } catch (err) {
            toast.error(err.message || 'Failed to convert email to task.');
        } finally {
            setConvertingTask(false);
        }
    }

    function openConvertToBug(message) {
        const defaultProjectId = selectedThread?.project_id || projects[0]?.id || '';
        setBugForm({
            project_id: defaultProjectId ? String(defaultProjectId) : '',
            title: message.subject || '',
            module: '',
            details: `Reported via email from ${message.sender_name} <${message.sender_email}>\n\n${message.body}`,
            priority: 'medium',
            status: 'open',
        });
        setConvertBugMsg(message);
    }

    async function submitConvertToBug(event) {
        event.preventDefault();
        if (!convertBugMsg) return;
        if (!bugForm.project_id) {
            toast.error('Select a project first.');
            return;
        }
        setConvertingBug(true);
        try {
            const res = await api.mailbox.convertToBug(convertBugMsg.id, {
                project_id: Number(bugForm.project_id),
                title: bugForm.title,
                module: bugForm.module || null,
                details: bugForm.details,
                priority: bugForm.priority,
                status: bugForm.status,
            });
            toast.success(`Bug ${res.data?.bug?.bug_id || ''} logged from email.`);
            setConvertBugMsg(null);
            await Promise.all([loadThreads(), loadThread(selectedThreadId)]);
        } catch (err) {
            toast.error(err.message || 'Failed to convert email to bug report.');
        } finally {
            setConvertingBug(false);
        }
    }

    const counts = status?.counts || {};

    return (
        <div className="space-y-5">
            {/* Top Bar */}
            <section className="island-card p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-ink-bright">Mailbox</h1>
                            {status && (
                                <Badge tone={status.smtp_configured ? 'success' : 'neutral'}>
                                    {status.smtp_configured ? `SMTP · ${status.from_address}` : `Mailer: ${status.mailer}`}
                                </Badge>
                            )}
                            {counts.unread > 0 && (
                                <Badge tone="accent">{counts.unread} unread</Badge>
                            )}
                        </div>
                        <p className="mt-1 text-xs text-muted">
                            Internal team mailbox & outbound email for <span className="font-semibold text-ink">{user?.email}</span> — convert any message directly into a Task or Bug.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                                loadMeta();
                                loadThreads();
                                if (selectedThreadId) loadThread(selectedThreadId);
                            }}
                        >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Refresh</span>
                        </Button>
                        <Button variant="primary" size="md" onClick={openNewCompose}>
                            <MailPlus className="h-4 w-4" />
                            <span>Compose</span>
                        </Button>
                    </div>
                </div>
            </section>

            {error && <Alert tone="error">{error}</Alert>}

            {/* Main 3-pane Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Folder Sidebar */}
                <aside className="lg:col-span-3 xl:col-span-2 island-card p-3">
                    <div className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
                        {FOLDERS.map((item) => {
                            const Icon = item.icon;
                            const active = folder === item.id;
                            const badgeCount = item.countKey ? counts[item.countKey] || 0 : 0;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => {
                                        setFolder(item.id);
                                        setSelectedThreadId(null);
                                    }}
                                    className={`flex shrink-0 lg:w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                                        active
                                            ? 'bg-[#d8f95a] text-[#111317] shadow-xs'
                                            : 'text-muted hover:text-ink hover:bg-surface-subtle'
                                    }`}
                                >
                                    <span className="flex items-center gap-2.5">
                                        <Icon className="h-4 w-4 shrink-0" />
                                        <span>{item.label}</span>
                                    </span>
                                    {badgeCount > 0 && (
                                        <span
                                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                                                active ? 'bg-[#111317] text-[#d8f95a]' : 'bg-surface-subtle text-ink'
                                            }`}
                                        >
                                            {badgeCount}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </aside>

                {/* Thread List */}
                <section className={`lg:col-span-4 xl:col-span-4 island-card p-4 ${selectedThreadId ? 'hidden lg:block' : 'block'}`}>
                    <div className="flex items-center gap-2 mb-3">
                        <div className="flex flex-1 items-center gap-2 rounded-full border border-line bg-surface-subtle px-3 py-1.5 text-xs focus-within:border-line-strong">
                            <Search className="h-3.5 w-3.5 text-muted shrink-0" />
                            <input
                                type="text"
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder="Search subject, sender, body..."
                                className="w-full bg-transparent text-xs text-ink placeholder:text-muted-dim focus:outline-none"
                            />
                            {searchInput && (
                                <button
                                    type="button"
                                    onClick={() => setSearchInput('')}
                                    className="text-muted hover:text-ink cursor-pointer"
                                    aria-label="Clear search"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => setUnreadOnly((prev) => !prev)}
                            className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                                unreadOnly
                                    ? 'border-[#b8dd3a] bg-[#d8f95a] text-[#111317]'
                                    : 'border-line bg-surface-subtle text-muted hover:text-ink'
                            }`}
                        >
                            Unread
                        </button>
                    </div>

                    {threadsLoading ? (
                        <div className="flex items-center justify-center py-16">
                            <Spinner label="Loading threads" className="h-6 w-6 text-ink" />
                        </div>
                    ) : threads.length === 0 ? (
                        <EmptyState
                            icon={<Mail className="h-6 w-6 mx-auto" />}
                            title={`No ${folder === 'all' ? '' : folder + ' '}emails`}
                            description={searchQuery ? 'Try clearing your search filter.' : 'Compose a message to start a thread with your team or an external email.'}
                        >
                            {folder === 'inbox' && (
                                <Button variant="soft" size="sm" onClick={openNewCompose}>
                                    <MailPlus className="h-3.5 w-3.5" />
                                    <span>New Email</span>
                                </Button>
                            )}
                        </EmptyState>
                    ) : (
                        <div className="flex flex-col gap-1.5 max-h-[68vh] overflow-y-auto pr-1">
                            {threads.map((thread) => {
                                const isSelected = selectedThreadId === thread.id;
                                const senderDisplay = thread.latest_sender?.name || thread.latest_sender?.email || 'Draft';
                                return (
                                    <div
                                        key={thread.id}
                                        onClick={() => setSelectedThreadId(thread.id)}
                                        className={`group rounded-2xl border p-3.5 transition-all cursor-pointer ${
                                            isSelected
                                                ? 'border-[#b8dd3a] bg-[#d8f95a]/15 dark:bg-[#d8f95a]/10'
                                                : thread.is_read
                                                    ? 'border-line bg-panel hover:border-line-strong'
                                                    : 'border-line-strong bg-surface-subtle/80 hover:border-line-strong'
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2 min-w-0">
                                                {!thread.is_read && (
                                                    <span className="h-2 w-2 rounded-full bg-[#d8f95a] ring-1 ring-black/20 shrink-0" title="Unread" />
                                                )}
                                                <span className={`truncate text-xs ${thread.is_read ? 'font-semibold text-ink' : 'font-extrabold text-ink-bright'}`}>
                                                    {senderDisplay}
                                                </span>
                                                {thread.message_count > 1 && (
                                                    <span className="rounded-full bg-surface-subtle px-1.5 py-0.5 text-[10px] font-bold text-muted">
                                                        {thread.message_count}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <span className="text-[10px] text-muted-dim">{formatDate(thread.last_message_at)}</span>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleUpdateThread(thread.id, { is_starred: !thread.is_starred });
                                                    }}
                                                    className="p-0.5 text-muted hover:text-amber-500 cursor-pointer"
                                                    aria-label={thread.is_starred ? 'Unstar' : 'Star'}
                                                >
                                                    <Star className={`h-3.5 w-3.5 ${thread.is_starred ? 'fill-amber-400 text-amber-400' : ''}`} />
                                                </button>
                                            </div>
                                        </div>

                                        <p className={`mt-1 truncate text-xs ${thread.is_read ? 'font-medium text-ink' : 'font-bold text-ink-bright'}`}>
                                            {thread.subject}
                                        </p>
                                        <p className="mt-0.5 line-clamp-2 text-[11px] text-muted">
                                            {thread.snippet || 'No preview available'}
                                        </p>

                                        {(thread.has_draft || thread.has_converted_items || thread.workspace || thread.project) && (
                                            <div className="mt-2 flex flex-wrap items-center gap-1">
                                                {thread.has_draft && <Badge tone="warning">Draft</Badge>}
                                                {thread.has_converted_items && <Badge tone="soft">Triaged</Badge>}
                                                {thread.workspace && <Badge tone="neutral">{thread.workspace.name}</Badge>}
                                                {thread.project && <Badge tone="purple">{thread.project.name}</Badge>}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Thread Detail / Reader */}
                <section className={`lg:col-span-5 xl:col-span-6 island-card p-5 ${selectedThreadId ? 'block' : 'hidden lg:block'}`}>
                    {!selectedThreadId ? (
                        <div className="py-20 text-center">
                            <MailOpen className="mx-auto h-10 w-10 text-muted-dim mb-3" />
                            <h2 className="text-sm font-bold text-ink-bright">Select a conversation</h2>
                            <p className="mt-1 text-xs text-muted max-w-xs mx-auto">
                                Open any thread to read messages, reply, send via SMTP, or turn an email into a WorkOS Task or Bug report.
                            </p>
                        </div>
                    ) : threadLoading || !selectedThread ? (
                        <div className="flex items-center justify-center py-24">
                            <Spinner label="Loading conversation" className="h-6 w-6 text-ink" />
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {/* Thread Header */}
                            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                                <div className="min-w-0 flex-1">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedThreadId(null)}
                                        className="lg:hidden mb-2 inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
                                    >
                                        ← Back to {humanise(folder)}
                                    </button>
                                    <h2 className="text-lg font-extrabold tracking-tight text-ink-bright break-words">
                                        {selectedThread.subject}
                                    </h2>
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                        {selectedThread.workspace && <Badge tone="neutral">{selectedThread.workspace.name}</Badge>}
                                        {selectedThread.project && <Badge tone="purple">{selectedThread.project.name}</Badge>}
                                        <span className="text-[11px] text-muted">
                                            {selectedThread.messages?.length || 0} message{(selectedThread.messages?.length || 0) === 1 ? '' : 's'}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        title={selectedThread.is_read ? 'Mark as unread' : 'Mark as read'}
                                        onClick={() =>
                                            handleUpdateThread(
                                                selectedThread.id,
                                                { is_read: !selectedThread.is_read },
                                                selectedThread.is_read ? 'Marked as unread.' : 'Marked as read.',
                                            )
                                        }
                                    >
                                        {selectedThread.is_read ? <Mail className="h-3.5 w-3.5" /> : <MailOpen className="h-3.5 w-3.5" />}
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        title={selectedThread.is_starred ? 'Unstar' : 'Star'}
                                        onClick={() => handleUpdateThread(selectedThread.id, { is_starred: !selectedThread.is_starred })}
                                    >
                                        <Star className={`h-3.5 w-3.5 ${selectedThread.is_starred ? 'fill-amber-400 text-amber-400' : ''}`} />
                                    </Button>
                                    {selectedThread.is_trashed || selectedThread.is_archived ? (
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => handleUpdateThread(selectedThread.id, { folder: 'restore' }, 'Moved to Inbox.')}
                                        >
                                            <RotateCcw className="h-3.5 w-3.5" />
                                            <span>Inbox</span>
                                        </Button>
                                    ) : (
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => handleUpdateThread(selectedThread.id, { folder: 'archive' }, 'Thread archived.')}
                                        >
                                            <Archive className="h-3.5 w-3.5" />
                                            <span>Archive</span>
                                        </Button>
                                    )}
                                    <Button
                                        variant="danger"
                                        size="sm"
                                        onClick={() => handleTrashOrDelete(selectedThread)}
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        <span>{selectedThread.is_trashed ? 'Delete' : 'Trash'}</span>
                                    </Button>
                                </div>
                            </div>

                            {/* Messages List */}
                            <div className="space-y-3 max-h-[48vh] overflow-y-auto pr-1">
                                {(selectedThread.messages || []).map((msg) => {
                                    const delivery = DELIVERY_BADGES[msg.delivery_status] || DELIVERY_BADGES.internal;
                                    return (
                                        <article
                                            key={msg.id}
                                            className={`rounded-2xl border p-4 ${
                                                msg.is_draft
                                                    ? 'border-amber-500/30 bg-amber-500/5'
                                                    : 'border-line bg-surface-subtle/40'
                                            }`}
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-2">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <Avatar name={msg.sender_name} className="h-8 w-8 text-[11px]" />
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="text-xs font-bold text-ink-bright">{msg.sender_name}</span>
                                                            <span className="text-[11px] text-muted">&lt;{msg.sender_email}&gt;</span>
                                                        </div>
                                                        <p className="text-[11px] text-muted truncate">
                                                            To: {(msg.to_emails || []).map((r) => r.email).join(', ') || 'No recipients yet'}
                                                            {msg.cc_emails?.length ? ` · Cc: ${msg.cc_emails.map((r) => r.email).join(', ')}` : ''}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-1.5">
                                                    <Badge tone={delivery.tone}>{delivery.label}</Badge>
                                                    <span className="text-[10px] text-muted-dim">
                                                        {formatDateTime(msg.sent_at || msg.updated_at)}
                                                    </span>
                                                </div>
                                            </div>

                                            {msg.delivery_error && (
                                                <Alert tone="error" className="mt-2.5">
                                                    {msg.delivery_error}
                                                </Alert>
                                            )}

                                            <div className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-ink">
                                                {msg.body}
                                            </div>

                                            {/* Message Actions */}
                                            <div className="mt-3 pt-3 border-t border-line/60 flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    {msg.converted_task ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => navigate('/tasks')}
                                                            className="inline-flex items-center gap-1.5 rounded-full border border-[#b8dd3a]/60 bg-[#d8f95a]/25 px-2.5 py-1 text-[11px] font-semibold text-ink-bright hover:bg-[#d8f95a]/40 cursor-pointer"
                                                        >
                                                            <CheckSquare className="h-3 w-3" />
                                                            <span>Task: {msg.converted_task.title}</span>
                                                        </button>
                                                    ) : (
                                                        !msg.is_draft && (
                                                            <Button variant="secondary" size="sm" onClick={() => openConvertToTask(msg)}>
                                                                <CheckSquare className="h-3.5 w-3.5" />
                                                                <span>Create Task</span>
                                                            </Button>
                                                        )
                                                    )}

                                                    {msg.converted_bug ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => navigate('/testing')}
                                                            className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                                                        >
                                                            <Bug className="h-3 w-3" />
                                                            <span>{msg.converted_bug.bug_id}: {msg.converted_bug.title}</span>
                                                        </button>
                                                    ) : (
                                                        !msg.is_draft && (
                                                            <Button variant="secondary" size="sm" onClick={() => openConvertToBug(msg)}>
                                                                <Bug className="h-3.5 w-3.5" />
                                                                <span>Report Bug</span>
                                                            </Button>
                                                        )
                                                    )}
                                                </div>

                                                {msg.is_draft && Number(msg.sender_id) === Number(user?.id) && (
                                                    <div className="flex items-center gap-1.5">
                                                        <Button variant="secondary" size="sm" onClick={() => openDraftInCompose(msg)}>
                                                            <FileEdit className="h-3.5 w-3.5" />
                                                            <span>Edit Draft</span>
                                                        </Button>
                                                        <Button variant="soft" size="sm" onClick={() => handleSendDraftInline(msg.id)}>
                                                            <Send className="h-3.5 w-3.5" />
                                                            <span>Send Now</span>
                                                        </Button>
                                                        <Button variant="danger" size="sm" onClick={() => handleDeleteDraft(msg.id)}>
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </div>
                                                )}
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>

                            {/* Quick Reply Box */}
                            {!selectedThread.is_trashed && (
                                <div className="rounded-2xl border border-line bg-panel p-3.5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-bright">
                                            <Reply className="h-3.5 w-3.5" />
                                            <span>Reply to thread</span>
                                        </span>
                                        <label className="inline-flex items-center gap-1.5 text-[11px] text-muted cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={replySendExternal}
                                                onChange={(e) => setReplySendExternal(e.target.checked)}
                                                className="rounded border-line"
                                            />
                                            <span>Deliver to external emails via mailer</span>
                                        </label>
                                    </div>
                                    <textarea
                                        rows={3}
                                        value={replyBody}
                                        onChange={(e) => setReplyBody(e.target.value)}
                                        placeholder="Write a reply..."
                                        className="w-full rounded-xl border border-line bg-surface-subtle px-3 py-2 text-xs text-ink placeholder:text-muted-dim focus:outline-none focus:border-line-strong"
                                    />
                                    <div className="flex items-center justify-end gap-2">
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            loading={replySubmitting}
                                            onClick={() => handleReply(true)}
                                        >
                                            Save Draft
                                        </Button>
                                        <Button
                                            variant="primary"
                                            size="sm"
                                            loading={replySubmitting}
                                            onClick={() => handleReply(false)}
                                        >
                                            <Send className="h-3.5 w-3.5" />
                                            <span>Send Reply</span>
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </section>
            </div>

            {/* Compose / Edit Draft Modal */}
            <Modal
                isOpen={composeOpen}
                onClose={() => setComposeOpen(false)}
                title={editingDraftId ? 'Edit Draft' : 'Compose Email'}
            >
                <div className="space-y-4">
                    {composeError && <Alert tone="error">{composeError}</Alert>}

                    <RecipientPicker
                        label="To"
                        id="compose-to"
                        recipients={composeTo}
                        onChange={setComposeTo}
                        suggestions={recipientsList}
                        placeholder="Type an email address and press Enter..."
                    />

                    <div className="flex justify-end">
                        <button
                            type="button"
                            onClick={() => setShowCc((prev) => !prev)}
                            className="text-[11px] font-semibold text-muted hover:text-ink cursor-pointer"
                        >
                            {showCc ? 'Hide Cc' : '+ Add Cc'}
                        </button>
                    </div>

                    {showCc && (
                        <RecipientPicker
                            label="Cc"
                            id="compose-cc"
                            recipients={composeCc}
                            onChange={setComposeCc}
                            suggestions={recipientsList}
                            placeholder="Add Cc email..."
                        />
                    )}

                    <Field
                        label="Subject"
                        id="compose-subject"
                        value={composeSubject}
                        onChange={(e) => setComposeSubject(e.target.value)}
                        placeholder="Sprint update, bug report, client question..."
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Select
                            label="Workspace (optional)"
                            id="compose-workspace"
                            value={composeWorkspaceId}
                            onChange={(e) => {
                                setComposeWorkspaceId(e.target.value);
                                setComposeProjectId('');
                            }}
                        >
                            <option value="">No specific workspace</option>
                            {workspaces.map((ws) => (
                                <option key={ws.id} value={ws.id}>{ws.name}</option>
                            ))}
                        </Select>

                        <Select
                            label="Link Project (optional)"
                            id="compose-project"
                            value={composeProjectId}
                            onChange={(e) => setComposeProjectId(e.target.value)}
                        >
                            <option value="">No project</option>
                            {filteredProjects.map((project) => (
                                <option key={project.id} value={project.id}>{project.name}</option>
                            ))}
                        </Select>
                    </div>

                    <div>
                        <label htmlFor="compose-body" className="block text-[11px] font-semibold text-muted mb-1.5">
                            Message
                        </label>
                        <textarea
                            id="compose-body"
                            rows={6}
                            value={composeBody}
                            onChange={(e) => setComposeBody(e.target.value)}
                            placeholder="Write your message..."
                            className="w-full rounded-2xl border border-line bg-panel px-4 py-3 text-sm text-ink placeholder:text-muted-dim focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-accent/30"
                        />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-muted cursor-pointer">
                        <input
                            type="checkbox"
                            checked={composeSendExternal}
                            onChange={(e) => setComposeSendExternal(e.target.checked)}
                            className="rounded border-line"
                        />
                        <span>Deliver external recipient addresses through configured Laravel mailer ({status?.mailer || 'log'})</span>
                    </label>

                    <div className="flex items-center justify-end gap-2 pt-2">
                        <Button variant="secondary" size="md" loading={composeSubmitting} onClick={() => handleComposeSubmit(true)}>
                            <FileEdit className="h-3.5 w-3.5" />
                            <span>Save Draft</span>
                        </Button>
                        <Button variant="primary" size="md" loading={composeSubmitting} onClick={() => handleComposeSubmit(false)}>
                            <Send className="h-3.5 w-3.5" />
                            <span>Send Email</span>
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Convert to Task Modal */}
            <Modal
                isOpen={Boolean(convertTaskMsg)}
                onClose={() => setConvertTaskMsg(null)}
                title="Create Task from Email"
            >
                <form onSubmit={submitConvertToTask} className="space-y-4">
                    <Select
                        label="Project"
                        id="convert-task-project"
                        value={taskForm.project_id}
                        onChange={(e) => setTaskForm((f) => ({ ...f, project_id: e.target.value }))}
                        required
                    >
                        <option value="">Select a project...</option>
                        {projects.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                    </Select>

                    <Field
                        label="Task Title"
                        id="convert-task-title"
                        value={taskForm.title}
                        onChange={(e) => setTaskForm((f) => ({ ...f, title: e.target.value }))}
                        required
                    />

                    <div className="grid grid-cols-2 gap-3">
                        <Select
                            label="Priority"
                            id="convert-task-priority"
                            value={taskForm.priority}
                            onChange={(e) => setTaskForm((f) => ({ ...f, priority: e.target.value }))}
                        >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                        </Select>

                        <Select
                            label="Status"
                            id="convert-task-status"
                            value={taskForm.status}
                            onChange={(e) => setTaskForm((f) => ({ ...f, status: e.target.value }))}
                        >
                            <option value="backlog">Backlog</option>
                            <option value="todo">To Do</option>
                            <option value="in_progress">In Progress</option>
                        </Select>
                    </div>

                    <Field
                        label="Due Date (optional)"
                        id="convert-task-due"
                        type="date"
                        value={taskForm.due_at}
                        onChange={(e) => setTaskForm((f) => ({ ...f, due_at: e.target.value }))}
                    />

                    <div>
                        <label htmlFor="convert-task-desc" className="block text-[11px] font-semibold text-muted mb-1.5">
                            Description
                        </label>
                        <textarea
                            id="convert-task-desc"
                            rows={5}
                            value={taskForm.description}
                            onChange={(e) => setTaskForm((f) => ({ ...f, description: e.target.value }))}
                            className="w-full rounded-2xl border border-line bg-panel px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-line-strong"
                        />
                    </div>

                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => setConvertTaskMsg(null)}>
                            Cancel
                        </Button>
                        <Button type="submit" variant="primary" loading={convertingTask}>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Create Task</span>
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Convert to Bug Modal */}
            <Modal
                isOpen={Boolean(convertBugMsg)}
                onClose={() => setConvertBugMsg(null)}
                title="Report Bug from Email"
            >
                <form onSubmit={submitConvertToBug} className="space-y-4">
                    <Select
                        label="Project"
                        id="convert-bug-project"
                        value={bugForm.project_id}
                        onChange={(e) => setBugForm((f) => ({ ...f, project_id: e.target.value }))}
                        required
                    >
                        <option value="">Select a project...</option>
                        {projects.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                    </Select>

                    <Field
                        label="Bug Title"
                        id="convert-bug-title"
                        value={bugForm.title}
                        onChange={(e) => setBugForm((f) => ({ ...f, title: e.target.value }))}
                        required
                    />

                    <div className="grid grid-cols-2 gap-3">
                        <Field
                            label="Module (optional)"
                            id="convert-bug-module"
                            value={bugForm.module}
                            onChange={(e) => setBugForm((f) => ({ ...f, module: e.target.value }))}
                            placeholder="Auth, Checkout, API..."
                        />

                        <Select
                            label="Priority"
                            id="convert-bug-priority"
                            value={bugForm.priority}
                            onChange={(e) => setBugForm((f) => ({ ...f, priority: e.target.value }))}
                        >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="critical">Critical</option>
                        </Select>
                    </div>

                    <div>
                        <label htmlFor="convert-bug-details" className="block text-[11px] font-semibold text-muted mb-1.5">
                            Bug Details
                        </label>
                        <textarea
                            id="convert-bug-details"
                            rows={5}
                            value={bugForm.details}
                            onChange={(e) => setBugForm((f) => ({ ...f, details: e.target.value }))}
                            className="w-full rounded-2xl border border-line bg-panel px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-line-strong"
                        />
                    </div>

                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => setConvertBugMsg(null)}>
                            Cancel
                        </Button>
                        <Button type="submit" variant="primary" loading={convertingBug}>
                            <Bug className="h-3.5 w-3.5" />
                            <span>Log Bug</span>
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
