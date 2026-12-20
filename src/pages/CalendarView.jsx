import { useState, useEffect, useCallback } from 'react';
import { Calendar as CalendarIcon, CheckSquare, Clock, ChevronLeft, ChevronRight, Plus, FolderKanban } from 'lucide-react';
import { Alert, Badge, Button, Select, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useWorkspace } from '../lib/workspace';
import { formatDate } from '../lib/format';

/* Mirrors the Tasks page priority tones so badges read consistently across views. */
const PRIORITY_TONE = {
    urgent: 'accent',
    high: 'soft',
    medium: 'neutral',
    low: 'neutral',
};

export default function CalendarView() {
    const { currentWorkspace, currentWorkspaceId } = useWorkspace();
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);

    const loadTasks = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.tasks.list({ workspace_id: currentWorkspaceId, per_page: 100 });
            setTasks(res.data || []);
        } catch (err) {
            console.error('Failed to load calendar tasks', err);
        } finally {
            setLoading(false);
        }
    }, [currentWorkspaceId]);

    useEffect(() => {
        loadTasks();
    }, [loadTasks]);

    // Group tasks by due date
    const groupedTasks = tasks.reduce((acc, t) => {
        const dateKey = t.due_at ? t.due_at.split('T')[0] : 'Unscheduled';
        if (!acc[dateKey]) acc[dateKey] = [];
        acc[dateKey].push(t);
        return acc;
    }, {});

    const sortedDates = Object.keys(groupedTasks).sort((a, b) => {
        if (a === 'Unscheduled') return 1;
        if (b === 'Unscheduled') return -1;
        return new Date(a) - new Date(b);
    });

    return (
        <div className="flex flex-col gap-6 animate-fade-in">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-line/60">
                <div>
                    <div className="flex items-center gap-2">
                        <CalendarIcon className="h-5 w-5 text-accent-text" />
                        <h1 className="text-xl font-bold tracking-tight text-ink-bright">Sprint & Task Calendar</h1>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                        Chronological schedule and milestones for {currentWorkspace?.name || 'All Companies'}.
                    </p>
                </div>
            </div>

            {loading ? (
                <div className="flex justify-center py-20">
                    <Spinner label="Loading schedule" className="h-6 w-6 text-accent-text" />
                </div>
            ) : sortedDates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line p-12 text-center text-xs font-mono text-muted">
                    No scheduled deliverables in this workspace yet.
                </div>
            ) : (
                <div className="space-y-4">
                    {sortedDates.map((dateStr) => {
                        const dayTasks = groupedTasks[dateStr];

                        return (
                            <div key={dateStr} className="rounded-xl border border-line bg-panel p-4">
                                <div className="flex items-center justify-between pb-2 mb-3 border-b border-line/40">
                                    <div className="flex items-center gap-2">
                                        <CalendarIcon className="h-4 w-4 text-accent-text" />
                                        <h3 className="text-xs font-mono font-bold text-ink-bright">
                                            {dateStr === 'Unscheduled' ? 'No Due Date Assigned' : new Date(dateStr).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
                                        </h3>
                                    </div>
                                    <span className="text-[10px] font-mono text-muted bg-surface px-2 py-0.5 rounded border border-line">
                                        {dayTasks.length} {dayTasks.length === 1 ? 'task' : 'tasks'}
                                    </span>
                                </div>

                                <div className="space-y-2">
                                    {dayTasks.map((t) => (
                                        <div
                                            key={t.id}
                                            className="flex items-center justify-between p-3 rounded-lg border border-line bg-surface text-xs"
                                        >
                                            <div className="flex items-center gap-2.5">
                                                <CheckSquare className={`h-4 w-4 ${t.status === 'done' ? 'text-teal-400' : 'text-muted'}`} />
                                                <div>
                                                    <p className={`font-semibold ${t.status === 'done' ? 'line-through text-muted' : 'text-ink-bright'}`}>
                                                        {t.title}
                                                    </p>
                                                    <p className="text-[11px] text-muted font-mono">{t.project_name || 'General'}</p>
                                                </div>
                                            </div>

                                            <Badge tone={PRIORITY_TONE[t.priority] || 'neutral'} className="text-[10px] uppercase font-mono">
                                                {t.priority}
                                            </Badge>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
