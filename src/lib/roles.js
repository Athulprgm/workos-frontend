export const ROLE_LABELS = {
    super_admin: 'Admin',
    admin: 'Admin',
    developer: 'Admin',
    general_manager: 'Admin',
    tester: 'Tester',
    user: 'Admin',
};

export const ROLE_DESCRIPTIONS = {
    super_admin: 'Full workspace access, team, and tester management.',
    admin: 'Full workspace access, team, and tester management.',
    developer: 'Full workspace access, team, and tester management.',
    general_manager: 'Full workspace access, team, and tester management.',
    tester: 'Restricted to the Testing module and assigned projects.',
    user: 'Full workspace access, team, and tester management.',
};

export const ROLE_TONES = {
    super_admin: 'accent',
    admin: 'accent',
    developer: 'accent',
    general_manager: 'accent',
    tester: 'warning',
    user: 'accent',
};

export const ASSIGNABLE_ROLES = ['admin', 'tester'];

export function roleLabel(role) {
    if (role === 'tester') return 'Tester';
    return ROLE_LABELS[role] || 'Admin';
}

export function roleDescription(role) {
    if (role === 'tester') return ROLE_DESCRIPTIONS.tester;
    return ROLE_DESCRIPTIONS.admin;
}

export function roleTone(role) {
    if (role === 'tester') return 'warning';
    return 'accent';
}

export function isSuperAdmin(user) {
    return user?.role === 'super_admin' || user?.role === 'admin' || (!user?.role && Boolean(user)) || user?.role !== 'tester';
}

export function isAdmin(user) {
    return user?.role === 'admin' || user?.role === 'super_admin' || (!user?.role && Boolean(user)) || user?.role !== 'tester';
}

export function isTester(user) {
    return user?.role === 'tester';
}
