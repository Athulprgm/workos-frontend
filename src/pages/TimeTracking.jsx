import { useState, useEffect, useCallback } from 'react';
import {
    Clock,
    Play,
    Pause,
    Plus,
    Calendar,
    FolderKanban,
    Building2,
    TrendingUp,
    Timer,
    CheckCircle2,
} from 'lucide-react';
import {
    Alert,
    Badge,
    Button,
    Card,
    Field,
    ProgressBar,
    Select,
    Spinner,
    Stat,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableHeader,
    TableRow,
} from '../components/ui';
import { useToast } from '../components/Toast';
import { api } from '../lib/api';
import { useWorkspace } from '../lib/workspace';

export default function TimeTracking() {
    const { currentWorkspace, currentWorkspaceId } = useWorkspace();
    const toast = useToast();
    const [stats, setStats] = useState({ today_minutes: 0, week_minutes: 0, month_minutes: 0, today_formatted: '0h 00m', week_formatted: '0h 00m', month_formatted: '0h 00m' });
    const [logs, setLogs] = useState([]);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [notice, setNotice] = useState(null);
    const [error, setError] = useState(null);

    // Quick log widget state
    const [quickDesc, setQuickDesc] = useState('');
    const [quickProject, setQuickProject] = useState('');
    const [quickMinutes, setQuickMinutes] = useState(30);
    const [quickLogging, setQuickLogging] = useState(false);

    // Active timer simulation state
    const [timerRunning, setTimerRunning] = useState(false);
    const [timerSeconds, setTimerSeconds] = useState(0);

    useEffect(() => {
        let interval = null;
        if (timerRunning) {
            interval = setInterval(() => {
                setTimerSeconds((prev) => prev + 1);
            }, 1000);
        } else {
            clearInterval(interval);
        }
        return () => clearInterval(interval);
    }, [timerRunning]);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);

        try {
            const [statsRes, logsRes, projectsRes] = await Promise.all([
                api.workLogs.stats({ workspace_id: currentWorkspaceId }),
                api.workLogs.list({ workspace_id: currentWorkspaceId, per_page: 20 }),
                api.projects.list({ workspace_id: currentWorkspaceId }),
            ]);

            setStats(statsRes.data || { today_minutes: 0, week_minutes: 0, month_minutes: 0, today_formatted: '0h 00m', week_formatted: '0h 00m', month_formatted: '0h 00m' });
            setLogs(logsRes.data || []);
            setProjects(projectsRes.data || []);
        } catch (err) {
            setError(err.message || 'Failed to load telemetry.');
        } finally {
            setLoading(false);
        }
    }, [currentWorkspaceId]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleQuickLog = async (minutesToAdd) => {
        const mins = minutesToAdd || quickMinutes;
        if (!quickDesc.trim()) {
            setError('Please describe what you worked on.');
            return;
        }

        setQuickLogging(true);
        try {
            const selProj = projects.find((p) => String(p.id) === String(quickProject));
            const resolvedWs = (currentWorkspace?.id !== 'all' && currentWorkspace?.id)
                ? currentWorkspace.id
                : (selProj?.workspace_id || undefined);

            await api.workLogs.create({
                workspace_id: resolvedWs,
                project_id: quickProject ? Number(quickProject) : null,
                work_description: quickDesc.trim(),
                time_spent_minutes: Number(mins),
                date: new Date().toISOString().split('T')[0],
            });

            const msg = `Logged ${mins} minutes of work successfully.`;
            setNotice(msg);
            toast.success(msg);
            setQuickDesc('');
            await loadData();
        } catch (err) {
            setError(err.message || 'Failed to log time.');
            toast.error(err.message || 'Failed to log time.');
        } finally {
            setQuickLogging(false);
        }
    };

    const handleStopTimerAndSave = async () => {
        setTimerRunning(false);
        const mins = Math.max(1, Math.round(timerSeconds / 60));
        setQuickMinutes(mins);
        setTimerSeconds(0);
        const msg = `Timer stopped at ${mins} minutes. Now enter a description below to save.`;
        setNotice(msg);
        toast.info(msg);
    };

    const formatTimer = (totalSeconds) => {
        const h = Math.floor(totalSeconds / 3600);
        const m = Math.floor((totalSeconds % 3600) / 60);
        const s = totalSeconds % 60;
        return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    return (
        <div className="flex flex-col gap-6 animate-fade-in">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-line/60">
                <div>
                    <div className="flex items-center gap-2">
                        <Clock className="h-5 w-5 text-accent-text" />
                        <h1 className="text-xl font-bold tracking-tight text-ink-bright">Time Tracking</h1>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                        Live time recording, productivity breakdown, and effort telemetry for {currentWorkspace?.name || 'All Companies'}.
                    </p>
                </div>
            </div>

            {/* KPI Stats */}
            <div className="grid gap-4 sm:grid-cols-3">
                <Stat label="Today's Time Logged" value={stats.today_formatted} tone="accent" hint="Real work entries" />
                <Stat label="This Week's Effort" value={stats.week_formatted} hint="Monday through Sunday" />
                <Stat label="Monthly Total" value={stats.month_formatted} hint="Accumulated effort" />
            </div>

            {notice && <Alert tone="success">{notice}</Alert>}
            {error && <Alert tone="error">{error}</Alert>}

            {/* Live Stopwatch & Quick Logging Card */}
            <div className="grid gap-6 lg:grid-cols-3">
                <div className="lg:col-span-1 rounded-xl border border-line bg-panel p-5 flex flex-col justify-between shadow-xs">
                    <div>
                        <div className="flex items-center justify-between pb-3 border-b border-line/60">
                            <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                                <Timer className="h-4 w-4 text-accent-text" /> Focus Timer
                            </span>
                            {timerRunning && (
                                <span className="flex items-center gap-1 text-[10px] font-mono font-bold text-teal-400 bg-teal-400/10 px-2 py-0.5 rounded animate-pulse">
                                    RUNNING
                                </span>
                            )}
                        </div>

                        <div className="my-8 flex flex-col items-center justify-center">
                            <p className="font-mono text-4xl font-extrabold tracking-tight text-ink-bright">
                                {formatTimer(timerSeconds)}
                            </p>
                            <p className="mt-1 text-xs text-muted font-mono">
                                {timerRunning ? 'Tracking active work block' : 'Ready to start timing'}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {timerRunning ? (
                            <Button
                                variant="danger"
                                onClick={handleStopTimerAndSave}
                                className="w-full text-xs"
                            >
                                <Pause className="h-3.5 w-3.5 mr-1" /> Stop & Capture
                            </Button>
                        ) : (
                            <Button
                                variant="primary"
                                onClick={() => setTimerRunning(true)}
                                className="w-full text-xs"
                            >
                                <Play className="h-3.5 w-3.5 mr-1" /> Start Timer
                            </Button>
                        )}
                        {timerSeconds > 0 && !timerRunning && (
                            <Button
                                variant="secondary"
                                onClick={() => setTimerSeconds(0)}
                                className="text-xs"
                            >
                                Reset
                            </Button>
                        )}
                    </div>
                </div>

                {/* Quick Add Log */}
                <div className="lg:col-span-2 rounded-xl border border-line bg-panel p-5 shadow-xs">
                    <h2 className="text-sm font-bold text-ink-bright pb-3 border-b border-line/60">
                        Quick Time Entry
                    </h2>

                    <div className="mt-4 space-y-4">
                        <Field label="What did you work on?">
                            <input
                                type="text"
                                placeholder="e.g. Fixed commission calculation bug, added database indexes..."
                                value={quickDesc}
                                onChange={(e) => setQuickDesc(e.target.value)}
                                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink placeholder:text-muted-dim focus:border-accent focus:outline-none"
                            />
                        </Field>

                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Associated Project">
                                <Select
                                    value={quickProject}
                                    onChange={(e) => setQuickProject(e.target.value)}
                                    className="text-xs"
                                >
                                    <option value="">General / No Project</option>
                                    {projects.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name}
                                        </option>
                                    ))}
                                </Select>
                            </Field>

                            <Field label="Duration (Minutes)">
                                <input
                                    type="number"
                                    min="5"
                                    step="5"
                                    value={quickMinutes}
                                    onChange={(e) => setQuickMinutes(e.target.value)}
                                    className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                                />
                            </Field>
                        </div>

                        {/* Quick increment buttons */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                            <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-mono text-muted uppercase">Quick:</span>
                                {[15, 30, 45, 60, 120].map((m) => (
                                    <button
                                        key={m}
                                        type="button"
                                        onClick={() => setQuickMinutes(m)}
                                        className={`rounded border px-2 py-0.5 text-[10px] font-mono transition-colors cursor-pointer ${
                                            quickMinutes === m
                                                ? 'border-accent bg-accent/15 text-accent-text font-bold'
                                                : 'border-line bg-surface text-muted hover:text-ink'
                                        }`}
                                    >
                                        +{m}m
                                    </button>
                                ))}
                            </div>

                            <Button
                                onClick={() => handleQuickLog()}
                                loading={quickLogging}
                                size="sm"
                                className="text-xs"
                            >
                                <Plus className="h-3.5 w-3.5 mr-1" /> Log Time Entry
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Recent Recorded Time Logs */}
            <div className="rounded-xl border border-line bg-panel p-5">
                <div className="flex items-center justify-between pb-3 border-b border-line/60">
                    <h2 className="text-sm font-bold text-ink-bright">Recent Logged Sessions</h2>
                    <span className="text-xs text-muted font-mono">{logs.length} total entries</span>
                </div>

                {logs.length === 0 ? (
                    <p className="py-8 text-center text-xs font-mono text-muted">
                        No time logged yet in {currentWorkspace?.name || 'this workspace'}.
                    </p>
                ) : (
                    <div className="mt-4">
                        <TableContainer>
                            <Table className="min-w-[650px]">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Work description</TableHead>
                                        <TableHead>Date</TableHead>
                                        <TableHead>Project</TableHead>
                                        <TableHead className="text-right">Duration</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {logs.slice(0, 10).map((log) => {
                                        const hours = Math.floor((log.time_spent_minutes || 0) / 60);
                                        const mins = (log.time_spent_minutes || 0) % 60;

                                        return (
                                            <TableRow key={log.id}>
                                                <TableCell className="font-semibold text-ink-bright">
                                                    <div className="flex items-center gap-2.5">
                                                        <Clock className="h-4 w-4 text-accent-text shrink-0" />
                                                        <span>{log.work_description}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="font-mono text-muted whitespace-nowrap">{log.date}</TableCell>
                                                <TableCell className="text-muted">{log.project_name || '—'}</TableCell>
                                                <TableCell className="text-right font-mono">
                                                    <span className="font-bold text-ink">{hours}h {mins.toString().padStart(2, '0')}m</span>
                                                    <span className="ml-1 text-[10px] text-muted">({log.time_spent_minutes}m)</span>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </div>
                )}
            </div>
        </div>
    );
}
