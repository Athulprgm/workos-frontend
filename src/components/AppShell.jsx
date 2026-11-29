import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
    LayoutDashboard,
    Building2,
    FolderKanban,
    CheckSquare,
    Calendar,
    BarChart3,
    BrainCircuit,
    BookOpen,
    Settings,
    Search,
    ChevronDown,
    X,
    Check,
    Menu,
    TestTube,
    GitBranch,
    FileSpreadsheet,
    FileText,
    LogOut,
    Mail,
    Sun,
    Moon,
    Command,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { isAdmin, isSuperAdmin, roleLabel } from '../lib/roles';
import { useTheme } from '../lib/theme';
import { useWorkspace } from '../lib/workspace';
import JujuAssistant from './JujuAssistant';
import Avatar from './Avatar';

const NAV_ITEMS = [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard },
    { label: 'Workspace', to: '/workspaces', icon: Building2 },
    { label: 'Projects', to: '/projects', icon: FolderKanban },
    { label: 'Tasks', to: '/tasks', icon: CheckSquare },
    { label: 'Mailbox', to: '/mailbox', icon: Mail },
    { label: 'Reports', to: '/reports', icon: BarChart3 },
    { label: 'Calendar', to: '/calendar', icon: Calendar },
    { label: 'Testing', to: '/testing', icon: TestTube },
    { label: 'GitHub', to: '/github', icon: GitBranch },
    { label: 'Google Sheets', to: '/google-sheets', icon: FileSpreadsheet },
    { label: 'Dashboard AI', to: '/ai', icon: BrainCircuit, badge: 'LIVE', badgeColor: 'bg-[#d8f95a] text-[#111317]' },
    { label: 'Docs', to: '/docs', icon: BookOpen },
    { label: 'Settings', to: '/settings', icon: Settings },
];

/* Grouped premium sidebar: quiet uppercase section labels between item clusters. */
const NAV_SECTIONS = [
    { label: null, items: ['Dashboard'] },
    { label: 'Manage', items: ['Workspace', 'Projects', 'Tasks'] },
    { label: 'Track', items: ['Mailbox', 'Reports', 'Calendar'] },
    { label: 'Integrations', items: ['Testing', 'GitHub', 'Google Sheets'] },
    { label: 'Intelligence', items: ['Dashboard AI'] },
    { label: 'System', items: ['Docs', 'Settings'] },
];

function BrandMark({ className = 'h-9 w-9' }) {
    return (
        <span
            className={`${className} inline-grid shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#fbffa3] via-[#d8f95a] to-[#a8d94f] shadow-sm ring-1 ring-black/10 dark:ring-white/10`}
        >
            <Command className="h-4 w-4 text-[#111317]" strokeWidth={2.75} />
        </span>
    );
}

