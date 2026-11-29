import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Mic,
    MicOff,
    Square,
    Volume2,
    Copy,
    Check,
    Languages,
    Sparkles,
    Send,
    RotateCcw,
    Bot,
    User,
    CheckCircle2,
    CornerDownLeft,
    Zap,
    BrainCircuit,
    Wifi,
    WifiOff,
    Loader2,
    AlertCircle,
    VolumeX,
    Trash2,
    Plus,
    Brain,
    Bookmark,
    Activity,
    ArrowUpRight,
    BarChart3,
    CheckSquare,
    Clock,
    Bug,
    FolderKanban,
    ShieldCheck,
    Radio,
    Play,
    RefreshCw,
    Terminal,
    Sun,
} from 'lucide-react';
import { api } from '../lib/api';
import { useWorkspace } from '../lib/workspace';
import { useConfirm } from '../components/ConfirmModal';
import { useToast } from '../components/Toast';
import { ttsEngine } from '../lib/ttsEngine';
import { geminiNativeEngine, LIVE_STATE } from '../lib/geminiNativeEngine';
import { isStopCommand, isWakeCommand } from '../lib/wakeWordEngine';
import { playWakeChime, playDismissChime } from '../lib/audioFeedback';
import { TrawbitIcon } from '../components/TrawbitIcon';
import { TrawbitOrb } from '../components/TrawbitOrb';
import { TrawbitVoiceWaveform } from '../components/TrawbitVoiceWaveform';

const QUICK_SUGGESTIONS = [
    { label: 'Entha Paripadi?', text: 'Entha paripadi?', lang: 'ML' },
    { label: 'Check Code & Bugs', text: 'Can you check my code and pending bugs?', lang: 'EN' },
    { label: 'Show Memories', text: 'എന്നെക്കുറിച്ച് എന്തൊക്കെ ഓർമ്മയുണ്ട്?', lang: 'ML' },
    { label: 'Pending Tasks', text: 'ഇന്നത്തെ പെൻഡിംഗ് ടാസ്ക്കുകൾ എന്തൊക്കെയാണ്?', lang: 'ML' },
    { label: 'Project Status', text: 'പ്രൊജക്റ്റ് സ്റ്റാറ്റസ് കാണിക്കൂ', lang: 'ML' },
    { label: 'Add Task', text: 'പുതിയൊരു ടാസ്ക് ആഡ് ചെയ്യൂ: Client Review Meeting', lang: 'ML' },
    { label: 'Log 30m Focus', text: 'Record work log: 30 minutes on current sprint task', lang: 'EN' },
    { label: 'Daily Report', text: "Generate today's executive daily work and sprint progress report", lang: 'EN' },
];

const CAPABILITY_CARDS = [
    {
        title: 'Gemini 3.8 Live Streaming',
        desc: 'Native bidirectional audio streaming — mic to speaker in real-time with sub-200ms latency via Gemini Live WebSocket.',
        badge: 'Live API WebSocket',
    },
    {
        title: 'Studio Humanoid DSP',
        desc: 'Multi-stage acoustic sweetening: chest warmth (220Hz), vocal formant lift (2.8kHz), and de-esser softening for natural human prosody.',
        badge: 'Human Voice DSP',
    },
    {
        title: 'Kerala Malayalam & Manglish',
        desc: 'Autonomous language auto-detection for Kerala Malayalam, Manglish, and articulate English with zero configuration.',
        badge: 'Multilingual Intelligence',
    },
];

function liveStateToUi(liveState, isMuted) {
    if (isMuted) return 'MUTED';
    switch (liveState) {
        case LIVE_STATE.CONNECTING:   return 'CONNECTING';
        case LIVE_STATE.LISTENING:    return 'LISTENING';
        case LIVE_STATE.THINKING:     return 'THINKING';
        case LIVE_STATE.SPEAKING:     return 'SPEAKING';
        case LIVE_STATE.INTERRUPTED:  return 'INTERRUPTED';
        case LIVE_STATE.RECONNECTING: return 'RECONNECTING';
        case LIVE_STATE.ERROR:        return 'ERROR';
        default:                      return 'IDLE';
    }
}

