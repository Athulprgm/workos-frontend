import { testAccounts } from '../lib/testAccounts';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    AlertTriangle,
    Bug,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    CircleDot,
    Copy,
    Download,
    ExternalLink,
    Eye,
    FileSpreadsheet,
    FileText,
    Image,
    ImagePlus,
    Info,
    KeyRound,
    Pencil,
    Plus,
    RefreshCw,
    RotateCcw,
    ShieldCheck,
    Sparkles,
    TestTube,
    Trash2,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import {
    Alert,
    Badge,
    Button,
    Card,
    EmptyState,
    Field,
    Modal,
    SearchField,
    Select,
    Spinner,
    Stat,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableHeader,
    TableRow,
    Tabs,
    Textarea,
} from '../components/ui';
import { useConfirm } from '../components/ConfirmModal';
import { useToast } from '../components/Toast';
import { api, resolveApiAssetUrl } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate, humanise } from '../lib/format';

const PRIORITY_TONES = { critical: 'danger', high: 'warning', medium: 'accent', low: 'neutral' };
const STATUS_TONES = {
    open: 'danger',
    in_progress: 'warning',
    fixed: 'success',
    not_fixed: 'danger',
    reopen: 'purple',
    retesting: 'accent',
    closed: 'neutral',
};
const BUG_STATUSES = ['open', 'in_progress', 'fixed', 'not_fixed', 'reopen', 'retesting', 'closed'];
const ACCEPTED_SCREENSHOT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;

const EMPTY_BUG = {
    project_id: '',
    title: '',
    module: '',
    details: '',
    priority: 'medium',
    status: 'open',
    tester_id: '',
    tester_name: '',
    testing_notes: '',
    validated: false,
};

