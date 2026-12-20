import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
    AlertTriangle,
    CheckCircle2,
    Clock3,
    ExternalLink,
    FileSpreadsheet,
    Link2,
    RefreshCw,
    ShieldCheck,
    Trash2,
} from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Field, Modal, Select, Spinner, Stat } from '../components/ui';
import { useConfirm } from '../components/ConfirmModal';
import { useToast } from '../components/Toast';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';

const EMPTY_CONNECT = {
    spreadsheet_url: '',
    project_id: '',
    sheet_name: '',
    header_row: 1,
    bidirectional: false,
    conflict_policy: 'manual',
};

export default function GoogleSheets() {
    const [searchParams, setSearchParams] = useSearchParams();
    const confirm = useConfirm();
    const toast = useToast();
    const [google, setGoogle] = useState({ configured: false, connected: false, account: null });
    const [connections, setConnections] = useState([]);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [notice, setNotice] = useState(null);

    const [connectForm, setConnectForm] = useState(EMPTY_CONNECT);
    const [preview, setPreview] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [connecting, setConnecting] = useState(false);
    const [disconnecting, setDisconnecting] = useState(false);

    const [syncingId, setSyncingId] = useState(null);
    const [conflictConnection, setConflictConnection] = useState(null);
    const [conflicts, setConflicts] = useState([]);
    const [loadingConflicts, setLoadingConflicts] = useState(false);
    const pollRef = useRef(null);

    const loadConnections = useCallback(async () => {
        try {
            const res = await api.googleSheets.connections();
            setConnections(res.data || []);
        } catch (err) {
            setError(err.message || 'Failed to load Google Sheets connections.');
        }
    }, []);

    const loadAll = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [statusRes, connectionsRes, projectsRes] = await Promise.all([
                api.google.status(),
                api.googleSheets.connections(),
                api.projects.list({ per_page: 100 }),
            ]);
            setGoogle(statusRes);
            setConnections(connectionsRes.data || []);
            setProjects(projectsRes.data || []);
        } catch (err) {
            setError(err.message || 'Failed to load the Google Sheets integration.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    // The list is polled; imports themselves run on the backend scheduler.
    useEffect(() => {
        pollRef.current = window.setInterval(() => {
            loadConnections();
        }, 30_000);

        return () => window.clearInterval(pollRef.current);
    }, [loadConnections]);

    useEffect(() => {
        const status = searchParams.get('status');
        const email = searchParams.get('email');
        const oauthError = searchParams.get('error');

        if (status === 'connected') {
            setNotice(`Google account ${email || ''} connected.`);
            setSearchParams({}, { replace: true });
            loadAll();
        } else if (oauthError) {
            setError(`Google connection failed: ${oauthError}`);
            setSearchParams({}, { replace: true });
        }
    }, [searchParams, setSearchParams, loadAll]);

    async function handleConnectGoogle() {
        setConnecting(true);
        setError(null);
        try {
            const res = await api.google.connect();
            window.location.href = res.url;
        } catch (err) {
            setError(err.message || 'Could not start Google authorization.');
            setConnecting(false);
        }
    }

    async function handleDisconnectGoogle() {
        const ok = await confirm({
            title: 'Disconnect Google Account',
            message: 'Disconnect Google? Every connected spreadsheet and its sync settings will be removed from Work OS.',
            confirmText: 'Disconnect',
            tone: 'danger',
        });
        if (!ok) return;

        setDisconnecting(true);
        try {
            await api.google.disconnect();
            setGoogle({ configured: google.configured, connected: false, account: null });
            setConnections([]);
            setNotice('Google account disconnected.');
            toast.success('Google account disconnected.');
        } catch (err) {
            setError(err.message || 'Failed to disconnect Google.');
            toast.error(err.message || 'Failed to disconnect Google.');
        } finally {
            setDisconnecting(false);
        }
    }

    async function validateSpreadsheet(event) {
        event.preventDefault();
        setPreviewLoading(true);
        setError(null);
        setPreview(null);

        try {
            const res = await api.googleSheets.preview({ spreadsheet_url: connectForm.spreadsheet_url });
            setPreview(res.data);
            setConnectForm((current) => ({
                ...current,
                sheet_name: res.data.sheets?.[0] || '',
            }));
        } catch (err) {
            setError(err.errors?.spreadsheet_url?.[0] || err.message || 'Could not open that spreadsheet.');
        } finally {
            setPreviewLoading(false);
        }
    }

    async function connectSpreadsheet(event) {
        event.preventDefault();
        setConnecting(true);
        setError(null);

        try {
            await api.googleSheets.create({
                spreadsheet_url: connectForm.spreadsheet_url,
                project_id: Number(connectForm.project_id),
                sheet_name: connectForm.sheet_name,
                header_row: Number(connectForm.header_row || 1),
                bidirectional: connectForm.bidirectional,
                conflict_policy: connectForm.conflict_policy,
            });
            setConnectForm(EMPTY_CONNECT);
            setPreview(null);
            setNotice('Spreadsheet connected. Run Sync now to import existing bugs.');
            await loadConnections();
        } catch (err) {
            setError(err.message || 'Failed to connect the spreadsheet.');
        } finally {
            setConnecting(false);
        }
    }

    async function updateConnection(connection, changes) {
        try {
            await api.googleSheets.update(connection.id, changes);
            await loadConnections();
            setNotice('Sync settings updated.');
        } catch (err) {
            setError(err.message || 'Failed to update sync settings.');
        }
    }

    async function syncConnection(connection) {
        setSyncingId(connection.id);
        setError(null);

        try {
            const res = await api.googleSheets.sync(connection.id);
            const summary = res.summary;
            const msg = `Sync complete: ${summary.created} created, ${summary.updated} updated, ${summary.conflicts} conflict(s), ${summary.exported} exported.`;
            setNotice(msg);
            toast.success(msg);
            await loadConnections();
        } catch (err) {
            setError(err.message || 'Synchronisation failed.');
            toast.error(err.message || 'Synchronisation failed.');
            await loadConnections();
        } finally {
            setSyncingId(null);
        }
    }

    async function removeConnection(connection) {
        const ok = await confirm({
            title: 'Remove Spreadsheet Connection',
            message: `Remove the connection to "${connection.sheet_name}"? Imported bugs are preserved.`,
            confirmText: 'Remove Connection',
            tone: 'danger',
        });
        if (!ok) return;

        try {
            await api.googleSheets.remove(connection.id);
            setNotice('Spreadsheet connection removed. Imported bugs were preserved.');
            toast.success('Spreadsheet connection removed.');
            await loadConnections();
        } catch (err) {
            setError(err.message || 'Failed to remove the connection.');
            toast.error(err.message || 'Failed to remove the connection.');
        }
    }

    async function openConflicts(connection) {
        setConflictConnection(connection);
        setLoadingConflicts(true);
        try {
            const res = await api.googleSheets.conflicts(connection.id);
            setConflicts(res.data || []);
        } catch (err) {
            setError(err.message || 'Failed to load conflicts.');
            setConflicts([]);
        } finally {
            setLoadingConflicts(false);
        }
    }

    async function resolveConflict(conflict, resolution) {
        try {
            await api.googleSheets.resolveConflict(conflictConnection.id, conflict.id, resolution);
            setNotice('Conflict resolved.');
            toast.success('Conflict resolved.');
            const res = await api.googleSheets.conflicts(conflictConnection.id);
            setConflicts(res.data || []);
            await loadConnections();
        } catch (err) {
            setError(err.message || 'Failed to resolve the conflict.');
            toast.error(err.message || 'Failed to resolve the conflict.');
        }
    }

    if (loading) {
        return (
            <div className="flex justify-center py-24">
                <Spinner label="Loading Google Sheets" className="h-6 w-6 text-accent-text" />
            </div>
        );
    }

    const openConflictsTotal = connections.reduce((total, connection) => total + (connection.open_conflicts_count || 0), 0);

    return (
        <div className="flex flex-col gap-6 animate-fade-in">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line/60 pb-3">
                <div>
                    <div className="flex items-center gap-2">
                        <FileSpreadsheet className="h-5 w-5 text-accent-text" />
                        <h1 className="text-xl font-bold tracking-tight text-ink-bright">Google Sheets Integration</h1>
                        {google.connected ? <Badge tone="success">Google connected</Badge> : <Badge tone="neutral">Not connected</Badge>}
                    </div>
                    <p className="mt-1 max-w-2xl text-xs text-muted">
                        Import bugs from an authorized spreadsheet and keep selected sheets in sync. Access always uses your connected
                        Google account — pasting a URL alone grants no access.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    {google.connected ? (
                        <>
                            <span className="inline-flex items-center rounded-full border border-line bg-panel px-3 py-2 text-[11px] text-muted">
                                {google.account?.email}
                            </span>
                            <Button variant="secondary" onClick={handleDisconnectGoogle} loading={disconnecting}>Disconnect Google</Button>
                        </>
                    ) : (
                        <Button onClick={handleConnectGoogle} loading={connecting} disabled={!google.configured}>
                            <Link2 className="h-3.5 w-3.5" /> Connect Google account
                        </Button>
                    )}
                </div>
            </div>

            {notice && <Alert tone="success">{notice}</Alert>}
            {error && <Alert tone="error">{error}</Alert>}

            {!google.configured && (
                <Alert tone="info">
                    <p className="font-bold">Backend Google credentials are required</p>
                    <p className="mt-1 text-[11px] leading-relaxed">
                        Set <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code> and <code>GOOGLE_REDIRECT_URI</code> in the Laravel
                        backend, enable the Google Sheets API, and register the callback URL. No client secret is ever sent to the browser.
                    </p>
                </Alert>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Connected sheets" value={connections.length} hint="Authorized spreadsheets" />
                <Stat label="Sync enabled" value={connections.filter((connection) => connection.sync_enabled).length} tone="soft" hint="Scheduled every 5 minutes" />
                <Stat label="Open conflicts" value={openConflictsTotal} hint="Require manual review" />
                <Stat label="Auto-refresh" value="30s" tone="accent" hint="Status poll only; not instant" />
            </div>

            {google.connected && (
                <Card title="Connect a spreadsheet" description="Paste the full Google Sheets URL, verify access, then choose a tab.">
                    <form
                        onSubmit={(event) => (preview ? connectSpreadsheet(event) : validateSpreadsheet(event))}
                        className="flex flex-col gap-4"
                    >
                        <div className="grid gap-3 sm:grid-cols-[2fr_auto] sm:items-end">
                            <Field
                                label="Spreadsheet URL"
                                id="sheet-url"
                                value={connectForm.spreadsheet_url}
                                onChange={(event) => {
                                    setConnectForm({ ...connectForm, spreadsheet_url: event.target.value });
                                    setPreview(null);
                                }}
                                placeholder="https://docs.google.com/spreadsheets/d/…/edit#gid=0"
                                hint="The connected Google account must already have access to this spreadsheet."
                                required
                            />
                            <Button type="button" variant="secondary" loading={previewLoading} onClick={validateSpreadsheet}>
                                <ShieldCheck className="h-3.5 w-3.5" /> Verify access
                            </Button>
                        </div>

                        {preview && (
                            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                                <p className="font-bold">{preview.title}</p>
                                <p className="mt-0.5 text-[11px]">Access verified for the connected account.</p>
                                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                    <Select
                                        label="Sheet tab"
                                        id="sheet-tab"
                                        value={connectForm.sheet_name}
                                        onChange={(event) => setConnectForm({ ...connectForm, sheet_name: event.target.value })}
                                        required
                                    >
                                        <option value="">Select a tab</option>
                                        {preview.sheets.map((sheet) => (
                                            <option key={sheet} value={sheet}>{sheet}</option>
                                        ))}
                                    </Select>
                                    <Select
                                        label="Work OS project"
                                        id="sheet-project"
                                        value={connectForm.project_id}
                                        onChange={(event) => setConnectForm({ ...connectForm, project_id: event.target.value })}
                                        required
                                    >
                                        <option value="">Select a project</option>
                                        {projects.map((project) => (
                                            <option key={project.id} value={project.id}>{project.name}</option>
                                        ))}
                                    </Select>
                                    <Field
                                        label="Header row"
                                        id="sheet-header-row"
                                        type="number"
                                        min="1"
                                        max="20"
                                        value={connectForm.header_row}
                                        onChange={(event) => setConnectForm({ ...connectForm, header_row: event.target.value })}
                                    />
                                    <Select
                                        label="Conflict policy"
                                        id="sheet-conflict"
                                        value={connectForm.conflict_policy}
                                        onChange={(event) => setConnectForm({ ...connectForm, conflict_policy: event.target.value })}
                                        hint="Manual stops and records conflicts for review."
                                    >
                                        <option value="manual">Manual review (recommended)</option>
                                        <option value="sheet_wins">Spreadsheet wins</option>
                                        <option value="app_wins">Work OS wins</option>
                                    </Select>
                                </div>

                                <label className="mt-3 flex items-start gap-2 text-[11px] font-semibold">
                                    <input
                                        type="checkbox"
                                        checked={connectForm.bidirectional}
                                        onChange={(event) => setConnectForm({ ...connectForm, bidirectional: event.target.checked })}
                                        className="mt-0.5 h-4 w-4 accent-[#111317]"
                                    />
                                    <span>
                                        Enable bidirectional sync
                                        <span className="block font-normal opacity-80">Local bug changes are written back to the sheet. Requires edit access.</span>
                                    </span>
                                </label>

                                <div className="mt-4 flex justify-end">
                                    <Button type="submit" loading={connecting} disabled={!connectForm.sheet_name || !connectForm.project_id}>
                                        <Link2 className="h-3.5 w-3.5" /> Connect spreadsheet
                                    </Button>
                                </div>
                            </div>
                        )}
                    </form>
                </Card>
            )}

            <Card
                title="Connected spreadsheets"
                description="Imports are deduplicated by stable bug IDs. Status refreshes every 30 seconds; scheduled syncs run every five minutes."
                actions={
                    <Button size="sm" variant="secondary" onClick={loadConnections} loading={loading}>
                        <RefreshCw className="h-3.5 w-3.5" /> Refresh
                    </Button>
                }
            >
                {connections.length === 0 ? (
                    <EmptyState
                        title="No spreadsheets connected"
                        description={google.connected ? 'Connect a sheet above to import bugs.' : 'Connect a Google account first.'}
                        icon={<FileSpreadsheet className="mx-auto h-5 w-5" />}
                    />
                ) : (
                    <div className="flex flex-col gap-4">
                        {connections.map((connection) => (
                            <div key={connection.id} className="rounded-2xl border border-line bg-surface-subtle/40 p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="text-sm font-bold text-ink-bright">{connection.sheet_name}</p>
                                            <Badge tone={connection.last_sync_status === 'success' ? 'success' : connection.last_sync_status === 'error' ? 'danger' : connection.last_sync_status === 'partial' ? 'warning' : 'neutral'}>
                                                {connection.last_sync_status === 'never' ? 'Never synced' : connection.last_sync_status}
                                            </Badge>
                                            {connection.open_conflicts_count > 0 && (
                                                <Badge tone="warning">{connection.open_conflicts_count} conflict(s)</Badge>
                                            )}
                                        </div>
                                        <p className="mt-1 text-[11px] text-muted">
                                            {connection.project?.name || 'Unknown project'} · <span className="font-mono">{connection.spreadsheet_id}</span>
                                        </p>
                                        <a href={connection.spreadsheet_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] text-accent-text hover:underline">
                                            Open spreadsheet <ExternalLink className="h-3 w-3" />
                                        </a>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button size="sm" onClick={() => syncConnection(connection)} loading={syncingId === connection.id}>
                                            <RefreshCw className="h-3.5 w-3.5" /> Sync now
                                        </Button>
                                        {connection.open_conflicts_count > 0 && (
                                            <Button size="sm" variant="secondary" onClick={() => openConflicts(connection)}>
                                                <AlertTriangle className="h-3.5 w-3.5" /> Conflicts
                                            </Button>
                                        )}
                                        <Button size="sm" variant="danger" onClick={() => removeConnection(connection)}>
                                            <Trash2 className="h-3.5 w-3.5" /> Remove
                                        </Button>
                                    </div>
                                </div>

                                <div className="mt-4 grid gap-3 border-t border-line/60 pt-3 text-[11px] text-muted sm:grid-cols-2 lg:grid-cols-4">
                                    <div className="flex items-center gap-1.5">
                                        <Clock3 className="h-3.5 w-3.5" />
                                        Last sync: {connection.last_synced_at ? new Date(connection.last_synced_at).toLocaleString() : 'Never'}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        Last run: {connection.last_imported_count} imported · {connection.last_exported_count} exported
                                    </div>
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={connection.sync_enabled}
                                            onChange={(event) => updateConnection(connection, { sync_enabled: event.target.checked })}
                                            className="h-4 w-4 accent-[#111317]"
                                        />
                                        Scheduled sync
                                    </label>
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={connection.bidirectional}
                                            onChange={(event) => updateConnection(connection, { bidirectional: event.target.checked })}
                                            className="h-4 w-4 accent-[#111317]"
                                        />
                                        Bidirectional
                                    </label>
                                </div>

                                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line/40 pt-3 text-[11px] text-muted">
                                    <span className="font-semibold">Conflict policy</span>
                                    <select
                                        value={connection.conflict_policy}
                                        onChange={(event) => updateConnection(connection, { conflict_policy: event.target.value })}
                                        className="rounded-full border border-line bg-panel px-3 py-1 text-[11px] text-ink focus:outline-none"
                                    >
                                        <option value="manual">Manual review</option>
                                        <option value="sheet_wins">Spreadsheet wins</option>
                                        <option value="app_wins">Work OS wins</option>
                                    </select>
                                    <span className="text-muted-dim">Updated {formatDate(connection.created_at)}</span>
                                </div>

                                {connection.last_sync_error && (
                                    <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                                        {connection.last_sync_error}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </Card>

            <Modal
                isOpen={Boolean(conflictConnection)}
                onClose={() => setConflictConnection(null)}
                title={`Sync conflicts · ${conflictConnection?.sheet_name || ''}`}
            >
                <div className="flex max-h-[70vh] flex-col gap-3 overflow-y-auto pr-1">
                    {loadingConflicts ? (
                        <div className="flex justify-center py-8"><Spinner label="Loading conflicts" className="h-5 w-5 text-accent-text" /></div>
                    ) : conflicts.length === 0 ? (
                        <p className="py-6 text-center text-xs text-muted">No conflicts recorded.</p>
                    ) : (
                        conflicts.map((conflict) => (
                            <div key={conflict.id} className="rounded-2xl border border-line bg-surface-subtle/60 p-4 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <span className="font-mono font-bold text-accent-text">{conflict.bug_reference || conflict.row_key}</span>
                                        <Badge tone={conflict.status === 'resolved' ? 'success' : 'warning'}>{conflict.status}</Badge>
                                    </div>
                                    <span className="text-[11px] text-muted">{formatDate(conflict.created_at)}</span>
                                </div>
                                {conflict.status === 'open' ? (
                                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                        <div className="rounded-xl border border-line bg-panel p-3">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Work OS</p>
                                            <p className="mt-1 font-semibold text-ink-bright">{conflict.local_values?.title}</p>
                                            <p className="text-[11px] text-muted">{conflict.local_values?.priority} · {conflict.local_values?.status}</p>
                                        </div>
                                        <div className="rounded-xl border border-line bg-panel p-3">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Spreadsheet</p>
                                            <p className="mt-1 font-semibold text-ink-bright">{conflict.remote_values?.title}</p>
                                            <p className="text-[11px] text-muted">{conflict.remote_values?.priority} · {conflict.remote_values?.status}</p>
                                        </div>
                                        <div className="flex justify-end gap-2 sm:col-span-2">
                                            <Button size="sm" variant="secondary" onClick={() => resolveConflict(conflict, 'local')}>Keep Work OS</Button>
                                            <Button size="sm" onClick={() => resolveConflict(conflict, 'remote')}>Take spreadsheet</Button>
                                        </div>
                                    </div>
                                ) : (
                                    <p className="mt-2 text-[11px] text-muted">Resolved using {conflict.resolution} values.</p>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </Modal>
        </div>
    );
}