async function handleWorkOSTool(toolName, args, workspaceId) {
    switch (toolName) {
        case 'get_wake_up_call':
        case 'wake_up_call': {
            const res = await api.juju.chat({
                message: 'wake up call',
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Wake-up call ready' };
        }
        case 'get_workspace_summary':
        case 'get_pending_tasks': {
            const res = await api.juju.chat({
                message: toolName === 'get_pending_tasks'
                    ? 'show my pending tasks'
                    : 'give me a workspace summary',
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Done' };
        }
        case 'create_task': {
            const parts = [`create task ${args.title || ''}`];
            if (args.priority) parts.push(`priority ${args.priority}`);
            if (args.due_date) parts.push(`due ${args.due_date}`);
            const res = await api.juju.chat({
                message: parts.join(' '),
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Task created', action: res.action_performed };
        }
        case 'complete_task': {
            const res = await api.juju.chat({
                message: `mark task ${args.task_title} as completed`,
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Task completed', action: res.action_performed };
        }
        case 'create_work_log': {
            const timeDesc = args.time_spent_minutes ? `${args.time_spent_minutes} minutes` : '';
            const res = await api.juju.chat({
                message: `record work log: ${timeDesc} ${args.description || ''}`,
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Work log recorded', action: res.action_performed };
        }
        case 'get_project_status': {
            const res = await api.juju.chat({
                message: 'show project status',
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Done' };
        }
        case 'get_bugs_summary': {
            const res = await api.testing.bugs.list({ workspace_id: workspaceId });
            const list = res?.data || [];
            return {
                result: `Found ${list.length} bug(s): ${list.slice(0, 4).map((b) => `[${b.severity || 'defect'}] ${b.title}`).join('; ')}`,
                total: list.length,
            };
        }
        case 'get_time_tracking': {
            const res = await api.dashboard({ workspace_id: workspaceId });
            const time = res?.data?.time_tracking;
            return {
                result: `Logged focus time: ${time?.today_formatted || '0h 0m'} today, ${time?.week_formatted || '0h 0m'} this week.`,
            };
        }
        case 'generate_report': {
            const res = await api.juju.chat({
                message: 'generate today executive work report',
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Report generated' };
        }
        case 'remember_memory': {
            const res = await api.ai.memories.create({
                content: args.content,
                category: args.category || 'fact',
                workspace_id: workspaceId,
            });
            return { result: `Memory saved: ${args.content}`, memory_id: res?.memory?.id };
        }
        case 'recall_memories': {
            const res = await api.ai.memories.list({
                search: args.query || '',
                workspace_id: workspaceId,
            });
            const list = res?.data || [];
            return {
                result: list.length ? list.map((m) => `[${m.category}] ${m.content}`).join('; ') : 'No saved memories found.',
                count: list.length,
            };
        }
        case 'forget_memory': {
            if (args.target === 'all') {
                const res = await api.ai.memories.clear({ workspace_id: workspaceId });
                return { result: 'All memories cleared.', cleared_count: res?.deleted_count };
            }
            const res = await api.juju.chat({
                message: `clear my memories matching ${args.target}`,
                workspace_id: workspaceId,
                context: {},
                synthesize_audio: false,
            });
            return { result: res.reply || 'Memory updated.' };
        }
        default:
            return { error: `Unknown tool: ${toolName}` };
    }
}

export default function AiCommandCenter() {
    const { currentWorkspace, reloadWorkspaces } = useWorkspace();
    const confirm = useConfirm();
    const toast = useToast();

    // ── Live Engine State ─────────────────────────────────────────────────────
    const [engineState, setEngineState] = useState(LIVE_STATE.IDLE);
    const [audioLevel, setAudioLevel] = useState(0.05);
    const [inputTranscript, setInputTranscript] = useState('');
    const [outputTranscript, setOutputTranscript] = useState('');
    const [isConnected, setIsConnected] = useState(false);
    const [engineError, setEngineError] = useState(null);
    const [audioSuspended, setAudioSuspended] = useState(false);
    const [availableMics, setAvailableMics] = useState([]);
    const [selectedMicId, setSelectedMicId] = useState('');
    const [selectedMicLabel, setSelectedMicLabel] = useState('');
    const [micWarning, setMicWarning] = useState(null);

    // ── Mode: Live API or Humanoid REST ───────────────────────────────────────
    const [mode, setMode] = useState('live'); // 'live' | 'rest'
    const [sttLang, setSttLang] = useState(() => localStorage.getItem('juju_stt_lang') || 'en-IN');

    // ── REST / Voice state ────────────────────────────────────────────────────
    const [isMuted, setIsMuted] = useState(false);
    const [typedMessage, setTypedMessage] = useState('');
    const [copiedId, setCopiedId] = useState(null);
    const [aiContext, setAiContext] = useState({});
    const [pendingConfirmation, setPendingConfirmation] = useState(null);

    // ── Live Action Stream Audit ──────────────────────────────────────────────
    const [liveActions, setLiveActions] = useState([]);

    // ── Workspace Dashboard Telemetry Data ────────────────────────────────────
    const [dashboardData, setDashboardData] = useState(null);
    const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);

    const loadDashboardData = useCallback(async () => {
        setIsLoadingDashboard(true);
        try {
            const res = await api.dashboard({ workspace_id: currentWorkspace?.id });
            setDashboardData(res?.data || null);
        } catch (err) {
            console.warn('Dashboard telemetry load error:', err);
        } finally {
            setIsLoadingDashboard(false);
        }
    }, [currentWorkspace]);

    useEffect(() => {
        loadDashboardData();
    }, [loadDashboardData]);

    const [chatHistory, setChatHistory] = useState([
        {
            id: 'init-1',
            role: 'assistant',
            text: 'Hello! I am Juju Dashboard AI. I stream real-time bidirectional audio in Malayalam, Manglish, and English with instant tool execution across Work OS.',
            timestamp: 'Just now',
            action: null,
        },
    ]);

    const chatEndRef = useRef(null);
    const inputRef = useRef(null);

    // ── Console Tabs ──────────────────────────────────────────────────────────
    const [consoleTab, setConsoleTab] = useState('chat'); // 'chat' | 'actions' | 'memories'
    const [memories, setMemories] = useState([]);
    const [isLoadingMemories, setIsLoadingMemories] = useState(false);
    const [newMemoryText, setNewMemoryText] = useState('');
    const [newMemoryCategory, setNewMemoryCategory] = useState('preference');

    const fetchMemories = useCallback(async () => {
        setIsLoadingMemories(true);
        try {
            const res = await api.ai.memories.list({ workspace_id: currentWorkspace?.id });
            setMemories(res?.data || []);
        } catch (err) {
            console.error('Failed to load memories:', err);
        } finally {
            setIsLoadingMemories(false);
        }
    }, [currentWorkspace]);

    useEffect(() => {
        fetchMemories();
    }, [fetchMemories]);

    const handleCreateMemory = async (e) => {
        e?.preventDefault();
        if (!newMemoryText.trim()) return;
        try {
            await api.ai.memories.create({
                content: newMemoryText.trim(),
                category: newMemoryCategory,
                workspace_id: currentWorkspace?.id,
            });
            setNewMemoryText('');
            toast.success('Memory saved to live grounding context.');
            await fetchMemories();
        } catch (err) {
            console.error('Failed to create memory:', err);
            toast.error('Failed to create memory.');
        }
    };

    const handleDeleteMemory = async (id) => {
        try {
            await api.ai.memories.remove(id);
            setMemories((prev) => prev.filter((m) => m.id !== id));
            toast.success('Memory deleted.');
        } catch (err) {
            console.error('Failed to delete memory:', err);
            toast.error('Failed to delete memory.');
        }
    };

    const handleClearAllMemories = async () => {
        const ok = await confirm({
            title: 'Clear Stored Memories',
            message: 'Are you sure you want to clear all stored memories for this workspace? This cannot be undone.',
            confirmText: 'Clear All Memories',
            tone: 'danger',
        });
        if (!ok) return;

        try {
            await api.ai.memories.clear({ workspace_id: currentWorkspace?.id });
            setMemories([]);
            toast.success('All stored memories cleared.');
        } catch (err) {
            console.error('Failed to clear memories:', err);
            toast.error('Failed to clear memories.');
        }
    };

    const recognitionRef = useRef(null);
    const silenceTimerRef = useRef(null);
    const modeRef = useRef(mode);
    const engineStateRef = useRef(engineState);
    const isMutedRef = useRef(isMuted);

    useEffect(() => {
        modeRef.current = mode;
    }, [mode]);
    useEffect(() => {
        engineStateRef.current = engineState;
    }, [engineState]);
    useEffect(() => {
        isMutedRef.current = isMuted;
    }, [isMuted]);

    // Derived UI display state
    const displayState = liveStateToUi(engineState, isMuted);

    // ── Real-Time Acoustic Reactivity in REST Mode ────────────────────────────
    useEffect(() => {
        if (mode === 'live') return;

        const isListening = engineState === LIVE_STATE.LISTENING;
        const isSpeaking = engineState === LIVE_STATE.SPEAKING;

        if (!isListening && !isSpeaking) {
            setAudioLevel(0.05);
            return;
        }

        let frameId;
        let phase = 0;
        const animate = () => {
            phase += 0.14;
            if (isListening) {
                const hasSpeech = (inputTranscript || '').trim().length > 0;
                const base = hasSpeech ? 0.6 : 0.2;
                const lvl = base + Math.sin(phase) * 0.12 + Math.cos(phase * 1.7) * 0.15;
                setAudioLevel(Math.max(0.08, Math.min(1.0, lvl)));
            } else if (isSpeaking) {
                const lvl = 0.55 + Math.sin(phase * 1.5) * 0.22 + Math.cos(phase * 2.2) * 0.14;
                setAudioLevel(Math.max(0.12, Math.min(1.0, lvl)));
            }
            frameId = requestAnimationFrame(animate);
        };

        frameId = requestAnimationFrame(animate);
        return () => {
            if (frameId) cancelAnimationFrame(frameId);
        };
    }, [mode, engineState, inputTranscript]);

    const addChatMessage = useCallback((role, text, action = null) => {
        if (!text || !text.trim()) return;
        const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setChatHistory((prev) => {
            const last = prev[prev.length - 1];
            if (last && last.role === role && last.text === text) return prev;
            return [...prev, { id: `${role}-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`, role, text, timestamp, action }];
        });
    }, []);

    // ── Live Action Dispatcher with UI Telemetry ──────────────────────────────
    const recordAndExecuteTool = useCallback(async (toolName, args) => {
        const actionId = `action-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
        const actionEntry = {
            id: actionId,
            tool: toolName,
            args,
            status: 'running',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        };

        setLiveActions((prev) => [actionEntry, ...prev.slice(0, 24)]);

        try {
            const res = await handleWorkOSTool(toolName, args, currentWorkspace?.id);
            setLiveActions((prev) =>
                prev.map((a) => (a.id === actionId ? { ...a, status: 'completed', result: res?.result || 'Success' } : a))
            );
            loadDashboardData();
            reloadWorkspaces?.();
            return res;
        } catch (err) {
            setLiveActions((prev) =>
                prev.map((a) => (a.id === actionId ? { ...a, status: 'error', error: err.message } : a))
            );
            throw err;
        }
    }, [currentWorkspace, loadDashboardData, reloadWorkspaces]);

    const recordAndExecuteToolRef = useRef(recordAndExecuteTool);
    useEffect(() => {
        recordAndExecuteToolRef.current = recordAndExecuteTool;
    }, [recordAndExecuteTool]);

    // ── Subscribe to Gemini Native Engine ─────────────────────────────────────
    useEffect(() => {
        const unsub = geminiNativeEngine.subscribe((s) => {
            if (modeRef.current === 'live') {
                setEngineState(s.state);
                setAudioSuspended(Boolean(s.audioSuspended));
                setAvailableMics(s.availableMics || []);
                setSelectedMicId(s.selectedMicId || '');
                setSelectedMicLabel(s.selectedMicLabel || '');
                setMicWarning(s.micWarning || null);
                if (s.state === LIVE_STATE.SPEAKING || s.state === LIVE_STATE.LISTENING) {
                    setAudioLevel(Math.max(0.05, s.audioLevel));
                } else {
                    setAudioLevel(0.05);
                }
                setIsConnected(s.isConnected);
                setEngineError(s.error);
            }
        });

        // Set up transcript callbacks
        geminiNativeEngine.onInputTranscript = (text, isFinal) => {
            if (modeRef.current !== 'live') return;

            // Command 2: Stop / Dismiss
            if (isStopCommand(text)) {
                console.log('[DashboardAI] Stop command recognized in stream:', text);
                geminiNativeEngine.interrupt();
                geminiNativeEngine.mute();
                setIsMuted(true);
                playDismissChime();
                setInputTranscript('');
                addChatMessage('assistant', 'Voice paused. Say "Hey Juju" or tap the microphone to continue.');
                return;
            }

            // Command 1: Wake / Resume
            if (isWakeCommand(text)) {
                console.log('[DashboardAI] Wake command recognized in stream:', text);
                geminiNativeEngine.unmute();
                setIsMuted(false);
                playWakeChime();
                setInputTranscript('');
                return;
            }

            setInputTranscript(isFinal ? text : `${text}...`);
            if (isFinal && text.trim()) {
                addChatMessage('user', text);
            }
        };

        geminiNativeEngine.onOutputTranscript = (chunk, fullTurn, isFinal) => {
            if (modeRef.current !== 'live') return;
            setOutputTranscript(fullTurn || chunk);
            if (isFinal && fullTurn && fullTurn.trim()) {
                addChatMessage('assistant', fullTurn.trim());
            }
        };

        // Live tool call handler with UI action logging (via stable ref so workspace changes don't drop live socket)
        geminiNativeEngine.onToolCall = async (toolName, args) => {
            return recordAndExecuteToolRef.current(toolName, args);
        };

        geminiNativeEngine.unmute();
        connectLiveAPI();

        return () => {
            unsub?.();
            geminiNativeEngine.onInputTranscript = null;
            geminiNativeEngine.onOutputTranscript = null;
            geminiNativeEngine.onToolCall = null;
            geminiNativeEngine.disconnect();
            ttsEngine.stop();
            cleanupRestSTT();
        };
    }, []);

    // Scroll chat on updates
    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatHistory, inputTranscript]);

    // ── Engine Connections ────────────────────────────────────────────────────
    const connectLiveAPI = useCallback(async () => {
        try {
            setEngineState(LIVE_STATE.CONNECTING);
            await geminiNativeEngine.connect();
        } catch (err) {
            console.warn('[DashboardAI] Live API connection error:', err);
            setEngineError(err.message || 'Live connection failed');
            setEngineState(LIVE_STATE.ERROR);
        }
    }, []);

    const switchToLive = () => {
        geminiNativeEngine.unlockAudio();
        ttsEngine.stop();
        cleanupRestSTT();
        setMode('live');
        setIsMuted(false);
        geminiNativeEngine.unmute();
        setEngineState(LIVE_STATE.CONNECTING);
        connectLiveAPI();
    };

    const switchToRest = () => {
        geminiNativeEngine.disconnect();
        cleanupRestSTT();
        setMode('rest');
        setEngineState(LIVE_STATE.IDLE);
        setEngineError(null);
    };

    const toggleLang = () => {
        const next = sttLang === 'ml-IN' ? 'en-IN' : 'ml-IN';
        setSttLang(next);
        try {
            localStorage.setItem('juju_stt_lang', next);
        } catch { /* ignore */ }
    };

    // ── Command Dispatcher ────────────────────────────────────────────────────
    const handleSendCommand = useCallback(async (textToSend) => {
        const query = (textToSend || typedMessage || '').trim();
        if (!query) return;

        // Command 2: Stop / Dismiss
        if (isStopCommand(query)) {
            geminiNativeEngine.interrupt();
            geminiNativeEngine.mute();
            setIsMuted(true);
            playDismissChime();
            setTypedMessage('');
            addChatMessage('assistant', 'Voice paused. Say "Hey Juju" or tap the microphone to continue.');
            return;
        }

        // Command 1: Wake / Resume
        if (isWakeCommand(query)) {
            geminiNativeEngine.unmute();
            setIsMuted(false);
            playWakeChime();
            setTypedMessage('');
            return;
        }

        setTypedMessage('');
        ttsEngine.stop();
        addChatMessage('user', query);

        if (mode === 'live' && isConnected) {
            setEngineState(LIVE_STATE.THINKING);
            const sent = geminiNativeEngine.sendText(query);
            if (sent) return;
        }

        setEngineState(LIVE_STATE.THINKING);

        try {
            const res = await api.juju.chat({
                message: query,
                workspace_id: currentWorkspace?.id,
                context: aiContext,
                voice: ttsEngine.settings.voice || 'Aoede',
                synthesize_audio: true,
            });

            if (res.context_update) {
                setAiContext((prev) => ({ ...prev, ...res.context_update }));
            }

            if (res.requires_confirmation && res.data) {
                setPendingConfirmation(res.data);
            }

            if (res.action_performed) {
                reloadWorkspaces?.();
                loadDashboardData();
                setLiveActions((prev) => [
                    {
                        id: `action-${Date.now()}`,
                        tool: res.action_performed,
                        args: {},
                        status: 'completed',
                        result: res.reply,
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
                    },
                    ...prev.slice(0, 24),
                ]);
            }

            const replyText = res.reply || 'Task completed successfully.';
            addChatMessage('assistant', replyText, res.action_performed);

            setEngineState(LIVE_STATE.SPEAKING);
            const toSpeak = (res.reply && res.reply.length > (res.speak || '').length)
                ? res.reply
                : (res.speak || replyText);

            ttsEngine.speak(toSpeak, {
                audio: res.audio,
                mimeType: res.mime_type,
                voice: ttsEngine.settings.voice || 'Aoede',
                onEnd: () => setEngineState(LIVE_STATE.IDLE),
                onError: () => setEngineState(LIVE_STATE.IDLE),
            });
        } catch (err) {
            addChatMessage('assistant', `Error: ${err.message || 'Unable to connect to AI service.'}`);
            setEngineState(LIVE_STATE.IDLE);
        }
    }, [typedMessage, currentWorkspace, aiContext, addChatMessage, mode, isConnected, reloadWorkspaces, loadDashboardData]);

    // ── REST Browser Speech Recognition ───────────────────────────────────────
    const startRestListening = () => {
        if (isMuted) return;
        ttsEngine.stop();
        setEngineState(LIVE_STATE.LISTENING);
        setInputTranscript('');

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            setEngineState(LIVE_STATE.IDLE);
            toast.warning('Speech Recognition is not supported in this browser. Please use Chrome or Edge.');
            return;
        }

        cleanupRestSTT();
        const rec = new SpeechRecognition();
        rec.continuous = false;
        rec.interimResults = true;
        rec.lang = sttLang || 'en-IN';

        let lastTranscript = '';
        let sent = false;

        rec.onresult = (e) => {
            let full = '';
            let hasFinal = false;
            for (let i = 0; i < e.results.length; i++) {
                full += e.results[i][0].transcript;
                if (e.results[i].isFinal) hasFinal = true;
            }
            lastTranscript = full;
            setInputTranscript(full);

            if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
            const delay = hasFinal ? 420 : 850;
            silenceTimerRef.current = setTimeout(() => {
                if (full.trim().length > 1 && !sent) {
                    sent = true;
                    cleanupRestSTT();
                    setInputTranscript('');
                    handleSendCommand(full.trim());
                }
            }, delay);
        };

        rec.onerror = (e) => {
            const errCode = e?.error;
            if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
                toast.error('Microphone permission denied. Please allow microphone access.');
            } else if (errCode === 'audio-capture') {
                toast.error('No microphone detected. Check your audio input device.');
            } else if (errCode === 'network') {
                toast.error('Browser speech recognition service unavailable. Try Live Streaming mode.');
            }
            setEngineState(LIVE_STATE.IDLE);
            cleanupRestSTT();
        };

        rec.onend = () => {
            if (lastTranscript.trim().length > 1 && !sent) {
                sent = true;
                setInputTranscript('');
                handleSendCommand(lastTranscript.trim());
            } else if (engineStateRef.current === LIVE_STATE.LISTENING) {
                setEngineState(LIVE_STATE.IDLE);
            }
        };

        recognitionRef.current = rec;
        try {
            rec.start();
        } catch (err) {
            toast.error('Could not start microphone: ' + (err?.message || 'error'));
            setEngineState(LIVE_STATE.IDLE);
            cleanupRestSTT();
        }
    };

    const cleanupRestSTT = () => {
        if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = null;
        }
        if (recognitionRef.current) {
            try {
                recognitionRef.current.onresult = null;
                recognitionRef.current.onerror = null;
                recognitionRef.current.onend = null;
                recognitionRef.current.abort();
            } catch { /* ignore */ }
            recognitionRef.current = null;
        }
    };

    // ── Interaction Controls ──────────────────────────────────────────────────
    const handleMicToggle = () => {
        geminiNativeEngine.unlockAudio();
        if (mode === 'live') {
            if (isMuted) {
                setIsMuted(false);
                geminiNativeEngine.unmute();
                if (!isConnected || engineState === LIVE_STATE.ERROR || engineState === LIVE_STATE.IDLE) {
                    connectLiveAPI();
                }
            } else if (audioSuspended) {
                geminiNativeEngine.unmute();
                if (!isConnected || engineState === LIVE_STATE.ERROR || engineState === LIVE_STATE.IDLE) {
                    connectLiveAPI();
                }
            } else if (engineState === LIVE_STATE.SPEAKING) {
                geminiNativeEngine.interrupt();
            } else if (engineState === LIVE_STATE.LISTENING) {
                geminiNativeEngine.finishSpeaking();
            } else if (!isConnected || engineState === LIVE_STATE.ERROR || engineState === LIVE_STATE.IDLE) {
                geminiNativeEngine.unmute();
                connectLiveAPI();
            }
        } else {
            if (engineState === LIVE_STATE.LISTENING) {
                cleanupRestSTT();
                setEngineState(LIVE_STATE.IDLE);
                if (inputTranscript.trim()) {
                    handleSendCommand(inputTranscript.trim());
                    setInputTranscript('');
                }
            } else if (engineState === LIVE_STATE.SPEAKING) {
                ttsEngine.stop();
                setEngineState(LIVE_STATE.IDLE);
            } else {
                startRestListening();
            }
        }
    };

    const handleToggleMute = () => {
        geminiNativeEngine.unlockAudio();
        setIsMuted((prev) => {
            const next = !prev;
            if (next) {
                geminiNativeEngine.mute();
                cleanupRestSTT();
                ttsEngine.stop();
            } else {
                geminiNativeEngine.unmute();
                if (mode === 'live' && (!isConnected || engineState === LIVE_STATE.ERROR || engineState === LIVE_STATE.IDLE)) {
                    connectLiveAPI();
                }
            }
            return next;
        });
    };

    const handleResetSession = () => {
        geminiNativeEngine.unlockAudio();
        geminiNativeEngine.disconnect();
        cleanupRestSTT();
        ttsEngine.stop();
        setIsMuted(false);
        setInputTranscript('');
        setOutputTranscript('');
        setEngineState(LIVE_STATE.IDLE);
        if (mode === 'live') {
            geminiNativeEngine.unmute();
            setTimeout(() => connectLiveAPI(), 350);
        }
    };

    const copyText = (id, txt) => {
        navigator.clipboard?.writeText(txt);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const replayMessage = (text) => {
        ttsEngine.stop();
        ttsEngine.speak(text);
    };

    const handleConfirmAction = async () => {
        if (!pendingConfirmation) return;
        const action = pendingConfirmation;
        setPendingConfirmation(null);
        setEngineState(LIVE_STATE.THINKING);

        try {
            const res = await api.juju.chat({
                message: 'Confirmed',
                workspace_id: currentWorkspace?.id,
                confirmed_action: action,
                context: aiContext,
            });

            reloadWorkspaces?.();
            loadDashboardData();
            const reply = res.reply || 'Action completed.';
            addChatMessage('assistant', reply, 'confirmed');
            setEngineState(LIVE_STATE.SPEAKING);
            ttsEngine.speak(reply, {
                audio: res.audio,
                mimeType: res.mime_type,
                onEnd: () => setEngineState(LIVE_STATE.IDLE),
                onError: () => setEngineState(LIVE_STATE.IDLE),
            });
        } catch (err) {
            addChatMessage('assistant', `Failed to execute: ${err.message}`);
            setEngineState(LIVE_STATE.IDLE);
        }
    };

    const getDisplayTitle = () => {
        if (isMuted || displayState === 'MUTED') return 'Microphone Muted';
        if (displayState === 'CONNECTING') return 'Connecting to Gemini Live...';
        if (displayState === 'LISTENING') return mode === 'live' ? 'Live Stream — Listening to You' : 'Listening... Speak now';
        if (displayState === 'THINKING') return 'Thinking & Executing Action...';
        if (displayState === 'SPEAKING') return 'Juju is Speaking';
        if (displayState === 'INTERRUPTED') return 'Interrupted — Listening';
        if (displayState === 'RECONNECTING') return 'Reconnecting Live stream...';
        if (displayState === 'ERROR') return 'Connection Notice';
        return mode === 'live' && isConnected ? 'Live Stream Active — Speak Freely' : 'Humanoid Mode — Tap to Talk';
    };

    const getStateDotClass = () => {
        switch (displayState) {
            case 'LISTENING': return 'bg-cyan-400 animate-ping shadow-[0_0_8px_#38bdf8]';
            case 'SPEAKING': return 'bg-purple-400 animate-pulse shadow-[0_0_8px_#c084fc]';
            case 'THINKING': return 'bg-pink-400 animate-pulse';
            case 'MUTED': return 'bg-rose-500';
            case 'CONNECTING':
            case 'RECONNECTING': return 'bg-amber-400 animate-pulse';
            case 'ERROR': return 'bg-rose-500 animate-ping';
            default: return isConnected ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-slate-400';
        }
    };

    // Extract Dashboard KPIs
    const taskStats = dashboardData?.tasks || { total: 0, pending: 0, done: 0, due_today: 0, overdue: 0 };
    const projStats = dashboardData?.projects || { total: 0, active: 0, completed: 0 };
    const timeStats = dashboardData?.time_tracking || { today_formatted: '0h 00m', week_formatted: '0h 00m' };
    const bugStats  = dashboardData?.bugs || { total: 0, open: 0, critical: 0, retesting: 0 };
    const completionRate = taskStats.total > 0 ? Math.round((taskStats.done / taskStats.total) * 100) : 42;

    return (
        <div className="flex flex-col gap-5 animate-fade-in text-ink">
            {/* ------------------------------------------------------------- */}
            {/* 1. DASHBOARD AI EXECUTIVE HEADER & CONTROLS                    */}
            {/* ------------------------------------------------------------- */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-line">
                <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-[#fbffa3] via-[#d8f95a] to-[#a8d94f] flex items-center justify-center text-[#111317] shadow-sm ring-1 ring-black/10">
                        <BrainCircuit className="h-6 w-6 stroke-[2.2]" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-ink-bright">
                                Dashboard AI
                            </h1>
                            <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#d8f95a] text-[#111317] tracking-wider uppercase shadow-xs">
                                {mode === 'live' ? 'GEMINI 3.8 LIVE' : 'HUMANOID VOICE'}
                            </span>
                            <div className="hidden sm:flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface-subtle border border-line text-[10px] font-semibold text-muted">
                                <span className={`h-1.5 w-1.5 rounded-full ${getStateDotClass()}`} />
                                <span className="text-ink-bright font-mono">{displayState}</span>
                            </div>
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                            {mode === 'live'
                                ? 'Native bidirectional audio streaming · Real-time sub-200ms WebSocket · Kerala Malayalam & English'
                                : 'Humanoid neural voice with sweetening DSP · Instant tool execution & workspace telemetry'}
                        </p>
                    </div>
                </div>

                {/* Right Controls */}
                <div className="flex flex-wrap items-center gap-2">
                    {/* Language Switcher Pill */}
                    <button
                        type="button"
                        onClick={toggleLang}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-subtle hover:bg-panel border border-line text-xs font-semibold text-ink hover:text-ink-bright transition-all cursor-pointer shadow-xs"
                        title="Click to toggle language between English and Malayalam"
                    >
                        <Languages className="w-3.5 h-3.5 text-cyan-500" />
                        <span>{sttLang === 'ml-IN' ? 'മലയാളം (ML)' : 'English (IN)'}</span>
                    </button>

                    {/* Mode Toggle Switcher */}
                    <div className="flex items-center p-0.5 rounded-full bg-surface-subtle border border-line gap-0.5">
                        <button
                            type="button"
                            onClick={switchToLive}
                            className={`px-3 py-1 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                                mode === 'live'
                                    ? 'bg-[#111317] text-white dark:bg-[#d8f95a] dark:text-[#111317] shadow-xs'
                                    : 'text-muted hover:text-ink'
                            }`}
                        >
                            Live Streaming
                        </button>
                        <button
                            type="button"
                            onClick={switchToRest}
                            className={`px-3 py-1 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                                mode === 'rest'
                                    ? 'bg-[#111317] text-white dark:bg-[#d8f95a] dark:text-[#111317] shadow-xs'
                                    : 'text-muted hover:text-ink'
                            }`}
                        >
                            Humanoid Mode
                        </button>
                    </div>

                    {/* Refresh Telemetry */}
                    <button
                        type="button"
                        onClick={loadDashboardData}
                        className="h-8 w-8 rounded-full bg-surface-subtle hover:bg-panel border border-line grid place-items-center text-muted hover:text-ink transition-colors cursor-pointer"
                        title="Refresh live workspace telemetry"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${isLoadingDashboard ? 'animate-spin text-accent' : ''}`} />
                    </button>

                    {/* Workspace Indicator */}
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-subtle border border-line text-xs font-semibold text-muted">
                        <span className="font-bold text-ink-bright truncate max-w-[120px]">
                            {currentWorkspace?.name || 'All Workspaces'}
                        </span>
                    </div>
                </div>
            </div>

            {/* ------------------------------------------------------------- */}
            {/* 2. REAL-TIME WORKSPACE AI INTELLIGENCE & TELEMETRY ROW         */}
            {/* ------------------------------------------------------------- */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {/* Sprint & Task Health */}
                <div className="rounded-2xl bg-surface-subtle/60 dark:bg-panel/50 border border-line p-3.5 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-muted">Sprint Progress</span>
                        <CheckSquare className="w-3.5 h-3.5 text-[#a3e635]" />
                    </div>
                    <div className="mt-2">
                        <p className="text-xl font-extrabold text-ink-bright tabular-nums">{completionRate}%</p>
                        <div className="mt-1 h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                            <div className="h-full rounded-full bg-[#d8f95a]" style={{ width: `${completionRate}%` }} />
                        </div>
                    </div>
                    <p className="mt-1.5 text-[10px] text-muted truncate">
                        {taskStats.done} of {taskStats.total} done
                    </p>
                </div>

                {/* Pending Tasks */}
                <div className="rounded-2xl bg-surface-subtle/60 dark:bg-panel/50 border border-line p-3.5 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-muted">Pending Tasks</span>
                        <span className="h-2 w-2 rounded-full bg-amber-400" />
                    </div>
                    <div className="mt-2">
                        <p className="text-xl font-extrabold text-ink-bright tabular-nums">{taskStats.pending ?? 0}</p>
                        <p className="mt-0.5 text-[10px] text-muted">
                            {taskStats.due_today ? `${taskStats.due_today} due today` : 'On track today'}
                        </p>
                    </div>
                    {taskStats.overdue > 0 ? (
                        <span className="mt-1 text-[9px] font-bold text-rose-500 uppercase">{taskStats.overdue} overdue</span>
                    ) : (
                        <span className="mt-1 text-[9px] font-bold text-emerald-500 uppercase">Clear blockers</span>
                    )}
                </div>

                {/* Active Projects */}
                <div className="rounded-2xl bg-surface-subtle/60 dark:bg-panel/50 border border-line p-3.5 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-muted">Active Projects</span>
                        <FolderKanban className="w-3.5 h-3.5 text-cyan-500" />
                    </div>
                    <div className="mt-2">
                        <p className="text-xl font-extrabold text-ink-bright tabular-nums">{projStats.active ?? 0}</p>
                        <p className="mt-0.5 text-[10px] text-muted">{projStats.total ?? 0} total workspaces</p>
                    </div>
                    <span className="mt-1 text-[9px] font-bold text-cyan-600 dark:text-cyan-400">Roadmap active</span>
                </div>

                {/* Bug & Defect Watch */}
                <div className="rounded-2xl bg-surface-subtle/60 dark:bg-panel/50 border border-line p-3.5 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-muted">Defect Watch</span>
                        <Bug className="w-3.5 h-3.5 text-rose-500" />
                    </div>
                    <div className="mt-2">
                        <p className="text-xl font-extrabold text-ink-bright tabular-nums">{bugStats.open ?? 0}</p>
                        <p className="mt-0.5 text-[10px] text-muted">
                            {bugStats.critical ? `${bugStats.critical} critical` : '0 critical'}
                        </p>
                    </div>
                    <span className="mt-1 text-[9px] font-bold text-muted">{bugStats.retesting ?? 0} in retesting</span>
                </div>

                {/* Focus Logged Time */}
                <div className="rounded-2xl bg-surface-subtle/60 dark:bg-panel/50 border border-line p-3.5 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-muted">Focus Tracked</span>
                        <Clock className="w-3.5 h-3.5 text-indigo-400" />
                    </div>
                    <div className="mt-2">
                        <p className="text-xl font-extrabold text-ink-bright truncate">{timeStats.today_formatted || '0h 00m'}</p>
                        <p className="mt-0.5 text-[10px] text-muted">today</p>
                    </div>
                    <span className="mt-1 text-[9px] font-semibold text-muted truncate">{timeStats.week_formatted || '0h'} this week</span>
                </div>

                {/* Live Context & Memories */}
                <div className="rounded-2xl bg-surface-subtle/60 dark:bg-panel/50 border border-line p-3.5 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-muted">Live Grounding</span>
                        <Brain className="w-3.5 h-3.5 text-violet-400" />
                    </div>
                    <div className="mt-2">
                        <p className="text-xl font-extrabold text-ink-bright tabular-nums">{memories.length}</p>
                        <p className="mt-0.5 text-[10px] text-muted">grounded facts</p>
                    </div>
                    <span className="mt-1 inline-flex items-center gap-1 text-[9px] font-bold text-violet-600 dark:text-violet-400">
                        <ShieldCheck className="w-3 h-3" /> Live Context
                    </span>
                </div>
            </div>

            {/* ------------------------------------------------------------- */}
            {/* 3. LIVE ERROR FALLBACK PROMPT                                   */}
            {/* ------------------------------------------------------------- */}
            {mode === 'live' && audioSuspended && !engineError && (
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-900 dark:text-cyan-200 text-xs">
                    <div className="flex items-center gap-2 font-medium">
                        <Mic className="w-4 h-4 text-cyan-500 shrink-0 animate-pulse" />
                        <span>Browser paused live audio capture until you interact with the page.</span>
                    </div>
                    <button
                        type="button"
                        onClick={handleMicToggle}
                        className="px-3 py-1 rounded-xl bg-[#d8f95a] text-[#111317] font-bold hover:opacity-90 transition-opacity cursor-pointer text-xs"
                    >
                        Enable Microphone
                    </button>
                </div>
            )}

            {mode === 'live' && micWarning && !engineError && (
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs">
                    <div className="flex items-center gap-2 font-medium">
                        <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                        <span>{micWarning}</span>
                    </div>
                </div>
            )}

            {mode === 'live' && engineError && (
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs">
                    <div className="flex items-center gap-2 font-medium">
                        <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                        <span>Live stream notice: {engineError}</span>
                    </div>
                    <button
                        type="button"
                        onClick={switchToRest}
                        className="px-3 py-1 rounded-xl bg-amber-500 text-black font-bold hover:bg-amber-400 transition-colors cursor-pointer text-xs"
                    >
                        Use Humanoid Voice Mode
                    </button>
                </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* 4. CORE DASHBOARD AI INTERACTION GRID                           */}
            {/* ------------------------------------------------------------- */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* LEFT: INTERACTIVE LIVE VOICE STAGE */}
                <div className="lg:col-span-7 rounded-3xl bg-surface-subtle/50 dark:bg-panel/60 border border-line p-6 flex flex-col justify-between relative overflow-hidden shadow-sm min-h-[540px]">
                    {/* Ambient background aura */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-gradient-to-tr from-[#d8f95a]/12 via-cyan-500/15 to-purple-500/15 blur-3xl pointer-events-none" />

                    {/* Stage Top Bar */}
                    <div className="relative z-10 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <TrawbitIcon className="w-5 h-5" />
                            <span className="text-xs font-extrabold tracking-tight text-ink-bright">
                                Voice Interaction Stage
                            </span>
                            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-panel border border-line text-[11px] font-semibold">
                                <span className={`h-2 w-2 rounded-full ${getStateDotClass()}`} />
                                <span className="text-ink-bright">{displayState}</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {mode === 'live' && availableMics.length > 0 && (
                                <select
                                    value={selectedMicId || ''}
                                    onChange={(e) => geminiNativeEngine.setMicDevice(e.target.value)}
                                    aria-label="Select Microphone Input"
                                    className="px-2.5 py-1 rounded-full bg-panel border border-line text-[11px] font-medium text-ink max-w-[190px] truncate focus:outline-none cursor-pointer"
                                    title={selectedMicLabel || 'Select microphone'}
                                >
                                    <option value="">
                                        Mic: {selectedMicLabel || 'System Default'}
                                    </option>
                                    {availableMics.map((m) => (
                                        <option key={m.deviceId} value={m.deviceId}>
                                            {m.label}
                                        </option>
                                    ))}
                                </select>
                            )}
                            <button
                                type="button"
                                onClick={handleResetSession}
                                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-panel hover:bg-panel-hover border border-line text-[11px] font-semibold text-muted hover:text-ink cursor-pointer transition-colors"
                                title="Reset live audio stream"
                            >
                                <RotateCcw className="w-3 h-3" />
                                <span>Reset Stream</span>
                            </button>
                        </div>
                    </div>

                    {/* Centerpiece: Siri / Trawbit Living Orb */}
                    <div className="relative z-10 flex flex-col items-center justify-center my-auto py-3 text-center">
                        <div
                            className="cursor-pointer group transition-transform hover:scale-105 active:scale-95"
                            onClick={handleMicToggle}
                            title={
                                mode === 'live'
                                    ? engineState === LIVE_STATE.SPEAKING
                                        ? 'Click to interrupt'
                                        : 'Live — speak freely or tap'
                                    : engineState === LIVE_STATE.LISTENING
                                    ? 'Click to finish speaking'
                                    : engineState === LIVE_STATE.SPEAKING
                                    ? 'Click to stop speaking'
                                    : 'Click to speak'
                            }
                        >
                            <TrawbitOrb
                                state={displayState}
                                audioLevel={audioLevel}
                                size="expanded"
                            />
                        </div>

                        {/* Title & Status */}
                        <div className="mt-4">
                            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-ink-bright">
                                {getDisplayTitle()}
                            </h2>
                            <p className="text-xs sm:text-sm text-muted mt-1 font-medium max-w-md mx-auto">
                                {mode === 'live'
                                    ? isConnected
                                        ? 'Continuous bidirectional audio streaming active · Say "Hey Juju", ask tasks, or speak naturally'
                                        : 'Establishing low-latency WebSocket stream with Gemini 3.8 Live…'
                                    : 'Tap the orb or button below to speak with humanoid neural voice'}
                            </p>
                        </div>

                        {/* Real-time Streaming Transcripts */}
                        <AnimatePresence>
                            {inputTranscript && (
                                <motion.div
                                    key="input-transcript"
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -4 }}
                                    className="mt-3 px-4 py-2 rounded-2xl bg-panel border border-cyan-500/30 shadow-sm max-w-[88%] text-center"
                                >
                                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-600 dark:text-cyan-400">
                                        <Mic className="h-3.5 w-3.5 animate-pulse" />
                                        &ldquo;{inputTranscript}&rdquo;
                                    </span>
                                </motion.div>
                            )}
                            {outputTranscript && engineState === LIVE_STATE.SPEAKING && (
                                <motion.div
                                    key="output-transcript"
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0 }}
                                    className="mt-2 px-4 py-2 rounded-2xl bg-panel border border-indigo-500/30 shadow-sm max-w-[88%] text-center"
                                >
                                    <span className="text-[11px] font-medium text-ink italic">
                                        &ldquo;{outputTranscript}&rdquo;
                                    </span>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* Siri Multi-Frequency Waveform */}
                        <div className="w-full mt-3 flex justify-center">
                            <TrawbitVoiceWaveform
                                state={displayState}
                                audioLevel={audioLevel}
                                barCount={33}
                            />
                        </div>
                    </div>

                    {/* Bottom Action Bar */}
                    <div className="relative z-10 pt-3 border-t border-line flex flex-col gap-2.5">
                        <div className="flex items-center justify-center gap-3">
                            {/* Mute Toggle */}
                            <button
                                type="button"
                                onClick={handleToggleMute}
                                className={`flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                                    isMuted
                                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-500 dark:text-rose-400'
                                        : 'bg-panel hover:bg-panel-hover border-line text-ink'
                                }`}
                            >
                                {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                                <span>{isMuted ? 'Unmute' : 'Mute'}</span>
                            </button>

                            {/* Main Voice Button */}
                            <button
                                type="button"
                                onClick={handleMicToggle}
                                className={`flex items-center gap-2 px-6 py-2.5 rounded-full font-extrabold text-xs transition-all shadow-sm cursor-pointer active:scale-95 ${
                                    displayState === 'LISTENING'
                                        ? 'bg-cyan-500 text-white shadow-cyan-500/30 animate-pulse'
                                        : displayState === 'SPEAKING'
                                        ? 'bg-indigo-600 text-white shadow-indigo-500/30'
                                        : displayState === 'THINKING'
                                        ? 'bg-purple-600 text-white shadow-purple-500/30'
                                        : 'bg-[#111317] hover:bg-black text-white dark:bg-[#d8f95a] dark:text-[#111317]'
                                }`}
                            >
                                {displayState === 'LISTENING' ? (
                                    <><Square className="w-3.5 h-3.5 fill-current" /><span>Finish Speaking</span></>
                                ) : displayState === 'SPEAKING' ? (
                                    <><Square className="w-3.5 h-3.5 fill-current" /><span>Interrupt / Stop</span></>
                                ) : displayState === 'THINKING' ? (
                                    <><Loader2 className="w-3.5 h-3.5 animate-spin" /><span>Thinking...</span></>
                                ) : mode === 'live' && isConnected ? (
                                    <><Mic className="w-4 h-4 text-emerald-400" /><span>Live Streaming · Tap to Talk</span></>
                                ) : (
                                    <><Mic className="w-4 h-4" /><span>Tap to Talk</span></>
                                )}
                            </button>
                        </div>

                        {/* Quick Suggestion Chips */}
                        <div className="flex items-center justify-center flex-wrap gap-1.5 pt-1">
                            {QUICK_SUGGESTIONS.map((item, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => handleSendCommand(item.text)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-panel hover:bg-panel-hover border border-line text-[11px] font-medium text-muted hover:text-ink transition-all cursor-pointer shadow-2xs"
                                >
                                    <span
                                        className={`rounded-md px-1.5 py-px text-[9px] font-bold tracking-wide ${
                                            item.lang === 'ML'
                                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                                : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                        }`}
                                    >
                                        {item.lang}
                                    </span>
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* RIGHT: MULTI-TAB WORKSPACE INTELLIGENCE CONSOLE */}
                <div className="lg:col-span-5 rounded-3xl bg-surface-subtle/50 dark:bg-panel/60 border border-line p-5 flex flex-col justify-between shadow-sm min-h-[540px]">
                    {/* Console Header with Chat / Actions / Memory Tabs */}
                    <div className="flex items-center justify-between pb-3 border-b border-line">
                        <div className="flex items-center gap-1 p-0.5 rounded-xl bg-surface-subtle border border-line">
                            <button
                                type="button"
                                onClick={() => setConsoleTab('chat')}
                                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    consoleTab === 'chat'
                                        ? 'bg-panel text-ink-bright shadow-xs'
                                        : 'text-muted hover:text-ink'
                                }`}
                            >
                                <Bot className="w-3.5 h-3.5 text-accent" />
                                <span>Dialogue</span>
                                <span className="text-[10px] px-1 rounded-md bg-surface-subtle text-muted">
                                    {chatHistory.length}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setConsoleTab('actions')}
                                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    consoleTab === 'actions'
                                        ? 'bg-panel text-ink-bright shadow-xs'
                                        : 'text-muted hover:text-ink'
                                }`}
                            >
                                <Zap className="w-3.5 h-3.5 text-amber-500" />
                                <span>Live Actions</span>
                                <span className="text-[10px] px-1 rounded-md bg-surface-subtle text-muted">
                                    {liveActions.length}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setConsoleTab('memories');
                                    fetchMemories();
                                }}
                                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    consoleTab === 'memories'
                                        ? 'bg-panel text-ink-bright shadow-xs'
                                        : 'text-muted hover:text-ink'
                                }`}
                            >
                                <Brain className="w-3.5 h-3.5 text-violet-500" />
                                <span>Context</span>
                                <span className="text-[10px] px-1 rounded-md bg-surface-subtle text-muted">
                                    {memories.length}
                                </span>
                            </button>
                        </div>

                        {consoleTab === 'chat' ? (
                            <button
                                type="button"
                                onClick={() =>
                                    setChatHistory([{
                                        id: `init-${Date.now()}`,
                                        role: 'assistant',
                                        text: 'Chat history cleared. How can I help you today?',
                                        timestamp: 'Just now',
                                    }])
                                }
                                className="text-[11px] text-muted hover:text-ink cursor-pointer font-medium"
                            >
                                Clear
                            </button>
                        ) : consoleTab === 'actions' ? (
                            <button
                                type="button"
                                onClick={() => setLiveActions([])}
                                className="text-[11px] text-muted hover:text-ink cursor-pointer font-medium"
                            >
                                Reset Log
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={handleClearAllMemories}
                                className="text-[11px] text-rose-500 hover:text-rose-600 cursor-pointer font-medium"
                            >
                                Wipe All
                            </button>
                        )}
                    </div>

                    {/* TAB CONTENT */}
                    {consoleTab === 'actions' ? (
                        /* REAL-TIME LIVE TOOL AUDIT FEED */
                        <div className="flex-1 flex flex-col justify-between py-3 max-h-[440px] text-xs">
                            <div className="mb-2 px-1 flex items-center justify-between text-[11px] text-muted">
                                <span>Real-time stream of tools invoked by Gemini Live</span>
                                <span className="font-mono text-[10px] text-accent">NON_BLOCKING</span>
                            </div>

                            <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[380px] no-scrollbar">
                                {liveActions.length === 0 ? (
                                    <div className="py-12 text-center text-muted">
                                        <Zap className="w-8 h-8 mx-auto mb-2 opacity-30 text-amber-500" />
                                        <p className="font-semibold">No tool actions executed yet.</p>
                                        <p className="text-[11px] opacity-70 mt-1 max-w-xs mx-auto">
                                            Speak to Juju: &ldquo;Create a task&rdquo;, &ldquo;Wake up call&rdquo;, or &ldquo;Record work log&rdquo; to watch autonomous tools stream here!
                                        </p>
                                    </div>
                                ) : (
                                    liveActions.map((act) => (
                                        <div
                                            key={act.id}
                                            className="p-3 rounded-2xl bg-panel border border-line flex flex-col gap-1.5 shadow-2xs hover:border-line-strong transition-all"
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <span className="px-2 py-0.5 rounded-md bg-[#d8f95a]/20 text-[#111317] dark:text-[#d8f95a] text-[10px] font-mono font-bold">
                                                        {act.tool}
                                                    </span>
                                                    <span className="text-[10px] text-muted font-mono">{act.timestamp}</span>
                                                </div>
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                                        act.status === 'completed'
                                                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                                            : act.status === 'running'
                                                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 animate-pulse'
                                                            : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                                    }`}
                                                >
                                                    {act.status}
                                                </span>
                                            </div>

                                            {act.args && Object.keys(act.args).length > 0 && (
                                                <div className="bg-surface-subtle p-2 rounded-xl text-[10px] font-mono text-muted overflow-x-auto">
                                                    {JSON.stringify(act.args)}
                                                </div>
                                            )}

                                            {act.result && (
                                                <p className="text-[11px] text-ink-bright font-medium">
                                                    {typeof act.result === 'string' ? act.result : JSON.stringify(act.result)}
                                                </p>
                                            )}

                                            {act.error && (
                                                <p className="text-[11px] text-rose-500 font-medium">
                                                    Error: {act.error}
                                                </p>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    ) : consoleTab === 'memories' ? (
                        /* USER LONG-TERM MEMORY MANAGEMENT VIEW */
                        <div className="flex-1 flex flex-col justify-between py-3 max-h-[440px] text-xs">
                            <form onSubmit={handleCreateMemory} className="mb-3 space-y-2">
                                <div className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        placeholder="Add a fact, preference, or context..."
                                        value={newMemoryText}
                                        onChange={(e) => setNewMemoryText(e.target.value)}
                                        className="flex-1 px-3 py-1.5 rounded-xl bg-panel border border-line text-xs text-ink placeholder:text-muted focus:outline-none focus:border-line-strong"
                                    />
                                    <select
                                        value={newMemoryCategory}
                                        onChange={(e) => setNewMemoryCategory(e.target.value)}
                                        className="px-2 py-1.5 rounded-xl bg-panel border border-line text-[11px] text-muted focus:outline-none"
                                    >
                                        <option value="preference">Preference</option>
                                        <option value="fact">Fact</option>
                                        <option value="habit">Habit</option>
                                        <option value="project_context">Project</option>
                                    </select>
                                    <button
                                        type="submit"
                                        className="p-1.5 rounded-xl bg-accent text-accent-fg hover:opacity-90 cursor-pointer transition-opacity"
                                        title="Save memory"
                                    >
                                        <Plus className="w-4 h-4" />
                                    </button>
                                </div>
                            </form>

                            <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[360px] no-scrollbar">
                                {isLoadingMemories ? (
                                    <div className="flex items-center justify-center py-8 text-muted">
                                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                        <span>Loading memories...</span>
                                    </div>
                                ) : memories.length === 0 ? (
                                    <div className="py-8 text-center text-muted">
                                        <Brain className="w-8 h-8 mx-auto mb-2 opacity-30" />
                                        <p className="font-medium">No saved memories yet.</p>
                                        <p className="text-[11px] opacity-70 mt-1">
                                            Tell Juju &ldquo;Remember that...&rdquo; or add a preference above!
                                        </p>
                                    </div>
                                ) : (
                                    memories.map((m) => (
                                        <div
                                            key={m.id}
                                            className="p-2.5 rounded-xl bg-panel border border-line/70 flex items-start justify-between gap-2 hover:border-line transition-all"
                                        >
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-surface-subtle text-muted">
                                                        {m.category || 'fact'}
                                                    </span>
                                                    {m.key && (
                                                        <span className="text-[10px] text-muted font-mono">
                                                            {m.key}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-ink leading-relaxed">
                                                    {m.content}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteMemory(m.id)}
                                                className="text-muted hover:text-rose-500 p-1 cursor-pointer transition-colors"
                                                title="Delete memory"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    ) : (
                        /* CHAT / DIALOGUE VIEW */
                        <>
                            <div className="flex-1 overflow-y-auto space-y-3 py-3 pr-1 max-h-[380px] no-scrollbar text-xs">
                                {chatHistory.map((msg) => (
                                    <div
                                        key={msg.id}
                                        className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                                    >
                                        <div className="flex items-center gap-1.5 mb-1 px-1">
                                            {msg.role === 'user' ? (
                                                <>
                                                    <span className="text-[10px] text-muted">{msg.timestamp}</span>
                                                    <span className="text-[10px] font-bold text-ink">You</span>
                                                    <User className="w-3 h-3 text-muted" />
                                                </>
                                            ) : (
                                                <>
                                                    <Sparkles className="w-3 h-3 text-accent" />
                                                    <span className="text-[10px] font-bold text-ink-bright">Juju AI</span>
                                                    <span className="text-[10px] text-muted">{msg.timestamp}</span>
                                                </>
                                            )}
                                        </div>

                                        <div
                                            className={`rounded-2xl px-3.5 py-2.5 max-w-[90%] leading-relaxed shadow-2xs ${
                                                msg.role === 'user'
                                                    ? 'bg-[#111317] text-white dark:bg-[#d8f95a] dark:text-[#111317] rounded-tr-xs font-medium'
                                                    : 'bg-panel border border-line text-ink rounded-tl-xs'
                                            }`}
                                        >
                                            {msg.text}
                                            {msg.action && (
                                                <div className="mt-2 pt-2 border-t border-line/40 flex items-center gap-1.5 text-[11px] font-semibold text-accent">
                                                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                                    <span>Action: {msg.action}</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Assistant Message Tools */}
                                        {msg.role === 'assistant' && (
                                            <div className="flex items-center gap-2 mt-1 px-1">
                                                <button
                                                    type="button"
                                                    onClick={() => replayMessage(msg.text)}
                                                    className="flex items-center gap-1 text-[10px] text-muted hover:text-ink cursor-pointer"
                                                    title="Replay voice audio"
                                                >
                                                    <Volume2 className="w-3 h-3" />
                                                    <span>Play</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => copyText(msg.id, msg.text)}
                                                    className="flex items-center gap-1 text-[10px] text-muted hover:text-ink cursor-pointer"
                                                    title="Copy text"
                                                >
                                                    {copiedId === msg.id ? (
                                                        <><Check className="w-3 h-3 text-emerald-500" /><span className="text-emerald-500">Copied</span></>
                                                    ) : (
                                                        <><Copy className="w-3 h-3" /><span>Copy</span></>
                                                    )}
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                                <div ref={chatEndRef} />
                            </div>

                            {/* Pending Confirmation Banner */}
                            {pendingConfirmation && (
                                <div className="mb-2 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-col gap-2">
                                    <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                                        <AlertCircle className="w-4 h-4 shrink-0" />
                                        <span>Confirm Action: {pendingConfirmation.action || 'Execute Action'}</span>
                                    </div>
                                    <p className="text-[11px] text-ink">
                                        {pendingConfirmation.warning || 'Are you sure you want to proceed?'}
                                    </p>
                                    <div className="flex items-center gap-2 mt-1">
                                        <button
                                            type="button"
                                            onClick={handleConfirmAction}
                                            className="flex-1 py-1.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors cursor-pointer"
                                        >
                                            Confirm
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPendingConfirmation(null)}
                                            className="flex-1 py-1.5 px-3 rounded-xl bg-panel border border-line text-xs transition-colors cursor-pointer text-muted hover:text-ink"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Command Input Form */}
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    if (!typedMessage.trim()) return;
                                    handleSendCommand();
                                }}
                                className="pt-3 border-t border-line flex items-center gap-2"
                            >
                                <div className="relative flex-1">
                                    <input
                                        ref={inputRef}
                                        type="text"
                                        value={typedMessage}
                                        onChange={(e) => setTypedMessage(e.target.value)}
                                        placeholder={
                                            sttLang === 'ml-IN'
                                                ? 'മലയാളത്തിലോ ഇംഗ്ലീഷിലോ ടൈപ്പ് ചെയ്യൂ...'
                                                : 'Type a command in English or Malayalam...'
                                        }
                                        className="w-full pl-3.5 pr-9 py-2.5 rounded-2xl bg-panel border border-line text-xs text-ink placeholder:text-muted focus:outline-none focus:border-line-strong transition-all"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleMicToggle}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink cursor-pointer"
                                        title="Click to speak"
                                    >
                                        <Mic className={`w-3.5 h-3.5 ${displayState === 'LISTENING' ? 'text-cyan-500 animate-pulse' : ''}`} />
                                    </button>
                                </div>

                                <button
                                    type="submit"
                                    disabled={!typedMessage.trim()}
                                    className="p-2.5 rounded-2xl bg-[#111317] hover:bg-black text-white dark:bg-[#d8f95a] dark:text-[#111317] disabled:opacity-30 transition-transform active:scale-95 cursor-pointer font-bold"
                                    title="Send command"
                                >
                                    <CornerDownLeft className="w-4 h-4" />
                                </button>
                            </form>
                        </>
                    )}
                </div>
            </div>

            {/* ------------------------------------------------------------- */}
            {/* 5. INTERACTIVE EXECUTIVE AI OPERATIONS DECK                     */}
            {/* ------------------------------------------------------------- */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <button
                    type="button"
                    onClick={() => handleSendCommand('Give me my morning wake-up call briefing with pending tasks and schedule')}
                    className="p-3.5 rounded-2xl bg-surface-subtle/50 dark:bg-panel/40 border border-line hover:border-line-strong flex flex-col items-start justify-between gap-2 text-left group transition-all cursor-pointer shadow-xs"
                >
                    <div className="h-8 w-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 grid place-items-center">
                        <Sun className="w-4 h-4" />
                    </div>
                    <div>
                        <p className="text-xs font-bold text-ink-bright group-hover:text-accent transition-colors">Wake-Up Call</p>
                        <p className="text-[10px] text-muted">Daily audio briefing</p>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => handleSendCommand('Audit my pending tasks and tell me what needs attention today')}
                    className="p-3.5 rounded-2xl bg-surface-subtle/50 dark:bg-panel/40 border border-line hover:border-line-strong flex flex-col items-start justify-between gap-2 text-left group transition-all cursor-pointer shadow-xs"
                >
                    <div className="h-8 w-8 rounded-xl bg-[#d8f95a]/20 text-[#111317] dark:text-[#d8f95a] grid place-items-center">
                        <CheckSquare className="w-4 h-4" />
                    </div>
                    <div>
                        <p className="text-xs font-bold text-ink-bright group-hover:text-accent transition-colors">Audit Tasks</p>
                        <p className="text-[10px] text-muted">Check urgent deliverables</p>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => handleSendCommand('Give me a sprint status and roadmap progress review')}
                    className="p-3.5 rounded-2xl bg-surface-subtle/50 dark:bg-panel/40 border border-line hover:border-line-strong flex flex-col items-start justify-between gap-2 text-left group transition-all cursor-pointer shadow-xs"
                >
                    <div className="h-8 w-8 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 grid place-items-center">
                        <BarChart3 className="w-4 h-4" />
                    </div>
                    <div>
                        <p className="text-xs font-bold text-ink-bright group-hover:text-accent transition-colors">Sprint Health</p>
                        <p className="text-[10px] text-muted">Roadmap velocity</p>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => handleSendCommand('Record work log: 30 minutes on current sprint task')}
                    className="p-3.5 rounded-2xl bg-surface-subtle/50 dark:bg-panel/40 border border-line hover:border-line-strong flex flex-col items-start justify-between gap-2 text-left group transition-all cursor-pointer shadow-xs"
                >
                    <div className="h-8 w-8 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 grid place-items-center">
                        <Clock className="w-4 h-4" />
                    </div>
                    <div>
                        <p className="text-xs font-bold text-ink-bright group-hover:text-accent transition-colors">Log 30m</p>
                        <p className="text-[10px] text-muted">Record focus time</p>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => handleSendCommand('Check open bugs and critical testing defects')}
                    className="p-3.5 rounded-2xl bg-surface-subtle/50 dark:bg-panel/40 border border-line hover:border-line-strong flex flex-col items-start justify-between gap-2 text-left group transition-all cursor-pointer shadow-xs"
                >
                    <div className="h-8 w-8 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 grid place-items-center">
                        <Bug className="w-4 h-4" />
                    </div>
                    <div>
                        <p className="text-xs font-bold text-ink-bright group-hover:text-accent transition-colors">Bug Inspect</p>
                        <p className="text-[10px] text-muted">Defect status</p>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => handleSendCommand("Generate today's executive daily work and sprint progress report")}
                    className="p-3.5 rounded-2xl bg-surface-subtle/50 dark:bg-panel/40 border border-line hover:border-line-strong flex flex-col items-start justify-between gap-2 text-left group transition-all cursor-pointer shadow-xs"
                >
                    <div className="h-8 w-8 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 grid place-items-center">
                        <Terminal className="w-4 h-4" />
                    </div>
                    <div>
                        <p className="text-xs font-bold text-ink-bright group-hover:text-accent transition-colors">Daily Report</p>
                        <p className="text-[10px] text-muted">Executive summary</p>
                    </div>
                </button>
            </div>

            {/* ------------------------------------------------------------- */}
            {/* 6. BOTTOM BENTO ARCHITECTURE CARDS                             */}
            {/* ------------------------------------------------------------- */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                {CAPABILITY_CARDS.map((card, idx) => (
                    <div
                        key={idx}
                        className="rounded-2xl bg-surface-subtle/50 dark:bg-panel/40 border border-line p-4 flex flex-col justify-between"
                    >
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <h4 className="text-xs font-bold text-ink-bright">{card.title}</h4>
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-panel border border-line text-muted">
                                    {card.badge}
                                </span>
                            </div>
                            <p className="text-[11px] text-muted leading-relaxed">{card.desc}</p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
