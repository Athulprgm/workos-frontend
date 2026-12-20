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
    Keyboard,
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

function renderGradientHeroText(rawText, showEllipsis = false) {
    const trimmed = (rawText || '').trim();
    if (!trimmed) return null;

    const parts = trimmed.split(/\s+/);
    const lastWord = parts.pop() || '';
    const leadingText = parts.join(' ');

    return (
        <>
            {leadingText && <span className="text-white">{leadingText} </span>}
            <span className="bg-gradient-to-r from-[#a3e635] via-[#4ade80] to-[#38bdf8] bg-clip-text text-transparent">
                {lastWord}
            </span>
            {showEllipsis && <span className="text-white/35 tracking-[0.06em]">...</span>}
        </>
    );
}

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
    const [availableSpeakers, setAvailableSpeakers] = useState([]);
    const [selectedSpeakerId, setSelectedSpeakerId] = useState('');
    const [selectedSpeakerLabel, setSelectedSpeakerLabel] = useState('');
    const [canSelectSpeaker, setCanSelectSpeaker] = useState(false);
    const [speakerVolume, setSpeakerVolume] = useState(1.15);
    const [micWarning, setMicWarning] = useState(null);

    // ── Mode: Live API or Humanoid REST ───────────────────────────────────────
    const [mode, setMode] = useState('live'); // 'live' | 'rest'
    const [sttLang, setSttLang] = useState(() => localStorage.getItem('juju_stt_lang') || 'en-IN');

    // ── REST / Voice state ────────────────────────────────────────────────────
    const [isMuted, setIsMuted] = useState(false);
    const [typedMessage, setTypedMessage] = useState('');
    const [showStageKeyboard, setShowStageKeyboard] = useState(false);
    const [copiedId, setCopiedId] = useState(null);
    const [aiContext, setAiContext] = useState({});
    const [pendingConfirmation, setPendingConfirmation] = useState(null);
    const stageInputRef = useRef(null);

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
                setAvailableSpeakers(s.availableSpeakers || []);
                setSelectedSpeakerId(s.selectedSpeakerId || '');
                setSelectedSpeakerLabel(s.selectedSpeakerLabel || '');
                setCanSelectSpeaker(Boolean(s.canSelectSpeaker));
                if (typeof s.speakerVolume === 'number') setSpeakerVolume(s.speakerVolume);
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

            // Command 2: Stop / Dismiss (check finalized transcripts only to avoid mid-sentence hang-ups)
            if (isFinal && isStopCommand(text)) {
                console.log('[DashboardAI] Stop command recognized in stream:', text);
                geminiNativeEngine.interrupt();
                geminiNativeEngine.mute();
                setIsMuted(true);
                playDismissChime();
                setInputTranscript('');
                addChatMessage('assistant', 'Voice paused. Say "Hey Juju" or tap the microphone to continue.');
                return;
            }

            // Command 1: Wake / Resume (only standalone wake greeting, never wipe full sentences)
            if (isFinal && isWakeCommand(text)) {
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
            const toSpeak = (res.speak && res.speak.trim().length >= 8)
                ? res.speak
                : replyText;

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
        geminiNativeEngine.unlockAudio();
        geminiNativeEngine.interrupt();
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

    const isStageListening = displayState === 'LISTENING';
    const isStageSpeaking = displayState === 'SPEAKING';
    const isStageThinking = displayState === 'THINKING';
    const isStageMuted = displayState === 'MUTED' || isMuted;
    const isStageError = displayState === 'ERROR' || Boolean(engineError);

    const stageStatusLabel = isStageError
        ? 'Connection Notice'
        : audioSuspended
        ? 'Tap to enable audio'
        : isStageListening
        ? 'Listening'
        : isStageThinking
        ? 'Thinking'
        : isStageSpeaking
        ? 'Speaking'
        : isStageMuted
        ? 'Muted'
        : displayState === 'CONNECTING' || displayState === 'RECONNECTING'
        ? 'Connecting'
        : mode === 'live' && isConnected
        ? 'Ready'
        : 'Humanoid Ready';

    const stageDotClass = isStageError
        ? 'bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.9)]'
        : audioSuspended
        ? 'bg-amber-400 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.9)]'
        : isStageListening
        ? 'bg-[#a3e635] shadow-[0_0_12px_rgba(163,230,53,0.95)] animate-pulse'
        : isStageThinking
        ? 'bg-[#38bdf8] shadow-[0_0_12px_rgba(56,189,248,0.9)] animate-pulse'
        : isStageSpeaking
        ? 'bg-[#d8f95a] shadow-[0_0_12px_rgba(216,249,90,0.95)] animate-pulse'
        : isStageMuted
        ? 'bg-rose-400/75'
        : 'bg-[#a3e635]/85';

    const stageGlowOpacity = isStageError
        ? 0.45
        : isStageListening || isStageSpeaking
        ? Math.min(0.95, 0.6 + audioLevel * 0.45)
        : isStageThinking
        ? 0.72
        : 0.48;

    const stageGlowScale = isStageListening || isStageSpeaking ? 1 + Math.min(audioLevel * 0.14, 0.14) : 1;
    const langDisplayName = sttLang === 'ml-IN' ? 'Malayalam' : 'English';
    const micDisplayName = selectedMicLabel || (mode === 'live' ? 'System Mic' : 'Voice Mic');
    const latestAssistantMsg = [...chatHistory].reverse().find((m) => m.role === 'assistant')?.text || '';

    return (
        <div className="flex flex-col gap-5 animate-fade-in text-ink">
            {/* ------------------------------------------------------------- */}
            {/* 1. DASHBOARD AI EXECUTIVE HEADER & CONTROLS                    */}
            {/* ------------------------------------------------------------- */}
            <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 pb-4 border-b border-line">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-11 sm:h-12 sm:w-12 rounded-2xl bg-black border border-white/15 flex items-center justify-center text-[#d8f95a] shadow-sm shrink-0">
                        <BrainCircuit className="h-5 w-5 sm:h-6 sm:w-6 stroke-[2.1]" />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-ink-bright">
                                Dashboard AI
                            </h1>
                            <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-black text-[#d8f95a] border border-white/15 tracking-wider uppercase shadow-xs">
                                {mode === 'live' ? 'GEMINI 3.8 LIVE' : 'HUMANOID VOICE'}
                            </span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted truncate">
                            {mode === 'live'
                                ? 'Bidirectional audio · Kerala Malayalam & English'
                                : 'Humanoid neural voice · Instant Work OS tools'}
                        </p>
                    </div>
                </div>

                {/* Right Controls */}
                <div className="flex flex-wrap items-center gap-2">
                    {/* Language Switcher Pill */}
                    <button
                        type="button"
                        onClick={toggleLang}
                        className="flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-full bg-surface-subtle hover:bg-panel border border-line text-xs font-semibold text-ink hover:text-ink-bright transition-all cursor-pointer shadow-xs"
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
                            className={`px-3 py-1.5 min-h-[32px] rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                                mode === 'live'
                                    ? 'bg-black text-[#d8f95a] shadow-xs'
                                    : 'text-muted hover:text-ink'
                            }`}
                        >
                            Live
                        </button>
                        <button
                            type="button"
                            onClick={switchToRest}
                            className={`px-3 py-1.5 min-h-[32px] rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                                mode === 'rest'
                                    ? 'bg-black text-[#d8f95a] shadow-xs'
                                    : 'text-muted hover:text-ink'
                            }`}
                        >
                            Humanoid
                        </button>
                    </div>

                    {/* Refresh Telemetry */}
                    <button
                        type="button"
                        onClick={loadDashboardData}
                        className="h-9 w-9 rounded-full bg-surface-subtle hover:bg-panel border border-line grid place-items-center text-muted hover:text-ink transition-colors cursor-pointer"
                        title="Refresh live workspace telemetry"
                        aria-label="Refresh live workspace telemetry"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${isLoadingDashboard ? 'animate-spin text-accent-text' : ''}`} />
                    </button>

                    {/* Workspace Indicator */}
                    <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-subtle border border-line text-xs font-semibold text-muted">
                        <span className="font-bold text-ink-bright truncate max-w-[120px]">
                            {currentWorkspace?.name || 'All Workspaces'}
                        </span>
                    </div>
                </div>
            </div>

            {/* ------------------------------------------------------------- */}
            {/* 2. CORE DASHBOARD AI INTERACTION GRID (OLED SIRI DESIGN)      */}
            {/* ------------------------------------------------------------- */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* LEFT: PURE BLACK OLED SIRI STAGE (MATCHING UPLOADED DESIGN) */}
                <div className="lg:col-span-7 rounded-[32px] sm:rounded-[42px] bg-black border border-white/[0.1] p-5 sm:p-7 flex flex-col justify-between relative overflow-hidden shadow-[0_28px_90px_rgba(0,0,0,0.65)] min-h-[500px] sm:min-h-[580px] select-none">
                    {/* Bottom Chromatic Aurora Glow (Lime -> Teal -> Sky Blue) */}
                    <motion.div
                        aria-hidden="true"
                        animate={{
                            opacity: stageGlowOpacity,
                            scale: stageGlowScale,
                        }}
                        transition={{
                            opacity: { duration: 0.25 },
                            scale: { type: 'spring', stiffness: 260, damping: 24 },
                        }}
                        className="pointer-events-none absolute -bottom-16 inset-x-[-18%] h-[300px] origin-bottom"
                        style={{
                            background: isStageError
                                ? 'radial-gradient(ellipse 75% 70% at 50% 95%, rgba(244, 63, 94, 0.42) 0%, rgba(190, 18, 60, 0.16) 48%, transparent 78%)'
                                : 'radial-gradient(ellipse 52% 68% at 22% 96%, rgba(145, 206, 65, 0.52) 0%, transparent 72%), radial-gradient(ellipse 56% 72% at 72% 96%, rgba(45, 198, 224, 0.48) 0%, transparent 74%), radial-gradient(ellipse 70% 55% at 50% 100%, rgba(74, 222, 128, 0.26) 0%, transparent 75%)',
                            filter: 'blur(38px)',
                        }}
                    />

                    {/* Stage Top Bar: [dot] Listening  ...  ( Reset ) */}
                    <div className="relative z-10 flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${stageDotClass}`} />
                            <span className="text-[15px] font-medium tracking-[-0.01em] text-white/80 truncate">
                                {stageStatusLabel}
                            </span>
                            {(isStageListening || isStageSpeaking) && (
                                <span className="inline-flex items-center gap-[3px] h-3.5 ml-0.5" aria-hidden="true">
                                    {[0.5, 0.9, 1.0, 0.7, 0.45].map((mult, idx) => (
                                        <span
                                            key={idx}
                                            className={`w-[2.5px] rounded-full transition-all duration-75 ${
                                                isStageSpeaking ? 'bg-[#d8f95a]' : 'bg-[#a3e635]'
                                            }`}
                                            style={{
                                                height: `${Math.max(4, Math.min(14, 4 + audioLevel * 14 * mult))}px`,
                                            }}
                                        />
                                    ))}
                                </span>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={handleResetSession}
                            className="w-10 h-10 rounded-full bg-white/[0.09] hover:bg-white/[0.16] active:scale-95 border border-white/[0.06] flex items-center justify-center text-white/75 hover:text-white transition-all cursor-pointer shrink-0"
                            title="Reset live audio stream"
                            aria-label="Reset stream"
                        >
                            <RotateCcw className="w-4 h-4 stroke-[1.9]" />
                        </button>
                    </div>

                    {/* Hero Kinetic Typography + Metadata Row */}
                    <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-center py-6 overflow-y-auto no-scrollbar">
                        <div className="w-full">
                            {isStageError ? (
                                <div className="space-y-4">
                                    <p className="text-[26px] sm:text-[32px] leading-[1.16] tracking-[-0.025em] font-bold text-rose-300 break-words">
                                        {engineError || 'Live stream paused.'}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={handleMicToggle}
                                            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-full bg-white/[0.1] hover:bg-white/[0.18] text-white text-xs font-semibold transition-colors cursor-pointer"
                                        >
                                            <RefreshCw className="w-3.5 h-3.5 text-[#a3e635]" />
                                            Retry Stream
                                        </button>
                                        <button
                                            type="button"
                                            onClick={switchToRest}
                                            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-full bg-[#d8f95a] text-[#111317] text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer"
                                        >
                                            Switch to Humanoid Voice
                                        </button>
                                    </div>
                                </div>
                            ) : inputTranscript && inputTranscript.trim().length > 0 ? (
                                <motion.h2
                                    key="stage-input"
                                    initial={{ opacity: 0.65, y: 4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="text-[32px] sm:text-[42px] leading-[1.12] tracking-[-0.03em] font-bold break-words"
                                >
                                    {renderGradientHeroText(inputTranscript, isStageListening)}
                                </motion.h2>
                            ) : isStageSpeaking && outputTranscript ? (
                                <motion.div
                                    key="stage-speaking"
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="max-h-[260px] overflow-y-auto no-scrollbar pr-1"
                                >
                                    <p
                                        className={`${
                                            outputTranscript.length > 140
                                                ? 'text-[20px] sm:text-[24px] leading-[1.35]'
                                                : 'text-[26px] sm:text-[32px] leading-[1.18]'
                                        } tracking-[-0.025em] font-semibold text-white/95 break-words`}
                                    >
                                        {outputTranscript}
                                    </p>
                                </motion.div>
                            ) : isStageThinking ? (
                                <h2 className="text-[32px] sm:text-[42px] leading-[1.12] tracking-[-0.03em] font-bold">
                                    {renderGradientHeroText('Thinking', true)}
                                </h2>
                            ) : isStageListening ? (
                                <h2 className="text-[32px] sm:text-[42px] leading-[1.12] tracking-[-0.03em] font-bold">
                                    {renderGradientHeroText(
                                        sttLang === 'ml-IN' ? 'സംസാരിക്കൂ' : 'Go ahead, I’m listening',
                                        true
                                    )}
                                </h2>
                            ) : latestAssistantMsg && chatHistory.length > 1 ? (
                                <div className="max-h-[260px] overflow-y-auto no-scrollbar pr-1">
                                    <p
                                        className={`${
                                            latestAssistantMsg.length > 140
                                                ? 'text-[20px] sm:text-[24px] leading-[1.35]'
                                                : 'text-[26px] sm:text-[32px] leading-[1.18]'
                                        } tracking-[-0.025em] font-semibold text-white/90 break-words`}
                                    >
                                        {latestAssistantMsg}
                                    </p>
                                </div>
                            ) : (
                                <h2 className="text-[32px] sm:text-[42px] leading-[1.12] tracking-[-0.03em] font-bold">
                                    {renderGradientHeroText('How can I help you', true)}
                                </h2>
                            )}
                        </div>

                        {/* Subtle Metadata Line: "English · MacBook Mic" */}
                        <div className="mt-7 flex items-center gap-1.5 flex-wrap text-[14px] sm:text-[15px] text-white/50 font-normal">
                            <button
                                type="button"
                                onClick={toggleLang}
                                className="hover:text-white/85 transition-colors cursor-pointer"
                                title="Switch Language (English / Malayalam)"
                            >
                                {langDisplayName}
                            </button>
                            <span aria-hidden="true">·</span>
                            {mode === 'live' && availableMics.length > 0 ? (
                                <label className="relative inline-flex items-center cursor-pointer hover:text-white/85 transition-colors max-w-[230px]">
                                    <span className="truncate">{micDisplayName}</span>
                                    <select
                                        value={selectedMicId || ''}
                                        onChange={(e) => geminiNativeEngine.setMicDevice(e.target.value)}
                                        aria-label="Select Microphone Input"
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-[16px]"
                                    >
                                        <option value="" className="bg-[#0b101b] text-white">
                                            Default ({selectedMicLabel || 'System Mic'})
                                        </option>
                                        {availableMics.map((m) => (
                                            <option key={m.deviceId} value={m.deviceId} className="bg-[#0b101b] text-white">
                                                {m.label}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            ) : (
                                <span className="truncate max-w-[230px]">{micDisplayName}</span>
                            )}

                            {canSelectSpeaker && availableSpeakers.length > 0 && (
                                <>
                                    <span aria-hidden="true">·</span>
                                    <label className="relative inline-flex items-center gap-1 cursor-pointer hover:text-white/85 transition-colors max-w-[200px]" title="Switch Speaker Output">
                                        <Volume2 className="w-3.5 h-3.5 text-[#a3e635]/80 shrink-0" />
                                        <span className="truncate">{selectedSpeakerLabel || 'Speaker'}</span>
                                        <select
                                            value={selectedSpeakerId || ''}
                                            onChange={(e) => {
                                                const id = e.target.value;
                                                setSelectedSpeakerId(id);
                                                geminiNativeEngine.setSpeakerDevice(id);
                                                ttsEngine.setOutputDevice(id);
                                            }}
                                            aria-label="Select Speaker Output"
                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-[16px]"
                                        >
                                            <option value="" className="bg-[#0b101b] text-white">
                                                Default Speaker
                                            </option>
                                            {availableSpeakers.map((sp) => (
                                                <option key={sp.deviceId} value={sp.deviceId} className="bg-[#0b101b] text-white">
                                                    {sp.label}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                </>
                            )}

                            <span aria-hidden="true">·</span>
                            <label className="inline-flex items-center gap-1.5 text-xs text-white/50" title="Call Speaker Volume">
                                <span className="font-mono tabular-nums">{Math.round(speakerVolume * 100)}%</span>
                                <input
                                    type="range"
                                    min="0"
                                    max="1.5"
                                    step="0.05"
                                    value={speakerVolume}
                                    aria-label="Call speaker volume"
                                    onChange={(e) => {
                                        const val = parseFloat(e.target.value);
                                        setSpeakerVolume(val);
                                        geminiNativeEngine.setSpeakerVolume(val);
                                        ttsEngine.setVolume(val);
                                    }}
                                    className="w-16 accent-[#d8f95a] cursor-pointer"
                                />
                            </label>
                        </div>

                        {/* Quiet Mic Warning or Audio Suspended */}
                        {mode === 'live' && audioSuspended && !engineError && (
                            <button
                                type="button"
                                onClick={handleMicToggle}
                                className="mt-4 self-start inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-medium cursor-pointer"
                            >
                                <Mic className="w-3.5 h-3.5 animate-pulse" />
                                Tap to enable microphone
                            </button>
                        )}

                        {mode === 'live' && micWarning && !engineError && (
                            <p className="mt-3 text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-2xl px-3.5 py-2 leading-snug">
                                {micWarning}
                            </p>
                        )}

                        {/* Quick Prompt Pills (quietly visible when idle) */}
                        {!isStageListening && !isStageThinking && !isStageSpeaking && !showStageKeyboard && (
                            <div className="mt-5 flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                                {QUICK_SUGGESTIONS.slice(0, 5).map((item, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={() => handleSendCommand(item.text)}
                                        className="shrink-0 px-3.5 py-1.5 min-h-[34px] rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.08] text-xs font-medium text-white/75 hover:text-white transition-all cursor-pointer active:scale-95"
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Bottom Dock: Optional Keyboard Input + Frosted 3-Button Pill */}
                    <div className="relative z-10 flex flex-col items-center gap-3 shrink-0 pt-2">
                        {showStageKeyboard && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    if (!typedMessage.trim()) return;
                                    handleSendCommand();
                                    setShowStageKeyboard(false);
                                }}
                                className="w-full max-w-md flex items-center gap-2 animate-fade-in"
                            >
                                <div className="relative flex-1">
                                    <input
                                        ref={stageInputRef}
                                        type="text"
                                        enterKeyHint="send"
                                        value={typedMessage}
                                        onChange={(e) => setTypedMessage(e.target.value)}
                                        placeholder={sttLang === 'ml-IN' ? 'മലയാളത്തിലോ ഇംഗ്ലീഷിലോ ചോദിക്കൂ...' : 'Ask Juju...'}
                                        className="w-full min-h-[46px] px-4 py-2.5 pr-12 rounded-full bg-white/[0.11] backdrop-blur-2xl border border-white/[0.16] text-white text-[16px] sm:text-sm focus:outline-none focus:border-[#a3e635]/70 transition-colors placeholder:text-white/40"
                                    />
                                    <button
                                        type="submit"
                                        disabled={!typedMessage.trim()}
                                        aria-label="Send command"
                                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full bg-white text-black disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition-opacity"
                                    >
                                        <Send className="h-4 w-4" />
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* Frosted 3-Button Pill Dock */}
                        <div className="inline-flex items-center justify-center gap-6 sm:gap-8 px-4 py-2.5 rounded-full bg-white/[0.11] siri-glass-panel border border-white/[0.12] shadow-[0_18px_48px_rgba(0,0,0,0.65)]">
                            {/* Left: Keyboard Toggle */}
                            <button
                                type="button"
                                onClick={() => {
                                    const next = !showStageKeyboard;
                                    setShowStageKeyboard(next);
                                    if (next) {
                                        setTimeout(() => stageInputRef.current?.focus(), 60);
                                    }
                                }}
                                className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                                    showStageKeyboard
                                        ? 'bg-white/25 text-white'
                                        : 'bg-white/[0.08] hover:bg-white/[0.16] text-white/80 hover:text-white'
                                }`}
                                title="Type command"
                                aria-label="Toggle keyboard input"
                            >
                                <Keyboard className="w-5 h-5 stroke-[1.7]" />
                            </button>

                            {/* Center: Solid White Siri Stop / Mic Circle */}
                            <button
                                type="button"
                                onClick={handleMicToggle}
                                className="w-16 h-16 rounded-full bg-white hover:bg-white/95 active:scale-92 text-black flex items-center justify-center transition-transform cursor-pointer shadow-[0_0_28px_rgba(255,255,255,0.22)]"
                                title={isStageListening ? 'Finish speaking' : isStageSpeaking ? 'Interrupt / Stop' : 'Tap to speak'}
                                aria-label={isStageListening ? 'Stop listening' : isStageSpeaking ? 'Stop speaking' : 'Start listening'}
                            >
                                {isStageListening || isStageSpeaking ? (
                                    <Square className="w-5 h-5 fill-black text-black rounded-[3px]" />
                                ) : isStageThinking ? (
                                    <Loader2 className="w-6 h-6 animate-spin text-black" />
                                ) : (
                                    <Mic className="w-6 h-6 stroke-[2.1] text-black" />
                                )}
                            </button>

                            {/* Right: Speaker / Mute Control */}
                            <button
                                type="button"
                                onClick={() => {
                                    if (isStageSpeaking) {
                                        if (mode === 'live') geminiNativeEngine.interrupt();
                                        else {
                                            ttsEngine.stop();
                                            setEngineState(LIVE_STATE.IDLE);
                                        }
                                    } else {
                                        handleToggleMute();
                                    }
                                }}
                                className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                                    isStageMuted
                                        ? 'bg-rose-500/25 text-rose-300 border border-rose-500/35'
                                        : 'bg-white/[0.08] hover:bg-white/[0.16] text-white/80 hover:text-white'
                                }`}
                                title={isStageSpeaking ? 'Stop speaking' : isStageMuted ? 'Unmute audio' : 'Mute audio'}
                                aria-label={isStageSpeaking ? 'Stop speaking' : isStageMuted ? 'Unmute audio' : 'Mute audio'}
                            >
                                {isStageMuted ? (
                                    <VolumeX className="w-5 h-5 stroke-[1.7]" />
                                ) : (
                                    <Volume2 className="w-5 h-5 stroke-[1.7]" />
                                )}
                            </button>
                        </div>
                    </div>
                </div>

                {/* RIGHT: OLED MULTI-TAB WORKSPACE INTELLIGENCE CONSOLE */}
                <div className="lg:col-span-5 rounded-[32px] sm:rounded-[42px] bg-[#06080c] border border-white/[0.1] text-white p-4 sm:p-6 flex flex-col justify-between shadow-[0_24px_70px_rgba(0,0,0,0.45)] min-h-[480px] sm:min-h-[580px]">
                    {/* Console Header with Chat / Actions / Memory Tabs */}
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                        <div className="flex items-center gap-1 p-1 rounded-full bg-white/[0.06] border border-white/[0.08] overflow-x-auto no-scrollbar">
                            <button
                                type="button"
                                onClick={() => setConsoleTab('chat')}
                                className={`flex items-center gap-1.5 px-3 py-1.5 min-h-[32px] rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 ${
                                    consoleTab === 'chat'
                                        ? 'bg-white text-black shadow-xs'
                                        : 'text-white/60 hover:text-white'
                                }`}
                            >
                                <Bot className="w-3.5 h-3.5" />
                                <span>Dialogue</span>
                                <span className={`text-[10px] px-1.5 rounded-full ${consoleTab === 'chat' ? 'bg-black/10 text-black' : 'bg-white/10 text-white/70'}`}>
                                    {chatHistory.length}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setConsoleTab('actions')}
                                className={`flex items-center gap-1.5 px-3 py-1.5 min-h-[32px] rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 ${
                                    consoleTab === 'actions'
                                        ? 'bg-white text-black shadow-xs'
                                        : 'text-white/60 hover:text-white'
                                }`}
                            >
                                <Zap className="w-3.5 h-3.5 text-[#a3e635]" />
                                <span>Actions</span>
                                <span className={`text-[10px] px-1.5 rounded-full ${consoleTab === 'actions' ? 'bg-black/10 text-black' : 'bg-white/10 text-white/70'}`}>
                                    {liveActions.length}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setConsoleTab('memories');
                                    fetchMemories();
                                }}
                                className={`flex items-center gap-1.5 px-3 py-1.5 min-h-[32px] rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 ${
                                    consoleTab === 'memories'
                                        ? 'bg-white text-black shadow-xs'
                                        : 'text-white/60 hover:text-white'
                                }`}
                            >
                                <Brain className="w-3.5 h-3.5 text-[#38bdf8]" />
                                <span>Context</span>
                                <span className={`text-[10px] px-1.5 rounded-full ${consoleTab === 'memories' ? 'bg-black/10 text-black' : 'bg-white/10 text-white/70'}`}>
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
                                className="text-[11px] text-white/50 hover:text-white cursor-pointer font-medium shrink-0 px-2 py-1"
                            >
                                Clear
                            </button>
                        ) : consoleTab === 'actions' ? (
                            <button
                                type="button"
                                onClick={() => setLiveActions([])}
                                className="text-[11px] text-white/50 hover:text-white cursor-pointer font-medium shrink-0 px-2 py-1"
                            >
                                Reset
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={handleClearAllMemories}
                                className="text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer font-medium shrink-0 px-2 py-1"
                            >
                                Wipe
                            </button>
                        )}
                    </div>

                    {/* TAB CONTENT */}
                    {consoleTab === 'actions' ? (
                        /* REAL-TIME LIVE TOOL AUDIT FEED */
                        <div className="flex-1 flex flex-col justify-between py-3 max-h-[460px] text-xs">
                            <div className="mb-2 px-1 flex items-center justify-between text-[11px] text-white/50">
                                <span>Tools invoked by Gemini Live</span>
                                <span className="font-mono text-[10px] text-[#a3e635]">NON_BLOCKING</span>
                            </div>

                            <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[400px] no-scrollbar">
                                {liveActions.length === 0 ? (
                                    <div className="py-12 text-center text-white/50">
                                        <Zap className="w-8 h-8 mx-auto mb-2 opacity-30 text-[#a3e635]" />
                                        <p className="font-semibold text-white/75">No tool actions executed yet.</p>
                                        <p className="text-[11px] opacity-70 mt-1 max-w-xs mx-auto">
                                            Speak to Juju: &ldquo;Create a task&rdquo;, &ldquo;Wake up call&rdquo;, or &ldquo;Record work log&rdquo;.
                                        </p>
                                    </div>
                                ) : (
                                    liveActions.map((act) => (
                                        <div
                                            key={act.id}
                                            className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex flex-col gap-1.5 hover:border-white/[0.15] transition-all"
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <span className="px-2 py-0.5 rounded-md bg-[#d8f95a]/15 text-[#d8f95a] text-[10px] font-mono font-bold">
                                                        {act.tool}
                                                    </span>
                                                    <span className="text-[10px] text-white/40 font-mono">{act.timestamp}</span>
                                                </div>
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                                        act.status === 'completed'
                                                            ? 'bg-emerald-500/15 text-emerald-300'
                                                            : act.status === 'running'
                                                            ? 'bg-amber-500/15 text-amber-300 animate-pulse'
                                                            : 'bg-rose-500/15 text-rose-300'
                                                    }`}
                                                >
                                                    {act.status}
                                                </span>
                                            </div>

                                            {act.args && Object.keys(act.args).length > 0 && (
                                                <div className="bg-black/50 p-2 rounded-xl text-[10px] font-mono text-white/55 overflow-x-auto">
                                                    {JSON.stringify(act.args)}
                                                </div>
                                            )}

                                            {act.result && (
                                                <p className="text-[11px] text-white/90 font-medium">
                                                    {typeof act.result === 'string' ? act.result : JSON.stringify(act.result)}
                                                </p>
                                            )}

                                            {act.error && (
                                                <p className="text-[11px] text-rose-400 font-medium">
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
                        <div className="flex-1 flex flex-col justify-between py-3 max-h-[460px] text-xs">
                            <form onSubmit={handleCreateMemory} className="mb-3 space-y-2">
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                    <input
                                        type="text"
                                        placeholder="Add a fact, preference, or context..."
                                        value={newMemoryText}
                                        onChange={(e) => setNewMemoryText(e.target.value)}
                                        className="flex-1 min-h-[40px] px-3.5 py-2 rounded-2xl bg-white/[0.06] border border-white/[0.12] text-[16px] sm:text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#a3e635]/60"
                                    />
                                    <div className="flex items-center gap-2">
                                        <select
                                            value={newMemoryCategory}
                                            onChange={(e) => setNewMemoryCategory(e.target.value)}
                                            className="flex-1 sm:flex-none min-h-[40px] px-2.5 py-2 rounded-2xl bg-white/[0.06] border border-white/[0.12] text-[16px] sm:text-[11px] text-white/80 focus:outline-none"
                                        >
                                            <option value="preference" className="bg-[#0b101b]">Preference</option>
                                            <option value="fact" className="bg-[#0b101b]">Fact</option>
                                            <option value="habit" className="bg-[#0b101b]">Habit</option>
                                            <option value="project_context" className="bg-[#0b101b]">Project</option>
                                        </select>
                                        <button
                                            type="submit"
                                            className="w-10 h-10 rounded-2xl bg-[#d8f95a] text-[#111317] hover:opacity-90 cursor-pointer transition-opacity flex items-center justify-center shrink-0"
                                            title="Save memory"
                                            aria-label="Save memory"
                                        >
                                            <Plus className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </form>

                            <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[380px] no-scrollbar">
                                {isLoadingMemories ? (
                                    <div className="flex items-center justify-center py-8 text-white/50">
                                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                        <span>Loading memories...</span>
                                    </div>
                                ) : memories.length === 0 ? (
                                    <div className="py-8 text-center text-white/50">
                                        <Brain className="w-8 h-8 mx-auto mb-2 opacity-30" />
                                        <p className="font-medium text-white/75">No saved memories yet.</p>
                                        <p className="text-[11px] opacity-70 mt-1">
                                            Tell Juju &ldquo;Remember that...&rdquo; or add a preference above.
                                        </p>
                                    </div>
                                ) : (
                                    memories.map((m) => (
                                        <div
                                            key={m.id}
                                            className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-start justify-between gap-2 hover:border-white/[0.15] transition-all"
                                        >
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-white/[0.08] text-white/70">
                                                        {m.category || 'fact'}
                                                    </span>
                                                    {m.key && (
                                                        <span className="text-[10px] text-white/45 font-mono">
                                                            {m.key}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-white/85 leading-relaxed">
                                                    {m.content}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteMemory(m.id)}
                                                className="text-white/40 hover:text-rose-400 p-1.5 cursor-pointer transition-colors"
                                                title="Delete memory"
                                                aria-label="Delete memory"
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
                            <div className="flex-1 overflow-y-auto space-y-3 py-3 pr-1 max-h-[400px] no-scrollbar text-xs">
                                {chatHistory.map((msg) => (
                                    <div
                                        key={msg.id}
                                        className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                                    >
                                        <div className="flex items-center gap-1.5 mb-1 px-1">
                                            {msg.role === 'user' ? (
                                                <>
                                                    <span className="text-[10px] text-white/40">{msg.timestamp}</span>
                                                    <span className="text-[10px] font-bold text-white/75">You</span>
                                                    <User className="w-3 h-3 text-white/45" />
                                                </>
                                            ) : (
                                                <>
                                                    <Sparkles className="w-3 h-3 text-[#a3e635]" />
                                                    <span className="text-[10px] font-bold text-white/85">Juju AI</span>
                                                    <span className="text-[10px] text-white/40">{msg.timestamp}</span>
                                                </>
                                            )}
                                        </div>

                                        <div
                                            className={`rounded-2xl px-3.5 py-2.5 max-w-[90%] leading-relaxed ${
                                                msg.role === 'user'
                                                    ? 'bg-gradient-to-r from-[#d8f95a] to-[#a3e635] text-[#111317] rounded-tr-xs font-semibold'
                                                    : 'bg-white/[0.06] border border-white/[0.1] text-white/90 rounded-tl-xs'
                                            }`}
                                        >
                                            {msg.text}
                                            {msg.action && (
                                                <div className="mt-2 pt-2 border-t border-white/10 flex items-center gap-1.5 text-[11px] font-semibold text-[#a3e635]">
                                                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                                    <span>Action: {msg.action}</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Assistant Message Tools */}
                                        {msg.role === 'assistant' && (
                                            <div className="flex items-center gap-3 mt-1 px-1">
                                                <button
                                                    type="button"
                                                    onClick={() => replayMessage(msg.text)}
                                                    className="flex items-center gap-1 text-[10px] text-white/45 hover:text-white cursor-pointer"
                                                    title="Replay voice audio"
                                                >
                                                    <Volume2 className="w-3 h-3" />
                                                    <span>Play</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => copyText(msg.id, msg.text)}
                                                    className="flex items-center gap-1 text-[10px] text-white/45 hover:text-white cursor-pointer"
                                                    title="Copy text"
                                                >
                                                    {copiedId === msg.id ? (
                                                        <><Check className="w-3 h-3 text-emerald-400" /><span className="text-emerald-400">Copied</span></>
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
                                <div className="mb-2 p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex flex-col gap-2">
                                    <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                                        <AlertCircle className="w-4 h-4 shrink-0" />
                                        <span>Confirm Action: {pendingConfirmation.action || 'Execute Action'}</span>
                                    </div>
                                    <p className="text-[11px] text-white/80">
                                        {pendingConfirmation.warning || 'Are you sure you want to proceed?'}
                                    </p>
                                    <div className="flex items-center gap-2 mt-1">
                                        <button
                                            type="button"
                                            onClick={handleConfirmAction}
                                            className="flex-1 min-h-[38px] py-1.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors cursor-pointer"
                                        >
                                            Confirm
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPendingConfirmation(null)}
                                            className="flex-1 min-h-[38px] py-1.5 px-3 rounded-xl bg-white/10 border border-white/10 text-xs transition-colors cursor-pointer text-white/75 hover:text-white"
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
                                className="pt-3 border-t border-white/[0.08] flex items-center gap-2"
                            >
                                <div className="relative flex-1">
                                    <input
                                        ref={inputRef}
                                        type="text"
                                        enterKeyHint="send"
                                        value={typedMessage}
                                        onChange={(e) => setTypedMessage(e.target.value)}
                                        placeholder={
                                            sttLang === 'ml-IN'
                                                ? 'മലയാളത്തിലോ ഇംഗ്ലീഷിലോ ടൈപ്പ് ചെയ്യൂ...'
                                                : 'Ask Juju in English or Malayalam...'
                                        }
                                        className="w-full min-h-[44px] pl-4 pr-10 py-2.5 rounded-full bg-white/[0.08] border border-white/[0.12] text-[16px] sm:text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#a3e635]/60 transition-all"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleMicToggle}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-white/50 hover:text-white cursor-pointer"
                                        title="Click to speak"
                                        aria-label="Speak command"
                                    >
                                        <Mic className={`w-4 h-4 ${displayState === 'LISTENING' ? 'text-[#a3e635] animate-pulse' : ''}`} />
                                    </button>
                                </div>

                                <button
                                    type="submit"
                                    disabled={!typedMessage.trim()}
                                    className="w-11 h-11 rounded-full bg-white hover:bg-white/90 text-black disabled:opacity-30 transition-transform active:scale-95 cursor-pointer font-bold flex items-center justify-center shrink-0"
                                    title="Send command"
                                    aria-label="Send command"
                                >
                                    <CornerDownLeft className="w-4 h-4" />
                                </button>
                            </form>
                        </>
                    )}
                </div>
            </div>

            {/* ------------------------------------------------------------- */}
            {/* 3. REAL-TIME WORKSPACE AI INTELLIGENCE & TELEMETRY ROW         */}
            {/* ------------------------------------------------------------- */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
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
            {/* 4. INTERACTIVE EXECUTIVE AI OPERATIONS DECK                     */}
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
                        <p className="text-xs font-bold text-ink-bright group-hover:text-accent-text transition-colors">Wake-Up Call</p>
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
                        <p className="text-xs font-bold text-ink-bright group-hover:text-accent-text transition-colors">Audit Tasks</p>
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
                        <p className="text-xs font-bold text-ink-bright group-hover:text-accent-text transition-colors">Sprint Health</p>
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
                        <p className="text-xs font-bold text-ink-bright group-hover:text-accent-text transition-colors">Log 30m</p>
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
                        <p className="text-xs font-bold text-ink-bright group-hover:text-accent-text transition-colors">Bug Inspect</p>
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
                        <p className="text-xs font-bold text-ink-bright group-hover:text-accent-text transition-colors">Daily Report</p>
                        <p className="text-[10px] text-muted">Executive summary</p>
                    </div>
                </button>
            </div>
        </div>
    );
}
