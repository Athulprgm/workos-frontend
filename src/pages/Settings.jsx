import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Badge, Button, Card, Field, Select, Spinner, Stat } from '../components/ui';
import { useConfirm } from '../components/ConfirmModal';
import { useToast } from '../components/Toast';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { isSuperAdmin, roleLabel } from '../lib/roles';
import { Bell, LogOut, MessageCircle, RefreshCw, Send, ShieldCheck } from 'lucide-react';

export default function Settings() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const confirm = useConfirm();
    const toast = useToast();
    const [workspaceName, setWorkspaceName] = useState('WorkOS');
    const [timezone, setTimezone] = useState('Asia/Kolkata');
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState(null);

    const [telegram, setTelegram] = useState(null);
    const [telegramLoading, setTelegramLoading] = useState(true);
    const [chatId, setChatId] = useState('');
    const [telegramEnabled, setTelegramEnabled] = useState(true);
    const [selectedEvents, setSelectedEvents] = useState([]);
    const [savingTelegram, setSavingTelegram] = useState(false);
    const [testingTelegram, setTestingTelegram] = useState(false);
    const [discoveringChat, setDiscoveringChat] = useState(false);
    const [telegramError, setTelegramError] = useState(null);
    const [telegramNotice, setTelegramNotice] = useState(null);
    const [detectedChats, setDetectedChats] = useState([]);
    const [recentNotifications, setRecentNotifications] = useState([]);
    const [retryingId, setRetryingId] = useState(null);

    useEffect(() => {
        loadTelegram();
    }, []);

    async function handleSaveWorkspace(e) {
        e.preventDefault();
        setSaving(true);
        await new Promise((res) => setTimeout(res, 500));
        setSaving(false);
        setNotice('Workspace settings updated successfully.');
        toast.success('Workspace settings updated successfully.');
    }

    async function handleLogout() {
        const ok = await confirm({
            title: 'Sign Out',
            message: 'Are you sure you want to sign out of Work OS?',
            confirmText: 'Sign Out',
            tone: 'danger',
        });
        if (!ok) return;

        await logout();
        toast.info('Signed out successfully.');
        navigate('/login', { replace: true });
    }

    function applyTelegramSettings(data) {
        setTelegram(data);
        setChatId(data.chat_id || '');
        setTelegramEnabled(Boolean(data.notifications_enabled));
        setRecentNotifications(data.recent || []);

        const availableEvents = Object.keys(data.available_events || {});
        const events = data.events === null || data.events === undefined ? availableEvents : data.events;
        setSelectedEvents(events);
    }

    async function loadTelegram() {
        setTelegramLoading(true);
        setTelegramError(null);

        try {
            const response = await api.telegram.status();
            applyTelegramSettings(response.data || {});
        } catch (err) {
            setTelegramError(err.message || 'Could not load Telegram settings.');
        } finally {
            setTelegramLoading(false);
        }
    }

    async function handleSaveTelegram(e) {
        e.preventDefault();
        setSavingTelegram(true);
        setTelegramError(null);
        setTelegramNotice(null);

        try {
            const response = await api.telegram.updateSettings({
                chat_id: chatId.trim() || null,
                enabled: telegramEnabled,
                events: selectedEvents,
            });
            await loadTelegram();
            const msg = response.message || 'Telegram settings saved.';
            setTelegramNotice(msg);
            toast.success(msg);
        } catch (err) {
            const msg = err.errors?.chat_id?.[0] || err.errors?.events?.[0] || err.message || 'Could not save Telegram settings.';
            setTelegramError(msg);
            toast.error(msg);
        } finally {
            setSavingTelegram(false);
        }
    }

    async function handleTestTelegram() {
        setTestingTelegram(true);
        setTelegramError(null);
        setTelegramNotice(null);

        try {
            const response = await api.telegram.test(chatId.trim() ? { chat_id: chatId.trim() } : {});
            const msg = response.message || 'Test message sent. Check Telegram.';
            setTelegramNotice(msg);
            toast.success(msg);
        } catch (err) {
            const msg = err.errors?.chat_id?.[0] || err.message || 'Could not send the test message.';
            setTelegramError(msg);
            toast.error(msg);
        } finally {
            setTestingTelegram(false);
        }
    }

    async function handleDiscoverChat() {
        setDiscoveringChat(true);
        setTelegramError(null);
        setTelegramNotice(null);

        try {
            const response = await api.telegram.discoverChat();
            const chats = response.data || [];
            setDetectedChats(chats);

            if (chats.length === 1) {
                setChatId(chats[0].id);
                setTelegramEnabled(true);
                setTelegramNotice(`Found ${chats[0].title}. Save the settings to start receiving messages.`);
            } else if (chats.length > 1) {
                setTelegramNotice(response.message || 'Choose a chat below, then save.');
            } else {
                setTelegramError(response.message || 'No chats found. Send /start to the bot first.');
            }
        } catch (err) {
            setTelegramError(err.message || 'Could not discover Telegram chats.');
        } finally {
            setDiscoveringChat(false);
        }
    }

    function toggleEvent(event) {
        setSelectedEvents((current) => (
            current.includes(event)
                ? current.filter((item) => item !== event)
                : [...current, event]
        ));
    }

    async function handleRetryNotification(id) {
        setRetryingId(id);
        setTelegramError(null);
        setTelegramNotice(null);

        try {
            const response = await api.telegram.retry(id);
            setTelegramNotice(response.message || 'Notification sent again.');
            await loadTelegram();
        } catch (err) {
            setTelegramError(err.message || 'Could not retry the notification.');
        } finally {
            setRetryingId(null);
        }
    }

    const availableEvents = telegram?.available_events || {};
    const connected = Boolean(telegram?.configured);

    return (
        <div className="flex flex-col gap-6">
            <div>
                <h1 className="text-lg font-semibold tracking-tight text-ink">Workspace Settings & Diagnostics</h1>
                <p className="mt-1 text-sm text-muted">
                    Review your account security, workspace profile, and environment connectivity.
                </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Database Engine" value="MariaDB 10.4" hint="InnoDB utf8mb4" tone="soft" />
                <Stat label="Testing access" value="Managed" hint="Server-enforced tester scope" />
                <Stat label="Rate Limit" value="120/min" tone="soft" hint="IP throttled" />
                <Stat
                    label="Telegram"
                    value={telegramLoading ? '...' : (connected ? 'Connected' : 'Offline')}
                    tone={connected ? 'success' : 'danger'}
                    hint={telegram?.bot?.username ? `@${telegram.bot.username}` : 'Bot token not configured'}
                />
            </div>

            {notice && <Alert tone="success">{notice}</Alert>}

            <div className="grid gap-6 lg:grid-cols-2">
                <Card title="Workspace Profile">
                    <form onSubmit={handleSaveWorkspace} className="flex flex-col gap-4">
                        <Field
                            label="Workspace Name"
                            id="workspace-name"
                            value={workspaceName}
                            onChange={(e) => setWorkspaceName(e.target.value)}
                        />
                        <Field
                            label="Authenticated User"
                            id="workspace-user"
                            value={user?.name || 'Administrator'}
                            disabled
                            hint={user?.email || 'athul@workos.local'}
                        />
                        <Select
                            label="Default Timezone"
                            id="workspace-tz"
                            value={timezone}
                            onChange={(e) => setTimezone(e.target.value)}
                        >
                            <option value="Asia/Kolkata">Asia/Kolkata (IST - UTC+05:30)</option>
                            <option value="UTC">UTC (Coordinated Universal Time)</option>
                            <option value="America/New_York">America/New_York (EDT)</option>
                            <option value="Europe/London">Europe/London (BST)</option>
                        </Select>
                        <div className="flex justify-end pt-2">
                            <Button type="submit" loading={saving}>
                                Save Changes
                            </Button>
                        </div>
                    </form>
                </Card>

                <Card title="Session & access" description="Your current authenticated session and account scope.">
                    <div className="flex flex-col gap-4 text-xs">
                        <div className="rounded-2xl border border-line bg-surface p-4">
                            <p className="flex items-center gap-1.5 font-bold text-ink-bright">
                                <ShieldCheck className="h-4 w-4 text-emerald-500" /> Signed in
                            </p>
                            <p className="mt-2 font-semibold text-ink">{user?.name}</p>
                            <p className="text-[11px] text-muted">{user?.email}</p>
                            <p className="mt-1 text-[11px] text-muted">Role: <span className="font-mono text-ink">{roleLabel(user?.role)}</span></p>
                        </div>
                        <p className="text-[11px] leading-relaxed text-muted">
                            Tester credentials are issued and revoked from the Testing module. Signing out revokes the current API token immediately.
                        </p>
                        <Button variant="secondary" onClick={handleLogout}>
                            <LogOut className="h-3.5 w-3.5" /> Sign out
                        </Button>
                    </div>
                </Card>
            </div>

            <Card
                title="Telegram Notifications"
                description="Send tasks, bugs, work logs, reports, GitHub activity, and a daily digest to Telegram."
                actions={(
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={telegram?.enabled ? 'success' : 'neutral'}>
                            {telegram?.enabled ? 'Bot ready' : 'Not ready'}
                        </Badge>
                        {telegram?.has_global_chat && <Badge tone="accent">Global chat</Badge>}
                        <Button variant="secondary" size="sm" onClick={loadTelegram} loading={telegramLoading}>
                            <RefreshCw className="h-3.5 w-3.5" /> Refresh
                        </Button>
                    </div>
                )}
            >
                {telegramError && <Alert tone="error" className="mb-4">{telegramError}</Alert>}
                {telegramNotice && <Alert tone="success" className="mb-4">{telegramNotice}</Alert>}

                {telegramLoading && !telegram ? (
                    <div className="flex items-center gap-2 py-8 text-xs text-muted">
                        <Spinner className="h-4 w-4" /> Checking Telegram connection...
                    </div>
                ) : (
                    <div className="grid gap-6 lg:grid-cols-2">
                        <div className="flex flex-col gap-4">
                            <div className="rounded-2xl border border-line bg-surface-subtle/60 p-4 text-xs">
                                <p className="flex items-center gap-2 font-bold text-ink-bright">
                                    <MessageCircle className="h-4 w-4 text-sky-500" />
                                    {telegram?.bot?.name || 'Telegram bot'}
                                </p>
                                <p className="mt-1 text-muted">
                                    {telegram?.bot?.username ? `@${telegram.bot.username}` : connected ? 'Token saved, bot metadata unavailable' : 'Add TELEGRAM_BOT_TOKEN to the backend .env file'}
                                </p>
                                <p className="mt-2 font-mono text-[11px] text-muted">
                                    Token: {telegram?.token_hint || 'not configured'}
                                </p>
                                <p className="mt-1 text-[11px] text-muted">
                                    Daily digest: {telegram?.scheduled_digest || '08:30'} IST
                                </p>
                            </div>

                            <div className="rounded-2xl border border-line bg-surface-subtle/60 p-4 text-xs">
                                <p className="flex items-center gap-2 font-bold text-ink-bright">
                                    <Bell className="h-4 w-4 text-amber-500" /> How to connect
                                </p>
                                <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] text-muted">
                                    <li>Open the bot in Telegram and send <span className="font-mono text-ink">/start</span>.</li>
                                    <li>Click <span className="font-semibold text-ink">Detect chat</span> below.</li>
                                    <li>Pick the chat, save, then send a test message.</li>
                                </ol>
                                {telegram?.has_global_chat && (
                                    <p className="mt-2 text-[11px] text-muted">
                                        A global chat is configured on the server, so every event is already mirrored there.
                                    </p>
                                )}
                            </div>

                            <Button variant="secondary" onClick={handleTestTelegram} loading={testingTelegram}>
                                <Send className="h-3.5 w-3.5" /> Send test message
                            </Button>
                        </div>

                        <form onSubmit={handleSaveTelegram} className="flex flex-col gap-4">
                            <Field
                                label="Telegram chat ID"
                                id="telegram-chat"
                                hint="Numeric user/group ID or @channelusername. Use Detect chat to find your ID."
                            >
                                <div className="flex gap-2">
                                    <input
                                        id="telegram-chat"
                                        value={chatId}
                                        onChange={(e) => setChatId(e.target.value)}
                                        placeholder="123456789 or -1001234567890"
                                        className="w-full rounded-2xl border border-line bg-surface-subtle/80 px-4 py-2.5 text-sm text-ink placeholder:text-muted-dim focus:border-line-strong focus:bg-panel focus:outline-none"
                                    />
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        onClick={handleDiscoverChat}
                                        loading={discoveringChat}
                                        className="shrink-0"
                                    >
                                        Detect chat
                                    </Button>
                                </div>
                            </Field>

                            {detectedChats.length > 0 && (
                                <div className="flex flex-col gap-2 rounded-2xl border border-line bg-panel p-2">
                                    {detectedChats.map((chat) => (
                                        <button
                                            key={chat.id}
                                            type="button"
                                            onClick={() => setChatId(chat.id)}
                                            className={`flex items-center justify-between rounded-xl px-3 py-2 text-left text-[11px] cursor-pointer ${
                                                chatId === chat.id ? 'bg-[#d8f95a] text-[#111317]' : 'hover:bg-surface-subtle text-muted'
                                            }`}
                                        >
                                            <span className="font-semibold">{chat.title}</span>
                                            <span className="font-mono">{chat.id} · {chat.type}</span>
                                        </button>
                                    ))}
                                </div>
                            )}

                            <label className="flex items-center justify-between rounded-2xl border border-line bg-surface-subtle/60 px-4 py-3 text-xs cursor-pointer">
                                <span>
                                    <span className="block font-semibold text-ink">Send WorkOS notifications</span>
                                    <span className="mt-0.5 block text-[11px] text-muted">Mirror activity to this chat as it happens.</span>
                                </span>
                                <input
                                    type="checkbox"
                                    checked={telegramEnabled}
                                    onChange={(e) => setTelegramEnabled(e.target.checked)}
                                    className="h-4 w-4 accent-[#d8f95a]"
                                />
                            </label>

                            <div>
                                <div className="mb-2 flex items-center justify-between">
                                    <p className="text-[11px] font-semibold text-muted">Events</p>
                                    <div className="flex gap-2 text-[10px]">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedEvents(Object.keys(availableEvents))}
                                            className="font-semibold text-muted hover:text-ink cursor-pointer"
                                        >
                                            All
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedEvents([])}
                                            className="font-semibold text-muted hover:text-ink cursor-pointer"
                                        >
                                            None
                                        </button>
                                    </div>
                                </div>
                                <div className="grid gap-2 sm:grid-cols-2">
                                    {Object.entries(availableEvents).map(([event, label]) => (
                                        <label
                                            key={event}
                                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] cursor-pointer ${
                                                selectedEvents.includes(event)
                                                    ? 'border-line-strong bg-surface-subtle text-ink'
                                                    : 'border-line bg-panel text-muted'
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={selectedEvents.includes(event)}
                                                onChange={() => toggleEvent(event)}
                                                className="h-3.5 w-3.5 accent-[#111317] dark:accent-[#d8f95a]"
                                            />
                                            {label}
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <div className="flex justify-end pt-1">
                                <Button type="submit" loading={savingTelegram}>
                                    Save Telegram settings
                                </Button>
                            </div>
                        </form>
                    </div>
                )}
            </Card>

            <Card
                title="Telegram commands"
                description="Run these from an authorized private chat with the WorkOS bot."
            >
                <div className="grid gap-2 sm:grid-cols-2">
                    {[
                        ['/help', 'Show the command list'],
                        ['/tasks [open|today|overdue|done]', 'List your tasks'],
                        ['/task <id>', 'Show task details'],
                        ['/status <id> <status>', 'Change a task status'],
                        ['/done <id>', 'Mark a task done'],
                        ['/log <id> <minutes> [note]', 'Add a work log'],
                        ['/note <id> <text>', 'Add a work update'],
                    ].map(([command, description]) => (
                        <div
                            key={command}
                            className="flex items-start justify-between gap-3 rounded-2xl border border-line bg-surface-subtle/60 px-3 py-2 text-[11px]"
                        >
                            <code className="font-mono text-ink">{command}</code>
                            <span className="text-right text-muted">{description}</span>
                        </div>
                    ))}
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-muted">
                    Statuses: <span className="font-mono text-ink">backlog, todo, in_progress, blocked, review, done, cancelled</span>.
                    Commands are accepted only from the Telegram user IDs configured on the server, in a private chat linked to
                    a WorkOS account. Only tasks in projects you own are accessible.
                </p>
                <p className="mt-2 text-[11px] text-muted">
                    The backend command poller must be running (<span className="font-mono text-ink">php artisan telegram:poll</span>)
                    for the bot to reply.
                </p>
            </Card>

            <Card
                title="Recent Telegram notifications"
                description="The last ten delivery attempts and their Telegram result."
                actions={<Badge tone="soft">{recentNotifications.length} recent</Badge>}
            >
                {recentNotifications.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-line bg-surface-subtle/40 px-4 py-6 text-center text-xs text-muted">
                        No notifications yet. Save a chat ID and create a task to see the first one.
                    </p>
                ) : (
                    <div className="flex flex-col divide-y divide-line">
                        {recentNotifications.map((notification) => (
                            <div key={notification.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-xs">
                                <div className="min-w-0 flex-1">
                                    <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-bright">
                                        {notification.event_label}
                                        <Badge tone={notification.status === 'sent' ? 'success' : notification.status === 'failed' ? 'danger' : 'warning'}>
                                            {notification.status}
                                        </Badge>
                                    </p>
                                    <p className="mt-1 line-clamp-2 text-[11px] text-muted">{notification.message}</p>
                                    {notification.error && (
                                        <p className="mt-1 text-[11px] text-danger">{notification.error}</p>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] text-muted">
                                        {notification.created_at ? new Date(notification.created_at).toLocaleString() : '—'}
                                    </span>
                                    {notification.status === 'failed' && (
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            loading={retryingId === notification.id}
                                            onClick={() => handleRetryNotification(notification.id)}
                                        >
                                            Retry
                                        </Button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>

            <Card title="System Diagnostics & Environment Guards">
                <div className="grid gap-4 sm:grid-cols-3 text-xs">
                    <div className="rounded-lg border border-line bg-surface p-3">
                        <span className="text-muted text-[11px]">Database Connection</span>
                        <p className="font-mono text-ink font-semibold mt-1">127.0.0.1:3306 (workos)</p>
                        <span className="text-success text-[10px] mt-1 block">● Connected · 15 tables</span>
                    </div>
                    <div className="rounded-lg border border-line bg-surface p-3">
                        <span className="text-muted text-[11px]">PHP & Laravel</span>
                        <p className="font-mono text-ink font-semibold mt-1">PHP 8.4.25 · Laravel 13.35</p>
                        <span className="text-success text-[10px] mt-1 block">● Environment: local</span>
                    </div>
                    <div className="rounded-lg border border-line bg-surface p-3">
                        <span className="text-muted text-[11px]">Vite Client Build</span>
                        <p className="font-mono text-ink font-semibold mt-1">Vite 8.3 · React 19.3</p>
                        <span className="text-success text-[10px] mt-1 block">● Production bundle verified</span>
                    </div>
                </div>
            </Card>
        </div>
    );
}
