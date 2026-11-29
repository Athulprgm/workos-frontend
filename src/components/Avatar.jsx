/**
 * Design-system avatar: renders the member's initials on a soft, deterministic
 * accent tile instead of a random stock photo. Works in both themes.
 */
const PALETTE = [
    'bg-[#e9efd8] text-[#42560a] dark:bg-[#3d4326] dark:text-[#d8f95a]',
    'bg-[#e3ecf5] text-[#33506b] dark:bg-[#263241] dark:text-[#8cb8e8]',
    'bg-[#ece4f4] text-[#4a3672] dark:bg-[#2f2a3f] dark:text-[#b3a3e8]',
    'bg-[#f2e7d9] text-[#6b4a1e] dark:bg-[#40341f] dark:text-[#e0b878]',
    'bg-[#e2f0ec] text-[#2f5c4d] dark:bg-[#223a33] dark:text-[#7dd0b4]',
];

export function initialsFrom(name) {
    const parts = String(name || '')
        .trim()
        .split(/[\s@._-]+/)
        .filter(Boolean);

    if (parts.length === 0) return '?';
    if (parts.length === 1) {
        return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function paletteFor(name) {
    const seed = String(name || '')
        .split('')
        .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 997, 7);
    return PALETTE[seed % PALETTE.length];
}

export default function Avatar({ name = '', className = '', title }) {
    const initials = initialsFrom(name);

    return (
        <span
            title={title}
            aria-hidden={title ? undefined : true}
            aria-label={title ? undefined : initials}
            className={`inline-grid place-items-center rounded-full font-bold uppercase tracking-tight select-none ${paletteFor(name)} ${className}`}
        >
            {initials}
        </span>
    );
}
