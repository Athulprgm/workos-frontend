import { Fragment, useState } from 'react';
import { Badge, Button, Card, Field } from '../components/ui';

const DOCS = [
    {
        id: 'arch',
        title: 'System Architecture & Stack',
        category: 'Architecture',
        updated: 'Oct 2026',
        summary: 'Overview of WorkOS monolithic core and modern decoupled React frontend.',
        content: `### Architecture Topology

WorkOS is structured as a high-performance developer operating system:
- **Backend**: Laravel 13.35 running on PHP 8.4 with strict Eloquent typing, Form Requests, and Sanctum token authorization.
- **Frontend**: React 19.3 Single Page Application bundled with Vite 8.3 and Tailwind CSS 4 design tokens.
- **Database**: MariaDB / MySQL 8.x with InnoDB engines, UTF8MB4 charset, and full foreign-key constraints.
- **Testing Isolation**: PHPUnit feature tests execute against in-memory SQLite to guarantee the live database remains isolated.`,
    },
    {
        id: 'api-auth',
        title: 'API Authentication & Rate Limiting',
        category: 'API Reference',
        updated: 'Oct 2026',
        summary: 'Sanctum bearer token conventions, Form Requests, and middleware priority.',
        content: `### Auth & Rate Limiting Contract

All authenticated endpoints require an Authorization header:
\`\`\`http
Authorization: Bearer <sanctum_personal_access_token>
\`\`\`

#### Rate Limiting Architecture
- **Global API Limiter**: 120 requests/minute per client IP.
- **Login Brute-Force Limiter**: 5 attempts/minute per IP + email combination.
- **Middleware Ordering**: \`ThrottleRequests\` is prioritized ahead of \`Authenticate\` in \`bootstrap/app.php\` so unauthenticated probes cannot bypass rate limit counters.`,
    },
    {
        id: 'database-schema',
        title: 'Database Schema & Constraints',
        category: 'Database',
        updated: 'Oct 2026',
        summary: 'Entity relational model for projects, tasks, dependencies, and tags.',
        content: `### Entity Schema

- **Projects**: \`id\`, \`user_id\`, \`name\`, \`slug\`, \`status\`, \`tech_stack\` (JSON), timestamps.
- **Tasks**: \`id\`, \`project_id\`, \`assignee_id\`, \`title\`, \`status\`, \`priority\`, \`due_at\`, \`completed_at\`.
- **Task Dependencies**: \`task_id\`, \`depends_on_task_id\` (enforces directed acyclic graphs to prevent circular locks).
- **Tags & Taggables**: Polymorphic tag indexing.`,
    },
    {
        id: 'runbook-cache',
        title: 'Operational Runbook: Stale Cache Clearing',
        category: 'Runbooks',
        updated: 'Oct 2026',
        summary: 'Troubleshooting guide when configuration caching overrides environment variables.',
        content: `### Stale Config Resolution

If \`php artisan test\` reports SQLite connection errors or attempts connecting to non-test databases:
1. Clear artisan config cache:
\`\`\`bash
php artisan config:clear
php artisan route:clear
php artisan view:clear
\`\`\`
2. Verify local environment status:
\`\`\`bash
php artisan about
\`\`\`
Ensure \`Environment\` reports \`local\` and \`Config\` reports \`NOT CACHED\`.`,
    },
];

/* ------------------------------------------------------------------ */
/* Minimal markdown renderer                                          */
/* Supports: ###/#### headings, ``` fenced code, - / 1. lists,        */
/* **bold**, `inline code`. Everything else renders as a paragraph.   */
/* ------------------------------------------------------------------ */

function renderInline(text, keyPrefix) {
    const nodes = [];
    let buffer = '';
    let index = 0;
    const tokens = /^(?:(\*\*[^*]+\*\*)|(`[^`]+`))/.exec(text.slice(index));

    while (index < text.length) {
        const match = /^(\*\*[^*]+\*\*|`[^`]+`)/.exec(text.slice(index));
        if (match) {
            if (buffer) {
                nodes.push(buffer);
                buffer = '';
            }
            const [token] = match;
            if (token.startsWith('**')) {
                nodes.push(
                    <strong key={`${keyPrefix}-b-${index}`} className="font-bold text-ink-bright">
                        {token.slice(2, -2)}
                    </strong>,
                );
            } else {
                nodes.push(
                    <code
                        key={`${keyPrefix}-c-${index}`}
                        className="rounded-md border border-line bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink-bright"
                    >
                        {token.slice(1, -1)}
                    </code>,
                );
            }
            index += token.length;
        } else {
            buffer += text[index];
            index += 1;
        }
    }

    if (buffer) nodes.push(buffer);
    return <Fragment key={keyPrefix}>{nodes}</Fragment>;
}

