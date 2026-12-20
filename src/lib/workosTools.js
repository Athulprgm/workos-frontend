import { api } from './api';

export async function handleWorkOSTool(toolName, args = {}, workspaceId) {
    switch (toolName) {
        case 'get_wake_up_call':
        case 'wake_up_call': {
            const res = await api.juju.chat({
                message: 'wake up call',
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Wake-up call ready.' };
        }
        case 'get_workspace_summary': {
            const res = await api.dashboard({ workspace_id: workspaceId });
            const d = res?.data || {};
            const projects = d.projects?.total ?? d.projects_count ?? 0;
            const pendingTasks = d.tasks?.open ?? d.tasks?.pending ?? 0;
            const time = d.time_tracking?.today_formatted || '0h 0m';
            return {
                result: `Summary: ${projects} project(s), ${pendingTasks} pending task(s), ${time} logged today.`,
            };
        }
        case 'get_pending_tasks': {
            const res = await api.tasks.list({ workspace_id: workspaceId, per_page: 10 });
            const list = (res?.data || []).filter((t) => !['done', 'completed', 'cancelled'].includes(t.status));
            if (!list.length) {
                return { result: 'No pending tasks found.', total: 0 };
            }
            return {
                result: `Found ${list.length} pending task(s): ${list.slice(0, 6).map((t) => `[${t.priority || 'medium'}] ${t.title}`).join('; ')}`,
                total: list.length,
            };
        }
        case 'create_task': {
            const title = String(args.title || '').trim();
            if (!title) {
                return { error: 'Task title is required.' };
            }
            let projectId = args.project_id || null;
            if (!projectId) {
                const projRes = await api.projects.list({ workspace_id: workspaceId, per_page: 10 });
                const firstProj = (projRes?.data || [])[0];
                if (firstProj) {
                    projectId = firstProj.id;
                } else {
                    const createdProj = await api.projects.create({
                        name: 'General',
                        workspace_id: workspaceId && workspaceId !== 'all' ? Number(workspaceId) : undefined,
                        status: 'in_progress',
                        priority: 'medium',
                    });
                    projectId = createdProj?.data?.id;
                }
            }
            const res = await api.tasks.create({
                project_id: projectId,
                title,
                priority: args.priority || 'medium',
                status: 'todo',
                due_at: args.due_date || undefined,
            });
            return { result: `Created task "${res?.data?.title || title}".`, action: 'create_task', data: res?.data };
        }
        case 'complete_task': {
            const query = String(args.task_title || '').trim();
            if (!query) {
                return { error: 'Task title is required to complete a task.' };
            }
            const searchRes = await api.tasks.list({ search: query, workspace_id: workspaceId, per_page: 5 });
            const candidates = (searchRes?.data || []).filter((t) => !['done', 'completed'].includes(t.status));
            const match = candidates[0];
            if (!match) {
                return { result: `No open task found matching "${query}".` };
            }
            await api.tasks.update(match.id, { status: 'done' });
            return { result: `Marked task "${match.title}" as done.`, action: 'complete_task', data: match };
        }
        case 'create_work_log': {
            const description = String(args.description || '').trim();
            if (!description) {
                return { error: 'Work log description is required.' };
            }
            const payload = {
                work_description: description,
                time_spent_minutes: args.time_spent_minutes ? Number(args.time_spent_minutes) : undefined,
                workspace_id: workspaceId && workspaceId !== 'all' ? Number(workspaceId) : undefined,
            };
            const res = await api.workLogs.create(payload);
            return { result: `Logged work: ${description}.`, action: 'create_work_log', data: res?.data };
        }
        case 'get_project_status': {
            const res = await api.projects.list({ workspace_id: workspaceId, per_page: 10 });
            const list = res?.data || [];
            if (!list.length) {
                return { result: 'No projects found in this workspace.', total: 0 };
            }
            return {
                result: list.slice(0, 6).map((p) => `${p.name} (${p.status})`).join('; '),
                total: list.length,
            };
        }
        case 'get_bugs_summary': {
            const res = await api.testing.bugs.list({ workspace_id: workspaceId, per_page: 25 });
            const list = res?.data || [];
            if (!list.length) {
                return { result: 'No bugs reported.', total: 0 };
            }
            const openCount = list.filter((b) => b.status !== 'closed').length;
            const summary = list
                .slice(0, 5)
                .map((b) => `${b.bug_id || `#${b.number}`} [${b.priority || 'medium'} | ${b.status || 'open'}] ${b.title}`)
                .join('; ');
            return {
                result: `Found ${list.length} bug(s) (${openCount} open): ${summary}`,
                total: list.length,
            };
        }
        case 'get_time_tracking': {
            const res = await api.dashboard({ workspace_id: workspaceId });
            const time = res?.data?.time_tracking;
            return {
                result: `Logged focus time: ${time?.today_formatted || '0h 0m'} today, ${time?.week_formatted || '0h 0m'} this week.`,
            };
        }
        case 'generate_report': {
            const res = await api.workReports.generate({
                workspace_id: workspaceId && workspaceId !== 'all' ? Number(workspaceId) : undefined,
                date: args.date || undefined,
            });
            return { result: res?.data?.title ? `Report ready: ${res.data.title}.` : 'Report generated.' };
        }
        case 'remember_memory': {
            const content = String(args.content || '').trim();
            if (!content) {
                return { error: 'Memory content is required.' };
            }
            const res = await api.ai.memories.create({
                content,
                category: args.category || 'fact',
                workspace_id: workspaceId,
            });
            return { result: `Saved memory: ${content}`, memory_id: res?.memory?.id };
        }
        case 'recall_memories': {
            const res = await api.ai.memories.list({
                search: args.query || '',
                workspace_id: workspaceId,
            });
            const list = res?.data || [];
            return {
                result: list.length ? list.map((m) => `[${m.category}] ${m.content}`).join('; ') : 'No saved memories found.',
                count: list.length,
            };
        }
        case 'forget_memory': {
            const target = String(args.target || '').trim();
            if (!target) {
                return { error: 'Specify which memory to delete, or pass "all".' };
            }
            if (target.toLowerCase() === 'all') {
                const res = await api.ai.memories.clear({ workspace_id: workspaceId });
                return { result: 'All memories cleared.', cleared_count: res?.deleted_count };
            }
            // Match and delete ONLY matching records — never call the chat wipe regex!
            const listRes = await api.ai.memories.list({ search: target, workspace_id: workspaceId });
            const matches = listRes?.data || [];
            if (!matches.length) {
                return { result: `No saved memory matched "${target}".`, deleted_count: 0 };
            }
            let deletedCount = 0;
            for (const memory of matches) {
                await api.ai.memories.remove(memory.id);
                deletedCount += 1;
            }
            return {
                result: `Deleted ${deletedCount} matching memor${deletedCount === 1 ? 'y' : 'ies'}.`,
                deleted_count: deletedCount,
            };
        }
        default:
            return { error: `Unknown tool: ${toolName}` };
    }
}
