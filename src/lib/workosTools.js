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
            return { result: res.reply || 'Wake-up call ready' };
        }
        case 'get_workspace_summary':
        case 'get_pending_tasks': {
            const res = await api.juju.chat({
                message: toolName === 'get_pending_tasks'
                    ? 'show my pending tasks'
                    : 'give me a workspace summary',
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Done' };
        }
        case 'create_task': {
            const parts = [`create task ${args.title || ''}`];
            if (args.priority) parts.push(`priority ${args.priority}`);
            if (args.due_date) parts.push(`due ${args.due_date}`);
            const res = await api.juju.chat({
                message: parts.join(' '),
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Task created', action: res.action_performed };
        }
        case 'complete_task': {
            const res = await api.juju.chat({
                message: `mark task ${args.task_title || ''} as completed`,
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Task completed', action: res.action_performed };
        }
        case 'create_work_log': {
            const timeDesc = args.time_spent_minutes ? `${args.time_spent_minutes} minutes` : '';
            const res = await api.juju.chat({
                message: `record work log: ${timeDesc} ${args.description || ''}`,
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Work log recorded', action: res.action_performed };
        }
        case 'get_project_status': {
            const res = await api.juju.chat({
                message: 'show project status',
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Done' };
        }
        case 'get_bugs_summary': {
            const res = await api.testing.bugs.list({ workspace_id: workspaceId });
            const list = res?.data || [];
            return {
                result: `Found ${list.length} bug(s): ${list.slice(0, 4).map((b) => `[${b.severity || 'defect'}] ${b.title}`).join('; ')}`,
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
            const res = await api.juju.chat({
                message: 'generate today executive work report',
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Report generated' };
        }
        case 'remember_memory': {
            const res = await api.ai.memories.create({
                content: args.content,
                category: args.category || 'fact',
                workspace_id: workspaceId,
            });
            return { result: `Memory saved: ${args.content}`, memory_id: res?.memory?.id };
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
            if (args.target === 'all') {
                const res = await api.ai.memories.clear({ workspace_id: workspaceId });
                return { result: 'All memories cleared.', cleared_count: res?.deleted_count };
            }
            const res = await api.juju.chat({
                message: `clear my memories matching ${args.target}`,
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Memory updated.' };
        }
        default:
            return { error: `Unknown tool: ${toolName}` };
    }
}

