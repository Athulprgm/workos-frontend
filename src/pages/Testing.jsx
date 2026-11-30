import { testAccounts } from '../lib/testAccounts';
import { useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Bug,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Copy,
    Download,
    ExternalLink,
    FileSpreadsheet,
    Image,
    ImagePlus,
    KeyRound,
    Pencil,
    Plus,
    RefreshCw,
    Search,
    ShieldCheck,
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
    TableEmpty,
    TableHead,
    TableHeader,
    TableRow,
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
    const [notice, setNotice] = useState(null);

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
    const [inviteEmailStatus, setInviteEmailStatus] = useState(null);
    const [testerLoginUrl, setTesterLoginUrl] = useState(null);
    const [editingAccess, setEditingAccess] = useState(null);
    const [accessProjectIds, setAccessProjectIds] = useState([]);
    const [exporting, setExporting] = useState(false);
    const [googleSheetModal, setGoogleSheetModal] = useState(false);
    const selectedProject = projects.find((project) => String(project.id) === String(projectId)) || projects[0];

    const loadProjects = useCallback(async () => {
        setProjectsLoading(true);
        try {
            const res = await api.testing.projects();
            const projs = res.data || [];
            setProjects(projs);
            if (isTester && projs.length > 0 && !projectId) {
                setProjectId(String(projs[0].id));
            }
        } catch (err) {
            setError(err.message || 'Failed to load your authorized projects.');
        } finally {
            setProjectsLoading(false);
        }
    }, [isTester, projectId]);

    const loadStats = useCallback(async () => {
        try {
            const res = await api.testing.stats(projectId ? { project_id: projectId } : {});
            setStats(res.data);
        } catch (err) {
            console.error('Failed to load bug statistics', err);
        }
    }, [projectId]);

    const loadBugs = useCallback(async () => {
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
            setBugs(res.data || []);
            setMeta(res.meta || null);
        } catch (err) {
            setError(err.message || 'Failed to load bugs.');
        } finally {
            setLoading(false);
        }
    }, [search, statusFilter, priorityFilter, projectId, page]);

    const loadInvitations = useCallback(async () => {
        if (isTester) return;
        setInvitationsLoading(true);
        try {
            const res = await api.testing.invitations.list();
            setInvitations(res.data || []);
        } catch (err) {
            console.error('Failed to load tester invitations', err);
        } finally {
            setInvitationsLoading(false);
        }
    }, [isTester]);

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
            tester_name: bug.tester_name || '',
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
                setNotice('Bug recorded.');
                toast.success('Bug recorded successfully.');
            } else {
                await api.testing.bugs.update(bugModal.id, payload);
                setNotice(`Bug ${bugModal.bug_id} updated.`);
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
            setNotice(`${bug.bug_id} deleted.`);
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
            await api.testing.bugs.update(bug.id, { validated: !bug.validated });
            setNotice(`Validation updated for ${bug.bug_id}.`);
            toast.success(`Validation updated for ${bug.bug_id}.`);
            await Promise.all([loadBugs(), loadStats()]);
            if (viewingBug?.id === bug.id) {
                const fresh = await api.testing.bugs.get(bug.id);
                setViewingBug(fresh.data);
            }
        } catch (err) {
            setError(err.message || 'Failed to update validation.');
            toast.error(err.message || 'Failed to update validation.');
        }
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
            setGeneratedKey(res.access_key);
            setInviteEmailStatus(res.email_status || 'failed');
            setTesterLoginUrl(res.login_url || `${window.location.origin}/login?portal=tester`);
            setInviteModal(false);
            setInviteForm({ name: '', email: '', project_ids: [], expires_at: '' });
            setNotice(res.email_status === 'sent' ? 'Tester invitation emailed with the login link and access key.' : 'Tester invitation created, but email delivery was not confirmed. Share the access key securely.');
            toast.success(res.email_status === 'sent' ? 'Tester invitation emailed.' : 'Tester invitation created. Check email delivery settings.');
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
            setGeneratedKey(res.access_key);
            setInviteEmailStatus(res.email_status || 'failed');
            setTesterLoginUrl(res.login_url || `${window.location.origin}/login?portal=tester`);
            setNotice(res.email_status === 'sent' ? 'New access key emailed. Existing tester sessions were revoked.' : 'Access key rotated, but email delivery was not confirmed. Share the new key securely.');
            toast.success(res.email_status === 'sent' ? 'New access key emailed.' : 'Access key rotated. Check email delivery settings.');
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
            setNotice(`${invitation.name}'s tester access was revoked.`);
            toast.success(`${invitation.name}'s tester access was revoked.`);
            await loadInvitations();
        } catch (err) {
            setError(err.message || 'Failed to revoke access.');
            toast.error(err.message || 'Failed to revoke access.');
        }
    }

    async function deleteInvitation(invitation) {
        const ok = await confirm({
            title: 'Delete Tester',
            message: `Permanently delete ${invitation.name}'s invitation and project access?`,
            confirmText: 'Delete Tester',
            tone: 'danger',
        });
        if (!ok) return;

        try {
            await api.testing.invitations.remove(invitation.id);
            setInvitations((current) => current.filter((item) => item.id !== invitation.id));
            setNotice(`${invitation.name}'s tester invitation was deleted.`);
            toast.success('Tester invitation deleted.');
        } catch (err) {
            setError(err.message || 'Failed to delete the tester invitation.');
            toast.error(err.message || 'Failed to delete the tester invitation.');
        }
    }

    function openAccessEditor(invitation) {
        setEditingAccess(invitation);
        setAccessProjectIds((invitation.project_ids || []).map(Number));
    }

    async function saveAccess(event) {
        event.preventDefault();
        try {
            await api.testing.invitations.update(editingAccess.id, { project_ids: accessProjectIds });
            setEditingAccess(null);
            setNotice('Authorized projects updated.');
            toast.success('Authorized projects updated.');
            await loadInvitations();
        } catch (err) {
            setError(err.message || 'Failed to update project access.');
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

    function copyKey() {
        navigator.clipboard?.writeText(generatedKey);
        setNotice('Access key copied to clipboard.');
    }

    function copyTesterLoginUrl() {
        navigator.clipboard?.writeText(testerLoginUrl);
        setNotice('Tester login link copied to clipboard.');
    }

    const totalPages = meta?.last_page || 1;

    async function fetchAllExportBugs() {
        try {
            const res = await api.testing.bugs.list({
                search: search || undefined,
                status: statusFilter || undefined,
                priority: priorityFilter || undefined,
                project_id: projectId || undefined,
                per_page: 500,
            });
            return res.data && res.data.length > 0 ? res.data : bugs;
        } catch {
            return bugs;
        }
    }

    async function handleExportExcel() {
        setExporting(true);
        try {
            const dataToExport = await fetchAllExportBugs();
            if (dataToExport.length === 0) {
                toast.error('No bugs found to export.');
                return;
            }

            const escapeXml = (str) => {
                if (!str) return '';
                return String(str)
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
            setExporting(false);
        }
    }

    async function handleDownloadGoogleSheetCsv() {
        setExporting(true);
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
            setExporting(false);
        }
    }

    async function handleCopyForGoogleSheet() {
        setExporting(true);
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
            navigator.clipboard.writeText(tsvContent);
            toast.success('Bugs table copied to clipboard! Paste directly into Google Sheets (Ctrl+V).');
        } catch (err) {
            toast.error('Failed to copy table: ' + err.message);
        } finally {
            setExporting(false);
        }
    }

    return (
        <div className="flex flex-col gap-6 animate-fade-in">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line/60 pb-3">
                <div>
                    <div className="flex items-center gap-2">
                        <Bug className="h-5 w-5 text-accent" />
                        <h1 className="text-xl font-bold tracking-tight text-ink-bright">Testing & Bug Management</h1>
                        {isTester && <Badge tone="accent">Tester access</Badge>}
                    </div>
                    <p className="mt-1 max-w-2xl text-xs text-muted">
                        {isTester
                            ? 'You can manage bugs only for the projects the workspace owner assigned to you.'
                            : 'Record, triage, validate, and track defects across your authorized projects.'}
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <Button variant="secondary" onClick={() => navigate('/testing/builds')}>Test builds</Button>
                    <Button variant="secondary" onClick={() => setTab(tab === 'notes' ? 'bugs' : 'notes')}>{tab === 'notes' ? 'Bug register' : 'Tester notes'}</Button>
                    {!isTester && tab !== 'notes' && (
                        <Button variant="secondary" onClick={() => setTab(tab === 'bugs' ? 'testers' : 'bugs')} className="text-xs">
                            {tab === 'bugs' ? <Users className="h-3.5 w-3.5" /> : <Bug className="h-3.5 w-3.5" />}
                            {tab === 'bugs' ? 'Tester access' : 'Bugs'}
                        </Button>
                    )}
                    {tab === 'bugs' && (
                        <Button onClick={openCreateBug} className="text-xs">
                            <Plus className="h-3.5 w-3.5" /> New bug
                        </Button>
                    )}
                    {tab === 'testers' && (
                        <Button onClick={() => { setInviteModal(true); setInviteErrors({}); }} className="text-xs">
                            <UserPlus className="h-3.5 w-3.5" /> Invite tester
                        </Button>
                    )}
                </div>
            </div>

            {notice && <Alert tone="success">{notice}</Alert>}
            {error && <Alert tone="error">{error}</Alert>}

            {generatedKey && (
                <Alert tone="info" className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="font-bold">Tester login details</p>
                        <p className="mt-1 text-[11px] text-muted">{inviteEmailStatus === 'sent' ? 'Email sent with the login link and one-time access key.' : inviteEmailStatus === 'not_configured' ? 'Email is not configured on the server. Share the login link and key securely.' : 'Email delivery failed. Share the login link and key securely.'}</p>
                        {testerLoginUrl && <div className="mt-2 flex flex-wrap items-center gap-2"><a className="text-xs text-accent underline" href={testerLoginUrl} target="_blank" rel="noreferrer">Open tester login</a><Button size="sm" variant="ghost" onClick={copyTesterLoginUrl}>Copy login link</Button></div>}
                        <code className="mt-1 block break-all font-mono text-[11px] text-ink-bright">{generatedKey}</code>
                        <p className="mt-1 text-[11px] text-muted">Only a hash is stored on the server. The key is shown here once.</p>
                    </div>
                    <div className="flex gap-2">
                        <Button size="sm" variant="secondary" onClick={copyKey}>
                            <Copy className="h-3.5 w-3.5" /> Copy key
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => { setGeneratedKey(null); setInviteEmailStatus(null); setTesterLoginUrl(null); }}>
                            Done
                        </Button>
                    </div>
                </Alert>
            )}

            {tab === 'notes' && (
                <>
                    <Select label="Project" id="notes-project" value={selectedProject?.id ?? ''} onChange={event => setProjectId(event.target.value)}>
                        {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
                    </Select>
                    {!projectsLoading && !selectedProject && <p>No projects available.</p>}
                    {selectedProject && (
                        <Card title="Project tester handoff" description={`Access details and instructions for ${selectedProject.name}.`}>
                            <div className="grid gap-3 sm:grid-cols-2">
                                {selectedProject.testing_url && (
                                    <a href={selectedProject.testing_url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-subtle/60 px-3 py-3 text-xs font-semibold text-accent hover:border-accent/40">
                                        <span className="truncate">Open test application</span><ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                    </a>
                                )}
                                {selectedProject.testing_base_url && (
                                    <div className="rounded-xl border border-line bg-surface-subtle/60 px-3 py-3">
                                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted">Base / API URL</p>
                                        <a href={selectedProject.testing_base_url} target="_blank" rel="noopener noreferrer" className="break-all text-xs text-accent hover:underline">{selectedProject.testing_base_url}</a>
                                    </div>
                                )}
                                {testAccounts(selectedProject.testing_credentials).map((account, index) => (
                                    <section key={index} className="space-y-2 rounded-xl border border-line p-3 text-xs">
                                        <h3 className="font-semibold">{account.label}</h3>
                                        {account.username && <p>Username: <code>{account.username}</code></p>}
                                        {account.password && <details><summary className="cursor-pointer">Show password</summary><code className="break-all">{account.password}</code></details>}
                                    </section>
                                ))}
                                {selectedProject.testing_modules?.length > 0 && (
                                    <div className="sm:col-span-2">
                                        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted">Modules in scope</p>
                                        <div className="flex flex-wrap gap-1.5">{selectedProject.testing_modules.map((module) => <Badge key={module} tone="soft">{module}</Badge>)}</div>
                                    </div>
                                )}
                                {selectedProject.testing_notes && (
                                    <div className="rounded-xl border border-line bg-surface-subtle/60 px-3 py-3 sm:col-span-2">
                                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted">Build notes & instructions</p>
                                        <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink">{selectedProject.testing_notes}</p>
                                    </div>
                                )}
                                {!selectedProject.testing_url && !selectedProject.testing_base_url && !testAccounts(selectedProject.testing_credentials).length && !selectedProject.testing_modules?.length && !selectedProject.testing_notes && (
                                    <p className="text-xs text-muted sm:col-span-2">No handoff details have been added for this project yet.</p>
                                )}
                            </div>
                        </Card>
                    )}
                </>
            )}
            {tab === 'bugs' && (
                <>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <Stat label="Total bugs" value={stats?.total ?? '—'} hint={`${stats?.projects ?? 0} project(s)`} />
                        <Stat label="Open" value={stats?.open ?? '—'} hint={`${stats?.by_status?.in_progress ?? 0} in progress`} tone="soft" />
                        <Stat label="Critical priority" value={stats?.by_priority?.critical ?? '—'} hint="Needs immediate attention" />
                        <Stat label="Validated" value={stats?.validated ?? '—'} hint={`${stats?.unvalidated ?? 0} awaiting validation`} tone="accent" />
                    </div>

                    <Card
                        title="Bug register"
                        description="Search and filter defects across authorized projects."
                        actions={
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="hidden text-[11px] text-muted sm:inline">
                                    {meta ? `${meta.total ?? meta.from ?? 0} record(s)` : ''}
                                </span>
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={handleExportExcel}
                                    loading={exporting}
                                    className="text-xs"
                                    title="Export bug table to Microsoft Excel sheet (.xls)"
                                >
                                    <FileSpreadsheet className="h-3.5 w-3.5 mr-1 text-emerald-500" /> Excel Sheet
                                </Button>
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => setGoogleSheetModal(true)}
                                    loading={exporting}
                                    className="text-xs"
                                    title="Export bug table for Google Sheets"
                                >
                                    <Download className="h-3.5 w-3.5 mr-1 text-accent" /> Google Sheet
                                </Button>
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => Promise.all([loadBugs(), loadStats()])}
                                    loading={loading}
                                >
                                    <RefreshCw className="h-3.5 w-3.5" /> Refresh
                                </Button>
                            </div>
                        }
                    >
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                            <div className="xl:col-span-2">
                                <SearchField
                                    id="bug-search"
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                    placeholder="Bug ID, title, module, details, project…"
                                    onClear={() => setSearch('')}
                                />
                            </div>
                            <Select label="Project" id="bug-project" value={projectId} onChange={(event) => setProjectId(event.target.value)} className="text-xs">
                                <option value="">All authorized projects</option>
                                {projects.map((project) => (
                                    <option key={project.id} value={project.id}>{project.name}</option>
                                ))}
                            </Select>
                            <Select label="Status" id="bug-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="text-xs">
                                <option value="">All statuses</option>
                                {BUG_STATUSES.map((status) => (
                                    <option key={status} value={status}>{humanise(status)}</option>
                                ))}
                            </Select>
                            <Select label="Priority" id="bug-priority" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} className="text-xs">
                                <option value="">All priorities</option>
                                {['critical', 'high', 'medium', 'low'].map((priority) => (
                                    <option key={priority} value={priority}>{humanise(priority)}</option>
                                ))}
                            </Select>
                        </div>

                        <div className="mt-5">
                            {loading ? (
                                <div className="flex justify-center py-12">
                                    <Spinner label="Loading bugs" className="h-5 w-5 text-accent" />
                                </div>
                            ) : bugs.length === 0 ? (
                                <EmptyState
                                    title={projectsLoading ? 'Loading projects…' : 'No bugs found'}
                                    description={
                                        projects.length === 0
                                            ? 'No projects are authorized for this account yet.'
                                            : 'Adjust the filters or record the first bug for this project.'
                                    }
                                    icon={<Bug className="mx-auto h-5 w-5" />}
                                />
                            ) : (
                                <TableContainer>
                                    <Table className="min-w-[1220px]">
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="whitespace-nowrap">Bug ID</TableHead>
                                                <TableHead>No.</TableHead>
                                                <TableHead>Project</TableHead>
                                                <TableHead>Module</TableHead>
                                                <TableHead>Bug title</TableHead>
                                                <TableHead>Bug details</TableHead>
                                                <TableHead>Priority</TableHead>
                                                <TableHead>Status</TableHead>
                                                <TableHead>Screenshot</TableHead>
                                                <TableHead>Tester</TableHead>
                                                <TableHead className="whitespace-nowrap">Created</TableHead>
                                                <TableHead className="whitespace-nowrap">Updated</TableHead>
                                                <TableHead className="text-right">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {bugs.map((bug) => {
                                                const screenshotSrc = resolveApiAssetUrl(bug.screenshot_url);
                                                return (
                                                    <TableRow key={bug.id}>
                                                        <TableCell className="whitespace-nowrap font-mono font-bold text-accent">{bug.bug_id}</TableCell>
                                                        <TableCell className="font-mono text-muted">{bug.number}</TableCell>
                                                        <TableCell className="text-ink">{bug.project?.name || '—'}</TableCell>
                                                        <TableCell className="max-w-[140px] truncate text-muted">{bug.module || '—'}</TableCell>
                                                        <TableCell className="max-w-[220px]">
                                                            <button type="button" onClick={() => setViewingBug(bug)} className="truncate text-left font-semibold text-ink-bright hover:text-accent cursor-pointer">
                                                                {bug.title}
                                                            </button>
                                                            {bug.validated && (
                                                                <span className="ml-2 inline-flex align-middle text-emerald-600" title="Validated">
                                                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                                                </span>
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="max-w-[220px] truncate text-muted">{bug.details || '—'}</TableCell>
                                                        <TableCell><Badge tone={PRIORITY_TONES[bug.priority] || 'neutral'}>{humanise(bug.priority)}</Badge></TableCell>
                                                        <TableCell><Badge tone={STATUS_TONES[bug.status] || 'neutral'}>{humanise(bug.status)}</Badge></TableCell>
                                                        <TableCell>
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
                                                        <TableCell className="text-muted">{bug.tester_name || '—'}</TableCell>
                                                        <TableCell className="whitespace-nowrap text-muted">{formatDate(bug.created_at) || '—'}</TableCell>
                                                        <TableCell className="whitespace-nowrap text-muted">{formatDate(bug.updated_at) || '—'}</TableCell>
                                                        <TableCell>
                                                            <div className="flex items-center justify-end gap-1">
                                                                <button type="button" onClick={() => setViewingBug(bug)} className="rounded-lg border border-line p-1.5 text-muted hover:text-ink cursor-pointer" title="View bug">
                                                                    <Search className="h-3.5 w-3.5" />
                                                                </button>
                                                                <button type="button" onClick={() => openEditBug(bug)} className="rounded-lg border border-line p-1.5 text-muted hover:text-ink cursor-pointer" title="Edit bug">
                                                                    <Pencil className="h-3.5 w-3.5" />
                                                                </button>
                                                                {(bug.created_by?.id === user?.id || !isTester) && (
                                                                    <button type="button" onClick={() => deleteBug(bug)} className="rounded-lg border border-line p-1.5 text-muted hover:text-danger cursor-pointer" title="Delete bug">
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

                        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line/60 pt-3 text-xs text-muted">
                            <span>Page {meta?.current_page || 1} of {totalPages}</span>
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
                    <div className="mb-4 rounded-2xl border border-line bg-surface-subtle/60 p-3 text-[11px] text-muted">
                        Tester accounts are server-side restricted to the Testing API. Revoking an invitation deletes the tester's active sessions immediately.
                    </div>

                    {invitationsLoading ? (
                        <div className="flex justify-center py-8"><Spinner label="Loading testers" className="h-5 w-5 text-accent" /></div>
                    ) : invitations.length === 0 ? (
                        <EmptyState title="No testers invited" description="Invite a tester and assign the projects they may work on." icon={<KeyRound className="mx-auto h-5 w-5" />} />
                    ) : (
                        <TableContainer>
                            <Table className="min-w-[860px]">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Tester</TableHead>
                                        <TableHead>Email</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Key</TableHead>
                                        <TableHead>Projects</TableHead>
                                        <TableHead>Last login</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {invitations.map((invitation) => (
                                        <TableRow key={invitation.id}>
                                            <TableCell className="font-semibold text-ink-bright">{invitation.name}</TableCell>
                                            <TableCell className="text-muted">{invitation.email}</TableCell>
                                            <TableCell>
                                                <Badge tone={invitation.status === 'active' ? 'success' : invitation.status === 'revoked' ? 'danger' : 'warning'}>
                                                    {invitation.status === 'pending' ? 'Invited' : humanise(invitation.status)}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="font-mono text-muted">••••{invitation.key_hint}</TableCell>
                                            <TableCell className="max-w-[210px]">
                                                <span className="text-muted">{(invitation.projects || []).map((project) => project.name).join(', ') || '—'}</span>
                                            </TableCell>
                                            <TableCell className="text-muted">{formatDate(invitation.last_used_at) || 'Never'}</TableCell>
                                            <TableCell>
                                                <div className="flex flex-wrap items-center justify-end gap-1.5">
                                                    <Button size="sm" variant="ghost" onClick={() => openAccessEditor(invitation)} className="px-2 py-1">Projects</Button>
                                                    {invitation.status !== 'revoked' && (
                                                        <>
                                                            <Button size="sm" variant="secondary" onClick={() => rotateKey(invitation)} className="px-2 py-1">Rotate key</Button>
                                                            <Button size="sm" variant="danger" onClick={() => revokeInvitation(invitation)} className="px-2 py-1">Revoke</Button>
                                                        </>
                                                    )}
                                                    <Button size="sm" variant="danger" onClick={() => deleteInvitation(invitation)} className="px-2 py-1" title="Permanently delete tester"><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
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
                title={bugModal === 'create' ? 'Record a bug' : `Edit ${bugModal?.bug_id || 'bug'}`}
            >
                <form onSubmit={submitBug} onPaste={handleBugFormPaste} className="flex max-h-[72vh] flex-col gap-4 overflow-y-auto pr-1">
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

                    <Field
                        label="Bug title"
                        id="bug-form-title"
                        value={bugForm.title}
                        onChange={(event) => setBugForm({ ...bugForm, title: event.target.value })}
                        error={bugErrors.title?.[0]}
                        placeholder="Short, specific summary of the failure"
                        required
                    />

                    <Field
                        label="Module (optional)"
                        id="bug-form-module"
                        value={bugForm.module}
                        onChange={(event) => setBugForm({ ...bugForm, module: event.target.value })}
                        error={bugErrors.module?.[0]}
                        placeholder="e.g. Auth, Checkout, Dashboard, Reports"
                    />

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
                        <div className="grid gap-3 sm:grid-cols-2">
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

                    <label className="flex items-center gap-2 text-xs font-semibold text-muted">
                        <input
                            type="checkbox"
                            checked={bugForm.validated}
                            onChange={(event) => setBugForm({ ...bugForm, validated: event.target.checked })}
                            className="h-4 w-4 rounded border-line accent-[#111317]"
                        />
                        Mark as validated
                    </label>

                    <div className="flex justify-end gap-2 border-t border-line pt-3">
                        <Button type="button" variant="secondary" onClick={closeBugModal}>Cancel</Button>
                        <Button type="submit" loading={savingBug}>{bugModal === 'create' ? 'Create bug' : 'Save changes'}</Button>
                    </div>
                </form>
            </Modal>

            {/* Bug detail modal */}
            <Modal isOpen={Boolean(viewingBug)} onClose={() => setViewingBug(null)} title={viewingBug ? `${viewingBug.bug_id} · ${viewingBug.title}` : ''}>
                {viewingBug && (
                    <div className="flex max-h-[72vh] flex-col gap-4 overflow-y-auto pr-1 text-xs">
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
                            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted">Bug details</p>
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
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:underline"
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
                                        className="max-h-64 w-full object-contain"
                                    />
                                </button>
                            </div>
                        )}

                        <div className="rounded-2xl border border-line bg-surface-subtle/60 p-4">
                            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted">Testing notes & validation</p>
                            <p className="whitespace-pre-wrap leading-relaxed text-ink">{viewingBug.testing_notes || 'No testing notes yet.'}</p>
                            <p className="mt-2 text-[11px] text-muted">
                                Tester: {viewingBug.tester_name || 'Unassigned'} · Created by {viewingBug.created_by?.name || '—'} · Updated {formatDate(viewingBug.updated_at)}
                            </p>
                        </div>

                        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
                            {viewingBug.github_links?.length > 0 && (
                                <span className="mr-auto text-[11px] text-muted">
                                    {viewingBug.github_links.length} GitHub association(s)
                                </span>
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
                title={lightboxBug ? `${lightboxBug.bug_id} · Screenshot` : 'Screenshot'}
            >
                {lightboxBug?.screenshot_url && (
                    <div className="flex flex-col gap-3">
                        <div className="overflow-hidden rounded-2xl border border-line bg-surface-subtle/60 p-2">
                            <img
                                src={resolveApiAssetUrl(lightboxBug.screenshot_url)}
                                alt={`Screenshot for ${lightboxBug.bug_id}`}
                                className="max-h-[65vh] w-full rounded-xl object-contain"
                            />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate text-muted">{lightboxBug.title}</span>
                            <a
                                href={resolveApiAssetUrl(lightboxBug.screenshot_url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex shrink-0 items-center gap-1 font-semibold text-accent hover:underline"
                            >
                                Open in new tab <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Invite tester modal */}
            <Modal isOpen={inviteModal} onClose={() => setInviteModal(false)} title="Invite a tester">
                <form onSubmit={createInvitation} className="flex max-h-[72vh] flex-col gap-4 overflow-y-auto pr-1">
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
                        <div className="grid gap-2 rounded-2xl border border-line bg-surface-subtle/60 p-3 sm:grid-cols-2">
                            {projects.length === 0 && <p className="text-xs text-muted">Create a project first.</p>}
                            {projects.map((project) => (
                                <label key={project.id} className="flex items-center gap-2 text-xs text-ink">
                                    <input
                                        type="checkbox"
                                        checked={inviteForm.project_ids.includes(project.id)}
                                        onChange={() => toggleProject('project_ids', project.id)}
                                        className="h-4 w-4 accent-[#111317]"
                                    />
                                    {project.name}
                                </label>
                            ))}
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
                    <div className="flex justify-end gap-2 border-t border-line pt-3">
                        <Button type="button" variant="secondary" onClick={() => setInviteModal(false)}>Cancel</Button>
                        <Button type="submit" loading={savingInvite} disabled={inviteForm.project_ids.length === 0}>
                            <KeyRound className="h-3.5 w-3.5" /> Create access key
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Project access editor */}
            <Modal isOpen={Boolean(editingAccess)} onClose={() => setEditingAccess(null)} title={`Projects for ${editingAccess?.name || ''}`}>
                <form onSubmit={saveAccess} className="flex flex-col gap-4">
                    <p className="text-xs text-muted">Changing this list immediately narrows or widens what the tester can access.</p>
                    <div className="grid gap-2 rounded-2xl border border-line bg-surface-subtle/60 p-3 sm:grid-cols-2">
                        {projects.map((project) => (
                            <label key={project.id} className="flex items-center gap-2 text-xs text-ink">
                                <input
                                    type="checkbox"
                                    checked={accessProjectIds.includes(project.id)}
                                    onChange={() => setAccessProjectIds((current) => current.includes(project.id) ? current.filter((id) => id !== project.id) : [...current, project.id])}
                                    className="h-4 w-4 accent-[#111317]"
                                />
                                {project.name}
                            </label>
                        ))}
                    </div>
                    <div className="flex justify-end gap-2 border-t border-line pt-3">
                        <Button type="button" variant="secondary" onClick={() => setEditingAccess(null)}>Cancel</Button>
                        <Button type="submit" disabled={accessProjectIds.length === 0}>Save access</Button>
                    </div>
                </form>
            </Modal>

            {/* Google Sheets Export Modal */}
            <Modal
                isOpen={googleSheetModal}
                onClose={() => setGoogleSheetModal(false)}
                title="Export Bugs to Google Sheets"
            >
                <div className="space-y-4 pt-1">
                    <div className="rounded-xl border border-line bg-surface-subtle/60 p-4 space-y-3">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                <FileSpreadsheet className="h-5 w-5" />
                            </div>
                            <div>
                                <h4 className="text-xs font-bold text-ink-bright">Google Sheets Ready Export</h4>
                                <p className="text-[11px] text-muted">
                                    Export bug records from your authorized projects into Google Sheets format.
                                </p>
                            </div>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2 pt-2">
                            <Button
                                variant="primary"
                                onClick={() => {
                                    handleDownloadGoogleSheetCsv();
                                    setGoogleSheetModal(false);
                                }}
                                className="text-xs justify-center"
                            >
                                <Download className="h-3.5 w-3.5 mr-1.5" /> Download CSV for Sheets
                            </Button>

                            <Button
                                variant="secondary"
                                onClick={() => {
                                    handleCopyForGoogleSheet();
                                    setGoogleSheetModal(false);
                                }}
                                className="text-xs justify-center"
                            >
                                <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy Data (Paste to Sheet)
                            </Button>
                        </div>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-line bg-surface p-3.5 text-xs">
                        <span className="text-muted">Create a new sheet in browser:</span>
                        <a
                            href="https://sheets.new"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-accent hover:underline cursor-pointer"
                        >
                            Open sheets.new <ExternalLink className="h-3 w-3" />
                        </a>
                    </div>

                    <div className="flex justify-end pt-2 border-t border-line/60">
                        <Button variant="ghost" onClick={() => setGoogleSheetModal(false)}>
                            Close
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
