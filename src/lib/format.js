/**
 * Turn an enum value such as `in_progress` into `In progress`.
 */
export function humanise(value) {
    if (!value) {
        return '';
    }

    const spaced = String(value).replace(/_/g, ' ');

    return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function formatDate(value) {
    if (!value) {
        return null;
    }

    return new Date(value).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

/**
 * Priority is ordered rather than alphabetical, so it needs its own ranking.
 */
export const PRIORITY_WEIGHT = { urgent: 4, high: 3, medium: 2, low: 1 };
