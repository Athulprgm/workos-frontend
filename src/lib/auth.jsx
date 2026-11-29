import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from './api';

const AuthContext = createContext(null);

/**
 * Authentication state for the SPA.
 *
 * `status` is one of:
 *  - 'loading'       a stored token is being verified against /api/auth/me
 *  - 'guest'         no valid session
 *  - 'authenticated' /api/auth/me confirmed the token
 */
export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [status, setStatus] = useState(() => (getToken() ? 'loading' : 'guest'));

    // Validate a stored token once on mount so a stale token cannot leave the
    // UI in a half-authenticated state.
    useEffect(() => {
        if (!getToken()) {
            return;
        }

        let cancelled = false;

        (async () => {
            try {
                const { data } = await api.me();

                if (!cancelled) {
                    setUser(data.user);
                    setStatus('authenticated');
                }
            } catch {
                if (!cancelled) {
                    setToken(null);
                    setUser(null);
                    setStatus('guest');
                }
            }
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    const applySession = useCallback((data) => {
        setToken(data.token);
        setUser(data.user);
        setStatus('authenticated');
    }, []);

    const login = useCallback(
        async (credentials) => {
            const { data } = await api.login(credentials);
            applySession(data);
        },
        [applySession],
    );

    const register = useCallback(
        async (credentials) => {
            const { data } = await api.register(credentials);
            applySession(data);
        },
        [applySession],
    );

    const testerLogin = useCallback(
        async (credentials) => {
            const { data } = await api.testerLogin(credentials);
            applySession(data);
            return data;
        },
        [applySession],
    );

    const logout = useCallback(async () => {
        try {
            await api.logout();
        } catch {
            // The token may already be invalid or the network may be down; either
            // way the local session is cleared below.
        }

        setToken(null);
        setUser(null);
        setStatus('guest');
    }, []);

    const value = useMemo(
        () => ({ user, status, login, register, testerLogin, logout }),
        [user, status, login, register, testerLogin, logout],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider.');
    }

    return context;
}
