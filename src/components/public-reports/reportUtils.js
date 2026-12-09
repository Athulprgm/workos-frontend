export function formatDuration(minutes = 0) {
    if (!minutes || minutes <= 0) return '—';
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
    if (hrs > 0) return `${hrs}h`;
    return `${mins}m`;
}

export function formatDate(dateStr, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
    if (!dateStr) return '—';
    try {
        const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
        if (Number.isNaN(d.getTime())) return dateStr;
        return d.toLocaleDateString(undefined, options);
    } catch {
        return dateStr;
    }
}

export function formatPeriodRange(report) {
    if (!report) return '—';
    const { period_start: start, period_end: end, date } = report;
    if (start && end && start !== end) {
        return `${formatDate(start)} — ${formatDate(end)}`;
    }
    return formatDate(date || start || end);
}

export function getPeriodDayCount(report) {
    if (!report?.period_start || !report?.period_end) return 1;
    try {
        const s = new Date(`${report.period_start}T00:00:00`);
        const e = new Date(`${report.period_end}T00:00:00`);
        const diff = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
        return diff > 0 ? diff : 1;
    } catch {
        return 1;
    }
}

export function getItemTitle(item) {
    if (!item) return '';
    if (typeof item === 'string') return item;
    return item.title || item.name || item.task || item.description || '';
}

export function getItemDesc(item) {
    if (!item || typeof item === 'string') return '';
    const title = getItemTitle(item);
    const desc = item.description || item.notes || '';
    return desc === title ? '' : desc;
}

export function getItemProject(item) {
    if (!item || typeof item === 'string') return '';
    return item.project || item.project_name || '';
}

export function getItemTime(item) {
    if (!item || typeof item === 'string') return '';
    return item.time_spent || item.time || '';
}

export function getBlockerReason(item) {
    if (!item || typeof item === 'string') return '';
    return item.reason || item.notes || item.description || '';
}

export function getStatusInfo(status = '') {
    const s = String(status).toLowerCase();
    if (s.includes('block')) {
        return {
            label: 'Blocked',
            tone: 'danger',
            dotClass: 'bg-rose-500',
        };
    }
    if (s.includes('prog')) {
        return {
            label: 'In Progress',
            tone: 'warning',
            dotClass: 'bg-amber-500 animate-pulse',
        };
    }
    if (s.includes('pend')) {
        return {
            label: 'Pending',
            tone: 'neutral',
            dotClass: 'bg-slate-400',
        };
    }
    return {
        label: 'Completed',
        tone: 'success',
        dotClass: 'bg-emerald-500',
    };
}

export function extractProjects(report) {
    if (!report) return [];
    const map = new Map();

    const addProject = (name, count = 0, status = 'active') => {
        if (!name || typeof name !== 'string') return;
        const clean = name.trim();
        if (!clean) return;
        const existing = map.get(clean);
        if (existing) {
            existing.tasksCount += count;
        } else {
            map.set(clean, { name: clean, tasksCount: count, status });
        }
    };

    if (Array.isArray(report.projects_worked)) {
        report.projects_worked.forEach((p) => {
            if (typeof p === 'string') addProject(p, 0);
            else if (p?.name) addProject(p.name, Number(p.tasks_count || 0), p.status || 'active');
        });
    }

    const allItems = [
        ...(report.completed_work || []),
        ...(report.work_in_progress || []),
        ...(report.pending_tasks || []),
        ...(report.issues_blockers || []),
    ];

    if (map.size === 0) {
        allItems.forEach((item) => {
            const proj = getItemProject(item);
            if (proj) addProject(proj, 1);
        });
    }

    if (map.size === 0 && report.project_name) {
        addProject(report.project_name, allItems.length || 1);
    }

    return Array.from(map.values());
}

export function computeReportMetrics(report) {
    if (!report) {
        return {
            completedCount: 0,
            wipCount: 0,
            pendingCount: 0,
            blockerCount: 0,
            totalTasks: 0,
            completionRate: 0,
            projects: [],
        };
    }

    const completedCount = (report.completed_work || []).length;
    const wipCount = (report.work_in_progress || []).length;
    const pendingCount = (report.pending_tasks || []).length;
    const blockerCount = (report.issues_blockers || []).length;
    const totalTasks = completedCount + wipCount + pendingCount + blockerCount;

    let completionRate = 0;
    if (totalTasks > 0) {
        completionRate = Math.round((completedCount / totalTasks) * 100);
    } else if (getStatusInfo(report.status).label === 'Completed') {
        completionRate = 100;
    }

    return {
        completedCount,
        wipCount,
        pendingCount,
        blockerCount,
        totalTasks,
        completionRate,
        projects: extractProjects(report),
    };
}

