import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
    Bug,
    FileText,
    FolderGit2,
    GitFork,
    GitPullRequest,
    GitBranch,
    Lock,
    Radio,
    RefreshCw,
    Search,
    ShieldCheck,
    Star,
    TriangleAlert,
    X,
    Zap,
} from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Field, Select, Spinner, Stat } from '../components/ui';
import { useConfirm } from '../components/ConfirmModal';
import { useToast } from '../components/Toast';
import Avatar from '../components/Avatar';
import GithubMark from '../components/GithubMark';
import GithubProjectLinks from '../components/GithubProjectLinks';
import { api } from '../lib/api';

const TABS = [
    { id: 'overview', label: 'Overview', icon: <Zap className="h-3.5 w-3.5" /> },
    { id: 'repositories', label: 'Repositories', icon: <FolderGit2 className="h-3.5 w-3.5" /> },
    { id: 'details', label: 'Repo Explorer', icon: <Search className="h-3.5 w-3.5" /> },
    { id: 'links', label: 'Project Links', icon: <GitBranch className="h-3.5 w-3.5" /> },
    { id: 'webhooks', label: 'Webhook Stream', icon: <Radio className="h-3.5 w-3.5" /> },
    { id: 'settings', label: 'Integration Settings', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
];

export default function GitHubIntegration() {
    const [searchParams, setSearchParams] = useSearchParams();
    const confirm = useConfirm();
    const toast = useToast();

    // Navigation & View State
    const [activeTab, setActiveTab] = useState('overview');
    const [loadingStatus, setLoadingStatus] = useState(true);
    const [connection, setConnection] = useState({ connected: false, account: null });
    const [notice, setNotice] = useState(null);
    const [error, setError] = useState(null);

    // Repositories State
    const [repos, setRepos] = useState([]);
    const [loadingRepos, setLoadingRepos] = useState(false);
    const [repoSearch, setRepoSearch] = useState('');
    const [repoVisibility, setRepoVisibility] = useState('all');
    const [rateLimit, setRateLimit] = useState(null);

    // Selected Repo Explorer State
    const [selectedRepo, setSelectedRepo] = useState(null); // { owner: '...', repo: '...', default_branch: '...' }
    const [detailTab, setDetailTab] = useState('commits'); // 'commits' | 'branches' | 'pulls'
    const [commits, setCommits] = useState([]);
    const [branches, setBranches] = useState([]);
    const [pullRequests, setPullRequests] = useState([]);
    const [issues, setIssues] = useState([]);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [prStateFilter, setPrStateFilter] = useState('all');

    // Webhook events state
    const [webhookEvents, setWebhookEvents] = useState([]);
    const [loadingWebhooks, setLoadingWebhooks] = useState(false);

    // Action loading states
    const [connecting, setConnecting] = useState(false);
    const [disconnecting, setDisconnecting] = useState(false);

    // Check URL parameters for OAuth status or errors on mount
    useEffect(() => {
        const statusParam = searchParams.get('status');
        const userParam = searchParams.get('user');
        const errorParam = searchParams.get('error');

        if (statusParam === 'connected') {
            setNotice(`Successfully connected GitHub account ${userParam ? `(@${userParam})` : ''}!`);
            searchParams.delete('status');
            searchParams.delete('user');
            setSearchParams(searchParams, { replace: true });
        } else if (errorParam) {
            setError(`GitHub connection failed: ${decodeURIComponent(errorParam)}`);
            searchParams.delete('error');
            setSearchParams(searchParams, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    // Fetch initial connection status
    useEffect(() => {
        loadConnectionStatus();
    }, []);

    async function loadConnectionStatus() {
        setLoadingStatus(true);
        setError(null);
        try {
            const data = await api.github.status();
            setConnection(data);
            if (data.connected) {
                loadRepositories();
                loadWebhookEvents();
            }
        } catch (err) {
            setError(err.message || 'Failed to check GitHub connection status.');
        } finally {
            setLoadingStatus(false);
        }
    }

    async function handleConnect() {
        setConnecting(true);
        setError(null);
        try {
            const res = await api.github.connect();
            if (res?.url) {
                window.location.href = res.url;
            } else {
                setError('Did not receive a valid authorization URL from server.');
            }
        } catch (err) {
            setError(err.message || 'Failed to start GitHub authorization process.');
            setConnecting(false);
        }
    }

    async function handleDisconnect() {
        const ok = await confirm({
            title: 'Disconnect GitHub',
            message: 'Are you sure you want to disconnect your GitHub account from WorkOS? Cached repository data and webhook connections will be removed.',
            confirmText: 'Disconnect',
            tone: 'danger',
        });
        if (!ok) return;

        setDisconnecting(true);
        setError(null);
        try {
            await api.github.disconnect();
            setConnection({ connected: false, account: null });
            setRepos([]);
            setSelectedRepo(null);
            setWebhookEvents([]);
            setRateLimit(null);
            setCommits([]);
            setBranches([]);
            setPullRequests([]);
            setIssues([]);
            setNotice('GitHub account disconnected successfully.');
            toast.success('GitHub account disconnected successfully.');
        } catch (err) {
            setError(err.message || 'Failed to disconnect GitHub account.');
            toast.error(err.message || 'Failed to disconnect GitHub account.');
        } finally {
            setDisconnecting(false);
        }
    }

    async function loadRepositories(query = repoSearch, visibility = repoVisibility) {
        setLoadingRepos(true);
        try {
            const params = { per_page: 100 };
            if (query) params.q = query;
            if (visibility && visibility !== 'all') params.visibility = visibility;
            const res = await api.github.repositories(params);
            setRepos(res.data || []);
            setRateLimit(res.rate_limit || null);

            // Automatically select first repo if none selected yet
            if (res.data && res.data.length > 0 && !selectedRepo) {
                const first = res.data[0];
                const parts = first.full_name.split('/');
                setSelectedRepo({
                    owner: parts[0],
                    repo: parts[1],
                    full_name: first.full_name,
                    default_branch: first.default_branch,
                    html_url: first.html_url,
                    primary_language: first.primary_language,
                });
            }
        } catch (err) {
            setError(err.message || 'Failed to load GitHub repositories.');
        } finally {
            setLoadingRepos(false);
        }
    }

    async function loadWebhookEvents() {
        setLoadingWebhooks(true);
        try {
            const res = await api.github.webhookEvents();
            setWebhookEvents(res.data || []);
        } catch (err) {
            console.error('Failed to load webhook events:', err);
        } finally {
            setLoadingWebhooks(false);
        }
    }

    // Load Repo details when selectedRepo or detailTab changes
    useEffect(() => {
        if (!selectedRepo || !connection.connected) return;

        async function fetchDetails() {
            setLoadingDetails(true);
            try {
                if (detailTab === 'commits') {
                    const res = await api.github.commits(selectedRepo.owner, selectedRepo.repo);
                    setCommits(res.data || []);
                } else if (detailTab === 'branches') {
                    const res = await api.github.branches(selectedRepo.owner, selectedRepo.repo, {
                        default_branch: selectedRepo.default_branch,
                    });
                    setBranches(res.data || []);
                } else if (detailTab === 'pulls') {
                    const params = prStateFilter !== 'all' ? { state: prStateFilter } : {};
                    const res = await api.github.pullRequests(selectedRepo.owner, selectedRepo.repo, params);
                    setPullRequests(res.data || []);
                } else if (detailTab === 'issues') {
                    const res = await api.github.issues(selectedRepo.owner, selectedRepo.repo);
                    setIssues(res.data || []);
                }
            } catch (err) {
                setError(err.message || `Failed to fetch ${detailTab} for ${selectedRepo.full_name}.`);
            } finally {
                setLoadingDetails(false);
            }
        }

        fetchDetails();
    }, [selectedRepo, detailTab, prStateFilter, connection.connected]);

    function selectRepositoryForInspection(repoItem) {
        const parts = repoItem.full_name.split('/');
        setSelectedRepo({
            owner: parts[0],
            repo: parts[1],
            full_name: repoItem.full_name,
            default_branch: repoItem.default_branch,
            html_url: repoItem.html_url,
            primary_language: repoItem.primary_language,
        });
        setActiveTab('details');
    }

    // Filtered repositories based on in-memory search and visibility
    const filteredRepos = useMemo(() => {
        return repos.filter((r) => {
            const matchesQuery =
                !repoSearch ||
                r.name.toLowerCase().includes(repoSearch.toLowerCase()) ||
                (r.description && r.description.toLowerCase().includes(repoSearch.toLowerCase()));
            const matchesVis = repoVisibility === 'all' || r.visibility === repoVisibility;
            return matchesQuery && matchesVis;
        });
    }, [repos, repoSearch, repoVisibility]);

    // Active counts for stats
    const totalOpenPrs = useMemo(() => {
        return pullRequests.filter((pr) => pr.state === 'open').length;
    }, [pullRequests]);

    return (
        <div className="flex flex-col gap-6">
            {/* Header Banner */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-panel border border-line shadow-xs">
                            <GithubMark className="h-4 w-4" />
                        </span>
                        <h1 className="text-xl font-bold tracking-tight text-ink-bright">GitHub Integration</h1>
                        {connection.connected && (
                            <Badge tone="success">Connected</Badge>
                        )}
                        {!connection.connected && !loadingStatus && (
                            <Badge tone="neutral">Not Connected</Badge>
                        )}
                    </div>
                    <p className="mt-1 text-xs text-muted max-w-2xl">
                        Seamlessly link your GitHub organizations and personal repositories to synchronize commits,
                        monitor pull requests, and receive cryptographically verified webhook events.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    {connection.connected ? (
                        <>
                            <Button
                                variant="secondary"
                                onClick={() => {
                                    loadRepositories();
                                    loadWebhookEvents();
                                    setNotice('Synchronized repository catalog and webhook telemetry.');
                                }}
                                loading={loadingRepos || loadingWebhooks}
                            >
                                <RefreshCw className="h-3.5 w-3.5" /> Refresh Sync
                            </Button>
                            <Button
                                variant="danger"
                                onClick={handleDisconnect}
                                loading={disconnecting}
                            >
                                Disconnect
                            </Button>
                        </>
                    ) : (
                        <Button
                            onClick={handleConnect}
                            loading={connecting || loadingStatus}
                            className="shadow-lg shadow-accent/20"
                        >
                            <span className="inline-flex items-center gap-2">
                                <GithubMark className="h-3.5 w-3.5" />
                                Connect GitHub
                            </span>
                        </Button>
                    )}
                </div>
            </div>

            {/* Notifications and Alerts */}
            {notice && (
                <Alert tone="success" className="flex items-center justify-between">
                    <span>{notice}</span>
                    <button
                        onClick={() => setNotice(null)}
                        className="text-xs font-bold text-success/80 hover:text-success cursor-pointer"
                    >
                        <X className="h-3 w-3" />
                    </button>
                </Alert>
            )}

            {error && (
                <Alert tone="error" className="flex items-center justify-between">
                    <span>{error}</span>
                    <button
                        onClick={() => setError(null)}
                        className="text-xs font-bold text-danger/80 hover:text-danger cursor-pointer"
                    >
                        <X className="h-3 w-3" />
                    </button>
                </Alert>
            )}

            {/* Metrics Dashboard */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Stat
                    label="Connected Repos"
                    value={connection.connected ? repos.length : '—'}
                    hint={connection.connected ? 'Active authorized access' : 'Authorize to access'}
                    tone={connection.connected ? 'soft' : 'neutral'}
                />
                <Stat
                    label="Rate Limit Remaining"
                    value={rateLimit ? `${rateLimit.remaining}/${rateLimit.limit}` : connection.connected ? '5,000/hr' : '—'}
                    hint="GitHub API Quota"
                    tone="accent"
                />
                <Stat
                    label="Webhook Deliveries"
                    value={webhookEvents.length > 0 ? `${webhookEvents.length} Recorded` : '0 Events'}
                    hint="HMAC-SHA256 timing verified"
                    tone="soft"
                />
                <Stat
                    label="Connected Account"
                    value={connection.connected ? `@${connection.account?.username}` : 'Disconnected'}
                    hint={connection.connected ? (connection.account?.email || 'OAuth Token Encrypted') : 'Connect to initialize'}
                    tone={connection.connected ? 'soft' : 'neutral'}
                />
            </div>

            {/* Navigation Tabs */}
            <div className="flex border-b border-line gap-2 overflow-x-auto pb-px">
                {TABS.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap ${
                            activeTab === tab.id
                                ? 'border-accent text-ink-bright font-semibold bg-accent/5 rounded-t-lg'
                                : 'border-transparent text-muted hover:text-ink hover:border-line'
                        }`}
                    >
                        <span>{tab.icon}</span>
                        <span>{tab.label}</span>
                    </button>
                ))}
            </div>

            {/* TAB: OVERVIEW */}
            {activeTab === 'overview' && (
                <div className="flex flex-col gap-6">
                    {/* Disconnected State Callout */}
                    {!connection.connected && !loadingStatus && (
                        <Card className="border-accent/30 bg-gradient-to-br from-panel/90 via-accent/5 to-surface">
                            <div className="flex flex-col md:flex-row items-center justify-between gap-6 py-2">
                                <div className="space-y-2">
                                    <Badge tone="accent">GitHub Integration Standby</Badge>
                                    <h2 className="text-base font-bold text-ink-bright">
                                        Authorize WorkOS to Connect Your Repositories
                                    </h2>
                                    <p className="text-xs text-muted max-w-xl leading-relaxed">
                                        Connecting GitHub allows WorkOS to inspect code revisions, track pull requests,
                                        and receive real-time webhook push deliveries. Tokens are stored securely with
                                        server-side AES encryption and never exposed in client bundles.
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-muted-dim">
                                        <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" /> HMAC-SHA256 Webhook Verification</span>
                                        <span>•</span>
                                        <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> Anti-CSRF OAuth State Guard</span>
                                        <span>•</span>
                                        <span className="inline-flex items-center gap-1"><Zap className="h-3 w-3" /> High-Efficiency Token Caching</span>
                                    </div>
                                </div>
                                <Button
                                    onClick={handleConnect}
                                    loading={connecting}
                                    className="px-6 py-3 text-sm whitespace-nowrap shadow-xl shadow-accent/25"
                                >
                                    <span className="inline-flex items-center gap-2">
                                        <GithubMark className="h-4 w-4" />
                                        Authorize GitHub Connection
                                    </span>
                                </Button>
                            </div>
                        </Card>
                    )}

                    {/* Connected Account Card */}
                    {connection.connected && connection.account && (
                        <Card title="Connected GitHub Identity" description="OAuth 2.0 authorized session">
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex items-center gap-4">
                                    {connection.account.avatar_url ? (
                                        <img
                                            src={connection.account.avatar_url}
                                            alt={connection.account.username}
                                            className="h-14 w-14 rounded-full border border-line shadow-md"
                                        />
                                    ) : (
                                        <div className="h-14 w-14 rounded-full bg-accent/20 flex items-center justify-center text-xl font-bold text-accent-text">
                                            {connection.account.username?.charAt(0).toUpperCase()}
                                        </div>
                                    )}
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h3 className="text-sm font-bold text-ink-bright">
                                                {connection.account.name || connection.account.username}
                                            </h3>
                                            <a
                                                href={connection.account.html_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="text-xs text-accent-text hover:underline font-mono"
                                            >
                                                @{connection.account.username} ↗
                                            </a>
                                        </div>
                                        <p className="text-xs text-muted mt-0.5">
                                            {connection.account.email || 'Private email'}
                                        </p>
                                        <div className="flex items-center gap-2 mt-2">
                                            <span className="text-[10px] text-muted-dim font-mono">
                                                ID: {connection.account.github_user_id}
                                            </span>
                                            <span className="text-line-strong">•</span>
                                            <span className="text-[10px] text-muted-dim">
                                                Connected: {new Date(connection.account.connected_at).toLocaleDateString()}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-col items-end gap-2">
                                    <div className="flex flex-wrap gap-1.5 justify-end">
                                        {(connection.account.scopes || []).map((scope) => (
                                            <Badge key={scope} tone="soft">
                                                {scope}
                                            </Badge>
                                        ))}
                                    </div>
                                    <p className="text-[10px] text-muted-dim">Credentials secured in AES encrypted storage</p>
                                </div>
                            </div>
                        </Card>
                    )}

                    {/* Quick Repository Overview */}
                    <Card
                        title="Active Repositories"
                        description={connection.connected ? `${repos.length} accessible repositories` : 'Repositories catalog'}
                        actions={
                            connection.connected && (
                                <Button variant="secondary" onClick={() => setActiveTab('repositories')} className="text-xs">
                                    View All Repositories →
                                </Button>
                            )
                        }
                    >
                        {loadingRepos ? (
                            <div className="flex items-center justify-center p-8 text-muted gap-2 text-xs">
                                <Spinner className="h-4 w-4" /> Fetching repositories from GitHub...
                            </div>
                        ) : !connection.connected ? (
                            <EmptyState
                                title="No Repositories Synchronized"
                                description="Connect your GitHub account to access your repositories, branches, and commits."
                                icon={<GithubMark className="mx-auto h-5 w-5" />}
                            />
                        ) : repos.length === 0 ? (
                            <EmptyState
                                title="No Repositories Found"
                                description="No repositories were returned by GitHub for this account."
                                icon={<FolderGit2 className="mx-auto h-5 w-5" />}
                            />
                        ) : (
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {repos.slice(0, 6).map((repo) => (
                                    <div
                                        key={repo.id}
                                        className="group rounded-xl border border-line bg-surface/80 p-4 transition-all duration-200 hover:border-accent/40 hover:bg-panel/90 flex flex-col justify-between"
                                    >
                                        <div>
                                            <div className="flex items-center justify-between gap-2">
                                                <h3 className="text-xs font-semibold text-ink-bright truncate">
                                                    {repo.name}
                                                </h3>
                                                <Badge tone={repo.private ? 'neutral' : 'soft'}>
                                                    {repo.visibility}
                                                </Badge>
                                            </div>
                                            <p className="text-[11px] text-muted mt-1.5 line-clamp-2 min-h-[32px]">
                                                {repo.description || 'No description provided.'}
                                            </p>
                                        </div>

                                        <div className="mt-4 pt-3 border-t border-line/60 flex items-center justify-between text-[11px]">
                                            <div className="flex items-center gap-1.5 text-muted">
                                                <span className="h-2 w-2 rounded-full bg-accent" />
                                                <span>{repo.primary_language || 'Markdown'}</span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => selectRepositoryForInspection(repo)}
                                                className="text-xs font-semibold text-accent-text hover:text-accent-soft cursor-pointer transition-colors"
                                            >
                                                Inspect →
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>

                    {/* Quick Webhook Status */}
                    <div className="grid gap-6 lg:grid-cols-2">
                        <Card title="Live Webhook Activity Stream" description="Real-time HMAC-verified GitHub event pipe">
                            {webhookEvents.length === 0 ? (
                                <div className="p-6 text-center text-xs text-muted">
                                    <p>No webhook events received yet.</p>
                                    <p className="text-[11px] text-muted-dim mt-1">
                                        Configure ngrok port forwarding to receive live push & pull_request events.
                                    </p>
                                </div>
                            ) : (
                                <div className="divide-y divide-line text-xs">
                                    {webhookEvents.slice(0, 5).map((evt) => (
                                        <div key={evt.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between">
                                            <div className="flex flex-col">
                                                <div className="flex items-center gap-2">
                                                    <code className="font-mono text-accent-text text-[11px] font-bold">
                                                        {evt.event}
                                                    </code>
                                                    <span className="font-mono text-[10px] text-muted truncate max-w-[140px]">
                                                        {evt.id}
                                                    </span>
                                                </div>
                                                <span className="text-[11px] text-muted mt-0.5">{evt.repo}</span>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-success font-medium text-[11px]">{evt.status}</span>
                                                <p className="text-[10px] text-muted-dim">{evt.time_ago}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Card>

                        <Card title="Webhook Architecture & Security" description="Payload verification standard">
                            <div className="space-y-3 text-xs text-muted">
                                <div className="rounded-lg border border-line bg-surface/80 p-3">
                                    <p className="font-semibold text-ink-bright">Timing-Safe Cryptography</p>
                                    <p className="text-[11px] text-muted-dim mt-0.5">
                                        Every payload is verified with <code>hash_equals()</code> against GitHub's raw request
                                        stream and <code>X-Hub-Signature-256</code> header.
                                    </p>
                                </div>
                                <div className="rounded-lg border border-line bg-surface/80 p-3">
                                    <p className="font-semibold text-ink-bright">Idempotent Delivery Guard</p>
                                    <p className="text-[11px] text-muted-dim mt-0.5">
                                        Deliveries duplicate-checked against <code>X-GitHub-Delivery</code> UUIDs to prevent
                                        redundant action dispatch.
                                    </p>
                                </div>
                                <div className="rounded-lg border border-line bg-surface/80 p-3">
                                    <p className="font-semibold text-ink-bright">Event Filtering</p>
                                    <p className="text-[11px] text-muted-dim mt-0.5">
                                        Actively processes <code>push</code>, <code>pull_request</code>, and <code>installation</code> events.
                                    </p>
                                </div>
                            </div>
                        </Card>
                    </div>
                </div>
            )}

            {/* TAB: REPOSITORIES */}
            {activeTab === 'repositories' && (
                <div className="flex flex-col gap-6">
                    <Card
                        title="Repository Directory"
                        description="Browse, filter, and inspect accessible GitHub repositories"
                        actions={
                            <Button
                                variant="secondary"
                                onClick={() => loadRepositories(repoSearch, repoVisibility)}
                                loading={loadingRepos}
                                className="text-xs"
                            >
                                <span className="inline-flex items-center gap-1.5">
                                    <RefreshCw className="h-3.5 w-3.5" />
                                    Refresh
                                </span>
                            </Button>
                        }
                    >
                        {/* Search & Filter Toolbar */}
                        <div className="grid gap-3 sm:grid-cols-3 mb-6">
                            <div className="sm:col-span-2">
                                <Field
                                    label="Search Repositories"
                                    id="repo-search"
                                    placeholder="Filter by repository name or description..."
                                    value={repoSearch}
                                    onChange={(e) => setRepoSearch(e.target.value)}
                                />
                            </div>
                            <div>
                                <Select
                                    label="Visibility"
                                    id="repo-vis"
                                    value={repoVisibility}
                                    onChange={(e) => {
                                        setRepoVisibility(e.target.value);
                                        loadRepositories(repoSearch, e.target.value);
                                    }}
                                >
                                    <option value="all">All Repositories</option>
                                    <option value="public">Public Only</option>
                                    <option value="private">Private Only</option>
                                </Select>
                            </div>
                        </div>

                        {/* Repo Grid */}
                        {!connection.connected ? (
                            <EmptyState
                                title="GitHub Account Not Connected"
                                description="Connect your GitHub account to load your repositories."
                                icon={<GithubMark className="mx-auto h-5 w-5" />}
                            />
                        ) : loadingRepos ? (
                            <div className="flex items-center justify-center p-12 text-muted gap-2 text-xs">
                                <Spinner className="h-5 w-5" /> Querying GitHub API...
                            </div>
                        ) : filteredRepos.length === 0 ? (
                            <EmptyState
                                title="No Matching Repositories"
                                description={repoSearch ? `No repositories matching "${repoSearch}"` : 'No repositories found.'}
                                icon={<Search className="mx-auto h-5 w-5" />}
                            />
                        ) : (
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {filteredRepos.map((repo) => (
                                    <div
                                        key={repo.id}
                                        className="rounded-xl border border-line bg-surface/90 p-5 flex flex-col justify-between transition-all duration-200 hover:border-accent/40 hover:shadow-lg hover:shadow-accent/5"
                                    >
                                        <div>
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <a
                                                        href={repo.html_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-sm font-semibold text-ink-bright hover:text-accent-text transition-colors flex items-center gap-1"
                                                    >
                                                        <span>{repo.name}</span>
                                                        <span className="text-[10px] text-muted">↗</span>
                                                    </a>
                                                    <p className="text-[11px] font-mono text-muted-dim">
                                                        {repo.owner?.login}
                                                    </p>
                                                </div>
                                                <Badge tone={repo.private ? 'neutral' : 'soft'}>
                                                    {repo.visibility}
                                                </Badge>
                                            </div>

                                            <p className="text-xs text-muted mt-2.5 line-clamp-2 min-h-[36px]">
                                                {repo.description || 'No description provided.'}
                                            </p>

                                            <div className="mt-3 flex items-center gap-4 text-[11px] text-muted">
                                                <span className="flex items-center gap-1">
                                                    <Star className="h-3 w-3" /> {repo.stargazers_count}
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    <GitFork className="h-3 w-3" /> {repo.forks_count}
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    <TriangleAlert className="h-3 w-3" /> {repo.open_issues_count}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="mt-4 pt-3 border-t border-line/60 flex items-center justify-between text-[11px]">
                                            <div className="flex items-center gap-1.5 text-muted">
                                                <span className="h-2 w-2 rounded-full bg-accent" />
                                                <span>{repo.primary_language || 'Markdown'}</span>
                                            </div>
                                            <Button
                                                variant="secondary"
                                                onClick={() => selectRepositoryForInspection(repo)}
                                                className="text-xs py-1 px-3"
                                            >
                                                Inspect Repo →
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </div>
            )}

            {/* TAB: REPO EXPLORER (COMMITS, BRANCHES, PULL REQUESTS) */}
            {activeTab === 'details' && (
                <div className="flex flex-col gap-6">
                    {/* Repository Switcher Header */}
                    <Card className="border-accent/20 bg-panel/90">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 border border-accent/20">
                                    <FolderGit2 className="h-4.5 w-4.5 text-accent-text" strokeWidth={2.25} />
                                </span>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-base font-bold text-ink-bright">
                                            {selectedRepo?.full_name || 'Select a Repository'}
                                        </h2>
                                        {selectedRepo?.html_url && (
                                            <a
                                                href={selectedRepo.html_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="text-xs text-accent-text hover:underline"
                                            >
                                                View on GitHub ↗
                                            </a>
                                        )}
                                    </div>
                                    <p className="text-xs text-muted mt-0.5">
                                        Default branch: <code className="text-accent-soft font-mono">{selectedRepo?.default_branch || 'main'}</code>
                                    </p>
                                </div>
                            </div>

                            {/* Dropdown to switch repository */}
                            <div className="min-w-[220px]">
                                <Select
                                    id="repo-select"
                                    value={selectedRepo?.full_name || ''}
                                    onChange={(e) => {
                                        const found = repos.find((r) => r.full_name === e.target.value);
                                        if (found) selectRepositoryForInspection(found);
                                    }}
                                >
                                    {repos.map((r) => (
                                        <option key={r.id} value={r.full_name}>
                                            {r.full_name}
                                        </option>
                                    ))}
                                </Select>
                            </div>
                        </div>

                        {/* Subtabs for Commits / Branches / PRs */}
                        <div className="flex gap-2 border-t border-line/60 pt-4 mt-4">
                            <button
                                type="button"
                                onClick={() => setDetailTab('commits')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                                    detailTab === 'commits'
                                        ? 'bg-accent text-[#111317] font-bold shadow-xs'
                                        : 'text-muted hover:text-ink hover:bg-surface'
                                }`}
                            >
                                Commits ({commits.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setDetailTab('branches')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                                    detailTab === 'branches'
                                        ? 'bg-accent text-[#111317] font-bold shadow-xs'
                                        : 'text-muted hover:text-ink hover:bg-surface'
                                }`}
                            >
                                Branches ({branches.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setDetailTab('pulls')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                                    detailTab === 'pulls'
                                        ? 'bg-accent text-[#111317] font-bold shadow-xs'
                                        : 'text-muted hover:text-ink hover:bg-surface'
                                }`}
                            >
                                Pull Requests ({pullRequests.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setDetailTab('issues')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                                    detailTab === 'issues'
                                        ? 'bg-accent text-[#111317] font-bold shadow-xs'
                                        : 'text-muted hover:text-ink hover:bg-surface'
                                }`}
                            >
                                Issues ({issues.length})
                            </button>
                        </div>
                    </Card>

                    {/* SUBTAB: COMMITS */}
                    {detailTab === 'commits' && (
                        <Card
                            title={`Commits on ${selectedRepo?.full_name || ''}`}
                            description="Historical commit log synchronized from repository git history"
                        >
                            {loadingDetails ? (
                                <div className="flex items-center justify-center p-8 text-muted gap-2 text-xs">
                                    <Spinner className="h-4 w-4" /> Fetching commits from GitHub...
                                </div>
                            ) : commits.length === 0 ? (
                                <EmptyState
                                    title="No Commits Found"
                                    description="No recent commits were returned for this repository."
                                    icon={<FileText className="mx-auto h-5 w-5" />}
                                />
                            ) : (
                                <div className="divide-y divide-line text-xs">
                                    {commits.map((c) => (
                                        <div key={c.sha} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                            <div className="flex items-start gap-3">
                                                {c.author?.avatar_url ? (
                                                    <img
                                                        src={c.author.avatar_url}
                                                        alt={c.author.name}
                                                        className="h-7 w-7 rounded-full border border-line mt-0.5"
                                                    />
                                                ) : (
                                                    <div className="h-7 w-7 rounded-full bg-panel border border-line flex items-center justify-center text-muted mt-0.5">
                                                        <Avatar
                                                            name={c.author?.name || c.author?.login}
                                                            className="h-7 w-7 text-[10px]"
                                                        />
                                                    </div>
                                                )}
                                                <div>
                                                    <p className="font-semibold text-ink-bright">
                                                        {c.message?.split('\n')[0]}
                                                    </p>
                                                    <div className="flex items-center gap-2 mt-1 text-[11px] text-muted">
                                                        <span className="font-medium text-ink">
                                                            {c.author?.name || c.author?.login || 'Author'}
                                                        </span>
                                                        <span>•</span>
                                                        <span>{c.date ? new Date(c.date).toLocaleString() : 'Recent'}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 self-start sm:self-center">
                                                <code className="rounded bg-panel px-2 py-1 font-mono text-[11px] text-accent-text border border-line">
                                                    {c.short_sha}
                                                </code>
                                                <a
                                                    href={c.html_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="rounded p-1 text-muted hover:text-accent-text transition-colors"
                                                    title="View commit on GitHub"
                                                >
                                                    ↗
                                                </a>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Card>
                    )}

                    {/* SUBTAB: BRANCHES */}
                    {detailTab === 'branches' && (
                        <Card
                            title={`Branches for ${selectedRepo?.full_name || ''}`}
                            description="Active git heads, protected branches, and default pointer"
                        >
                            {loadingDetails ? (
                                <div className="flex items-center justify-center p-8 text-muted gap-2 text-xs">
                                    <Spinner className="h-4 w-4" /> Fetching branches from GitHub...
                                </div>
                            ) : branches.length === 0 ? (
                                <EmptyState
                                    title="No Branches Found"
                                    description="No branches were found for this repository."
                                    icon={<GitBranch className="mx-auto h-5 w-5" />}
                                />
                            ) : (
                                <div className="divide-y divide-line text-xs">
                                    {branches.map((b) => (
                                        <div key={b.name} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <GitBranch className="h-3.5 w-3.5 shrink-0 text-muted" />
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-semibold text-ink-bright font-mono">
                                                            {b.name}
                                                        </span>
                                                        {b.is_default && (
                                                            <Badge tone="soft">Default</Badge>
                                                        )}
                                                        {b.protected && (
                                                            <Badge tone="accent">Protected</Badge>
                                                        )}
                                                    </div>
                                                    <p className="text-[11px] text-muted-dim font-mono mt-0.5">
                                                        Commit: {b.commit_short_sha}
                                                    </p>
                                                </div>
                                            </div>

                                            <a
                                                href={b.html_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="text-xs text-accent-text hover:underline font-medium"
                                            >
                                                Browse Branch ↗
                                            </a>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Card>
                    )}

                    {/* SUBTAB: PULL REQUESTS */}
                    {detailTab === 'pulls' && (
                        <Card
                            title={`Pull Requests for ${selectedRepo?.full_name || ''}`}
                            description="Read-only pull request status and review tracking"
                            actions={
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setPrStateFilter('all')}
                                        className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                                            prStateFilter === 'all' ? 'bg-panel text-ink border border-line' : 'text-muted'
                                        }`}
                                    >
                                        All
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPrStateFilter('open')}
                                        className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                                            prStateFilter === 'open' ? 'bg-accent/20 text-accent-text font-semibold border border-accent/30' : 'text-muted'
                                        }`}
                                    >
                                        Open
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPrStateFilter('closed')}
                                        className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                                            prStateFilter === 'closed' ? 'bg-panel text-ink border border-line' : 'text-muted'
                                        }`}
                                    >
                                        Closed
                                    </button>
                                </div>
                            }
                        >
                            {loadingDetails ? (
                                <div className="flex items-center justify-center p-8 text-muted gap-2 text-xs">
                                    <Spinner className="h-4 w-4" /> Fetching pull requests from GitHub...
                                </div>
                            ) : pullRequests.length === 0 ? (
                                <EmptyState
                                    title="No Pull Requests"
                                    description={`No ${prStateFilter !== 'all' ? prStateFilter : ''} pull requests found for this repository.`}
                                    icon={<GitPullRequest className="mx-auto h-5 w-5" />}
                                />
                            ) : (
                                <div className="divide-y divide-line text-xs">
                                    {pullRequests.map((pr) => (
                                        <div key={pr.id} className="py-3 first:pt-0 last:pb-0 flex flex-col gap-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono text-muted-dim font-bold">#{pr.number}</span>
                                                    <a
                                                        href={pr.html_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="font-semibold text-ink-bright hover:text-accent-text transition-colors"
                                                    >
                                                        {pr.title}
                                                    </a>
                                                    {pr.draft && <Badge tone="neutral">Draft</Badge>}
                                                </div>
                                                <Badge
                                                    tone={
                                                        pr.state === 'merged'
                                                            ? 'soft'
                                                            : pr.state === 'open'
                                                            ? 'accent'
                                                            : 'neutral'
                                                    }
                                                >
                                                    {pr.state.toUpperCase()}
                                                </Badge>
                                            </div>

                                            <div className="flex items-center justify-between text-[11px] text-muted">
                                                <div className="flex items-center gap-2">
                                                    <span>by <strong className="text-ink">@{pr.author?.login}</strong></span>
                                                    <span>•</span>
                                                    <span className="font-mono text-muted-dim">
                                                        {pr.head_branch} → {pr.base_branch}
                                                    </span>
                                                </div>
                                                <span>{new Date(pr.created_at).toLocaleDateString()}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Card>
                    )}

                    {/* SUBTAB: ISSUES */}
                    {detailTab === 'issues' && (
                        <Card
                            title={`Issues for ${selectedRepo?.full_name || ''}`}
                            description="Open and closed issues from repositories your GitHub account can access"
                        >
                            {loadingDetails ? (
                                <div className="flex items-center justify-center p-8 text-muted gap-2 text-xs">
                                    <Spinner className="h-4 w-4" /> Fetching issues from GitHub...
                                </div>
                            ) : issues.length === 0 ? (
                                <EmptyState
                                    title="No Issues Found"
                                    description="No issues were returned for this repository, or the repository has issues disabled."
                                    icon={<Bug className="mx-auto h-5 w-5" />}
                                />
                            ) : (
                                <div className="divide-y divide-line text-xs">
                                    {issues.map((issue) => (
                                        <div key={issue.id} className="py-3 first:pt-0 last:pb-0 flex flex-col gap-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono text-muted-dim font-bold">#{issue.number}</span>
                                                    <a
                                                        href={issue.html_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="font-semibold text-ink-bright hover:text-accent-text transition-colors"
                                                    >
                                                        {issue.title}
                                                    </a>
                                                </div>
                                                <Badge tone={issue.state === 'open' ? 'accent' : 'neutral'}>
                                                    {issue.state.toUpperCase()}
                                                </Badge>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                                                <span>by <strong className="text-ink">@{issue.author?.login}</strong></span>
                                                <span>·</span>
                                                <span>{issue.comments || 0} comments</span>
                                                {(issue.labels || []).map((label) => (
                                                    <span key={label} className="rounded bg-line px-1.5 py-0.5 text-[10px]">{label}</span>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Card>
                    )}
                </div>
            )}

            {/* TAB: PROJECT LINKS */}
            {activeTab === 'links' && (
                <GithubProjectLinks repositories={repos} />
            )}

            {/* TAB: WEBHOOK STREAM */}
            {activeTab === 'webhooks' && (
                <div className="flex flex-col gap-6">
                    <Card
                        title="Real-Time Webhook Pipeline"
                        description="Cryptographically signed GitHub event deliveries verified with HMAC-SHA256"
                        actions={
                            <Button variant="secondary" onClick={loadWebhookEvents} loading={loadingWebhooks} className="text-xs">
                                <span className="inline-flex items-center gap-1.5">
                                    <RefreshCw className="h-3.5 w-3.5" />
                                    Refresh Stream
                                </span>
                            </Button>
                        }
                    >
                        {loadingWebhooks ? (
                            <div className="flex items-center justify-center p-8 text-muted gap-2 text-xs">
                                <Spinner className="h-4 w-4" /> Polling event deliveries...
                            </div>
                        ) : webhookEvents.length === 0 ? (
                            <EmptyState
                                title="No Webhook Events Delivered Yet"
                                description="Events triggered by git push or pull request actions will appear here once your webhook endpoint is configured."
                                icon={<Radio className="mx-auto h-5 w-5" />}
                            />
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-line text-muted uppercase text-[10px] tracking-wider">
                                            <th className="py-2.5 px-3">Delivery ID</th>
                                            <th className="py-2.5 px-3">Event</th>
                                            <th className="py-2.5 px-3">Repository</th>
                                            <th className="py-2.5 px-3">Sender</th>
                                            <th className="py-2.5 px-3">Status</th>
                                            <th className="py-2.5 px-3 text-right">Received</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-line">
                                        {webhookEvents.map((evt) => (
                                            <tr key={evt.id} className="hover:bg-panel/40 transition-colors">
                                                <td className="py-2.5 px-3 font-mono text-accent-text text-[11px]">
                                                    {evt.id}
                                                </td>
                                                <td className="py-2.5 px-3">
                                                    <Badge tone="soft">{evt.event}</Badge>
                                                </td>
                                                <td className="py-2.5 px-3 font-medium text-ink-bright">
                                                    {evt.repo}
                                                </td>
                                                <td className="py-2.5 px-3 text-muted">
                                                    @{evt.sender}
                                                </td>
                                                <td className="py-2.5 px-3 text-success font-medium">
                                                    {evt.status}
                                                </td>
                                                <td className="py-2.5 px-3 text-right text-muted-dim text-[11px]">
                                                    {evt.time_ago}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Card>

                    {/* Ngrok & Local Webhook Setup Guide */}
                    <Card title="Local Development Webhook Guide (ngrok)" description="Forward public GitHub webhook events to local port 8000">
                        <div className="space-y-4 text-xs text-muted">
                            <p>
                                Because GitHub servers require a publicly accessible HTTPS URL to deliver webhooks, use
                                <strong> ngrok </strong> during local development to create a secure tunnel:
                            </p>

                            <div className="rounded-lg border border-line bg-surface p-3 font-mono text-[11px] text-ink-bright">
                                & "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\Ngrok.Ngrok_Microsoft.Winget.Source_8wekyb3d8bbwe\ngrok.exe" http 8000
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="rounded-lg border border-line bg-panel p-3">
                                    <p className="font-semibold text-ink">Payload URL in GitHub Settings</p>
                                    <code className="text-accent-text text-[11px] block mt-1">
                                        https://&lt;your-subdomain&gt;.ngrok-free.app/api/github/webhook
                                    </code>
                                </div>
                                <div className="rounded-lg border border-line bg-panel p-3">
                                    <p className="font-semibold text-ink">Secret</p>
                                    <p className="text-[11px] text-muted-dim mt-1">
                                        Must match the value of <code>GITHUB_WEBHOOK_SECRET</code> in your <code>backend/.env</code>.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>
            )}

            {/* TAB: SETTINGS */}
            {activeTab === 'settings' && (
                <div className="flex flex-col gap-6">
                    <Card title="GitHub OAuth Configuration Status" description="App registration and environment credentials">
                        <div className="space-y-4 text-xs">
                            <div className="flex items-center justify-between py-2 border-b border-line">
                                <div>
                                    <p className="font-semibold text-ink-bright">Backend Callback URL</p>
                                    <p className="text-muted text-[11px]">Configured redirect target for GitHub OAuth flow</p>
                                </div>
                                <code className="bg-panel px-2.5 py-1 rounded text-accent-text font-mono text-[11px] border border-line">
                                    http://localhost:8000/api/github/callback
                                </code>
                            </div>

                            <div className="flex items-center justify-between py-2 border-b border-line">
                                <div>
                                    <p className="font-semibold text-ink-bright">Frontend Application URL</p>
                                    <p className="text-muted text-[11px]">SPA destination URL after token exchange completion</p>
                                </div>
                                <code className="bg-panel px-2.5 py-1 rounded text-ink font-mono text-[11px] border border-line">
                                    http://localhost:5173/github
                                </code>
                            </div>

                            <div className="flex items-center justify-between py-2 border-b border-line">
                                <div>
                                    <p className="font-semibold text-ink-bright">Webhook Ingestion Endpoint</p>
                                    <p className="text-muted text-[11px]">HMAC-SHA256 signature verified delivery receiver</p>
                                </div>
                                <code className="bg-panel px-2.5 py-1 rounded text-accent-text font-mono text-[11px] border border-line">
                                    http://localhost:8000/api/github/webhook
                                </code>
                            </div>

                            <div className="flex items-center justify-between py-2">
                                <div>
                                    <p className="font-semibold text-ink-bright">Security & Token Storage</p>
                                    <p className="text-muted text-[11px]">AES-256 encrypted database casts via Laravel Sanctum & Crypt</p>
                                </div>
                                <Badge tone="success">Encrypted at Rest</Badge>
                            </div>
                        </div>
                    </Card>

                    {connection.connected && (
                        <Card title="Danger Zone" description="Revoke or reset integration access">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-semibold text-danger">Disconnect GitHub Account</p>
                                    <p className="text-[11px] text-muted">
                                        Removes stored tokens and unlinks your repositories from this session.
                                    </p>
                                </div>
                                <Button variant="danger" onClick={handleDisconnect} loading={disconnecting}>
                                    Disconnect Account
                                </Button>
                            </div>
                        </Card>
                    )}
                </div>
            )}
        </div>
    );
}
