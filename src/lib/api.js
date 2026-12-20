const TOKEN_KEY = 'workos.token';
const WORKSPACE_KEY = 'workos.workspace';

export function getToken() {
    return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
    if (token) {
        window.localStorage.setItem(TOKEN_KEY, token);
    } else {
        window.localStorage.removeItem(TOKEN_KEY);
    }
}

export function getWorkspaceId() {
    return window.localStorage.getItem(WORKSPACE_KEY) || 'all';
}

export function setWorkspaceId(workspaceId) {
    if (workspaceId) {
        window.localStorage.setItem(WORKSPACE_KEY, String(workspaceId));
    } else {
        window.localStorage.setItem(WORKSPACE_KEY, 'all');
    }
    window.dispatchEvent(new CustomEvent('workspace-changed', { detail: { workspaceId } }));
}

/**
 * A failed API call. `status` is 0 when the request never reached the server.
 * `errors` holds Laravel's 422 field => messages map when present.
 */
export class ApiError extends Error {
    constructor(message, status = 0, errors = {}) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.errors = errors;
    }
}

function buildQuery(params = {}) {
    const search = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
        if (value === undefined || value === null || value === '') {
            return;
        }

        search.set(key, String(value));
    });

    const query = search.toString();

    return query === '' ? '' : `?${query}`;
}

export function resolveApiAssetUrl(url) {
    if (!url) {
        return null;
    }

    if (/^https?:\/\//i.test(url)) {
        return url;
    }

    const baseUrl = import.meta.env?.VITE_API_BASE_URL || '/api';

    if (/^https?:\/\//i.test(baseUrl)) {
        const origin = new URL(baseUrl).origin;

        return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
    }

    return url;
}

async function request(path, { method = 'GET', body, token = getToken() } = {}) {
    const headers = { Accept: 'application/json' };
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

    if (body !== undefined && !isFormData) {
        headers['Content-Type'] = 'application/json';
    }

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const currentWs = getWorkspaceId();
    if (currentWs) {
        headers['X-Workspace-Id'] = currentWs;
    }

    let response;
    const baseUrl = import.meta.env?.VITE_API_BASE_URL || '/api';

    try {
        response = await fetch(`${baseUrl}${path}`, {
            method,
            headers,
            body: body === undefined ? undefined : (isFormData ? body : JSON.stringify(body)),
        });
    } catch {
        throw new ApiError('Could not reach the server. Check your connection and try again.');
    }

    const looksJson = (response.headers.get('content-type') ?? '').includes('application/json');
    const payload = looksJson ? await response.json().catch(() => null) : null;

    if (!response.ok) {
        throw new ApiError(
            payload?.message ?? `The request failed (HTTP ${response.status}).`,
            response.status,
            payload?.errors ?? {},
        );
    }

    return payload;
}

