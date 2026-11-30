import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';

import './index.css';

import { ToastProvider } from './components/Toast';
import { ConfirmProvider } from './components/ConfirmModal';
import AppShell from './components/AppShell';
import { Button, Spinner } from './components/ui';
import { AuthProvider, useAuth } from './lib/auth';
import { ThemeProvider } from './lib/theme';
import { WorkspaceProvider } from './lib/workspace';
import AiCommandCenter from './pages/AiCommandCenter';
import CalendarView from './pages/CalendarView';
import Documentation from './pages/Documentation';
import GitHubIntegration from './pages/GitHubIntegration';
import GoogleSheets from './pages/GoogleSheets';
import Login from './pages/Login';
import Mailbox from './pages/Mailbox';
import Overview from './pages/Overview';
import Projects from './pages/Projects';
import PublicReportView from './pages/PublicReportView';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Tasks from './pages/Tasks';
import Testing from './pages/Testing';
import TestBuilds from './pages/TestBuilds';
import TimeTracking from './pages/TimeTracking';
import Workspaces from './pages/Workspaces';

function FullPageSpinner({ label }) {
    return (
        <div className="grid min-h-screen place-items-center bg-surface">
            <Spinner className="h-6 w-6" label={label} />
        </div>
    );
}

function RequireAuth() {
    const { status, user } = useAuth();
    const location = useLocation();

    if (status === 'loading') {
        return <FullPageSpinner label="Restoring your session" />;
    }

    if (status !== 'authenticated') {
        return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
    }

    // Testers are intentionally confined to the Testing module. The backend
    // enforces the same rule; this guard prevents dead-end navigation.
    if (user?.role === 'tester' && !location.pathname.startsWith('/testing')) {
        return <Navigate to="/testing" replace />;
    }

    return <Outlet />;
}

function RedirectIfAuthenticated({ children }) {
    const { status, user } = useAuth();

    if (status === 'loading') {
        return <FullPageSpinner label="Checking your session" />;
    }

    if (status === 'authenticated') {
        return <Navigate to={user?.role === 'tester' ? '/testing' : '/'} replace />;
    }

    return children;
}

function NotFound() {
    const navigate = useNavigate();

    return (
        <div className="mx-auto max-w-md island-card p-6 text-center">
            <h1 className="text-lg font-extrabold text-ink-bright">Page not found</h1>
            <p className="mt-1 text-xs text-muted">This module does not exist yet or the address is incorrect.</p>
            <Button variant="secondary" className="mt-4" onClick={() => navigate('/')}>
                Back to overview
            </Button>
        </div>
    );
}

const container = document.getElementById('root') || document.getElementById('app');

createRoot(container).render(
    <StrictMode>
        <ThemeProvider>
            <ToastProvider>
                <ConfirmProvider>
                    <BrowserRouter>
                        <AuthProvider>
                            <WorkspaceProvider>
                                <Routes>
                                    <Route
                                        path="/login"
                                        element={
                                            <RedirectIfAuthenticated>
                                                <Login />
                                            </RedirectIfAuthenticated>
                                        }
                                    />
                                    <Route path="/register" element={<Navigate to="/login" replace />} />

                                    {/* Public Work Report view for staff and stakeholders (no auth required) */}
                                    <Route path="/reports/public" element={<PublicReportView />} />
                                    <Route path="/reports/public/:token" element={<PublicReportView />} />
                                    <Route path="/reports/view/:token" element={<PublicReportView />} />
                                    <Route path="/public-reports" element={<PublicReportView />} />
                                    <Route path="/public-reports/:token" element={<PublicReportView />} />

                                    <Route element={<RequireAuth />}>
                                        <Route element={<AppShell />}>
                                            <Route index element={<Overview />} />
                                            <Route path="overview" element={<Navigate to="/" replace />} />
                                            <Route path="workspaces" element={<Workspaces />} />
                                            <Route path="projects" element={<Projects />} />
                                            <Route path="projects/testing-handoffs" element={<Projects />} />
                                            <Route path="tasks" element={<Tasks />} />
                                            <Route path="mailbox" element={<Mailbox />} />
                                            <Route path="calendar" element={<CalendarView />} />
                                            <Route path="work-logs" element={<Navigate to="/reports" replace />} />
                                            <Route path="reports" element={<Reports />} />
                                            <Route path="time-tracking" element={<TimeTracking />} />
                                            <Route path="ai" element={<AiCommandCenter />} />
                                            <Route path="testing" element={<Testing />} />
                                            <Route path="testing/builds" element={<TestBuilds />} />
                                            <Route path="qa" element={<Navigate to="/testing" replace />} />
                                            <Route path="bugs" element={<Navigate to="/testing" replace />} />
                                            <Route path="github" element={<GitHubIntegration />} />
                                            <Route path="google-sheets" element={<GoogleSheets />} />
                                            <Route path="docs" element={<Documentation />} />
                                            <Route path="settings" element={<Settings />} />
                                            <Route path="team" element={<Navigate to="/" replace />} />
                                            <Route path="*" element={<NotFound />} />
                                        </Route>
                                    </Route>
                                </Routes>
                            </WorkspaceProvider>
                        </AuthProvider>
                    </BrowserRouter>
                </ConfirmProvider>
            </ToastProvider>
        </ThemeProvider>
    </StrictMode>,
);