export default function Testing() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const { user } = useAuth();
    const isTester = user?.role === 'tester';
    const confirm = useConfirm();
    const toast = useToast();

    const [tab, setTab] = useState('bugs');
    const [projects, setProjects] = useState([]);
    const [projectsLoading, setProjectsLoading] = useState(true);
    const [projectId, setProjectId] = useState('');
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [priorityFilter, setPriorityFilter] = useState('');
    const [page, setPage] = useState(1);

    const [bugs, setBugs] = useState([]);
    const [meta, setMeta] = useState(null);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const bugsRequestRef = useRef(0);
    const statsRequestRef = useRef(0);
    const credentialsRequestRef = useRef(0);

    const [projectCredentials, setProjectCredentials] = useState(null);
    const [credentialsLoading, setCredentialsLoading] = useState(false);
    const [credentialsError, setCredentialsError] = useState(null);

    const [bugModal, setBugModal] = useState(null);
    const [bugForm, setBugForm] = useState(EMPTY_BUG);
    const [bugErrors, setBugErrors] = useState({});
    const [savingBug, setSavingBug] = useState(false);
    const [screenshotFile, setScreenshotFile] = useState(null);
    const [screenshotPreviewUrl, setScreenshotPreviewUrl] = useState(null);
    const [removeExistingScreenshot, setRemoveExistingScreenshot] = useState(false);
    const [viewingBug, setViewingBug] = useState(null);
    const [lightboxBug, setLightboxBug] = useState(null);

    const [invitations, setInvitations] = useState([]);
    const [invitationsLoading, setInvitationsLoading] = useState(false);
    const [inviteModal, setInviteModal] = useState(false);
    const [inviteForm, setInviteForm] = useState({ name: '', email: '', project_ids: [], expires_at: '' });
    const [inviteErrors, setInviteErrors] = useState({});
    const [savingInvite, setSavingInvite] = useState(false);
    const [generatedKey, setGeneratedKey] = useState(null);
    const [editingAccess, setEditingAccess] = useState(null);
    const [accessProjectIds, setAccessProjectIds] = useState([]);
    const [savingAccess, setSavingAccess] = useState(false);
    const [accessError, setAccessError] = useState(null);
    const [exportAction, setExportAction] = useState(null);
    const [googleSheetModal, setGoogleSheetModal] = useState(false);
    const selectedProject = projects.find((project) => String(project.id) === String(projectId)) || projects[0];

    const loadProjects = useCallback(async () => {
        setProjectsLoading(true);
        try {
            const res = await api.testing.projects();
            const projs = res.data || [];
            setProjects(projs);
            if (isTester && projs.length > 0) {
                setProjectId((current) => current || String(projs[0].id));
            }
        } catch (err) {
            setError(err.message || 'Failed to load your authorized projects.');
        } finally {
            setProjectsLoading(false);
        }
    }, [isTester]);

    const loadStats = useCallback(async () => {
        const requestId = ++statsRequestRef.current;
        try {
            const res = await api.testing.stats(projectId ? { project_id: projectId } : {});
            if (requestId === statsRequestRef.current) {
                setStats(res.data);
            }
        } catch (err) {
            if (requestId === statsRequestRef.current) {
                toast.error(err.message || 'Failed to load bug statistics.');
            }
        }
    }, [projectId, toast]);

    const loadBugs = useCallback(async () => {
        const requestId = ++bugsRequestRef.current;
        setLoading(true);
        setError(null);
        try {
            const res = await api.testing.bugs.list({
                search: search || undefined,
                status: statusFilter || undefined,
                priority: priorityFilter || undefined,
                project_id: projectId || undefined,
                page,
                per_page: 15,
            });
            if (requestId === bugsRequestRef.current) {
                setBugs(res.data || []);
                setMeta(res.meta || null);
            }
        } catch (err) {
            if (requestId === bugsRequestRef.current) {
                setError(err.message || 'Failed to load bugs.');
            }
        } finally {
            if (requestId === bugsRequestRef.current) {
                setLoading(false);
            }
        }
    }, [search, statusFilter, priorityFilter, projectId, page]);

    const loadInvitations = useCallback(async () => {
        if (isTester) return;
        setInvitationsLoading(true);
        try {
            const res = await api.testing.invitations.list();
            setInvitations(res.data || []);
        } catch (err) {
            toast.error(err.message || 'Failed to load tester invitations.');
        } finally {
            setInvitationsLoading(false);
        }
    }, [isTester, toast]);

    useEffect(() => {
        const linkedProject = searchParams.get('project');
        const linkedBug = searchParams.get('bug');
        if (linkedProject && !projectId) {
            setProjectId(linkedProject);
        }
        if (linkedBug) {
            api.testing.bugs.get(linkedBug)
                .then((res) => {
                    if (res?.data) {
                        setViewingBug(res.data);
                    }
                })
                .catch((err) => {
                    toast.error(err.message || 'Could not open the linked bug.');
                })
                .finally(() => {
                    const next = new URLSearchParams(searchParams);
                    next.delete('bug');
                    setSearchParams(next, { replace: true });
                });
        }
        // Only run when query params change.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchParams]);

    useEffect(() => {
        loadProjects();
    }, [loadProjects]);

    useEffect(() => {
        loadStats();
    }, [loadStats]);

    useEffect(() => {
        const timer = setTimeout(loadBugs, 250);
        return () => clearTimeout(timer);
    }, [loadBugs]);

    useEffect(() => {
        loadInvitations();
    }, [loadInvitations]);

    useEffect(() => {
        setPage(1);
    }, [search, statusFilter, priorityFilter, projectId]);

    useEffect(() => {
        credentialsRequestRef.current += 1;
        setProjectCredentials(null);
        setCredentialsError(null);
        setCredentialsLoading(false);
    }, [selectedProject?.id]);

    async function toggleProjectCredentials() {
        if (!selectedProject) return;
        if (projectCredentials !== null) {
            setProjectCredentials(null);
            setCredentialsError(null);
            return;
        }
        const requestId = ++credentialsRequestRef.current;
        setCredentialsLoading(true);
        setCredentialsError(null);
        try {
            const res = await api.testing.projectCredentials(selectedProject.id);
            if (requestId === credentialsRequestRef.current) {
                setProjectCredentials(res.data ?? []);
            }
        } catch (err) {
            if (requestId === credentialsRequestRef.current) {
                setCredentialsError(err.message || 'Failed to load test account credentials.');
                toast.error(err.message || 'Failed to load test account credentials.');
            }
        } finally {
            if (requestId === credentialsRequestRef.current) {
                setCredentialsLoading(false);
            }
        }
    }

    const testerOptions = useMemo(
        () => invitations.filter((invite) => invite.tester_user_id),
        [invitations],
    );

    const clearScreenshotSelection = useCallback(() => {
        setScreenshotFile(null);
        setScreenshotPreviewUrl((current) => {
            if (current) {
                URL.revokeObjectURL(current);
            }
            return null;
        });
    }, []);

    useEffect(() => () => {
        if (screenshotPreviewUrl) {
            URL.revokeObjectURL(screenshotPreviewUrl);
        }
    }, [screenshotPreviewUrl]);

    function closeBugModal() {
        setBugModal(null);
        setBugErrors({});
        clearScreenshotSelection();
        setRemoveExistingScreenshot(false);
    }

    function applyScreenshotFile(file) {
        if (!file) return;

        if (!ACCEPTED_SCREENSHOT_TYPES.includes(file.type)) {
            setBugErrors((current) => ({
                ...current,
                screenshot: ['Please select a PNG, JPG, WEBP, or GIF image.'],
            }));
            return;
        }

        if (file.size > MAX_SCREENSHOT_BYTES) {
            setBugErrors((current) => ({
                ...current,
                screenshot: ['Screenshot must be 5 MB or smaller.'],
            }));
            return;
        }

        setBugErrors((current) => {
            if (!current.screenshot) return current;
            const next = { ...current };
            delete next.screenshot;
            return next;
        });

        setScreenshotFile(file);
        setRemoveExistingScreenshot(false);
        setScreenshotPreviewUrl((current) => {
            if (current) {
                URL.revokeObjectURL(current);
            }
            return URL.createObjectURL(file);
        });
    }

    function handleScreenshotInputChange(event) {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) {
            applyScreenshotFile(file);
        }
    }

    function handleBugFormPaste(event) {
        const items = Array.from(event.clipboardData?.items || []);
        const imageItem = items.find((item) => item.kind === 'file' && item.type.startsWith('image/'));
        if (!imageItem) return;

        const file = imageItem.getAsFile();
        if (!file) return;

        event.preventDefault();
        const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
        const namedFile = file.name && file.name !== 'image.png'
            ? file
            : new File([file], `screenshot.${ext}`, { type: file.type });
        applyScreenshotFile(namedFile);
    }

    function openCreateBug() {
        setBugErrors({});
        clearScreenshotSelection();
        setRemoveExistingScreenshot(false);
        setBugForm({
            ...EMPTY_BUG,
            project_id: projectId || (projects[0]?.id ?? ''),
        });
        setBugModal('create');
    }

    function openEditBug(bug) {
        setBugErrors({});
        clearScreenshotSelection();
        setRemoveExistingScreenshot(false);
        setBugForm({
            project_id: bug.project_id,
            title: bug.title,
            module: bug.module || '',
            details: bug.details || '',
            priority: bug.priority,
            status: bug.status,
            tester_id: bug.tester_id || '',
            tester_name: bug.tester_name_raw ?? (bug.tester_id ? '' : bug.tester_name || ''),
            testing_notes: bug.testing_notes || '',
            validated: Boolean(bug.validated),
        });
        setBugModal(bug);
    }

    async function submitBug(event) {
        event.preventDefault();
        setSavingBug(true);
        setBugErrors({});
        setError(null);

        let payload;
        if (screenshotFile) {
            const formData = new FormData();
            formData.append('project_id', String(Number(bugForm.project_id)));
            formData.append('title', bugForm.title);
            formData.append('module', bugForm.module || '');
            formData.append('details', bugForm.details || '');
            formData.append('priority', bugForm.priority);
            formData.append('status', bugForm.status);
            formData.append('testing_notes', bugForm.testing_notes || '');
            formData.append('validated', bugForm.validated ? '1' : '0');
            if (bugForm.tester_id) {
                formData.append('tester_id', String(Number(bugForm.tester_id)));
            }
            if (bugForm.tester_name) {
                formData.append('tester_name', bugForm.tester_name);
            }
            formData.append('screenshot', screenshotFile);
            payload = formData;
        } else {
            payload = {
                project_id: Number(bugForm.project_id),
                title: bugForm.title,
                module: bugForm.module || null,
                details: bugForm.details || null,
                priority: bugForm.priority,
                status: bugForm.status,
                testing_notes: bugForm.testing_notes || null,
                validated: bugForm.validated,
                tester_id: bugForm.tester_id ? Number(bugForm.tester_id) : null,
                tester_name: bugForm.tester_name || null,
                ...(bugModal !== 'create' && removeExistingScreenshot ? { remove_screenshot: true } : {}),
            };
        }

        try {
            if (bugModal === 'create') {
                await api.testing.bugs.create(payload);
                toast.success('Bug recorded successfully.');
            } else {
                await api.testing.bugs.update(bugModal.id, payload);
                toast.success(`Bug ${bugModal.bug_id} updated.`);
            }
            closeBugModal();
            await Promise.all([loadBugs(), loadStats()]);
        } catch (err) {
            setBugErrors(err.errors ?? {});
            setError(err.message || 'Could not save the bug.');
            toast.error(err.message || 'Could not save the bug.');
        } finally {
            setSavingBug(false);
        }
    }

    async function deleteBug(bug) {
        const ok = await confirm({
            title: 'Delete Bug',
            message: `Delete ${bug.bug_id} — "${bug.title}"? This cannot be undone.`,
            confirmText: 'Delete Bug',
            tone: 'danger',
        });
        if (!ok) return;

        try {
            await api.testing.bugs.remove(bug.id);
            toast.success(`${bug.bug_id} deleted.`);
            setViewingBug(null);
            await Promise.all([loadBugs(), loadStats()]);
        } catch (err) {
            setError(err.message || 'Failed to delete the bug.');
            toast.error(err.message || 'Failed to delete the bug.');
        }
    }

    async function toggleValidated(bug) {
        try {
            const res = await api.testing.bugs.update(bug.id, { validated: !bug.validated });
            toast.success(`Validation updated for ${bug.bug_id}.`);
            if (viewingBug?.id === bug.id && res?.data) {
                setViewingBug(res.data);
            }
            await Promise.all([loadBugs(), loadStats()]);
        } catch (err) {
            setError(err.message || 'Failed to update validation.');
            toast.error(err.message || 'Failed to update validation.');
        }
    }

    function closeInviteModal() {
        setInviteModal(false);
        setInviteErrors({});
        setInviteForm({ name: '', email: '', project_ids: [], expires_at: '' });
    }

    async function createInvitation(event) {
        event.preventDefault();
        setSavingInvite(true);
        setInviteErrors({});

        try {
            const res = await api.testing.invitations.create({
                name: inviteForm.name,
                email: inviteForm.email,
                project_ids: inviteForm.project_ids.map(Number),
                expires_at: inviteForm.expires_at || null,
            });
            setGeneratedKey({
                key: res.access_key,
                name: res.data?.name || inviteForm.name,
                email: res.data?.email || inviteForm.email,
                loginUrl: res.login_url || `${window.location.origin}/login?portal=tester`,
                emailStatus: res.email_status || null,
            });
            closeInviteModal();
            toast.success(
                res.email_status === 'sent'
                    ? 'Tester invited and email sent. Copy the access key now.'
                    : 'Tester invitation created. Copy the access key now.',
            );
            await loadInvitations();
        } catch (err) {
            setInviteErrors(err.errors ?? {});
            setError(err.message || 'Failed to create the tester invitation.');
            toast.error(err.message || 'Failed to create the tester invitation.');
        } finally {
            setSavingInvite(false);
        }
    }

    async function rotateKey(invitation) {
        const ok = await confirm({
            title: 'Rotate Access Key',
            message: `Rotate ${invitation.name}'s access key? Their current sessions will be revoked.`,
            confirmText: 'Rotate Key',
            tone: 'warning',
        });
        if (!ok) return;

        try {
            const res = await api.testing.invitations.rotateKey(invitation.id);
            setGeneratedKey({
                key: res.access_key,
                name: res.data?.name || invitation.name,
                email: res.data?.email || invitation.email,
                loginUrl: res.login_url || `${window.location.origin}/login?portal=tester`,
                emailStatus: res.email_status || null,
            });
            toast.success('Access key rotated. Previous key revoked.');
            await loadInvitations();
        } catch (err) {
            setError(err.message || 'Failed to rotate the key.');
            toast.error(err.message || 'Failed to rotate the key.');
        }
    }

    async function revokeInvitation(invitation) {
        const ok = await confirm({
            title: 'Revoke Tester Access',
            message: `Revoke ${invitation.name}'s tester access? Existing sessions will be terminated.`,
            confirmText: 'Revoke Access',
            tone: 'danger',
        });
        if (!ok) return;

        try {
            await api.testing.invitations.revoke(invitation.id);
            toast.success(`${invitation.name}'s tester access was revoked.`);
            await loadInvitations();
        } catch (err) {
            setError(err.message || 'Failed to revoke access.');
            toast.error(err.message || 'Failed to revoke access.');
        }
    }

    function openAccessEditor(invitation) {
        setAccessError(null);
        setEditingAccess(invitation);
        setAccessProjectIds((invitation.project_ids || []).map(Number));
    }

    async function saveAccess(event) {
        event.preventDefault();
        setSavingAccess(true);
        setAccessError(null);
        try {
            await api.testing.invitations.update(editingAccess.id, { project_ids: accessProjectIds });
            setEditingAccess(null);
            toast.success('Authorized projects updated.');
            await loadInvitations();
        } catch (err) {
            setAccessError(err.message || 'Failed to update project access.');
            toast.error(err.message || 'Failed to update project access.');
        } finally {
            setSavingAccess(false);
        }
    }

    function toggleProject(formKey, id) {
        setInviteForm((current) => ({
            ...current,
            [formKey]: current[formKey].includes(id)
                ? current[formKey].filter((projectId) => projectId !== id)
                : [...current[formKey], id],
        }));
    }

    async function copyToClipboard(value) {
        if (!value) return false;
        if (navigator.clipboard?.writeText) {
            try {
                await navigator.clipboard.writeText(value);
                return true;
            } catch {
                // Fall back to execCommand below for non-secure or restricted contexts.
            }
        }
        try {
            const textarea = document.createElement('textarea');
            textarea.value = value;
            textarea.setAttribute('readonly', '');
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            const copied = document.execCommand('copy');
            document.body.removeChild(textarea);
            return copied;
        } catch {
            return false;
        }
    }

    async function copyKey() {
        const keyValue = typeof generatedKey === 'string' ? generatedKey : generatedKey?.key;
        const ok = await copyToClipboard(keyValue);
        if (ok) {
            toast.success('Access key copied to clipboard.');
        } else {
            toast.error('Could not copy the access key. Please copy it manually.');
        }
    }

    async function copyText(value, label = 'Value') {
        if (!value) return;
        const ok = await copyToClipboard(value);
        if (ok) {
            toast.success(`${label} copied to clipboard.`);
        } else {
            toast.error(`Could not copy ${label.toLowerCase()}. Please copy it manually.`);
        }
    }

    const hasActiveFilters = Boolean(search || statusFilter || priorityFilter || (!isTester && projectId));

    function clearFilters() {
        setSearch('');
        setStatusFilter('');
        setPriorityFilter('');
        if (!isTester) {
            setProjectId('');
        }
    }

    const navTabs = useMemo(() => {
        const items = [
            {
                id: 'bugs',
                label: 'Bug register',
                icon: <Bug className="h-3.5 w-3.5" />,
                badge: stats?.total ?? meta?.total,
            },
            {
                id: 'notes',
                label: 'Tester notes',
                icon: <FileText className="h-3.5 w-3.5" />,
            },
        ];
        if (!isTester) {
            items.push({
                id: 'testers',
                label: 'Tester access',
                icon: <Users className="h-3.5 w-3.5" />,
                badge: invitations.length > 0 ? invitations.length : undefined,
            });
        }
        return items;
    }, [isTester, stats?.total, meta?.total, invitations.length]);

    const totalPages = meta?.last_page || 1;
    const totalRecords = meta?.total ?? bugs.length;
    const recordRange = meta?.from && meta?.to ? `Showing ${meta.from}–${meta.to} of ${totalRecords}` : `${totalRecords} ${totalRecords === 1 ? 'record' : 'records'}`;

    async function fetchAllExportBugs() {
        const all = [];
        const baseParams = {
            search: search || undefined,
            status: statusFilter || undefined,
            priority: priorityFilter || undefined,
            project_id: projectId || undefined,
            per_page: 100,
        };

        const first = await api.testing.bugs.list({ ...baseParams, page: 1 });
        all.push(...(first.data || []));
        const lastPage = first.meta?.last_page || 1;

        for (let nextPage = 2; nextPage <= lastPage; nextPage += 1) {
            const res = await api.testing.bugs.list({ ...baseParams, page: nextPage });
            all.push(...(res.data || []));
        }

        return all;
    }

    async function handleExportExcel() {
        setExportAction('excel');
        try {
            const dataToExport = await fetchAllExportBugs();
            if (dataToExport.length === 0) {
                toast.error('No bugs found to export.');
                return;
            }

            const escapeXml = (str) => {
                if (str === null || str === undefined) return '';
                return String(str)
                    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;')
                    .replace(/'/g, '&apos;');
            };

            let xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#1E293B" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="Cell">
   <Alignment ss:Vertical="Center"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Tester Bugs">
  <Table>
   <Column ss:Width="80"/>
   <Column ss:Width="50"/>
   <Column ss:Width="130"/>
   <Column ss:Width="110"/>
   <Column ss:Width="200"/>
   <Column ss:Width="250"/>
   <Column ss:Width="80"/>
   <Column ss:Width="90"/>
   <Column ss:Width="80"/>
   <Column ss:Width="120"/>
   <Column ss:Width="70"/>
   <Column ss:Width="110"/>
   <Column ss:Width="110"/>
   <Row ss:Height="24">
    <Cell ss:StyleID="Header"><Data ss:Type="String">Bug ID</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">No.</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Project</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Module</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Bug Title</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Details</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Priority</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Status</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Screenshot</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Tester</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Validated</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Created</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">Updated</Data></Cell>
   </Row>`;

            dataToExport.forEach((b) => {
                xml += `
   <Row>
    <Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(b.bug_id)}</Data></Cell>
    <Cell ss:StyleID="Cell"><Data ss:Type="Number">${b.number || 0}</Data></Cell>
    <Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(b.project?.name || '')}</Data></Cell>
    <Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(b.module || '')}</Data></Cell>
    <Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(b.title)}</Data></Cell>
    <Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(b.details || '')}</Data></Cell>
    <Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(humanise(b.priority))}</Data></Cell>
    <Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(humanise(b.status))}</Data></Cell>
    <Cell ss:StyleID="Cell"><Data ss:Type="String">${b.has_screenshot ? 'Yes' : 'No'}</Data></Cell>
    <Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(b.tester_name || '')}</Data></Cell>
    <Cell ss:StyleID="Cell"><Data ss:Type="String">${b.validated ? 'Yes' : 'No'}</Data></Cell>
    <Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(formatDate(b.created_at) || '')}</Data></Cell>
    <Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(formatDate(b.updated_at) || '')}</Data></Cell>
   </Row>`;
            });

            xml += `
  </Table>
 </Worksheet>