export function buildTableRows(report) {
    if (!report) return [];
    if (Array.isArray(report.table_data) && report.table_data.length > 0) {
        return report.table_data;
    }

    const rows = [];
    let index = 1;

    (report.completed_work || []).forEach((item) => {
        rows.push({
            index: index++,
            title: getItemTitle(item),
            project: getItemProject(item) || report.project_name || 'General',
            status: 'Completed',
            status_tone: 'success',
            time_spent: getItemTime(item) || '—',
            notes: item?.completed_at || item?.date || getItemDesc(item) || 'Delivered',
        });
    });

    (report.work_in_progress || []).forEach((item) => {
        rows.push({
            index: index++,
            title: getItemTitle(item),
            project: getItemProject(item) || report.project_name || 'General',
            status: 'In Progress',
            status_tone: 'warning',
            time_spent: getItemTime(item) || '—',
            notes: item?.due_at ? `Due: ${item.due_at}` : item?.priority || getItemDesc(item) || 'In progress',
        });
    });

    (report.pending_tasks || []).forEach((item) => {
        rows.push({
            index: index++,
            title: getItemTitle(item),
            project: getItemProject(item) || report.project_name || 'General',
            status: 'Pending',
            status_tone: 'neutral',
            time_spent: '—',
            notes: item?.priority || getItemDesc(item) || 'Queued',
        });
    });

    (report.issues_blockers || []).forEach((item) => {
        rows.push({
            index: index++,
            title: getItemTitle(item),
            project: getItemProject(item) || report.project_name || 'General',
            status: 'Blocked',
            status_tone: 'danger',
            time_spent: '—',
            notes: getBlockerReason(item) || 'Blocked',
        });
    });

    return rows;
}

export function getPublicReportUrl(report) {
    if (!report) return window.location.href;
    const token = report.share_token || report.id;
    return `${window.location.origin}/reports/public/${token}`;
}

export function buildShareTexts(report) {
    const title = report?.title || 'Work Report';
    const company = report?.company_name || 'General';
    const dateRange = formatPeriodRange(report);
    const status = getStatusInfo(report?.status).label;
    const publicUrl = getPublicReportUrl(report);
    const metrics = computeReportMetrics(report);

    const whatsapp = [
        `📊 *Work Report: ${title}*`,
        `🏢 *Company:* ${company}`,
        `📅 *Period:* ${dateRange}`,
        `⚡ *Status:* ${status}`,
        metrics.totalTasks > 0
            ? `✅ *Deliverables:* ${metrics.completedCount}/${metrics.totalTasks} completed (${metrics.completionRate}%)`
            : null,
        '',
        `*Public Link:*`,
        publicUrl,
    ]
        .filter((line) => line !== null)
        .join('\n');

    const email = [
        `Subject: Work Report - ${title} (${dateRange})`,
        '',
        `Report: ${title}`,
        `Company: ${company}`,
        `Period: ${dateRange}`,
        `Status: ${status}`,
        `Time Logged: ${formatDuration(report?.time_spent_minutes)}`,
        metrics.totalTasks > 0 ? `Deliverables: ${metrics.completedCount} completed / ${metrics.totalTasks} total` : null,
        '',
        'Public Report Link:',
        publicUrl,
    ]
        .filter((line) => line !== null)
        .join('\n');

    const markdownLines = [
        `# ${title}`,
        '',
        `- **Company:** ${company}`,
        `- **Type:** ${(report?.type || 'daily').toUpperCase()}`,
        `- **Period:** ${dateRange}`,
        `- **Status:** ${status}`,
        `- **Time Logged:** ${formatDuration(report?.time_spent_minutes)}`,
        report?.owner?.name ? `- **Prepared By:** ${report.owner.name}` : null,
        `- **Public Link:** ${publicUrl}`,
        '',
    ].filter((l) => l !== null);

    if (report?.work_description) {
        markdownLines.push('## Summary', '', report.work_description, '');
    }
    if ((report?.completed_work || []).length > 0) {
        markdownLines.push('## Completed Deliverables', '');
        report.completed_work.forEach((item, i) => {
            const proj = getItemProject(item);
            const desc = getItemDesc(item);
            markdownLines.push(`${i + 1}. **${getItemTitle(item)}**${proj ? ` _(${proj})_` : ''}`);
            if (desc) markdownLines.push(`   - ${desc}`);
        });
        markdownLines.push('');
    }
    if ((report?.work_in_progress || []).length > 0) {
        markdownLines.push('## In Progress', '');
        report.work_in_progress.forEach((item) => {
            const proj = getItemProject(item);
            markdownLines.push(`- ${getItemTitle(item)}${proj ? ` _(${proj})_` : ''}`);
        });
        markdownLines.push('');
    }
    if ((report?.pending_tasks || []).length > 0) {
        markdownLines.push('## Pending Tasks', '');
        report.pending_tasks.forEach((item) => {
            markdownLines.push(`- ${getItemTitle(item)}`);
        });
        markdownLines.push('');
    }
    if ((report?.issues_blockers || []).length > 0) {
        markdownLines.push('## Issues & Blockers', '');
        report.issues_blockers.forEach((item) => {
            const reason = getBlockerReason(item);
            markdownLines.push(`- **${getItemTitle(item)}**${reason ? `: ${reason}` : ''}`);
        });
        markdownLines.push('');
    }
    if ((report?.next_steps || []).length > 0) {
        markdownLines.push('## Next Steps', '');
        report.next_steps.forEach((step) => {
            const text = typeof step === 'string' ? step : step?.step || step?.title || '';
            if (text) markdownLines.push(`- ${text}`);
        });
        markdownLines.push('');
    }

    return {
        publicUrl,
        whatsapp,
        email,
        markdown: report?.raw_content ? `${markdownLines.join('\n')}\n---\n\n${report.raw_content}` : markdownLines.join('\n'),
    };
}

export function downloadReportMarkdown(report) {
    if (!report) return;
    const { markdown } = buildShareTexts(report);
    const slug = (report.title || report.company_name || 'work-report')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    const datePart = report.period_end || report.date || 'report';
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-${datePart}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