function WorkspaceSelect() {
    const { workspaces, currentWorkspace, currentWorkspaceId, switchWorkspace } = useWorkspace();
    const [open, setOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        function handleClickOutside(event) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                aria-expanded={open}
                className="mt-2.5 flex w-full items-center gap-2 rounded-xl border border-line bg-surface-subtle px-3 py-2 text-xs font-semibold text-muted transition-colors hover:border-line-strong hover:text-ink cursor-pointer"
            >
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 flex-1 truncate text-left">{currentWorkspace?.name || 'All Workspaces'}</span>
                <ChevronDown className={`h-3 w-3 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="absolute left-0 top-full mt-2 w-56 border border-line bg-panel p-2 shadow-xl z-50 rounded-2xl animate-fade-in">
                    <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted">Switch Workspace</p>
                    <div className="flex flex-col gap-1 mt-1">
                        <button
                            type="button"
                            onClick={() => {
                                switchWorkspace('all');
                                setOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-1.5 text-xs rounded-xl cursor-pointer ${
                                currentWorkspaceId === 'all' ? 'bg-[#d8f95a] text-black font-bold' : 'hover:bg-surface-subtle text-muted'
                            }`}
                        >
                            <span>All Workspaces</span>
                            {currentWorkspaceId === 'all' && <Check className="h-3.5 w-3.5" />}
                        </button>
                        {workspaces.map((ws) => (
                            <button
                                key={ws.id}
                                type="button"
                                onClick={() => {
                                    switchWorkspace(ws.id);
                                    setOpen(false);
                                }}
                                className={`w-full flex items-center justify-between px-3 py-1.5 text-xs rounded-xl cursor-pointer ${
                                    String(ws.id) === String(currentWorkspaceId) ? 'bg-[#d8f95a] text-black font-bold' : 'hover:bg-surface-subtle text-muted'
                                }`}
                            >
                                <div className="flex items-center gap-2 truncate">
                                    <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: ws.color || '#d8f95a' }} />
                                    <span className="truncate">{ws.name}</span>
                                </div>
                                {String(ws.id) === String(currentWorkspaceId) && <Check className="h-3.5 w-3.5" />}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export default function AppShell() {
    const { user, logout } = useAuth();
    const { isDark, toggleTheme } = useTheme();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [mailboxUnread, setMailboxUnread] = useState(0);
    const location = useLocation();
    const navigate = useNavigate();
    const isDashboard = location.pathname === '/';
    const isAi = location.pathname === '/ai';
    const isTester = user?.role === 'tester';

    useEffect(() => {
        if (isTester || !user) return;
        let cancelled = false;

        async function refreshUnread() {
            try {
                const res = await api.mailbox.status();
                if (!cancelled) {
                    setMailboxUnread(res?.data?.counts?.unread || 0);
                }
            } catch {
                // Non-critical sidebar badge; ignore transient errors.
            }
        }

        refreshUnread();
        window.addEventListener('mailbox-updated', refreshUnread);
        const timer = window.setInterval(refreshUnread, 60_000);

        return () => {
            cancelled = true;
            window.removeEventListener('mailbox-updated', refreshUnread);
            window.clearInterval(timer);
        };
    }, [isTester, user]);

    const navItems = NAV_ITEMS.filter((item) => {
        if (isTester) {
            return item.to === '/testing';
        }

        return !item.adminOnly || isSuperAdmin(user);
    }).map((item) => {
        if (item.to === '/mailbox' && mailboxUnread > 0) {
            return {
                ...item,
                badge: mailboxUnread > 99 ? '99+' : String(mailboxUnread),
                badgeColor: 'bg-[#d8f95a] text-[#111317]',
            };
        }
        return item;
    });

    const activeItem = navItems.find((item) => (item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)));
    const pageTitle = activeItem ? activeItem.label : 'WorkOS';

    async function handleLogout() {
        await logout();
        navigate('/login', { replace: true });
    }

    return (
        <div className="min-h-screen bg-surface flex flex-col lg:flex-row gap-5 items-stretch pt-safe pb-safe pl-safe pr-safe px-3 sm:p-5 lg:p-6">
            {/* Mobile Header Bar */}
            <div className="lg:hidden flex items-center justify-between p-4 island-card shadow-sm">
                <div className="flex items-center gap-2.5">
                    <BrandMark className="h-8 w-8" />
                    <span className="font-bold text-base tracking-tight text-ink-bright">WorkOS</span>
                </div>
                <div className="flex items-center gap-2">
                    <ThemeToggle isDark={isDark} toggleTheme={toggleTheme} compact />
                    <button
                        type="button"
                        onClick={() => setMobileOpen((prev) => !prev)}
                        className="p-2 rounded-xl bg-surface-subtle border border-line text-ink cursor-pointer hover:bg-panel transition-colors"
                        aria-label="Toggle menu"
                    >
                        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </button>
                </div>
            </div>

            {/* Mobile Backdrop Overlay */}
            {mobileOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden animate-fade-in"
                    onClick={() => setMobileOpen(false)}
                    aria-hidden="true"
                />
            )}

            <aside
                className={`fixed lg:sticky top-3 lg:top-6 bottom-3 lg:bottom-auto left-3 lg:left-auto lg:self-start lg:h-[calc(100vh-3rem)] shrink-0 z-50 lg:z-30 w-72 lg:w-64 xl:w-72 island-card p-5 lg:p-6 flex flex-col justify-between transition-transform duration-300 ${
                    mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-[110%] lg:translate-x-0'
                }`}
            >
                <div className="flex flex-col min-h-0">
                    <div className="flex items-center justify-between pb-5">
                        <button type="button" onClick={() => navigate('/')} className="flex items-center gap-2.5 cursor-pointer">
                            <BrandMark />
                            <span className="leading-none text-left">
                                <span className="block font-extrabold text-lg tracking-tight text-ink-bright">WorkOS</span>
                                <span className="mt-0.5 block text-[9px] font-bold uppercase tracking-[0.18em] text-muted-dim">
                                    Engineering OS
                                </span>
                            </span>
                        </button>
                        {mobileOpen && (
                            <button type="button" onClick={() => setMobileOpen(false)} className="p-1.5 text-muted hover:text-ink lg:hidden cursor-pointer">
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </div>

                    <div className="mb-4 rounded-2xl border border-line bg-panel p-3 shadow-2xs">
                        <div className="flex items-center gap-3">
                            <div className="relative shrink-0">
                                <Avatar
                                    name={user?.name}
                                    title={user?.name}
                                    className="h-10 w-10 text-[13px] ring-2 ring-surface-subtle"
                                />
                                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-[#d8f95a] border-2 border-white dark:border-[#1b1e25]" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-bold tracking-tight text-ink-bright">
                                    {user?.name || 'Workspace member'}
                                </p>
                                <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-muted">
                                    {roleLabel(user?.role)}
                                    {isTester ? ' · Testing only' : ''}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-line bg-surface-subtle text-muted transition-colors hover:border-danger/30 hover:text-danger cursor-pointer"
                                title="Sign out"
                                aria-label="Sign out"
                            >
                                <LogOut className="h-3.5 w-3.5" />
                            </button>
                        </div>
                        {!isTester && <WorkspaceSelect />}
                    </div>

                    <nav className="flex flex-1 flex-col gap-4 overflow-y-auto min-h-0 pr-1 no-scrollbar">
                        {NAV_SECTIONS.map((section) => {
                            const items = navItems.filter((item) => section.items.includes(item.label));
                            if (items.length === 0) return null;

                            return (
                                <div key={section.label || 'primary'} className="flex flex-col gap-0.5">
                                    {section.label && (
                                        <p className="px-3.5 pb-1 text-[9px] font-bold uppercase tracking-[0.14em] text-muted-dim">
                                            {section.label}
                                        </p>
                                    )}
                                    {items.map((item) => {
                                        const isActive = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
                                        const IconComponent = item.icon;

                                        return (
                                            <NavLink
                                                key={item.label}
                                                to={item.to}
                                                end={item.to === '/'}
                                                onClick={() => setMobileOpen(false)}
                                                className={`group flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                                                    isActive
                                                        ? 'bg-[#d8f95a] text-[#111317] shadow-xs'
                                                        : 'font-medium text-muted hover:text-ink hover:bg-surface-subtle'
                                                }`}
                                            >
                                                <span className="flex min-w-0 items-center gap-3">
                                                    <IconComponent
                                                        className={`h-4 w-4 shrink-0 transition-colors ${
                                                            isActive ? 'text-[#111317]' : 'text-muted-dim group-hover:text-ink'
                                                        }`}
                                                    />
                                                    <span className="truncate">{item.label}</span>
                                                </span>
                                                {item.badge && (
                                                    <span
                                                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${item.badgeColor || 'bg-surface-subtle text-muted'}`}
                                                    >
                                                        {item.badge}
                                                    </span>
                                                )}
                                            </NavLink>
                                        );
                                    })}
                                </div>
                            );
                        })}
                    </nav>
                </div>
            </aside>

            <div className="flex-1 flex flex-col min-w-0">
                <header className="island-card px-4 sm:px-6 py-3 mb-5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-3">
                        <span className="text-sm font-extrabold tracking-tight text-ink-bright hidden sm:inline">
                            {pageTitle}
                        </span>
                        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-subtle border border-line text-xs text-muted w-64 focus-within:border-line-strong focus-within:w-72 transition-all">
                            <Search className="h-3.5 w-3.5 shrink-0" />
                            <input
                                type="text"
                                placeholder="Search workspace..."
                                className="w-full bg-transparent text-xs text-ink placeholder:text-muted focus:outline-none"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5 ml-auto">
                        <ThemeToggle isDark={isDark} toggleTheme={toggleTheme} />
                        {!isTester && (
                            <NavLink
                                to="/settings"
                                className="h-9 w-9 rounded-full bg-surface-subtle border border-line grid place-items-center text-muted hover:text-ink hover:bg-panel transition-colors"
                                title="Settings"
                                aria-label="Settings"
                            >
                                <Settings className="h-4 w-4" />
                            </NavLink>
                        )}
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="h-9 w-9 rounded-full bg-surface-subtle border border-line grid place-items-center text-muted hover:text-danger hover:bg-panel transition-colors cursor-pointer"
                            title="Sign out"
                            aria-label="Sign out"
                        >
                            <LogOut className="h-4 w-4" />
                        </button>
                    </div>
                </header>

                <main className="flex-1 min-w-0 animate-fade-in pb-12">
                    <Outlet />
                </main>
            </div>

            {!isAi && !isTester && <JujuAssistant />}
        </div>
    );
}

function ThemeToggle({ isDark, toggleTheme, compact = false }) {
    if (compact) {
        return (
            <button
                type="button"
                onClick={toggleTheme}
                className="h-9 w-9 rounded-xl bg-surface-subtle border border-line grid place-items-center text-muted hover:text-ink cursor-pointer"
                aria-label="Toggle theme"
            >
                {isDark ? <Moon className="h-4 w-4 text-[#d8f95a]" /> : <Sun className="h-4 w-4 text-amber-500" />}
            </button>
        );
    }

    return (
        <div className="flex items-center rounded-full bg-surface-subtle border border-line p-1 text-xs shadow-xs">
            <button
                type="button"
                onClick={() => isDark && toggleTheme()}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-all ${
                    !isDark ? 'bg-panel text-[#111317] shadow-xs' : 'text-muted hover:text-ink'
                }`}
            >
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                <span>Light</span>
            </button>
            <button
                type="button"
                onClick={() => !isDark && toggleTheme()}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-all ${
                    isDark ? 'bg-panel text-white shadow-xs' : 'text-muted hover:text-ink'
                }`}
            >
                <Moon className="h-3.5 w-3.5 text-[#d8f95a]" />
                <span>Dark</span>
            </button>
        </div>
    );
}