</Workbook>`;

            const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `workos-tester-bugs-${new Date().toISOString().slice(0, 10)}.xls`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            toast.success(`Exported ${dataToExport.length} bugs to Excel sheet.`);
        } catch (err) {
            toast.error('Failed to export Excel sheet: ' + err.message);
        } finally {
            setExportAction(null);
        }
    }

    async function handleDownloadGoogleSheetCsv() {
        setExportAction('csv');
        try {
            const dataToExport = await fetchAllExportBugs();
            if (dataToExport.length === 0) {
                toast.error('No bugs found to export.');
                return;
            }

            const clean = (val) => {
                if (val === null || val === undefined) return '';
                return String(val).replace(/"/g, '""');
            };

            const headers = ['Bug ID', 'Number', 'Project', 'Module', 'Bug Title', 'Details', 'Priority', 'Status', 'Screenshot', 'Tester', 'Validated', 'Created At', 'Updated At'];
            const rows = dataToExport.map((b) => [
                `"${clean(b.bug_id)}"`,
                b.number || '',
                `"${clean(b.project?.name || '')}"`,
                `"${clean(b.module || '')}"`,
                `"${clean(b.title)}"`,
                `"${clean(b.details || '')}"`,
                `"${clean(humanise(b.priority))}"`,
                `"${clean(humanise(b.status))}"`,
                b.has_screenshot ? 'Yes' : 'No',
                `"${clean(b.tester_name || '')}"`,
                b.validated ? 'Yes' : 'No',
                `"${clean(formatDate(b.created_at) || '')}"`,
                `"${clean(formatDate(b.updated_at) || '')}"`,
            ]);

            const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `workos-tester-bugs-googlesheets-${new Date().toISOString().slice(0, 10)}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            toast.success(`Exported ${dataToExport.length} bugs for Google Sheets.`);
        } catch (err) {
            toast.error('Failed to export Google Sheet CSV: ' + err.message);
        } finally {
            setExportAction(null);
        }
    }

    async function handleCopyForGoogleSheet() {
        setExportAction('copy');
        try {
            const dataToExport = await fetchAllExportBugs();
            if (dataToExport.length === 0) {
                toast.error('No bugs found to copy.');
                return;
            }

            const cleanTab = (val) => (val === null || val === undefined ? '' : String(val).replace(/\t/g, ' ').replace(/\r?\n/g, ' '));
            const headers = ['Bug ID', 'No', 'Project', 'Module', 'Bug Title', 'Details', 'Priority', 'Status', 'Screenshot', 'Tester', 'Validated', 'Created At', 'Updated At'];
            const rows = dataToExport.map((b) => [
                cleanTab(b.bug_id),
                b.number || '',
                cleanTab(b.project?.name || ''),
                cleanTab(b.module || ''),
                cleanTab(b.title),
                cleanTab(b.details || ''),
                humanise(b.priority),
                humanise(b.status),
                b.has_screenshot ? 'Yes' : 'No',
                cleanTab(b.tester_name || ''),
                b.validated ? 'Yes' : 'No',
                formatDate(b.created_at) || '',
                formatDate(b.updated_at) || '',
            ]);

            const tsvContent = [headers.join('\t'), ...rows.map((r) => r.join('\t'))].join('\n');
            const copied = await copyToClipboard(tsvContent);
            if (copied) {
                toast.success('Bugs table copied to clipboard! Paste directly into Google Sheets (Ctrl+V).');
            } else {
                toast.error('Clipboard access is unavailable. Try Download CSV instead.');
            }
        } catch (err) {
            toast.error('Failed to copy table: ' + err.message);
        } finally {
            setExportAction(null);
        }
    }

    return (
        <div className="flex flex-col gap-5 animate-fade-in">
            <div className="flex flex-col gap-4 border-b border-line/60 pb-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-panel text-accent-text shadow-xs">
                                <Bug className="h-4.5 w-4.5" />
                            </span>
                            <h1 className="text-xl font-extrabold tracking-tight text-ink-bright">Testing &amp; Bug Management</h1>
                            {isTester && <Badge tone="accent">Tester access</Badge>}
                        </div>
                        <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-muted">
                            {isTester
                                ? 'You can manage bugs only for the projects the workspace owner assigned to you.'
                                : 'Record, triage, validate, and track defects across your authorized projects.'}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {!isTester && (
                            <Button
                                variant="secondary"
                                onClick={() => navigate(projectId ? `/testing/fix-prompt?project=${encodeURIComponent(projectId)}` : '/testing/fix-prompt')}
                            >
                                <Sparkles className="h-3.5 w-3.5" /> Fix prompt
                            </Button>
                        )}
                        <Button variant="secondary" onClick={() => navigate('/testing/builds')}>
                            <TestTube className="h-3.5 w-3.5" /> Test builds
                        </Button>
                        {tab === 'bugs' && (
                            <Button
                                onClick={openCreateBug}
                                disabled={!projectsLoading && projects.length === 0}
                                title={!projectsLoading && projects.length === 0 ? 'No authorized projects available yet' : undefined}
                            >
                                <Plus className="h-3.5 w-3.5" /> New bug
                            </Button>
                        )}
                        {tab === 'testers' && !isTester && (
                            <Button onClick={() => { setInviteModal(true); setInviteErrors({}); }}>
                                <UserPlus className="h-3.5 w-3.5" /> Invite tester
                            </Button>
                        )}
                    </div>
                </div>

                <div>
                    <Tabs tabs={navTabs} activeTab={tab} onChange={setTab} />
                </div>
            </div>

            {error && (
                <Alert tone="error" className="flex items-center justify-between gap-3">
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => setError(null)}
                        className="shrink-0 rounded-full p-1 text-current/70 hover:bg-black/5 hover:text-current dark:hover:bg-white/10 cursor-pointer"
                        aria-label="Dismiss error"
                    >
                        <X className="h-3.5 w-3.5" />
                    </button>
                </Alert>
            )}

            {generatedKey && (() => {
                const keyValue = typeof generatedKey === 'string' ? generatedKey : generatedKey.key;
                const keyMeta = typeof generatedKey === 'object' ? generatedKey : null;
                return (
                    <Alert tone="info" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-ink-bright">
                                <KeyRound className="h-3.5 w-3.5 text-accent-text" /> Tester access key (shown once)
                                {keyMeta?.name && (
                                    <span className="font-normal text-muted">— {keyMeta.name}{keyMeta.email ? ` (${keyMeta.email})` : ''}</span>
                                )}
                            </p>
                            <code className="mt-2 block break-all rounded-xl border border-line bg-panel px-3 py-2 font-mono text-[11px] font-semibold text-ink-bright">
                                {keyValue}
                            </code>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                                <span>
                                    {keyMeta?.emailStatus === 'sent'
                                        ? 'Invitation email was sent. Only a hash is stored on the server.'
                                        : keyMeta?.emailStatus === 'failed'
                                            ? 'Email delivery failed — send this key over a secure channel.'
                                            : 'Send this over a secure channel. Only a hash is stored on the server.'}
                                </span>
                                {keyMeta?.loginUrl && (
                                    <button
                                        type="button"
                                        onClick={() => copyText(keyMeta.loginUrl, 'Tester login link')}
                                        className="inline-flex items-center gap-1 font-semibold text-accent-text hover:underline cursor-pointer"
                                    >
                                        <Copy className="h-3 w-3" /> Copy login link
                                    </button>
                                )}
                            </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-2">
                            <Button size="sm" variant="secondary" onClick={copyKey}>
                                <Copy className="h-3.5 w-3.5" /> Copy key
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setGeneratedKey(null)}>
                                Done
                            </Button>
                        </div>
                    </Alert>
                );
            })()}

            {tab === 'notes' && (
                <Card
                    title="Project tester handoff"
                    description={
                        selectedProject
                            ? `Access details, credentials, and QA instructions for ${selectedProject.name}.`
                            : 'Select a project to view its testing environment and credentials.'
                    }
                    actions={
                        projects.length > 0 && (
                            <Select
                                id="notes-project"
                                aria-label="Select project"
                                value={selectedProject?.id ?? ''}
                                onChange={(event) => setProjectId(event.target.value)}
                                className="w-full min-w-[200px] sm:w-64"
                            >
                                {projects.map((project) => (
                                    <option key={project.id} value={project.id}>{project.name}</option>
                                ))}
                            </Select>
                        )
                    }
                >
                    {projectsLoading ? (
                        <div className="flex justify-center py-12">
                            <Spinner label="Loading projects" className="h-5 w-5 text-accent-text" />
                        </div>
                    ) : !selectedProject ? (
                        <EmptyState
                            title="No projects available"
                            description="No authorized projects have been assigned to this account yet."
                            icon={<FileText className="mx-auto h-5 w-5" />}
                        />
                    ) : (() => {
                        const accounts = projectCredentials !== null ? testAccounts(projectCredentials) : [];
                        const hasCredentials = Boolean(selectedProject.has_testing_credentials);
                        const hasDetails = Boolean(
                            selectedProject.testing_url ||
                            selectedProject.testing_base_url ||
                            hasCredentials ||
                            selectedProject.testing_modules?.length > 0 ||
                            selectedProject.testing_notes,
                        );

                        if (!hasDetails) {
                            return (
                                <EmptyState
                                    title="No handoff details yet"
                                    description={`No testing URLs, credentials, or QA notes have been added for ${selectedProject.name}.`}
                                    icon={<FileText className="mx-auto h-5 w-5" />}
                                />
                            );
                        }

                        return (
                            <div className="grid gap-3.5 sm:grid-cols-2">
                                {selectedProject.testing_url && (
                                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface-subtle/60 p-4 transition-colors hover:border-line-strong">
                                        <div className="min-w-0">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Test application</p>
                                            <a
                                                href={selectedProject.testing_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="mt-1 inline-flex max-w-full items-center gap-1.5 text-xs font-semibold text-accent-text hover:underline"
                                            >
                                                <span className="truncate">{selectedProject.testing_url}</span>
                                                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                            </a>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => copyText(selectedProject.testing_url, 'Test URL')}
                                            className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-line bg-panel text-muted hover:border-line-strong hover:text-ink-bright cursor-pointer transition-colors"
                                            title="Copy URL"
                                            aria-label="Copy test application URL"
                                        >
                                            <Copy className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                )}

                                {selectedProject.testing_base_url && (
                                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface-subtle/60 p-4 transition-colors hover:border-line-strong">
                                        <div className="min-w-0">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Base / API URL</p>
                                            <a
                                                href={selectedProject.testing_base_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="mt-1 block truncate text-xs font-semibold text-accent-text hover:underline"
                                            >
                                                {selectedProject.testing_base_url}
                                            </a>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => copyText(selectedProject.testing_base_url, 'Base API URL')}
                                            className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-line bg-panel text-muted hover:border-line-strong hover:text-ink-bright cursor-pointer transition-colors"
                                            title="Copy API URL"
                                            aria-label="Copy base API URL"
                                        >
                                            <Copy className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                )}

                                {hasCredentials && (
                                    <div className="rounded-2xl border border-line bg-surface-subtle/60 p-4 sm:col-span-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Test account credentials</p>
                                                <p className="mt-0.5 text-[11px] text-muted">Loaded on demand and never cached in the browser.</p>
                                            </div>
                                            <Button
                                                size="sm"
                                                variant="secondary"
                                                loading={credentialsLoading}
                                                onClick={toggleProjectCredentials}
                                            >
                                                <KeyRound className="h-3.5 w-3.5" />
                                                {projectCredentials !== null ? 'Hide credentials' : 'View credentials'}
                                            </Button>
                                        </div>
                                        {credentialsError && (
                                            <Alert tone="error" className="mt-3">{credentialsError}</Alert>
                                        )}
                                        {projectCredentials !== null && (
                                            accounts.length > 0 ? (
                                                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                                    {accounts.map((account, index) => (
                                                        <section key={`${account.label || 'account'}-${index}`} className="space-y-2.5 rounded-2xl border border-line bg-panel p-4 text-xs">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <h3 className="font-bold text-ink-bright">{account.label || `Test account ${index + 1}`}</h3>
                                                                <Badge tone="neutral">Test account</Badge>
                                                            </div>
                                                            {account.username && (
                                                                <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-subtle/60 px-3 py-2">
                                                                    <div className="min-w-0">
                                                                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted">Username</span>
                                                                        <code className="block truncate font-mono text-xs text-ink-bright">{account.username}</code>
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => copyText(account.username, 'Username')}
                                                                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-panel text-muted hover:border-line-strong hover:text-ink-bright cursor-pointer"
                                                                        title="Copy username"
                                                                        aria-label={`Copy username for ${account.label || 'test account'}`}
                                                                    >
                                                                        <Copy className="h-3 w-3" />
                                                                    </button>
                                                                </div>
                                                            )}
                                                            {account.password && (
                                                                <details className="group rounded-xl border border-line bg-surface-subtle/60 px-3 py-2">
                                                                    <summary className="cursor-pointer select-none text-[11px] font-semibold text-accent-text hover:underline">
                                                                        Show password
                                                                    </summary>
                                                                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-line/60 pt-2">
                                                                        <code className="min-w-0 break-all font-mono text-xs text-ink-bright">{account.password}</code>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => copyText(account.password, 'Password')}
                                                                            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-panel text-muted hover:border-line-strong hover:text-ink-bright cursor-pointer"
                                                                            title="Copy password"
                                                                            aria-label={`Copy password for ${account.label || 'test account'}`}
                                                                        >
                                                                            <Copy className="h-3 w-3" />
                                                                        </button>
                                                                    </div>
                                                                </details>
                                                            )}
                                                        </section>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="mt-3 text-xs text-muted">No test account entries were found for this project.</p>
                                            )
                                        )}
                                    </div>
                                )}

                                {selectedProject.testing_modules?.length > 0 && (
                                    <div className="rounded-2xl border border-line bg-surface-subtle/60 p-4 sm:col-span-2">
                                        <p className="mb-2.5 text-[10px] font-bold uppercase tracking-wider text-muted">Modules in scope</p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {selectedProject.testing_modules.map((module) => (
                                                <Badge key={module} tone="soft">{module}</Badge>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {selectedProject.testing_notes && (
                                    <div className="rounded-2xl border border-line bg-surface-subtle/60 p-4 sm:col-span-2">
                                        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">Build notes &amp; instructions</p>
                                        <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink">{selectedProject.testing_notes}</p>
                                    </div>
                                )}
                            </div>
                        );
                    })()}
                </Card>
            )}
            {tab === 'bugs' && (
                <>
                    <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
                        <Stat
                            label="Total bugs"
                            value={stats?.total ?? '—'}
                            hint={`${projects.length} authorized ${projects.length === 1 ? 'project' : 'projects'}`}
                            icon={Bug}
                        />
                        <Stat
                            label="Open"
                            value={stats?.open ?? '—'}
                            hint={`${stats?.by_status?.in_progress ?? 0} in progress`}
                            icon={CircleDot}
                        />
                        <Stat
                            label="Critical priority"
                            value={stats?.by_priority?.critical ?? '—'}
                            hint="Needs immediate attention"
                            tone={stats?.by_priority?.critical > 0 ? 'danger' : 'neutral'}
                            icon={AlertTriangle}
                        />
                        <Stat
                            label="Validated"
                            value={stats?.validated ?? '—'}
                            hint={`${stats?.unvalidated ?? 0} awaiting validation`}
                            tone="success"
                            icon={ShieldCheck}
                        />
                    </div>

                    <Card
                        title="Bug register"
                        description="Search and filter defects across authorized projects."
                        actions={
                            <>
                                {meta && (
                                    <span className="inline-flex items-center rounded-full border border-line bg-surface-subtle px-2.5 py-1 text-[11px] font-semibold text-muted tabular-nums">
                                        {totalRecords} {totalRecords === 1 ? 'record' : 'records'}
                                    </span>
                                )}
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={handleExportExcel}
                                    loading={exportAction === 'excel'}
                                    disabled={exportAction !== null && exportAction !== 'excel'}
                                    title="Export bug table to Microsoft Excel sheet (.xls)"
                                >
                                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" /> Excel Sheet
                                </Button>
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => setGoogleSheetModal(true)}
                                    loading={exportAction === 'csv' || exportAction === 'copy'}
                                    disabled={exportAction === 'excel'}
                                    title="Export bug table for Google Sheets"
                                >
                                    <Download className="h-3.5 w-3.5 text-accent-text" /> Google Sheet
                                </Button>
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => Promise.all([loadBugs(), loadStats()])}
                                    loading={loading}
                                >
                                    <RefreshCw className="h-3.5 w-3.5" /> Refresh
                                </Button>
                            </>
                        }
                    >
                        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
                            <div className="sm:col-span-2 lg:col-span-3 2xl:col-span-2">
                                <label htmlFor="bug-search" className="mb-1.5 block text-[11px] font-semibold text-muted">
                                    Search
                                </label>
                                <SearchField
                                    id="bug-search"
                                    value={search}
                                    onChange={(value) => setSearch(value)}
                                    placeholder="Bug ID, title, module, details, project…"
                                    onClear={() => setSearch('')}
                                    inputClassName="rounded-2xl py-2.5 text-sm"
                                />
                            </div>
                            <Select label="Project" id="bug-project" value={projectId} onChange={(event) => setProjectId(event.target.value)}>
                                <option value="">All authorized projects</option>
                                {projects.map((project) => (
                                    <option key={project.id} value={project.id}>{project.name}</option>
                                ))}
                            </Select>
                            <Select label="Status" id="bug-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                                <option value="">All statuses</option>
                                {BUG_STATUSES.map((status) => (
                                    <option key={status} value={status}>{humanise(status)}</option>
                                ))}
                            </Select>
                            <Select label="Priority" id="bug-priority" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)}>
                                <option value="">All priorities</option>
                                {['critical', 'high', 'medium', 'low'].map((priority) => (
                                    <option key={priority} value={priority}>{humanise(priority)}</option>
                                ))}
                            </Select>
                        </div>

                        {hasActiveFilters && (
                            <div className="mt-3 flex items-center justify-end">
                                <Button size="sm" variant="ghost" onClick={clearFilters}>
                                    <RotateCcw className="h-3 w-3" /> Clear filters
                                </Button>
                            </div>
                        )}

                        <div className="mt-4">
                            {loading ? (
                                <div className="flex justify-center py-12">
                                    <Spinner label="Loading bugs" className="h-5 w-5 text-accent-text" />
                                </div>
                            ) : bugs.length === 0 ? (
                                <EmptyState
                                    title={projectsLoading ? 'Loading projects…' : 'No bugs found'}
                                    description={
                                        projects.length === 0
                                            ? 'No projects are authorized for this account yet.'
                                            : hasActiveFilters
                                                ? 'No defects match your active filters. Try clearing them.'
                                                : 'Record the first bug for this project to get started.'
                                    }
                                    icon={<Bug className="mx-auto h-5 w-5" />}
                                >
                                    {hasActiveFilters ? (
                                        <Button size="sm" variant="secondary" onClick={clearFilters}>
                                            <RotateCcw className="h-3.5 w-3.5" /> Clear filters
                                        </Button>
                                    ) : projects.length > 0 ? (
                                        <Button size="sm" onClick={openCreateBug}>
                                            <Plus className="h-3.5 w-3.5" /> New bug
                                        </Button>
                                    ) : null}
                                </EmptyState>
                            ) : (
                                <TableContainer>
                                    <Table className="min-w-[820px] [&_th]:px-3 [&_td]:px-3 [&_th]:py-3 [&_td]:py-3">
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="whitespace-nowrap">Bug ID</TableHead>
                                                <TableHead>Project</TableHead>
                                                <TableHead>Module</TableHead>
                                                <TableHead className="min-w-[220px]">Bug</TableHead>
                                                <TableHead className="whitespace-nowrap">Priority</TableHead>
                                                <TableHead className="whitespace-nowrap">Status</TableHead>
                                                <TableHead className="whitespace-nowrap">Screenshot</TableHead>
                                                <TableHead className="whitespace-nowrap">Tester</TableHead>
                                                <TableHead className="whitespace-nowrap">Updated</TableHead>
                                                <TableHead align="right" className="whitespace-nowrap">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {bugs.map((bug) => {
                                                const screenshotSrc = resolveApiAssetUrl(bug.screenshot_url);
                                                return (
                                                    <TableRow key={bug.id}>
                                                        <TableCell className="whitespace-nowrap">
                                                            <div className="font-mono text-xs font-bold text-accent-text">{bug.bug_id}</div>
                                                            <div className="font-mono text-[10px] text-muted-dim">#{bug.number}</div>
                                                        </TableCell>
                                                        <TableCell className="max-w-[130px]">
                                                            <span className="block truncate font-medium text-ink" title={bug.project?.name || ''}>{bug.project?.name || '—'}</span>
                                                        </TableCell>
                                                        <TableCell className="max-w-[110px]">
                                                            <span className="block truncate text-muted" title={bug.module || ''}>{bug.module || '—'}</span>
                                                        </TableCell>
                                                        <TableCell className="max-w-[240px]">
                                                            <div className="flex min-w-0 items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setViewingBug(bug)}
                                                                    title={bug.title}
                                                                    className="min-w-0 truncate text-left font-semibold text-ink-bright hover:text-accent-text cursor-pointer transition-colors"
                                                                >
                                                                    {bug.title}
                                                                </button>
                                                                {bug.validated && (
                                                                    <span className="shrink-0 text-emerald-600 dark:text-emerald-400" title="Validated">
                                                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {bug.details && (
                                                                <p className="mt-0.5 truncate text-[11px] text-muted" title={bug.details}>{bug.details}</p>
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="whitespace-nowrap">
                                                            <Badge tone={PRIORITY_TONES[bug.priority] || 'neutral'}>{humanise(bug.priority)}</Badge>
                                                        </TableCell>
                                                        <TableCell className="whitespace-nowrap">
                                                            <Badge tone={STATUS_TONES[bug.status] || 'neutral'}>{humanise(bug.status)}</Badge>
                                                        </TableCell>
                                                        <TableCell className="whitespace-nowrap">
                                                            {screenshotSrc ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setLightboxBug(bug)}
                                                                    className="group inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-subtle/60 p-1 pr-2 text-[11px] font-medium text-ink hover:border-line-strong cursor-pointer transition-colors"
                                                                    title="View screenshot"
                                                                >
                                                                    <img
                                                                        src={screenshotSrc}
                                                                        alt={`${bug.bug_id} screenshot`}
                                                                        className="h-6 w-8 rounded object-cover"
                                                                    />
                                                                    <span className="text-muted group-hover:text-ink-bright">View</span>
                                                                </button>
                                                            ) : (
                                                                <span className="text-muted">—</span>
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="max-w-[120px] whitespace-nowrap">
                                                            <span className="block truncate text-muted">{bug.tester_name || '—'}</span>
                                                        </TableCell>
                                                        <TableCell className="whitespace-nowrap">
                                                            <div className="text-[11px] font-medium text-ink">{formatDate(bug.updated_at) || '—'}</div>
                                                            <div className="text-[10px] text-muted-dim">Created {formatDate(bug.created_at) || '—'}</div>
                                                        </TableCell>
                                                        <TableCell align="right" className="whitespace-nowrap">
                                                            <div className="inline-flex items-center justify-end gap-1">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setViewingBug(bug)}
                                                                    className="grid h-7 w-7 place-items-center rounded-lg border border-line bg-panel text-muted hover:border-line-strong hover:bg-surface-subtle hover:text-ink-bright cursor-pointer transition-colors"
                                                                    title="View bug details"
                                                                    aria-label={`View ${bug.bug_id}`}
                                                                >
                                                                    <Eye className="h-3.5 w-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditBug(bug)}
                                                                    className="grid h-7 w-7 place-items-center rounded-lg border border-line bg-panel text-muted hover:border-line-strong hover:bg-surface-subtle hover:text-ink-bright cursor-pointer transition-colors"
                                                                    title="Edit bug"
                                                                    aria-label={`Edit ${bug.bug_id}`}
                                                                >
                                                                    <Pencil className="h-3.5 w-3.5" />
                                                                </button>
                                                                {(bug.created_by?.id === user?.id || !isTester) && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => deleteBug(bug)}
                                                                        className="grid h-7 w-7 place-items-center rounded-lg border border-line bg-panel text-muted hover:border-danger/30 hover:bg-danger/10 hover:text-danger cursor-pointer transition-colors"
                                                                        title="Delete bug"
                                                                        aria-label={`Delete ${bug.bug_id}`}
                                                                    >
                                                                        <Trash2 className="h-3.5 w-3.5" />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            )}
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line/60 pt-3 text-xs text-muted">
                            <span className="tabular-nums">
                                {totalRecords > 0 ? `${recordRange} · Page ${meta?.current_page || 1} of ${totalPages}` : `Page 1 of 1`}
                            </span>
                            <div className="flex items-center gap-2">
                                <Button size="sm" variant="secondary" disabled={!meta || meta.current_page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
                                    <ChevronLeft className="h-3.5 w-3.5" /> Previous
                                </Button>
                                <Button size="sm" variant="secondary" disabled={!meta || meta.current_page >= totalPages} onClick={() => setPage((current) => current + 1)}>
                                    Next <ChevronRight className="h-3.5 w-3.5" />
                                </Button>
                            </div>
                        </div>
                    </Card>
                </>
            )}

            {tab === 'testers' && !isTester && (
                <Card
                    title="Tester access"
                    description="Each tester gets a unique access key scoped to selected projects. Keys are stored only as hashes."
                    actions={
                        <Button size="sm" variant="secondary" onClick={loadInvitations} loading={invitationsLoading}>
                            <RefreshCw className="h-3.5 w-3.5" /> Refresh
                        </Button>
                    }
                >
                    <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-line bg-surface-subtle/60 p-3.5 text-[11px] leading-relaxed text-muted">
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-text" />
                        <span>Tester accounts are server-side restricted to the Testing API. Revoking an invitation deletes the tester's active sessions immediately.</span>
                    </div>

                    {invitationsLoading ? (
                        <div className="flex justify-center py-8"><Spinner label="Loading testers" className="h-5 w-5 text-accent-text" /></div>
                    ) : invitations.length === 0 ? (
                        <EmptyState title="No testers invited" description="Invite a tester and assign the projects they may work on." icon={<KeyRound className="mx-auto h-5 w-5" />} />
                    ) : (
                        <TableContainer>
                            <Table className="min-w-[780px] [&_th]:px-3 [&_td]:px-3 [&_th]:py-3 [&_td]:py-3">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Tester</TableHead>
                                        <TableHead>Email</TableHead>
                                        <TableHead className="whitespace-nowrap">Status</TableHead>
                                        <TableHead className="whitespace-nowrap">Key</TableHead>
                                        <TableHead>Projects</TableHead>
                                        <TableHead className="whitespace-nowrap">Last login</TableHead>
                                        <TableHead align="right" className="whitespace-nowrap">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {invitations.map((invitation) => (
                                        <TableRow key={invitation.id}>
                                            <TableCell className="whitespace-nowrap font-semibold text-ink-bright">{invitation.name}</TableCell>
                                            <TableCell className="max-w-[200px] text-muted">
                                                <span className="block truncate" title={invitation.email}>{invitation.email}</span>
                                            </TableCell>
                                            <TableCell className="whitespace-nowrap">
                                                <Badge tone={invitation.status === 'active' ? 'success' : invitation.status === 'revoked' ? 'danger' : 'warning'}>
                                                    {invitation.status === 'pending' ? 'Invited' : humanise(invitation.status)}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="whitespace-nowrap font-mono text-muted">••••{invitation.key_hint}</TableCell>
                                            <TableCell className="max-w-[240px]">
                                                {(invitation.projects || []).length > 0 ? (
                                                    <div className="flex flex-wrap gap-1">
                                                        {invitation.projects.map((project) => (
                                                            <Badge key={project.id} tone="soft">{project.name}</Badge>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-muted">—</span>
                                                )}
                                            </TableCell>
                                            <TableCell className="whitespace-nowrap text-muted">{formatDate(invitation.last_used_at) || 'Never'}</TableCell>
                                            <TableCell align="right" className="whitespace-nowrap">
                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                    <Button size="sm" variant="ghost" onClick={() => openAccessEditor(invitation)}>Projects</Button>
                                                    {invitation.status !== 'revoked' && (
                                                        <>
                                                            <Button size="sm" variant="secondary" onClick={() => rotateKey(invitation)}>Rotate key</Button>
                                                            <Button size="sm" variant="danger" onClick={() => revokeInvitation(invitation)}>Revoke</Button>
                                                        </>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    )}
                </Card>
            )}

            {/* Bug create/edit modal */}
            <Modal
                isOpen={Boolean(bugModal)}
                onClose={closeBugModal}
                size="lg"
                title={bugModal === 'create' ? 'Record a bug' : `Edit ${bugModal?.bug_id || 'bug'}`}
                footer={
                    <>
                        <Button type="button" variant="secondary" onClick={closeBugModal}>Cancel</Button>
                        <Button type="submit" form="bug-modal-form" loading={savingBug}>
                            {bugModal === 'create' ? 'Create bug' : 'Save changes'}
                        </Button>
                    </>
                }
            >
                <form id="bug-modal-form" onSubmit={submitBug} onPaste={handleBugFormPaste} className="flex flex-col gap-4">
                    <Select
                        label="Project"
                        id="bug-form-project"
                        value={bugForm.project_id}
                        onChange={(event) => setBugForm({ ...bugForm, project_id: event.target.value })}
                        error={bugErrors.project_id?.[0]}
                        required
                    >
                        <option value="">Select an authorized project</option>
                        {projects.map((project) => (
                            <option key={project.id} value={project.id}>{project.name}</option>
                        ))}
                    </Select>

                    <div className="grid gap-3 sm:grid-cols-3">
                        <Field
                            label="Bug title"
                            id="bug-form-title"
                            value={bugForm.title}
                            onChange={(event) => setBugForm({ ...bugForm, title: event.target.value })}
                            error={bugErrors.title?.[0]}
                            placeholder="Short, specific summary of the failure"
                            className="sm:col-span-2"
                            required
                        />

                        <Field
                            label="Module (optional)"
                            id="bug-form-module"
                            value={bugForm.module}
                            onChange={(event) => setBugForm({ ...bugForm, module: event.target.value })}
                            error={bugErrors.module?.[0]}
                            placeholder="e.g. Auth, Checkout"
                        />
                    </div>

                    <Textarea
                        label="Bug details"
                        id="bug-form-details"
                        rows={3}
                        value={bugForm.details}
                        onChange={(event) => setBugForm({ ...bugForm, details: event.target.value })}
                        placeholder="Steps to reproduce, expected vs actual behaviour, environment…"
                        error={bugErrors.details?.[0]}
                    />

                    <div className="grid gap-3 sm:grid-cols-2">
                        <Select label="Priority" id="bug-form-priority" value={bugForm.priority} onChange={(event) => setBugForm({ ...bugForm, priority: event.target.value })}>
                            {['critical', 'high', 'medium', 'low'].map((priority) => (
                                <option key={priority} value={priority}>{humanise(priority)}</option>
                            ))}
                        </Select>
                        <Select label="Status" id="bug-form-status" value={bugForm.status} onChange={(event) => setBugForm({ ...bugForm, status: event.target.value })}>
                            {BUG_STATUSES.map((status) => (
                                <option key={status} value={status}>{humanise(status)}</option>
                            ))}
                        </Select>
                    </div>

                    {!isTester && (
                        <div className="grid items-start gap-3 sm:grid-cols-2">
                            <Select
                                label="Tester account"
                                id="bug-form-tester"
                                value={bugForm.tester_id}
                                onChange={(event) => setBugForm({ ...bugForm, tester_id: event.target.value })}
                                hint="Only activated tester accounts can be assigned."
                            >
                                <option value="">Unassigned</option>
                                {testerOptions.map((invitation) => (
                                    <option key={invitation.tester_user_id} value={invitation.tester_user_id}>
                                        {invitation.name} ({invitation.email})
                                    </option>
                                ))}
                            </Select>
                            <Field
                                label="Tester name (external)"
                                id="bug-form-tester-name"
                                value={bugForm.tester_name}
                                onChange={(event) => setBugForm({ ...bugForm, tester_name: event.target.value })}
                                placeholder="Optional display name"
                            />
                        </div>
                    )}

                    <Textarea
                        label="Testing notes"
                        id="bug-form-notes"
                        rows={3}
                        value={bugForm.testing_notes}
                        onChange={(event) => setBugForm({ ...bugForm, testing_notes: event.target.value })}
                        placeholder="Reproduction notes, validation result, environment…"
                    />

                    <div>
                        <label htmlFor="bug-form-screenshot" className="mb-1.5 block text-[11px] font-semibold text-muted">
                            Screenshot (optional)
                        </label>
                        <input
                            id="bug-form-screenshot"
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            onChange={handleScreenshotInputChange}
                            className="sr-only"
                        />
                        {(() => {
                            const existingScreenshotUrl = bugModal !== 'create' && !removeExistingScreenshot
                                ? resolveApiAssetUrl(bugModal?.screenshot_url)
                                : null;
                            const activePreviewUrl = screenshotPreviewUrl || existingScreenshotUrl;

                            if (activePreviewUrl) {
                                return (
                                    <div className="rounded-2xl border border-line bg-surface-subtle/60 p-3">
                                        <div className="overflow-hidden rounded-xl border border-line bg-panel">
                                            <img
                                                src={activePreviewUrl}
                                                alt="Bug screenshot preview"
                                                className="max-h-44 w-full object-contain"
                                            />
                                        </div>
                                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                            <span className="truncate font-medium text-muted">
                                                {screenshotFile ? screenshotFile.name : 'Current screenshot'}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <label
                                                    htmlFor="bug-form-screenshot"
                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-line bg-panel px-2.5 py-1 font-semibold text-ink hover:border-line-strong"
                                                >
                                                    <Image className="h-3 w-3" /> Replace
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (screenshotFile) {
                                                            clearScreenshotSelection();
                                                        } else {
                                                            setRemoveExistingScreenshot(true);
                                                        }
                                                    }}
                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-500/20 bg-rose-500/10 px-2.5 py-1 font-semibold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
                                                >
                                                    <X className="h-3 w-3" /> Remove
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            }

                            return (
                                <label
                                    htmlFor="bug-form-screenshot"
                                    className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line bg-surface-subtle/40 px-4 py-5 text-center transition-colors hover:border-line-strong hover:bg-surface-subtle/70"
                                >
                                    <ImagePlus className="h-5 w-5 text-muted" />
                                    <span className="text-xs font-semibold text-ink">Click to upload or paste a screenshot</span>
                                    <span className="text-[11px] text-muted">PNG, JPG, WEBP or GIF up to 5 MB (optional)</span>
                                </label>
                            );
                        })()}
                        {bugErrors.screenshot?.[0] && (
                            <p className="mt-1 text-xs font-medium text-danger">{bugErrors.screenshot[0]}</p>
                        )}
                    </div>

                    <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-ink">
                        <input
                            type="checkbox"
                            checked={bugForm.validated}
                            onChange={(event) => setBugForm({ ...bugForm, validated: event.target.checked })}
                            className="h-4 w-4 rounded border-line accent-[#111317] dark:accent-[#d8f95a]"
                        />
                        Mark as validated
                    </label>
                </form>
            </Modal>

            {/* Bug detail modal */}
            <Modal
                isOpen={Boolean(viewingBug)}
                onClose={() => setViewingBug(null)}
                size="lg"
                title={viewingBug ? `${viewingBug.bug_id} · ${viewingBug.title}` : ''}
            >
                {viewingBug && (
                    <div className="flex flex-col gap-4 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge tone={PRIORITY_TONES[viewingBug.priority] || 'neutral'}>{humanise(viewingBug.priority)}</Badge>
                            <Badge tone={STATUS_TONES[viewingBug.status] || 'neutral'}>{humanise(viewingBug.status)}</Badge>
                            <Badge tone={viewingBug.validated ? 'success' : 'neutral'}>
                                {viewingBug.validated ? 'Validated' : 'Not validated'}
                            </Badge>
                            {viewingBug.module && <Badge tone="soft">{viewingBug.module}</Badge>}
                            <span className="font-mono text-muted">{viewingBug.project?.name}</span>
                        </div>

                        <div className="rounded-2xl border border-line bg-surface-subtle/60 p-4">
                            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">Bug details</p>
                            <p className="whitespace-pre-wrap leading-relaxed text-ink">{viewingBug.details || 'No details recorded.'}</p>
                        </div>

                        {viewingBug.screenshot_url && (
                            <div className="rounded-2xl border border-line bg-surface-subtle/60 p-4">
                                <div className="mb-2 flex items-center justify-between gap-2">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Screenshot</p>
                                    <a
                                        href={resolveApiAssetUrl(viewingBug.screenshot_url)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent-text hover:underline"
                                    >
                                        Open full size <ExternalLink className="h-3 w-3" />
                                    </a>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setLightboxBug(viewingBug)}
                                    className="block w-full cursor-pointer overflow-hidden rounded-xl border border-line bg-panel transition-colors hover:border-line-strong"
                                >
                                    <img
                                        src={resolveApiAssetUrl(viewingBug.screenshot_url)}
                                        alt={`Screenshot for ${viewingBug.bug_id}`}
                                        className="max-h-72 w-full object-contain"
                                    />
                                </button>
                            </div>
                        )}

                        <div className="rounded-2xl border border-line bg-surface-subtle/60 p-4">
                            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">Testing notes &amp; validation</p>
                            <p className="whitespace-pre-wrap leading-relaxed text-ink">{viewingBug.testing_notes || 'No testing notes yet.'}</p>
                            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line/60 pt-2.5 text-[11px] text-muted">
                                <span>Tester: <strong className="font-semibold text-ink">{viewingBug.tester_name || 'Unassigned'}</strong></span>
                                <span>Created by: <strong className="font-semibold text-ink">{viewingBug.created_by?.name || '—'}</strong></span>
                                <span>Updated: <strong className="font-semibold text-ink">{formatDate(viewingBug.updated_at)}</strong></span>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-3">
                            {viewingBug.github_links?.length > 0 && (
                                <span className="mr-auto text-[11px] text-muted">
                                    {viewingBug.github_links.length} GitHub association(s)
                                </span>
                            )}
                            {(viewingBug.created_by?.id === user?.id || !isTester) && (
                                <Button size="sm" variant="danger" onClick={() => deleteBug(viewingBug)}>
                                    <Trash2 className="h-3.5 w-3.5" /> Delete
                                </Button>
                            )}
                            <Button size="sm" variant="secondary" onClick={() => { const bug = viewingBug; setViewingBug(null); openEditBug(bug); }}>
                                <Pencil className="h-3.5 w-3.5" /> Edit
                            </Button>
                            <Button size="sm" variant={viewingBug.validated ? 'secondary' : 'soft'} onClick={() => toggleValidated(viewingBug)}>
                                <ShieldCheck className="h-3.5 w-3.5" /> {viewingBug.validated ? 'Remove validation' : 'Validate'}
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Screenshot lightbox modal */}
            <Modal
                isOpen={Boolean(lightboxBug)}
                onClose={() => setLightboxBug(null)}
                size="xl"
                title={lightboxBug ? `${lightboxBug.bug_id} · Screenshot` : 'Screenshot'}
            >
                {lightboxBug?.screenshot_url && (
                    <div className="flex flex-col gap-3">
                        <div className="overflow-hidden rounded-2xl border border-line bg-surface-subtle/60 p-2">
                            <img
                                src={resolveApiAssetUrl(lightboxBug.screenshot_url)}
                                alt={`Screenshot for ${lightboxBug.bug_id}`}
                                className="max-h-[70vh] w-full rounded-xl object-contain"
                            />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="min-w-0 truncate text-muted">{lightboxBug.title}</span>
                            <a
                                href={resolveApiAssetUrl(lightboxBug.screenshot_url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex shrink-0 items-center gap-1 font-semibold text-accent-text hover:underline"
                            >
                                Open in new tab <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Invite tester modal */}
            <Modal
                isOpen={inviteModal}
                onClose={closeInviteModal}
                title="Invite a tester"
                footer={
                    <>
                        <Button type="button" variant="secondary" onClick={closeInviteModal}>Cancel</Button>
                        <Button
                            type="submit"
                            form="invite-tester-form"
                            loading={savingInvite}
                            disabled={inviteForm.project_ids.length === 0}
                        >
                            <KeyRound className="h-3.5 w-3.5" /> Create access key
                        </Button>
                    </>
                }
            >
                <form id="invite-tester-form" onSubmit={createInvitation} className="flex flex-col gap-4">
                    <Field
                        label="Tester name"
                        id="invite-name"
                        value={inviteForm.name}
                        onChange={(event) => setInviteForm({ ...inviteForm, name: event.target.value })}
                        error={inviteErrors.name?.[0]}
                        required
                    />
                    <Field
                        label="Tester email"
                        id="invite-email"
                        type="email"
                        value={inviteForm.email}
                        onChange={(event) => setInviteForm({ ...inviteForm, email: event.target.value })}
                        error={inviteErrors.email?.[0]}
                        hint="A dedicated email. Team accounts cannot be converted into testers."
                        required
                    />
                    <div>
                        <p className="mb-2 text-[11px] font-semibold text-muted">Authorized projects</p>
                        <div className="grid max-h-56 gap-2 overflow-y-auto rounded-2xl border border-line bg-surface-subtle/60 p-3 sm:grid-cols-2">
                            {projects.length === 0 && <p className="text-xs text-muted">Create a project first.</p>}
                            {projects.map((project) => {
                                const checked = inviteForm.project_ids.includes(project.id);
                                return (
                                    <label
                                        key={project.id}
                                        className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                                            checked
                                                ? 'border-[#b8dd3a]/70 bg-[#d8f95a]/15 font-semibold text-ink-bright'
                                                : 'border-line bg-panel text-ink hover:border-line-strong'
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => toggleProject('project_ids', project.id)}
                                            className="h-4 w-4 shrink-0 accent-[#111317] dark:accent-[#d8f95a]"
                                        />
                                        <span className="truncate">{project.name}</span>
                                    </label>
                                );
                            })}
                        </div>
                        {inviteErrors.project_ids && <p className="mt-1 text-xs text-danger">{inviteErrors.project_ids[0]}</p>}
                    </div>
                    <Field
                        label="Access expires (optional)"
                        id="invite-expires"
                        type="date"
                        value={inviteForm.expires_at}
                        onChange={(event) => setInviteForm({ ...inviteForm, expires_at: event.target.value })}
                        error={inviteErrors.expires_at?.[0]}
                        hint="Leave blank for access that does not expire."
                    />
                </form>
            </Modal>

            {/* Project access editor */}
            <Modal isOpen={Boolean(editingAccess)} onClose={() => { if (!savingAccess) { setEditingAccess(null); setAccessError(null); } }} title={`Projects for ${editingAccess?.name || ''}`}>
                <form onSubmit={saveAccess} className="flex flex-col gap-4">
                    <p className="text-xs text-muted">Changing this list immediately narrows or widens what the tester can access.</p>
                    {accessError && <Alert tone="error">{accessError}</Alert>}
                    <div className="grid max-h-56 gap-2 overflow-y-auto rounded-2xl border border-line bg-surface-subtle/60 p-3 sm:grid-cols-2">
                        {projects.map((project) => {
                            const checked = accessProjectIds.includes(project.id);
                            return (
                                <label
                                    key={project.id}
                                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                                        checked
                                            ? 'border-[#b8dd3a]/70 bg-[#d8f95a]/15 font-semibold text-ink-bright'
                                            : 'border-line bg-panel text-ink hover:border-line-strong'
                                    }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => setAccessProjectIds((current) => current.includes(project.id) ? current.filter((id) => id !== project.id) : [...current, project.id])}
                                        className="h-4 w-4 shrink-0 accent-[#111317] dark:accent-[#d8f95a]"
                                    />
                                    <span className="truncate">{project.name}</span>
                                </label>
                            );
                        })}
                    </div>
                    <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
                        <Button type="button" variant="secondary" disabled={savingAccess} onClick={() => { setEditingAccess(null); setAccessError(null); }}>Cancel</Button>
                        <Button type="submit" loading={savingAccess} disabled={accessProjectIds.length === 0}>Save access</Button>
                    </div>
                </form>
            </Modal>

            {/* Google Sheets Export Modal */}
            <Modal
                isOpen={googleSheetModal}
                onClose={() => setGoogleSheetModal(false)}
                title="Export Bugs to Google Sheets"
            >
                <div className="space-y-4">
                    <div className="space-y-3 rounded-2xl border border-line bg-surface-subtle/60 p-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-500">
                                <FileSpreadsheet className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <h4 className="text-xs font-bold text-ink-bright">Google Sheets Ready Export</h4>
                                <p className="text-[11px] text-muted">
                                    Export bug records from your authorized projects into Google Sheets format.
                                </p>
                            </div>
                        </div>

                        <div className="grid gap-2 pt-2 sm:grid-cols-2">
                            <Button
                                variant="primary"
                                onClick={() => {
                                    handleDownloadGoogleSheetCsv();
                                    setGoogleSheetModal(false);
                                }}
                                className="justify-center whitespace-nowrap"
                            >
                                <Download className="h-3.5 w-3.5" /> Download CSV
                            </Button>

                            <Button
                                variant="secondary"
                                onClick={() => {
                                    handleCopyForGoogleSheet();
                                    setGoogleSheetModal(false);
                                }}
                                className="justify-center whitespace-nowrap"
                            >
                                <Copy className="h-3.5 w-3.5" /> Copy for Sheets
                            </Button>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface-subtle/40 p-3.5 text-xs">
                        <span className="text-muted">Create a new sheet in browser:</span>
                        <a
                            href="https://sheets.new"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-accent-text hover:underline cursor-pointer"
                        >
                            Open sheets.new <ExternalLink className="h-3 w-3" />
                        </a>
                    </div>

                    <div className="flex justify-end border-t border-line/60 pt-3">
                        <Button variant="ghost" onClick={() => setGoogleSheetModal(false)}>
                            Close
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
