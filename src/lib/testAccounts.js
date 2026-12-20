export function testAccounts(credentials) {
    if (Array.isArray(credentials)) return credentials;
    if (Array.isArray(credentials?.accounts)) return credentials.accounts;
    return credentials?.username || credentials?.password ? [{ ...credentials, label: 'Test account' }] : [];
}