function renderMarkdown(content) {
    const lines = content.split('\n');
    const blocks = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];

        if (line.trim() === '') {
            i += 1;
            continue;
        }

        // Fenced code block
        if (line.trim().startsWith('```')) {
            const codeLines = [];
            i += 1;
            while (i < lines.length && !lines[i].trim().startsWith('```')) {
                codeLines.push(lines[i]);
                i += 1;
            }
            i += 1; // closing fence
            blocks.push(
                <pre
                    key={`code-${i}`}
                    className="overflow-x-auto rounded-xl border border-line bg-surface p-4 font-mono text-[11px] leading-relaxed text-ink-bright"
                >
                    {codeLines.join('\n')}
                </pre>,
            );
            continue;
        }

        // Headings
        if (line.startsWith('####')) {
            blocks.push(
                <h4 key={`h-${i}`} className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    {renderInline(line.replace(/^#{4,5}\s*/, ''), `h-${i}`)}
                </h4>,
            );
            i += 1;
            continue;
        }
        if (line.startsWith('###')) {
            blocks.push(
                <h3 key={`h-${i}`} className="text-sm font-extrabold tracking-tight text-ink-bright">
                    {renderInline(line.replace(/^#{3}\s*/, ''), `h-${i}`)}
                </h3>,
            );
            i += 1;
            continue;
        }

        // Lists (- and 1.)
        const bulletMatch = /^[-*]\s+/.exec(line);
        const orderedMatch = /^\d+\.\s+/.exec(line);
        if (bulletMatch || orderedMatch) {
            const ordered = Boolean(orderedMatch);
            const items = [];
            while (i < lines.length) {
                const current = lines[i];
                const currentMatch = ordered ? /^\d+\.\s+/.exec(current) : /^[-*]\s+/.exec(current);
                if (!currentMatch) break;
                items.push(current.slice(currentMatch[0].length));
                i += 1;
            }
            const ListTag = ordered ? 'ol' : 'ul';
            blocks.push(
                <ListTag
                    key={`list-${i}`}
                    className={`space-y-1.5 text-xs text-ink/90 leading-relaxed ${ordered ? 'list-decimal' : 'list-disc'} pl-4 marker:text-muted`}
                >
                    {items.map((item, idx) => (
                        <li key={idx}>{renderInline(item, `li-${i}-${idx}`)}</li>
                    ))}
                </ListTag>,
            );
            continue;
        }

        // Paragraph
        blocks.push(
            <p key={`p-${i}`} className="text-xs text-ink/90 leading-relaxed">
                {renderInline(line, `p-${i}`)}
            </p>,
        );
        i += 1;
    }

    return blocks;
}

export default function Documentation() {
    const [search, setSearch] = useState('');
    const [selectedDoc, setSelectedDoc] = useState(DOCS[0]);
    const [copied, setCopied] = useState(false);

    const filteredDocs = DOCS.filter(
        (d) =>
            d.title.toLowerCase().includes(search.toLowerCase()) ||
            d.summary.toLowerCase().includes(search.toLowerCase()) ||
            d.category.toLowerCase().includes(search.toLowerCase()),
    );

    function copySnippet() {
        navigator.clipboard?.writeText(selectedDoc.content);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    }

    return (
        <div className="flex flex-col gap-6">
            <div>
                <h1 className="text-lg font-semibold tracking-tight text-ink">WorkOS Documentation & Runbooks</h1>
                <p className="mt-1 text-sm text-muted">
                    Engineering architecture, API specifications, database schema, and operational incident guides.
                </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
                <div className="flex flex-col gap-3">
                    <Field
                        label="Search Documentation"
                        id="doc-search"
                        placeholder="Search topics, APIs, or runbooks..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />

                    <div className="flex flex-col gap-2 mt-1">
                        {filteredDocs.map((doc) => (
                            <button
                                key={doc.id}
                                type="button"
                                onClick={() => setSelectedDoc(doc)}
                                className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                                    selectedDoc.id === doc.id
                                        ? 'border-accent bg-accent/10 shadow-xs'
                                        : 'border-line bg-panel hover:bg-panel-hover'
                                }`}
                            >
                                <div className="mb-1.5">
                                    <Badge tone={selectedDoc.id === doc.id ? 'soft' : 'neutral'}>{doc.category}</Badge>
                                </div>
                                <span className="block text-xs font-semibold text-ink">{doc.title}</span>
                                <p className="text-[11px] text-muted mt-1 line-clamp-2">{doc.summary}</p>
                            </button>
                        ))}
                        {filteredDocs.length === 0 && (
                            <p className="px-1 py-6 text-center text-[11px] text-muted">No documentation matches your search.</p>
                        )}
                    </div>
                </div>

                <div className="lg:col-span-2">
                    <Card
                        title={selectedDoc.title}
                        description={`Category: ${selectedDoc.category} · Last updated: ${selectedDoc.updated}`}
                        actions={
                            <Button variant="secondary" onClick={copySnippet} className="text-xs px-2.5 py-1">
                                {copied ? 'Copied' : 'Copy Markdown'}
                            </Button>
                        }
                    >
                        <div className="mt-4 space-y-4 border-t border-line pt-4">{renderMarkdown(selectedDoc.content)}</div>
                    </Card>
                </div>
            </div>
        </div>
    );
}
