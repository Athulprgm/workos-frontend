import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { api, getWorkspaceId, setWorkspaceId as setStoredWorkspaceId } from './api';
import { useAuth } from './auth';

const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
    const { status, user } = useAuth();
    const [workspaces, setWorkspaces] = useState([]);
    const [currentWorkspaceId, setCurrentId] = useState(getWorkspaceId());
    const [loading, setLoading] = useState(true);

    const loadWorkspaces = useCallback(async () => {
        if (status !== 'authenticated' || user?.role === 'tester') {
            setWorkspaces([]);
            setLoading(false);
            return;
        }

        try {
            const { data } = await api.workspaces.list();
            setWorkspaces(data || []);

            // If stored workspace ID doesn't exist among active workspaces and is not 'all', default to first
            const stored = getWorkspaceId();
            if (stored !== 'all' && data?.length > 0 && !data.some((w) => String(w.id) === String(stored))) {
                const firstId = String(data[0].id);
                setCurrentId(firstId);
                setStoredWorkspaceId(firstId);
            } else if (stored === 'all' && data?.length > 0) {
                // If user has not chosen anything yet, default to first workspace for focused experience
                const firstId = String(data[0].id);
                setCurrentId(firstId);
                setStoredWorkspaceId(firstId);
            }
        } catch (err) {
            console.error('Failed to load workspaces', err);
        } finally {
            setLoading(false);
        }
    }, [status, user?.role]);

    useEffect(() => {
        loadWorkspaces();
    }, [loadWorkspaces]);

    useEffect(() => {
        function handleWorkspaceChange(e) {
            const nextId = e.detail?.workspaceId || getWorkspaceId();
            setCurrentId(nextId);
        }

        window.addEventListener('workspace-changed', handleWorkspaceChange);
        return () => window.removeEventListener('workspace-changed', handleWorkspaceChange);
    }, []);

    const switchWorkspace = useCallback((id) => {
        const strId = String(id);
        setCurrentId(strId);
        setStoredWorkspaceId(strId);
    }, []);

    const currentWorkspace = useMemo(() => {
        if (currentWorkspaceId === 'all') {
            return {
                id: 'all',
                name: 'All Workspaces (Combined)',
                company_type: 'combined',
                color: '#6366F1',
            };
        }
        return workspaces.find((w) => String(w.id) === String(currentWorkspaceId)) || workspaces[0] || null;
    }, [workspaces, currentWorkspaceId]);

    const value = useMemo(
        () => ({
            workspaces,
            currentWorkspaceId,
            currentWorkspace,
            switchWorkspace,
            reloadWorkspaces: loadWorkspaces,
            loading,
        }),
        [workspaces, currentWorkspaceId, currentWorkspace, switchWorkspace, loadWorkspaces, loading],
    );

    return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
    const context = useContext(WorkspaceContext);
    if (!context) {
        throw new Error('useWorkspace must be used within a WorkspaceProvider');
    }
    return context;
}