export const api = {
    register: (credentials) => request('/auth/register', { method: 'POST', body: credentials }),
    login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
    testerLogin: (credentials) => request('/auth/tester-login', { method: 'POST', body: credentials }),
    logout: () => request('/auth/logout', { method: 'POST' }),
    me: () => request('/auth/me'),

    dashboard: (params) => request(`/dashboard${buildQuery(params)}`),

    workspaces: {
        list: (params) => request(`/workspaces${buildQuery(params)}`),
        create: (body) => request('/workspaces', { method: 'POST', body }),
        get: (id) => request(`/workspaces/${id}`),
        update: (id, body) => request(`/workspaces/${id}`, { method: 'PATCH', body }),
        remove: (id) => request(`/workspaces/${id}`, { method: 'DELETE' }),
    },

    projects: {
        sendToTesting: (id, body) => request(`/projects/${id}/testing-handoff`, { method: 'PUT', body }),
        createTestBuild: (id, body) => request(`/projects/${id}/test-builds`, { method: 'POST', body }),
        list: (params) => request(`/projects${buildQuery(params)}`),
        create: (body) => request('/projects', { method: 'POST', body }),
        get: (id) => request(`/projects/${id}`),
        update: (id, body) => request(`/projects/${id}`, { method: 'PATCH', body }),
        remove: (id) => request(`/projects/${id}`, { method: 'DELETE' }),
    },

    tasks: {
        list: (params) => request(`/tasks${buildQuery(params)}`),
        create: (body) => request('/tasks', { method: 'POST', body }),
        get: (id) => request(`/tasks/${id}`),
        update: (id, body) => request(`/tasks/${id}`, { method: 'PATCH', body }),
        remove: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
        addDependency: (id, dependsOnTaskId) => request(`/tasks/${id}/dependencies`, {
            method: 'POST',
            body: { depends_on_task_id: dependsOnTaskId },
        }),
        removeDependency: (id, dependencyId) => request(`/tasks/${id}/dependencies/${dependencyId}`, { method: 'DELETE' }),
    },

    workLogs: {
        list: (params) => request(`/work-logs${buildQuery(params)}`),
        create: (body) => request('/work-logs', { method: 'POST', body }),
        get: (id) => request(`/work-logs/${id}`),
        update: (id, body) => request(`/work-logs/${id}`, { method: 'PATCH', body }),
        remove: (id) => request(`/work-logs/${id}`, { method: 'DELETE' }),
        stats: (params) => request(`/work-logs/stats${buildQuery(params)}`),
    },

    workReports: {
        list: (params) => request(`/work-reports${buildQuery(params)}`),
        generate: (body) => request('/work-reports/generate', { method: 'POST', body }),
        save: (body) => request('/work-reports', { method: 'POST', body }),
        get: (id) => request(`/work-reports/${id}`),
        publicList: (params) => request(`/public/work-reports${buildQuery(params)}`),
        publicView: (token) => request(`/public/work-reports/${token}`),
        update: (id, body) => request(`/work-reports/${id}`, { method: 'PATCH', body }),
        remove: (id) => request(`/work-reports/${id}`, { method: 'DELETE' }),
        generalManagers: () => request('/work-reports/general-managers'),
    },

    testing: {
        builds: {
            list: (params) => request(`/testing/builds${buildQuery(params)}`),
            get: (id) => request(`/test-builds/${id}`),
            update: (id, body) => request(`/test-builds/${id}`, { method: 'PATCH', body }),
            remove: (id) => request(`/test-builds/${id}`, { method: 'DELETE' }),
            credentials: (id) => request(`/test-builds/${id}/credentials`),
            updateModule: (id, module, body) => request(`/test-builds/${id}/modules/${encodeURIComponent(module)}`, { method: 'PATCH', body }),
            pass: (id, body) => request(`/test-builds/${id}/pass`, { method: 'POST', body }),
        },
        testers: (projectId) => request(`/testing/testers${buildQuery({ project_id: projectId })}`),
        projects: () => request('/testing/projects'),
        projectCredentials: (projectId) => request(`/testing/projects/${projectId}/credentials`),
        generateFixPrompt: (body) => request('/testing/fix-prompt', { method: 'POST', body }),
        stats: (params) => request(`/testing/bugs/stats${buildQuery(params)}`),
        bugs: {
            list: (params) => request(`/testing/bugs${buildQuery(params)}`),
            get: (id) => request(`/testing/bugs/${id}`),
            create: (body) => request('/testing/bugs', { method: 'POST', body }),
            update: (id, body) => {
                if (typeof FormData !== 'undefined' && body instanceof FormData) {
                    if (!body.has('_method')) {
                        body.append('_method', 'PATCH');
                    }

                    return request(`/testing/bugs/${id}`, { method: 'POST', body });
                }

                return request(`/testing/bugs/${id}`, { method: 'PATCH', body });
            },
            remove: (id) => request(`/testing/bugs/${id}`, { method: 'DELETE' }),
        },
        invitations: {
            list: () => request('/testing/invitations'),
            create: (body) => request('/testing/invitations', { method: 'POST', body }),
            update: (id, body) => request(`/testing/invitations/${id}`, { method: 'PATCH', body }),
            remove: (id) => request(`/testing/invitations/${id}`, { method: 'DELETE' }),
            revoke: (id) => request(`/testing/invitations/${id}/revoke`, { method: 'POST' }),
            rotateKey: (id) => request(`/testing/invitations/${id}/rotate-key`, { method: 'POST' }),
        },
    },

    google: {
        status: () => request('/google/status'),
        connect: () => request('/google/connect'),
        disconnect: () => request('/google/disconnect', { method: 'POST' }),
    },

    googleSheets: {
        preview: (body) => request('/google-sheets/preview', { method: 'POST', body }),
        connections: () => request('/google-sheets/connections'),
        create: (body) => request('/google-sheets/connections', { method: 'POST', body }),
        update: (id, body) => request(`/google-sheets/connections/${id}`, { method: 'PATCH', body }),
        remove: (id) => request(`/google-sheets/connections/${id}`, { method: 'DELETE' }),
        sync: (id) => request(`/google-sheets/connections/${id}/sync`, { method: 'POST' }),
        conflicts: (id) => request(`/google-sheets/connections/${id}/conflicts`),
        resolveConflict: (connectionId, conflictId, resolution) => request(`/google-sheets/connections/${connectionId}/conflicts/${conflictId}/resolve`, {
            method: 'POST',
            body: { resolution },
        }),
    },

    juju: {
        chat: (body) => request('/juju/chat', { method: 'POST', body }),
    },

    ai: {
        status:       () => request('/ai/status'),
        updateConfig: (body) => request('/ai/config', { method: 'POST', body }),
        tts:          (body) => request('/ai/tts', { method: 'POST', body }),
        liveToken:    () => request('/ai/live-token'),
        memories: {
            list:    (params) => request(`/ai/memories${buildQuery(params)}`),
            create:  (body) => request('/ai/memories', { method: 'POST', body }),
            update:  (id, body) => request(`/ai/memories/${id}`, { method: 'PATCH', body }),
            remove:  (id) => request(`/ai/memories/${id}`, { method: 'DELETE' }),
            clear:   (params) => request(`/ai/memories/clear${buildQuery(params)}`, { method: 'DELETE' }),
            summary: (params) => request(`/ai/memories/summary${buildQuery(params)}`),
        },
    },

    tags: {
        list: () => request('/tags'),
    },

    mailbox: {
        status: (params) => request(`/mailbox/status${buildQuery(params)}`),
        recipients: (params) => request(`/mailbox/recipients${buildQuery(params)}`),
        threads: (params) => request(`/mailbox/threads${buildQuery(params)}`),
        getThread: (id, params) => request(`/mailbox/threads/${id}${buildQuery(params)}`),
        createThread: (body) => request('/mailbox/threads', { method: 'POST', body }),
        updateThread: (id, body) => request(`/mailbox/threads/${id}`, { method: 'PATCH', body }),
        deleteThread: (id) => request(`/mailbox/threads/${id}`, { method: 'DELETE' }),
        reply: (threadId, body) => request(`/mailbox/threads/${threadId}/reply`, { method: 'POST', body }),
        updateMessage: (id, body) => request(`/mailbox/messages/${id}`, { method: 'PATCH', body }),
        sendDraft: (id, body = {}) => request(`/mailbox/messages/${id}/send`, { method: 'POST', body }),
        deleteMessage: (id) => request(`/mailbox/messages/${id}`, { method: 'DELETE' }),
        convertToTask: (messageId, body) => request(`/mailbox/messages/${messageId}/convert-task`, { method: 'POST', body }),
        convertToBug: (messageId, body) => request(`/mailbox/messages/${messageId}/convert-bug`, { method: 'POST', body }),
    },

    team: {
        members: (params) => request(`/team/members${buildQuery(params)}`),
        create: (body) => request('/team/members', { method: 'POST', body }),
        update: (id, body) => request(`/team/members/${id}`, { method: 'PATCH', body }),
        remove: (id) => request(`/team/members/${id}`, { method: 'DELETE' }),
        rotateTesterKey: (id) => request(`/team/members/${id}/tester-key`, { method: 'POST' }),
    },

    telegram: {
        status: () => request('/telegram/status'),
        updateSettings: (body) => request('/telegram/settings', { method: 'PATCH', body }),
        test: (body = {}) => request('/telegram/test', { method: 'POST', body }),
        discoverChat: () => request('/telegram/discover-chat', { method: 'POST' }),
        notifications: (params) => request(`/telegram/notifications${buildQuery(params)}`),
        retry: (id) => request(`/telegram/notifications/${id}/retry`, { method: 'POST' }),
    },

    github: {
        status: () => request('/github/status'),
        connect: (params) => request(`/github/connect${buildQuery(params)}`),
        disconnect: () => request('/github/disconnect', { method: 'POST' }),
        repositories: (params) => request(`/github/repositories${buildQuery(params)}`),
        commits: (owner, repo, params) => request(`/github/repositories/${owner}/${repo}/commits${buildQuery(params)}`),
        branches: (owner, repo, params) => request(`/github/repositories/${owner}/${repo}/branches${buildQuery(params)}`),
        pullRequests: (owner, repo, params) => request(`/github/repositories/${owner}/${repo}/pull-requests${buildQuery(params)}`),
        issues: (owner, repo, params) => request(`/github/repositories/${owner}/${repo}/issues${buildQuery(params)}`),
        webhookEvents: (params) => request(`/github/webhook-events${buildQuery(params)}`),
        links: () => request('/github/links'),
        createLink: (body) => request('/github/links', { method: 'POST', body }),
        updateLink: (id, body) => request(`/github/links/${id}`, { method: 'PATCH', body }),
        deleteLink: (id) => request(`/github/links/${id}`, { method: 'DELETE' }),
        linkIssues: (id, params) => request(`/github/links/${id}/issues${buildQuery(params)}`),
        linkedItems: () => request('/github/linked-items'),
        linkItem: (id, body) => request(`/github/links/${id}/items`, { method: 'POST', body }),
        unlinkItem: (linkId, githubLinkId) => request(`/github/links/${linkId}/items/${githubLinkId}`, { method: 'DELETE' }),
    },
};
