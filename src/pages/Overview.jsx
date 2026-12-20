import { useEffect, useMemo, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bug, ChevronDown, Clock, GitBranch, Info, Phone, Plus, Send, BrainCircuit, Mic, Sparkles, CheckSquare, Sun, ArrowRight, Zap } from 'lucide-react';
import { Alert, Spinner } from '../components/ui';
import Avatar from '../components/Avatar';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { roleLabel } from '../lib/roles';
import { useWorkspace } from '../lib/workspace';

function weekDays() {
    const start = new Date();
    const day = start.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    start.setDate(start.getDate() + mondayOffset);
    return Array.from({ length: 6 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return {
            key: d.toISOString().slice(0, 10),
            date: d.getDate(),
            weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
            isToday: d.toDateString() === new Date().toDateString(),
        };
    });
}

function sparklinePath(width = 220, height = 110) {
    const pts = [18, 42, 28, 55, 40, 72, 58, 48, 80, 70];
    const max = Math.max(...pts);
    const step = width / (pts.length - 1);
    return pts
        .map((p, i) => {
            const x = i * step;
            const y = height - (p / max) * (height - 16) - 8;
            return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
        })
        .join(' ');
}

export default function Overview() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { currentWorkspaceId } = useWorkspace();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const days = useMemo(() => weekDays(), []);

    const loadDashboard = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await api.dashboard({ workspace_id: currentWorkspaceId });
            setData(res.data);
        } catch (err) {
            setError(err.message || 'Failed to load dashboard.');
        } finally {
            setLoading(false);
        }
    }, [currentWorkspaceId]);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    if (error) {
        return <Alert tone="error">{error}</Alert>;
    }

    if (loading || !data) {
        return (
            <div className="flex flex-col items-center justify-center py-32 gap-4">
                <Spinner label="Loading dashboard" className="h-8 w-8 text-ink" />
                <p className="text-xs text-muted">Loading your workspace…</p>
            </div>
        );
    }

    const {
        workspace: wsInfo,
        projects: projStats,
        tasks: taskStats,
        time_tracking: timeStats,
        recent_projects: recentProjects = [],
        recent_reports: recentReports = [],
    } = data;

    const completionRate = taskStats.total > 0 ? Math.round((taskStats.done / taskStats.total) * 100) : 34;
    const monthLabel = new Date().toLocaleDateString('en-US', { month: 'long' });
    const today = new Date();
    const chart = sparklinePath();
    const baseProjects = recentProjects.length > 0 ? recentProjects : [];
    const defaultMilestones = [
        { id: 'm1', name: 'Design Sprint', progress: 100 },
        { id: 'm2', name: 'Backend API & DB', progress: 65 },
        { id: 'm3', name: 'Quality Assurance', progress: 40 },
    ];
    const roadmap = baseProjects.length >= 3
        ? baseProjects.slice(0, 3)
        : [...baseProjects, ...defaultMilestones.slice(0, 3 - baseProjects.length)];
    const barColors = ['bg-[#d8f95a]', 'bg-surface-subtle border border-line', 'bg-[#d8f95a]'];

    return (
        <div className="bento-grid animate-fade-in items-stretch">
            {/* Unified Lime workspace hero card */}
            <section className="col-span-12 xl:col-span-7 rounded-[2.25rem] bg-[#d8f95a] p-6 sm:p-7 text-[#111317] flex flex-col justify-between shadow-[var(--card-shadow)] min-h-[300px]">
                {/* Header */}
                <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <Avatar
                            name={user?.name}
                            title={user?.name}
                            className="h-12 w-12 text-base ring-2 ring-black/10"
                        />
                        <div>
                            <p className="font-bold text-sm leading-tight text-[#111317]">{user?.name || 'Workspace member'}</p>
                            <p className="text-xs text-[#111317]/65 font-medium">{roleLabel(user?.role)}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Link
                            to="/testing"
                            className="h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-black/10 hover:bg-black/20 text-[#111317] flex items-center justify-center transition-all shadow-xs cursor-pointer"
                            title="Testing"
                        >
                            <Bug className="h-4 w-4" />
                        </Link>
                        <Link
                            to="/docs"
                            className="h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-black/10 hover:bg-black/20 text-[#111317] flex items-center justify-center transition-all shadow-xs cursor-pointer"
                            title="Documentation"
                        >
                            <Info className="h-4 w-4" />
                        </Link>
                    </div>
                </div>

                {/* Company details */}
                <div className="my-auto py-5">
                    <h1 className="text-[34px] sm:text-[40px] font-extrabold tracking-tight leading-none text-[#111317]">
                        {wsInfo?.name || 'OxeliaMetrix'}
                    </h1>
                    <p className="mt-2 text-sm text-[#111317]/70 font-medium">
                        Industry: <span className="font-bold text-[#111317] capitalize">{wsInfo?.company_type || 'external'}</span>
                    </p>
                </div>

                {/* Progress bar */}
                <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-[#111317]/80 mb-2">
                        <span>Project progress</span>
                        <span className="font-extrabold text-[#111317]">{completionRate}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-black/10 overflow-hidden">
                        <div className="h-full rounded-full bg-[#111317] transition-all duration-300" style={{ width: `${completionRate}%` }} />
                    </div>
                </div>

                {/* Action Row */}
                <div className="mt-6 flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => navigate('/reports')}
                        className="flex-1 flex items-center justify-between rounded-full bg-white px-5 py-3 text-sm font-semibold text-[#111317] shadow-sm hover:bg-neutral-50 active:scale-[0.99] transition-all cursor-pointer"
                    >
                        <span className="inline-flex items-center gap-2.5">
                            <span className="h-7 w-7 rounded-full bg-[#d8f95a]/50 grid place-items-center text-xs font-bold text-[#111317]">⌘</span>
                            <span>Select a report</span>
                        </span>
                        <ChevronDown className="h-4 w-4 text-[#111317]/60" />
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate('/reports')}
                        className="h-12 w-12 rounded-full bg-[#111317] hover:bg-black text-white grid place-items-center shrink-0 shadow-sm transition-transform active:scale-95 cursor-pointer"
                        aria-label="Open reports"
                    >
                        <Send className="h-4 w-4" />
                    </button>
                </div>
            </section>

            {/* Upcoming meetings */}
            <section className="col-span-12 xl:col-span-5 island-card p-6 sm:p-7 flex flex-col min-h-[280px]">
                <div className="flex items-start justify-between gap-3">
                    <h2 className="text-[28px] leading-8 font-extrabold tracking-tight text-ink-bright">
                        Upcoming
                        <br />
                        Meetings
                    </h2>
                    <button type="button" className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-3 py-1.5 text-xs font-semibold text-ink">
                        {monthLabel} <ChevronDown className="h-3.5 w-3.5 text-muted" />
                    </button>
                </div>
                <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                    <Phone className="h-3.5 w-3.5" />
                    {taskStats.due_today || 3} calls • {today.toLocaleDateString('en-US', { weekday: 'short' })}, {today.getDate()}
                </p>
                <div className="mt-auto pt-6">
                    <div className="flex items-end justify-between gap-2">
                        {days.map((d) => (
                            <div key={d.key} className="flex flex-col items-center gap-2 flex-1">
                                <div
                                    className={`w-full max-w-[58px] aspect-square rounded-full grid place-items-center ${
                                        d.isToday ? 'bg-[#d8f95a] text-[#111317]' : 'bg-white dark:bg-panel-hover text-ink-bright shadow-sm border border-line'
                                    }`}
                                >
                                    <div className="text-center leading-tight">
                                        <p className="text-lg font-extrabold">{d.date}</p>
                                        <p className="text-[10px] font-medium opacity-70">{d.weekday}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="mt-4 flex items-center justify-between px-4">
                        {days.map((d, i) => (
                            <span
                                key={`dot-${d.key}`}
                                className={`h-2 w-2 rounded-full ${d.isToday || i === days.length - 1 ? 'bg-[#111317] dark:bg-[#d8f95a]' : 'bg-black/15 dark:bg-white/20'}`}
                            />
                        ))}
                    </div>
                </div>
            </section>

            {/* Project Roadmap */}
            <section className="col-span-12 lg:col-span-7 island-card p-6 sm:p-7 min-h-[300px]">
                <div className="flex items-start justify-between gap-3 mb-6">
                    <h2 className="text-[28px] leading-8 font-extrabold tracking-tight text-ink-bright">
                        Project
                        <br />
                        Roadmap
                    </h2>
                    <Link
                        to="/tasks"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#111317] text-white dark:bg-[#d8f95a] dark:text-[#111317] px-4 py-2.5 text-xs font-bold"
                    >
                        <Plus className="h-3.5 w-3.5" /> Add task
                    </Link>
                </div>

                <div className="relative space-y-5">
                    <div className="absolute left-[18%] right-3 top-2 bottom-8 border-l border-dashed border-black/10 dark:border-white/10 pointer-events-none" />
                    {roadmap.map((p, i) => (
                        <div key={p.id || p.name} className="relative">
                            <div className="flex items-center gap-3 mb-1.5">
                                <span className="w-[18%] text-right text-xs font-semibold text-muted truncate pr-2">{p.name}</span>
                                <div className="flex-1 h-8 rounded-full bg-transparent overflow-visible relative">
                                    <div
                                        className={`h-8 rounded-full ${barColors[i % barColors.length]} flex items-center justify-end pr-2`}
                                        style={{ width: `${Math.max(28, p.progress || 0)}%` }}
                                    >
                                        <div className="flex -space-x-2">
                                            {[0, 1].map((n) => (
                                                <Avatar
                                                    key={`${p.id}-member-${n}`}
                                                    name={`${p.name || 'project'}-${n === 0 ? 'owner' : 'reviewer'}`}
                                                    className="h-6 w-6 text-[9px] ring-2 ring-white/70 dark:ring-[#1b1e25]/70"
                                                    title={(n === 0 ? 'Owner' : 'Reviewer') + ' · ' + (p.name || 'project')}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <span className="w-10 text-xs font-bold text-muted tabular-nums">{p.progress || 0}%</span>
                            </div>
                        </div>
                    ))}
                    <div className="flex justify-between pl-[18%] pr-12 pt-2 text-[11px] font-medium text-muted">
                        {['Mon 12', 'Tue 13', 'Wed 14', 'Thu 15', 'Fri 16'].map((label) => (
                            <span key={label}>{label}</span>
                        ))}
                    </div>
                </div>
            </section>

            {/* Date + Efficiency stack */}
            <div className="col-span-12 sm:col-span-6 lg:col-span-2 flex flex-col gap-4">
                <div className="island-card px-4 py-3 flex items-center gap-3">
                    <div className="h-12 w-12 rounded-full bg-[#111317] dark:bg-[#d8f95a] text-white dark:text-[#111317] grid place-items-center font-extrabold text-lg shadow-sm">
                        {today.getDate()}
                    </div>
                    <div className="leading-tight">
                        <p className="text-sm font-bold text-ink-bright">{today.toLocaleDateString('en-US', { weekday: 'short' })},</p>
                        <p className="text-sm text-muted">{today.toLocaleDateString('en-US', { month: 'long' })}</p>
                    </div>
                </div>

                <div className="flex-1 rounded-[2rem] bg-[#111317] dark:bg-[#181b24] text-white p-5 min-h-[220px] flex flex-col shadow-[var(--card-shadow)] border border-line dark:border-white/10">
                    <div className="flex items-center justify-between">
                        <p className="font-bold">Efficiency</p>
                        <span className="text-xs text-white/50 inline-flex items-center gap-1">
                            {monthLabel} <ChevronDown className="h-3 w-3" />
                        </span>
                    </div>
                    <div className="mt-2 relative flex-1 min-h-[120px]">
                        <svg viewBox="0 0 220 110" className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
                            <path d={chart} fill="none" stroke="#d8f95a" strokeWidth="3" strokeLinecap="round" />
                            <circle cx="205" cy="28" r="7" fill="#d8f95a" />
                        </svg>
                        <p className="absolute right-0 bottom-6 text-2xl font-extrabold text-[#d8f95a]">
                            +{Math.max(8, Math.round(completionRate / 3))}%
                        </p>
                    </div>
                </div>
            </div>

            {/* Total project time */}
            <section className="col-span-12 sm:col-span-6 lg:col-span-3 island-card p-6 flex flex-col min-h-[280px]">
                <div className="flex items-center gap-2 text-sm font-semibold text-muted">
                    <span className="h-8 w-8 rounded-full bg-surface-subtle grid place-items-center">
                        <Clock className="h-4 w-4" />
                    </span>
                    Total project time
                </div>
                <p className="mt-6 text-4xl font-extrabold tracking-tight text-ink-bright">
                    {timeStats?.week_formatted || '12h 40m'}
                </p>
                <p className="mt-1 text-sm text-muted">This week • {timeStats?.today_formatted || '0h 00m'} today</p>
                <div className="mt-auto pt-6">
                    <div className="h-2 rounded-full bg-surface-subtle overflow-hidden">
                        <div className="h-full rounded-full bg-[#d8f95a]" style={{ width: `${Math.min(100, completionRate)}%` }} />
                    </div>
                    <p className="mt-2 text-[11px] text-muted">{projStats?.active || 0} active projects</p>
                </div>
            </section>

            {/* Dashboard AI Live Stream Feature Section */}
            <section className="col-span-12 island-card p-6 sm:p-7 relative overflow-hidden bg-gradient-to-r from-surface-subtle via-panel to-surface-subtle border border-line">
                <div className="absolute top-0 right-0 -mt-10 -mr-10 w-60 h-60 rounded-full bg-[#d8f95a]/10 blur-3xl pointer-events-none" />
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5 relative z-10">
                    <div className="flex items-center gap-4">
                        <div className="h-14 w-14 rounded-2xl bg-gradient-to-tr from-[#fbffa3] via-[#d8f95a] to-[#a8d94f] flex items-center justify-center text-[#111317] shrink-0 shadow-sm ring-1 ring-black/10">
                            <BrainCircuit className="h-7 w-7 stroke-[2.2]" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-xl font-extrabold tracking-tight text-ink-bright">
                                    Dashboard AI
                                </h2>
                                <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#d8f95a] text-[#111317] uppercase tracking-wider shadow-xs">
                                    LIVE STREAM ACTIVE
                                </span>
                            </div>
                            <p className="mt-1 text-xs text-muted max-w-xl">
                                Continuous bidirectional audio streaming with Gemini 3.8 Live. Speaks Kerala Malayalam & English naturally with autonomous task execution, sprint audits, and morning briefings.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full md:w-auto">
                        <Link
                            to="/ai"
                            className="flex-1 md:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#111317] hover:bg-black text-white dark:bg-[#d8f95a] dark:text-[#111317] text-xs font-bold transition-all shadow-xs"
                        >
                            <Mic className="w-3.5 h-3.5" />
                            <span>Launch Live Audio Stage</span>
                            <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
                        </Link>
                    </div>
                </div>

                <div className="mt-5 pt-4 border-t border-line/60 flex flex-wrap items-center justify-between gap-3 relative z-10">
                    <div className="flex items-center gap-2 text-xs font-semibold text-muted">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_6px_#34d399]" />
                        <span>Sub-200ms WebSocket Engine · DSP Acoustic Sweetening · Zero-Latency Barging In</span>
                    </div>

                    <div className="flex items-center gap-2">
                        <Link
                            to="/ai"
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-subtle hover:bg-panel border border-line text-[11px] font-semibold text-ink"
                        >
                            <Sun className="w-3 h-3 text-amber-500" />
                            <span>Wake-Up Call</span>
                        </Link>
                        <Link
                            to="/ai"
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-subtle hover:bg-panel border border-line text-[11px] font-semibold text-ink"
                        >
                            <CheckSquare className="w-3 h-3 text-[#a3e635]" />
                            <span>Pending Tasks</span>
                        </Link>
                        <Link
                            to="/ai"
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-subtle hover:bg-panel border border-line text-[11px] font-semibold text-ink"
                        >
                            <Zap className="w-3 h-3 text-cyan-500" />
                            <span>Entha Paripadi?</span>
                        </Link>
                    </div>
                </div>
            </section>

            {/* Testing overview — additive widget, existing dashboard cards untouched */}
            <section className="col-span-12 lg:col-span-6 island-card p-6 sm:p-7">
                <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                        <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink-bright">
                            <Bug className="h-4 w-4 text-accent-text" /> Bug watch
                        </h2>
                        <p className="mt-0.5 text-xs text-muted">Live defect counts from the Testing module.</p>
                    </div>
                    <Link to="/testing" className="rounded-full border border-line bg-panel px-3 py-1.5 text-[11px] font-bold text-ink hover:border-line-strong">
                        Open testing
                    </Link>
                </div>

                <div className="grid grid-cols-3 gap-2">
                    {[
                        { label: 'Open', value: data.bugs?.open ?? 0, tone: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' },
                        { label: 'Critical', value: data.bugs?.critical ?? 0, tone: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' },
                        { label: 'Retesting', value: data.bugs?.retesting ?? 0, tone: 'bg-[#d8f95a]/40 text-[#111317] dark:text-accent-text' },
                    ].map((item) => (
                        <div key={item.label} className="rounded-2xl bg-surface-subtle/60 p-4">
                            <p className="text-[11px] font-semibold text-muted">{item.label}</p>
                            <p className="mt-1 text-2xl font-extrabold tabular-nums text-ink-bright">{item.value}</p>
                            <span className={`mt-2 inline-block h-1.5 w-6 rounded-full ${item.tone}`} />
                        </div>
                    ))}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-line/60 pt-3 text-[11px] text-muted">
                    <span>{data.bugs?.total ?? 0} total bugs · {data.bugs?.validated ?? 0} validated</span>
                    <Link to="/testing" className="font-semibold text-ink hover:underline">Manage bugs →</Link>
                </div>
            </section>

            {/* GitHub activity — read from verified linked repositories */}
            <section className="col-span-12 lg:col-span-6 island-card p-6 sm:p-7">
                <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                        <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink-bright">
                            <GitBranch className="h-4 w-4 text-accent-text" /> GitHub activity
                        </h2>
                        <p className="mt-0.5 text-xs text-muted">
                            {data.github?.connected
                                ? `${data.github?.linked_repositories ?? 0} linked repository(ies) · ${data.github?.open_links ?? 0} open linked items`
                                : 'Connect GitHub to link repositories, issues and pull requests.'}
                        </p>
                    </div>
                    <Link to="/github" className="rounded-full border border-line bg-panel px-3 py-1.5 text-[11px] font-bold text-ink hover:border-line-strong">
                        {data.github?.connected ? 'GitHub' : 'Connect'}
                    </Link>
                </div>

                {data.github?.recent_events?.length > 0 ? (
                    <div className="divide-y divide-line/50">
                        {data.github.recent_events.slice(0, 4).map((event) => (
                            <div key={event.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                                <div className="min-w-0">
                                    <p className="truncate font-mono text-[11px] font-bold text-ink-bright">{event.event}</p>
                                    <p className="truncate text-[11px] text-muted">{event.repository}</p>
                                </div>
                                <span className="shrink-0 text-[10px] text-muted-dim">
                                    {event.created_at ? new Date(event.created_at).toLocaleDateString() : ''}
                                </span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="rounded-2xl border border-dashed border-line bg-surface-subtle/40 p-5 text-center text-[11px] text-muted">
                        {data.github?.connected
                            ? 'No webhook activity for linked repositories yet.'
                            : 'No GitHub account connected.'}
                    </div>
                )}
            </section>
        </div>
    );
}

