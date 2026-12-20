import { useState, useEffect, useRef, useCallback } from 'react';
import {
    X,
    Settings2,
    Sliders,
    Radio,
    BookOpen,
    Plus,
    Trash2,
    Volume2,
    RefreshCw,
    AlertCircle,
    CheckCircle2,
    Cpu,
} from 'lucide-react';
import { api } from '../lib/api';
import { useWorkspace } from '../lib/workspace';
import { ttsEngine } from '../lib/ttsEngine';
import {
    cleanForSpeech,
    isMalayalam,
    getLanguageMetrics,
    getCustomDictionary,
    saveCustomDictionary,
} from '../lib/ttsProcessor';
import { wakeWordEngine, WAKE_STATUS, isStopCommand, isWakeCommand } from '../lib/wakeWordEngine';
import { TrawbitDynamicIsland } from './TrawbitDynamicIsland';
import { TrawbitVoicePanel } from './TrawbitVoicePanel';
import { AudioVisualizer } from '../lib/audioVisualizer';
import {
    playWakeChime,
    playSuccessChime,
    playDismissChime,
} from '../lib/audioFeedback';
import { geminiNativeEngine, LIVE_STATE } from '../lib/geminiNativeEngine';
import { handleWorkOSTool } from '../lib/workosTools';

export const ASSISTANT_STATES = {
    IDLE: 'IDLE',
    LISTENING_FOR_WAKE_WORD: 'LISTENING_FOR_WAKE_WORD',
    WAKE_WORD_DETECTED: 'WAKE_WORD_DETECTED',
    LISTENING_FOR_COMMAND: 'LISTENING_FOR_COMMAND',
    PROCESSING: 'PROCESSING',
    EXECUTING_ACTION: 'EXECUTING_ACTION',
    SPEAKING: 'SPEAKING',
    SUCCESS: 'SUCCESS',
    ERROR: 'ERROR',
    DISABLED: 'DISABLED',
};

export default function JujuAssistant() {
    const { currentWorkspace, switchWorkspace, reloadWorkspaces } = useWorkspace();
    const [isOpen, setIsOpen] = useState(false);
    const [assistantState, setAssistantState] = useState(ASSISTANT_STATES.IDLE);

    // ── Live Streaming Engine State (Gemini 3.8 Live API) ────────────────────
    const [mode, setMode] = useState('live'); // 'live' | 'rest'
    const [liveEngineState, setLiveEngineState] = useState(LIVE_STATE.IDLE);
    const [liveAudioLevel, setLiveAudioLevel] = useState(0);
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
    const [selectedVoice, setSelectedVoice] = useState(() => geminiNativeEngine.voice || 'Aoede');
    const [micWarning, setMicWarning] = useState(null);

    // Current voice and response tracking
    const [latestResponse, setLatestResponse] = useState('');
    const [input, setInput] = useState('');
    const [isMuted, setIsMuted] = useState(false);
    const [wakeWordListening, setWakeWordListening] = useState(() => {
        try {
            const stored = localStorage.getItem('juju_wake_auto_start');
            return stored !== null ? stored === 'true' : true;
        } catch {
            return true;
        }
    });
    const [wakeEngineState, setWakeEngineState] = useState(() => wakeWordEngine.getState());
    const handleEndSessionRef = useRef(null);
    const [micError, setMicError] = useState(null);
    const [chatHistory, setChatHistory] = useState([
        {
            id: 'initial',
            role: 'assistant',
            text: 'Hello! I am Juju. Speak naturally in English, Malayalam, or Manglish, or say "Wake up call".',
            timestamp: 'Just now',
        },
    ]);

    // Multi-turn conversation context memory
    const [conversationContext, setConversationContext] = useState({
        pending_action: null,
        last_tasks: [],
        last_referenced_task_id: null,
        last_referenced_task_title: null,
        last_projects: [],
    });

    // Confirmation modal for destructive actions
    const [pendingConfirmation, setPendingConfirmation] = useState(null);

    // TTS & Voice Settings State
    const [ttsState, setTtsState] = useState(() => (ttsEngine ? ttsEngine.getState() : {}));
    const [showSettingsDrawer, setShowSettingsDrawer] = useState(false);
    const [activeSettingsTab, setActiveSettingsTab] = useState('voice'); // 'voice' | 'wakeword' | 'dictionary'
    const [sttLang, setSttLang] = useState(() => localStorage.getItem('juju_stt_lang') || 'en-IN');
    const [speakingText, setSpeakingText] = useState('');

    // Wake Word settings inputs
    const [accessKeyInput, setAccessKeyInput] = useState(wakeEngineState.settings.accessKey || '');
    const [keywordUrlInput, setKeywordUrlInput] = useState(wakeEngineState.settings.keywordUrl || '');
    const [builtinKeywordInput, setBuiltinKeywordInput] = useState(wakeEngineState.settings.builtinKeyword || 'Jarvis');

    // Custom Pronunciation Dictionary state
    const [customDict, setCustomDict] = useState(() => getCustomDictionary());
    const [newWord, setNewWord] = useState('');
    const [newPhonetic, setNewPhonetic] = useState('');

    const recognitionRef = useRef(null);
    const isInterimTranscribing = useRef(false);
    const silenceTimerRef = useRef(null);
    const inputRef = useRef('');

    useEffect(() => {
        inputRef.current = input;
    }, [input]);

    const assistantStateRef = useRef(assistantState);
    const isOpenRef = useRef(isOpen);
    const modeRef = useRef(mode);
    const isConnectedRef = useRef(isConnected);
    const liveEngineStateRef = useRef(liveEngineState);
    const wakeWordListeningRef = useRef(wakeWordListening);
    const isMutedRef = useRef(isMuted);

    useEffect(() => {
        isMutedRef.current = isMuted;
    }, [isMuted]);

    useEffect(() => {
        assistantStateRef.current = assistantState;
    }, [assistantState]);
    useEffect(() => {
        isOpenRef.current = isOpen;
    }, [isOpen]);
    useEffect(() => {
        modeRef.current = mode;
    }, [mode]);
    useEffect(() => {
        isConnectedRef.current = isConnected;
    }, [isConnected]);
    useEffect(() => {
        liveEngineStateRef.current = liveEngineState;
    }, [liveEngineState]);
    useEffect(() => {
        wakeWordListeningRef.current = wakeWordListening;
    }, [wakeWordListening]);

    const [simulatedAudioLevel, setSimulatedAudioLevel] = useState(0);

    // Simulated acoustic reactivity for REST mode fallback
    useEffect(() => {
        if (mode === 'live') return;

        const isListening = assistantState === ASSISTANT_STATES.LISTENING_FOR_COMMAND;
        const isSpeaking = assistantState === ASSISTANT_STATES.SPEAKING || ttsState?.isPlaying;

        if (!isListening && !isSpeaking) {
            setSimulatedAudioLevel(0);
            return;
        }

        let frameId;
        let phase = 0;
        const animate = () => {
            phase += 0.12;
            if (isListening) {
                const hasSpeech = (inputRef.current || '').trim().length > 0;
                const base = hasSpeech ? 0.65 : 0.18;
                const variance = hasSpeech ? 0.3 : 0.1;
                const lvl = base + Math.sin(phase) * 0.06 + Math.cos(phase * 1.8) * variance * 0.4;
                setSimulatedAudioLevel(Math.max(0.08, Math.min(1.0, lvl)));
            } else if (isSpeaking) {
                const lvl = 0.5 + Math.sin(phase * 1.6) * 0.25 + Math.cos(phase * 2.3) * 0.15;
                setSimulatedAudioLevel(Math.max(0.1, Math.min(1.0, lvl)));
            }
            frameId = requestAnimationFrame(animate);
        };

        frameId = requestAnimationFrame(animate);
        return () => {
            if (frameId) cancelAnimationFrame(frameId);
        };
    }, [mode, assistantState, ttsState?.isPlaying]);

    // ── Connect & Subscribe to Gemini Native Engine (Studio Live Stream) ─────
    useEffect(() => {
        const unsub = geminiNativeEngine.subscribe((s) => {
            if (modeRef.current === 'live') {
                setLiveEngineState(s.state);
                setIsConnected(s.isConnected);
                setEngineError(s.error);
                setAudioSuspended(Boolean(s.audioSuspended));
                setAvailableMics(s.availableMics || []);
                setSelectedMicId(s.selectedMicId || '');
                setSelectedMicLabel(s.selectedMicLabel || '');
                setAvailableSpeakers(s.availableSpeakers || []);
                setSelectedSpeakerId(s.selectedSpeakerId || '');
                setSelectedSpeakerLabel(s.selectedSpeakerLabel || '');
                setCanSelectSpeaker(Boolean(s.canSelectSpeaker));
                if (typeof s.speakerVolume === 'number') setSpeakerVolume(s.speakerVolume);
                if (s.voice) setSelectedVoice(s.voice);
                setMicWarning(s.micWarning || null);
                if (s.state === LIVE_STATE.SPEAKING || s.state === LIVE_STATE.LISTENING) {
                    setLiveAudioLevel(Math.max(0.06, s.audioLevel));
                } else {
                    setLiveAudioLevel(0);
                }
            }
        });

        geminiNativeEngine.onInputTranscript = (text, isFinal) => {
            if (modeRef.current !== 'live') return;

            // Voice Command 2: Stop / Dismiss (only check finalized transcripts to avoid mid-sentence hang-ups)
            if (isFinal && isStopCommand(text)) {
                console.log('[JujuAssistant] Live stop command detected in transcript:', text);
                handleEndSessionRef.current?.();
                return;
            }

            setInput(text);
            if (isFinal && text.trim()) {
                // If it was just a standalone wake word spoken while open, acknowledge without adding to chat
                if (isWakeCommand(text)) {
                    playWakeChime();
                    return;
                }

                setChatHistory((prev) => [
                    ...prev,
                    {
                        id: `u-${Date.now()}`,
                        role: 'user',
                        text: text.trim(),
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    },
                ]);
            }
        };

        geminiNativeEngine.onOutputTranscript = (chunk, fullTurn, isFinal) => {
            if (modeRef.current !== 'live') return;
            const currentText = fullTurn || chunk;
            setSpeakingText(currentText);
            setLatestResponse(currentText);
            if (isFinal && fullTurn && fullTurn.trim()) {
                setChatHistory((prev) => [
                    ...prev,
                    {
                        id: `a-${Date.now()}`,
                        role: 'assistant',
                        text: fullTurn.trim(),
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    },
                ]);
            }
        };

        geminiNativeEngine.onToolCall = async (toolName, args) => {
            try {
                const res = await handleWorkOSTool(toolName, args, currentWorkspace?.id);
                reloadWorkspaces?.();
                return res;
            } catch (err) {
                console.error('[JujuAssistant] Live tool call error:', err);
                throw err;
            }
        };

        return () => {
            unsub?.();
            geminiNativeEngine.onInputTranscript = null;
            geminiNativeEngine.onOutputTranscript = null;
            geminiNativeEngine.onToolCall = null;
        };
    }, [currentWorkspace, reloadWorkspaces]);

    // Connect Live Stream when open in live mode, release mic & socket cleanly when closed.
    // Intentionally omit isMuted from deps so muting/unmuting never triggers reconnect churn.
    useEffect(() => {
        if (isOpen && mode === 'live') {
            // Pause browser SpeechRecognition wake listener so it never contends with getUserMedia
            wakeWordEngine.pause();
            if (!isMutedRef.current) {
                geminiNativeEngine.unmute();
            } else {
                geminiNativeEngine.mute();
            }
            geminiNativeEngine.connect().catch((err) => {
                console.warn('[JujuAssistant] Live connection failed:', err);
                setEngineError(err.message || 'Live connection notice');
            });
        } else if (!isOpen && mode === 'live') {
            geminiNativeEngine.disconnect();
            if (wakeWordListeningRef.current) {
                wakeWordEngine.resume();
            }
        }
    }, [isOpen, mode]);

    // Subscribe to TTS Engine for REST fallback
    useEffect(() => {
        if (!ttsEngine) return;
        const unsubscribe = ttsEngine.subscribe((state) => {
            setTtsState(state);
        });
        return () => unsubscribe();
    }, []);

    // Subscribe to WakeWordEngine
    useEffect(() => {
        const unsubscribe = wakeWordEngine.subscribe((state) => {
            setWakeEngineState(state);
        });
        return () => unsubscribe();
    }, []);

    useEffect(() => {
        wakeWordEngine.setLanguage(sttLang);
    }, [sttLang]);

    // Helper: Speak text with natural cadence (REST fallback)
    const speakText = useCallback(
        (text, onEndCallback = null, customOptions = {}) => {
            if (isMuted || !ttsEngine || !text) {
                if (onEndCallback) onEndCallback();
                return;
            }

            if (wakeWordListening) {
                wakeWordEngine.pause();
            }

            setSpeakingText(text);
            setAssistantState(ASSISTANT_STATES.SPEAKING);

            const rate = customOptions.rate !== undefined ? customOptions.rate : 1.0;
            const pitch = customOptions.pitch !== undefined ? customOptions.pitch : 1.0;

            ttsEngine.speak(text, {
                rate,
                pitch,
                audio: customOptions.audio,
                mimeType: customOptions.mimeType,
                voice: ttsEngine.settings.voice,
                onStart: () => {},
                onEnd: () => {
                    setSpeakingText('');
                    if (onEndCallback) {
                        onEndCallback();
                    } else if (wakeWordListening) {
                        setAssistantState(ASSISTANT_STATES.LISTENING_FOR_WAKE_WORD);
                        wakeWordEngine.resume();
                    } else {
                        setAssistantState(ASSISTANT_STATES.IDLE);
                    }
                },
                onError: () => {
                    setSpeakingText('');
                    if (onEndCallback) {
                        onEndCallback();
                    } else if (wakeWordListening) {
                        setAssistantState(ASSISTANT_STATES.LISTENING_FOR_WAKE_WORD);
                        wakeWordEngine.resume();
                    } else {
                        setAssistantState(ASSISTANT_STATES.IDLE);
                    }
                },
            });
        },
        [isMuted, wakeWordListening],
    );

    const stopSpeaking = useCallback(() => {
        if (mode === 'live') {
            if (liveEngineStateRef.current === LIVE_STATE.SPEAKING || liveEngineStateRef.current === LIVE_STATE.THINKING) {
                geminiNativeEngine.interrupt();
            }
        }
        if (ttsEngine) {
            ttsEngine.stop();
        }
        setSpeakingText('');
        if (wakeWordListening && !isOpenRef.current) {
            setAssistantState(ASSISTANT_STATES.LISTENING_FOR_WAKE_WORD);
        } else {
            setAssistantState(ASSISTANT_STATES.IDLE);
        }
    }, [mode, wakeWordListening]);

    // -------------------------------------------------------------
    // COMMAND LISTENING (STT) LIFECYCLE
    // -------------------------------------------------------------
    const handleSendRef = useRef(null);

    const startListeningForCommand = useCallback(() => {
        geminiNativeEngine.unlockAudio();
        stopSpeaking();
        setMicError(null);
        setEngineError(null);
        wakeWordEngine.pause();

        if (mode === 'live') {
            setIsMuted(false);
            geminiNativeEngine.unmute();
            const curState = liveEngineStateRef.current;
            if (!isConnectedRef.current || curState === LIVE_STATE.IDLE || curState === LIVE_STATE.ERROR) {
                geminiNativeEngine.connect().catch((err) => {
                    setMicError(err.message);
                });
            }
            return;
        }

        // Fallback REST SpeechRecognition
        setAssistantState(ASSISTANT_STATES.LISTENING_FOR_COMMAND);

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            setMicError('Speech recognition is not supported in this browser. Switch to LIVE STREAM mode or use Chrome/Edge.');
            setAssistantState(ASSISTANT_STATES.ERROR);
            return;
        }

        try {
            if (recognitionRef.current) {
                const prev = recognitionRef.current;
                recognitionRef.current = null;
                try {
                    prev.onresult = null;
                    prev.onerror = null;
                    prev.onend = null;
                    prev.onstart = null;
                    prev.abort();
                } catch { /* ignore */ }
            }

            setTimeout(() => {
                if (!isOpenRef.current && assistantStateRef.current !== ASSISTANT_STATES.LISTENING_FOR_COMMAND) {
                    return;
                }

                try {
                    const recognition = new SpeechRecognition();
                    recognition.lang = sttLang || 'en-IN';
                    recognition.interimResults = true;
                    recognition.continuous = true;
                    recognition.maxAlternatives = 1;
                    let submitted = false;

                    recognition.onstart = () => {
                        isInterimTranscribing.current = true;
                        setMicError(null);
                        setAssistantState(ASSISTANT_STATES.LISTENING_FOR_COMMAND);
                    };

                    recognition.onresult = (event) => {
                        let fullTranscript = '';
                        let isLastFinal = false;

                        for (let i = 0; i < event.results.length; i++) {
                            const r = event.results[i];
                            fullTranscript += r[0].transcript;
                            if (r.isFinal && i === event.results.length - 1) {
                                isLastFinal = true;
                            }
                        }

                        setInput(fullTranscript);

                        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
                        silenceTimerRef.current = setTimeout(() => {
                            if (!submitted && fullTranscript.trim().length > 1) {
                                submitted = true;
                                try { recognition.stop(); } catch { /* ignore */ }
                                isInterimTranscribing.current = false;
                                handleSendRef.current?.(fullTranscript.trim());
                            }
                        }, 850);

                        if (isLastFinal && fullTranscript.trim().length > 1) {
                            if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
                            silenceTimerRef.current = setTimeout(() => {
                                if (!submitted) {
                                    submitted = true;
                                    try { recognition.stop(); } catch { /* ignore */ }
                                    isInterimTranscribing.current = false;
                                    handleSendRef.current?.(fullTranscript.trim());
                                }
                            }, 420);
                        }
                    };

                    recognition.onerror = (err) => {
                        console.warn('[JujuAssistant] SpeechRecognition error:', err);
                        isInterimTranscribing.current = false;
                        if (err.error === 'not-allowed' || err.error === 'service-not-allowed') {
                            setMicError('Microphone access was denied. Please allow microphone permissions.');
                            setAssistantState(ASSISTANT_STATES.ERROR);
                        } else if (err.error === 'audio-capture') {
                            setMicError('No microphone detected. Check your audio input device.');
                            setAssistantState(ASSISTANT_STATES.ERROR);
                        } else if (err.error === 'network') {
                            setMicError('Browser speech service unavailable. Switch to LIVE STREAM mode for direct audio.');
                            setAssistantState(ASSISTANT_STATES.ERROR);
                        } else if (err.error === 'no-speech') {
                            if (assistantStateRef.current === ASSISTANT_STATES.LISTENING_FOR_COMMAND) {
                                setAssistantState(ASSISTANT_STATES.IDLE);
                            }
                        } else if (err.error !== 'aborted') {
                            setAssistantState(ASSISTANT_STATES.IDLE);
                        }
                    };

                    recognition.onend = () => {
                        isInterimTranscribing.current = false;
                        if (recognitionRef.current === recognition) {
                            recognitionRef.current = null;
                        }
                        if (!submitted && !silenceTimerRef.current && assistantStateRef.current === ASSISTANT_STATES.LISTENING_FOR_COMMAND) {
                            setAssistantState(ASSISTANT_STATES.IDLE);
                        }
                    };

                    recognitionRef.current = recognition;
                    recognition.start();
                } catch (startErr) {
                    console.error('[JujuAssistant] Failed to start recognition:', startErr);
                    setMicError('Could not start microphone. Tap orb to retry.');
                    setAssistantState(ASSISTANT_STATES.ERROR);
                }
            }, 80);
        } catch (err) {
            console.error('[JujuAssistant] Error initializing recognition:', err);
            setAssistantState(ASSISTANT_STATES.ERROR);
        }
    }, [mode, stopSpeaking, sttLang]);

    const stopListening = useCallback((preserveTranscript = false) => {
        if (mode === 'live') {
            geminiNativeEngine.finishSpeaking();
            return;
        }

        if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = null;
        }
        if (recognitionRef.current) {
            const prev = recognitionRef.current;
            recognitionRef.current = null;
            try {
                prev.onresult = null;
                prev.onerror = null;
                prev.onend = null;
                prev.onstart = null;
                prev.abort();
            } catch { /* ignore */ }
        }
        isInterimTranscribing.current = false;
        if (!preserveTranscript) {
            setInput('');
        }
        if (wakeWordListening && !isOpenRef.current) {
            setAssistantState(ASSISTANT_STATES.LISTENING_FOR_WAKE_WORD);
            wakeWordEngine.resume();
        } else {
            setAssistantState(ASSISTANT_STATES.IDLE);
        }
    }, [mode, wakeWordListening]);

    // Handle Send Command Dispatcher
    const handleSend = async (messageToSend) => {
        const trimmed = (messageToSend || input || '').trim();
        if (!trimmed) return;

        // Command 2: Stop / Dismiss
        if (isStopCommand(trimmed)) {
            console.log('[JujuAssistant] Stop command received in handleSend:', trimmed);
            handleEndSessionRef.current?.();
            return;
        }

        // Spoken wake word while already open
        if (isWakeCommand(trimmed)) {
            playWakeChime();
            setInput('');
            return;
        }

        setInput('');
        stopSpeaking();

        // 1. Live Streaming Mode (Sub-200ms WebSocket)
        if (mode === 'live' && isConnected) {
            const sent = geminiNativeEngine.sendText(trimmed);
            if (sent) {
                setChatHistory((prev) => [
                    ...prev,
                    {
                        id: `u-${Date.now()}`,
                        role: 'user',
                        text: trimmed,
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    },
                ]);
                return;
            }
        }

        // 2. REST Fallback
        stopListening(true);
        setChatHistory((prev) => [
            ...prev,
            {
                id: `u-${Date.now()}`,
                role: 'user',
                text: trimmed,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
        ]);

        setAssistantState(ASSISTANT_STATES.PROCESSING);

        try {
            setAssistantState(ASSISTANT_STATES.EXECUTING_ACTION);

            const res = await api.juju.chat({
                message: trimmed,
                workspace_id: currentWorkspace?.id,
                context: conversationContext,
                voice: ttsEngine.settings.voice || 'Aoede',
                synthesize_audio: true,
            });

            const replyText = res.reply || 'Done.';
            const action = res.action_performed;
            const actionData = res.data;
            const requiresConfirmation = res.requires_confirmation;

            setLatestResponse(replyText);
            setChatHistory((prev) => [
                ...prev,
                {
                    id: `a-${Date.now()}`,
                    role: 'assistant',
                    text: replyText,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                },
            ]);

            if (action && action !== 'ask_followup' && action !== 'wake_word_detected') {
                playSuccessChime();
                setAssistantState(ASSISTANT_STATES.SUCCESS);
            }

            if (res.context_update) {
                setConversationContext((prev) => ({ ...prev, ...res.context_update }));
            }

            if (requiresConfirmation && res.data) {
                setPendingConfirmation(res.data);
            }

            if (action === 'switch_workspace' && actionData?.workspace_id) {
                switchWorkspace(actionData.workspace_id);
            }

            if (action === 'create_project' || action === 'create_task') {
                reloadWorkspaces();
            }

            setTimeout(() => {
                const textToSpeak = (res.speak && res.speak.trim().length >= 8)
                    ? res.speak
                    : res.reply;
                if (textToSpeak) {
                    speakText(textToSpeak, () => {
                        if (action === 'wake_word_detected') {
                            startListeningForCommand();
                        } else if (wakeWordListening) {
                            setAssistantState(ASSISTANT_STATES.LISTENING_FOR_WAKE_WORD);
                            wakeWordEngine.resume();
                        } else {
                            setAssistantState(ASSISTANT_STATES.IDLE);
                        }
                    }, {
                        audio: res.audio,
                        mimeType: res.mime_type,
                    });
                } else {
                    setAssistantState(ASSISTANT_STATES.IDLE);
                }
            }, action ? 400 : 0);
        } catch (err) {
            setLatestResponse(`Error: ${err.message || 'Unable to complete action.'}`);
            setAssistantState(ASSISTANT_STATES.ERROR);
            setTimeout(() => setAssistantState(ASSISTANT_STATES.IDLE), 2500);
        }
    };

    useEffect(() => {
        handleSendRef.current = handleSend;
    });

    const handleConfirmAction = async () => {
        if (!pendingConfirmation) return;
        const actionToExecute = pendingConfirmation;
        setPendingConfirmation(null);
        setAssistantState(ASSISTANT_STATES.EXECUTING_ACTION);

        try {
            const res = await api.juju.chat({
                message: 'Confirmed',
                workspace_id: currentWorkspace?.id,
                confirmed_action: actionToExecute,
                context: conversationContext,
            });

            reloadWorkspaces();
            playSuccessChime();
            setAssistantState(ASSISTANT_STATES.SUCCESS);
            setLatestResponse(res.reply || 'Action completed successfully.');

            setTimeout(() => {
                if (res.speak) {
                    speakText(res.speak);
                } else {
                    setAssistantState(ASSISTANT_STATES.IDLE);
                }
            }, 500);
        } catch (err) {
            setLatestResponse(`Failed to execute: ${err.message}`);
            setAssistantState(ASSISTANT_STATES.ERROR);
            setTimeout(() => setAssistantState(ASSISTANT_STATES.IDLE), 3000);
        }
    };

    const handleCancelConfirmation = () => {
        setPendingConfirmation(null);
        setAssistantState(ASSISTANT_STATES.IDLE);
    };

    const handleToggleMute = () => {
        geminiNativeEngine.unlockAudio();
        setIsMuted((prev) => {
            const next = !prev;
            if (next) {
                if (mode === 'live') {
                    geminiNativeEngine.mute();
                } else {
                    stopListening(false);
                }
                stopSpeaking();
            } else {
                if (mode === 'live') {
                    geminiNativeEngine.unmute();
                    if (!isConnectedRef.current) {
                        geminiNativeEngine.connect().catch((err) => setMicError(err.message));
                    }
                }
            }
            return next;
        });
    };

    const handleToggleLang = () => {
        const next = sttLang === 'ml-IN' ? 'en-IN' : 'ml-IN';
        setSttLang(next);
        try {
            localStorage.setItem('juju_stt_lang', next);
        } catch { /* ignore */ }
    };

    const handleToggleMode = () => {
        geminiNativeEngine.unlockAudio();
        setMicError(null);
        setEngineError(null);
        if (mode === 'live') {
            geminiNativeEngine.disconnect();
            setMode('rest');
        } else {
            ttsEngine.stop();
            setMode('live');
            geminiNativeEngine.unmute();
            geminiNativeEngine.connect();
        }
    };

    const handleEndSession = useCallback(() => {
        setIsOpen(false);
        stopSpeaking();
        if (modeRef.current === 'live') {
            geminiNativeEngine.disconnect();
        } else {
            stopListening(false);
        }
        playDismissChime();
        setInput('');
        setSpeakingText('');
        setAssistantState(ASSISTANT_STATES.IDLE);
        if (wakeWordListeningRef.current) {
            wakeWordEngine.resume();
        }
    }, [stopSpeaking, stopListening]);

    useEffect(() => {
        handleEndSessionRef.current = handleEndSession;
    });

    // Auto-start continuous wake-word detection in background (mounted once per toggle)
    useEffect(() => {
        if (!wakeWordListening) {
            wakeWordEngine.stop();
            return;
        }

        const handleWakeDetected = ({ keyword, command, rawText }) => {
            console.log('[JujuAssistant] Wake word triggered from background:', keyword, command, rawText);
            geminiNativeEngine.unlockAudio();
            playWakeChime();
            wakeWordEngine.pause();
            setMicError(null);
            setEngineError(null);
            setIsMuted(false);
            setIsOpen(true);
            setMode('live');
            setAssistantState(ASSISTANT_STATES.LISTENING_FOR_COMMAND);
            setInput('');
            setSpeakingText('');
            setLatestResponse('');

            const cleanCmd = (command || '').replace(/\b(?:start\s*(?:the\s*)?ai|start\s*ai|start)\b/gi, '').trim();

            if (cleanCmd && cleanCmd !== 'wakeup call') {
                geminiNativeEngine.unmute();
                const sendAfterConnect = (attempts = 0) => {
                    if (isConnectedRef.current) {
                        handleSendRef.current?.(cleanCmd);
                    } else if (attempts < 16) {
                        setTimeout(() => sendAfterConnect(attempts + 1), 200);
                    } else {
                        handleSendRef.current?.(cleanCmd);
                    }
                };
                setTimeout(() => sendAfterConnect(0), 250);
            } else if (cleanCmd === 'wakeup call') {
                geminiNativeEngine.unmute();
                setTimeout(() => {
                    handleSendRef.current?.('Give me my morning wake up call briefing');
                }, 400);
            } else {
                geminiNativeEngine.unmute();
                const curState = liveEngineStateRef.current;
                if (!isConnectedRef.current || curState === LIVE_STATE.IDLE || curState === LIVE_STATE.ERROR) {
                    geminiNativeEngine.connect().catch((err) => console.warn(err));
                }
            }
        };

        const handleStopCommand = ({ rawText }) => {
            console.log('[JujuAssistant] Stop command detected from background:', rawText);
            handleEndSessionRef.current?.();
        };

        wakeWordEngine.start(handleWakeDetected, handleStopCommand).catch((err) => {
            console.warn('[JujuAssistant] Wake word engine auto-start notice:', err);
        });

        if (isOpenRef.current) {
            wakeWordEngine.pause();
        }

        return () => {
            wakeWordEngine.stop();
        };
    }, [wakeWordListening]);

    const toggleWakeWordListening = async () => {
        if (wakeWordListening) {
            wakeWordEngine.stop();
            setWakeWordListening(false);
            try { localStorage.setItem('juju_wake_auto_start', 'false'); } catch { /* ignore */ }
            setAssistantState(ASSISTANT_STATES.IDLE);
        } else {
            geminiNativeEngine.unlockAudio();
            setAssistantState(ASSISTANT_STATES.LISTENING_FOR_WAKE_WORD);
            // Trigger mic permission prompt right inside the user tap gesture if needed
            await wakeWordEngine.requestPermission();
            setWakeWordListening(true);
            try { localStorage.setItem('juju_wake_auto_start', 'true'); } catch { /* ignore */ }
        }
    };

    // Calculate Unified Visualizer State
    const getTrawbitState = useCallback(() => {
        if (isMuted) return 'MUTED';
        if (mode === 'live') {
            switch (liveEngineState) {
                case LIVE_STATE.CONNECTING:   return 'THINKING';
                case LIVE_STATE.LISTENING:    return 'LISTENING';
                case LIVE_STATE.THINKING:     return 'THINKING';
                case LIVE_STATE.SPEAKING:     return 'SPEAKING';
                case LIVE_STATE.INTERRUPTED:  return 'LISTENING';
                case LIVE_STATE.RECONNECTING: return 'THINKING';
                case LIVE_STATE.ERROR:        return 'ERROR';
                default:                      return 'IDLE';
            }
        }
        if (assistantState === ASSISTANT_STATES.ERROR || micError) return 'ERROR';
        if (assistantState === ASSISTANT_STATES.LISTENING_FOR_COMMAND || assistantState === ASSISTANT_STATES.WAKE_WORD_DETECTED) return 'LISTENING';
        if (assistantState === ASSISTANT_STATES.PROCESSING || assistantState === ASSISTANT_STATES.EXECUTING_ACTION) return 'THINKING';
        if (assistantState === ASSISTANT_STATES.SPEAKING || ttsState?.isPlaying) return 'SPEAKING';
        return 'IDLE';
    }, [isMuted, mode, liveEngineState, assistantState, micError, ttsState?.isPlaying]);

    // Active Audio Level (Live DSP amplitude or simulated REST amplitude)
    const activeAudioLevel = mode === 'live' ? liveAudioLevel : simulatedAudioLevel;

    return (
        <>
            {/* JUJU SIRI ROUND FLOATING ORB (APPLE INTELLIGENCE CAPSULE) */}
            <TrawbitDynamicIsland
                state={getTrawbitState()}
                audioLevel={activeAudioLevel}
                isOpen={isOpen}
                wakeWordListening={wakeWordListening}
                wakeActive={
                    wakeWordListening &&
                    (wakeEngineState.status === WAKE_STATUS.CONTINUOUS_ACTIVE ||
                        wakeEngineState.status === WAKE_STATUS.PORCUPINE_ACTIVE)
                }
                onToggleOpen={() => {
                    wakeWordEngine.pause();
                    geminiNativeEngine.unlockAudio();
                    setMicError(null);
                    setEngineError(null);
                    const next = !isOpen;
                    if (next) {
                        setIsMuted(false);
                        setIsOpen(true);
                        if (mode === 'rest') {
                            setTimeout(() => startListeningForCommand(), 80);
                        }
                    } else {
                        handleEndSession();
                    }
                }}
                onMicClick={(e) => {
                    if (e && typeof e.stopPropagation === 'function') {
                        e.stopPropagation();
                    }
                    wakeWordEngine.pause();
                    geminiNativeEngine.unlockAudio();
                    setMicError(null);
                    setEngineError(null);
                    setIsMuted(false);
                    setIsOpen(true);
                    if (mode === 'rest') {
                        setTimeout(() => startListeningForCommand(), 80);
                    }
                }}
                onStopClick={(e) => {
                    if (e && typeof e.stopPropagation === 'function') {
                        e.stopPropagation();
                    }
                    setMicError(null);
                    stopSpeaking();
                }}
                onRetry={() => {
                    wakeWordEngine.pause();
                    geminiNativeEngine.unlockAudio();
                    setMicError(null);
                    setEngineError(null);
                    setIsMuted(false);
                    setAssistantState(ASSISTANT_STATES.IDLE);
                    if (mode === 'live') {
                        setIsOpen(true);
                        geminiNativeEngine.unmute();
                        geminiNativeEngine.connect().catch((err) => setMicError(err.message));
                    } else {
                        setTimeout(() => startListeningForCommand(), 100);
                    }
                }}
                onQuickPrompt={(promptText) => {
                    setIsOpen(true);
                    handleSend(promptText);
                }}
            />

            {/* TRAWBIT EXPANDED VOICE PANEL (CENTERED GLASSMORPHIC MODAL) */}
            <TrawbitVoicePanel
                isOpen={isOpen}
                state={getTrawbitState()}
                audioLevel={activeAudioLevel}
                transcriptInput={input}
                latestResponse={latestResponse}
                speakingText={speakingText}
                isMuted={isMuted}
                onToggleMute={handleToggleMute}
                onEndSession={handleEndSession}
                onClose={handleEndSession}
                onMinimize={() => setIsOpen(false)}
                onStartListening={startListeningForCommand}
                onStopListening={() => stopListening(false)}
                onStopSpeaking={stopSpeaking}
                onSubmitText={(txt) => handleSend(txt)}
                chatHistory={chatHistory}
                pendingConfirmation={pendingConfirmation}
                onConfirmAction={handleConfirmAction}
                onCancelConfirmation={handleCancelConfirmation}
                sttLang={sttLang}
                onToggleLang={handleToggleLang}
                wakeWordListening={wakeWordListening}
                onToggleWakeWord={toggleWakeWordListening}
                onOpenSettings={() => setShowSettingsDrawer(true)}
                micError={micError || engineError}
                audioSuspended={audioSuspended}
                availableMics={availableMics}
                selectedMicId={selectedMicId}
                selectedMicLabel={selectedMicLabel}
                availableSpeakers={availableSpeakers}
                selectedSpeakerId={selectedSpeakerId}
                selectedSpeakerLabel={selectedSpeakerLabel}
                canSelectSpeaker={canSelectSpeaker}
                micWarning={micWarning}
                onSelectMic={(id) => geminiNativeEngine.setMicDevice(id)}
                onSelectSpeaker={(id) => {
                    geminiNativeEngine.setSpeakerDevice(id);
                    ttsEngine.setOutputDevice(id);
                }}
                mode={mode}
                onToggleMode={handleToggleMode}
            />

            {/* SETTINGS DRAWER OVERLAY */}
            {showSettingsDrawer && (
                <div
                    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center px-2.5 sm:p-4 bg-black/70 backdrop-blur-md animate-fade-in"
                    style={{
                        paddingTop: 'max(0.75rem, env(safe-area-inset-top, 0.75rem))',
                        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0.75rem))',
                    }}
                    onClick={() => setShowSettingsDrawer(false)}
                >
                    <div
                        className="w-full max-w-md rounded-[28px] sm:rounded-[2rem] bg-[#0a0d14]/95 siri-glass-panel border border-white/15 text-white p-4 sm:p-5 shadow-[0_25px_80px_rgba(0,0,0,0.9)] space-y-4 max-h-[calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-1.5rem)] overflow-y-auto overscroll-contain"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="sm:hidden w-9 h-1 rounded-full bg-white/25 mx-auto -mt-1 mb-1" aria-hidden="true" />
                        <div className="flex items-center justify-between border-b border-white/10 pb-3">
                            <div className="flex items-center gap-2">
                                <Settings2 className="h-4 w-4 text-[#d8f95a]" />
                                <h2 className="text-sm font-semibold tracking-wide">Juju &amp; Voice Settings</h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowSettingsDrawer(false)}
                                className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/15 text-white/70 hover:text-white transition-colors cursor-pointer"
                                aria-label="Close Settings"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Segmented Control */}
                        <div className="flex p-1 rounded-2xl bg-white/[0.06] border border-white/10 gap-1">
                            <button
                                type="button"
                                onClick={() => setActiveSettingsTab('voice')}
                                className={`flex-1 min-h-[36px] py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${
                                    activeSettingsTab === 'voice'
                                        ? 'bg-white/15 text-white shadow-xs font-semibold'
                                        : 'text-white/60 hover:text-white'
                                }`}
                            >
                                Voice
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveSettingsTab('wakeword')}
                                className={`flex-1 min-h-[36px] py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${
                                    activeSettingsTab === 'wakeword'
                                        ? 'bg-white/15 text-white shadow-xs font-semibold'
                                        : 'text-white/60 hover:text-white'
                                }`}
                            >
                                Wake Word
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveSettingsTab('dictionary')}
                                className={`flex-1 min-h-[36px] py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${
                                    activeSettingsTab === 'dictionary'
                                        ? 'bg-white/15 text-white shadow-xs font-semibold'
                                        : 'text-white/60 hover:text-white'
                                }`}
                            >
                                Dictionary
                            </button>
                        </div>

                        {/* TAB 1: VOICE & STREAMING MODE */}
                        {activeSettingsTab === 'voice' && (
                            <div className="space-y-4 text-xs">
                                <div>
                                    <label className="block text-[11px] text-white/60 mb-1.5">Streaming Engine Mode</label>
                                    <div className="flex rounded-xl bg-white/5 border border-white/10 p-1 gap-1">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setMode('live');
                                                geminiNativeEngine.connect();
                                            }}
                                            className={`flex-1 min-h-[36px] py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                mode === 'live'
                                                    ? 'bg-[#d8f95a] text-[#111317] shadow-xs'
                                                    : 'text-white/60 hover:text-white'
                                            }`}
                                        >
                                            Gemini 3.8 Live
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setMode('rest');
                                                geminiNativeEngine.disconnect();
                                            }}
                                            className={`flex-1 min-h-[36px] py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                mode === 'rest'
                                                    ? 'bg-[#d8f95a] text-[#111317] shadow-xs'
                                                    : 'text-white/60 hover:text-white'
                                            }`}
                                        >
                                            Humanoid Voice
                                        </button>
                                    </div>
                                    <p className="text-[11px] text-white/45 mt-1.5 leading-relaxed">
                                        Gemini Live provides sub-200ms bidirectional WebSocket streaming with human sweetening DSP.
                                    </p>
                                </div>

                                <div>
                                    <label className="block text-[11px] text-white/60 mb-1.5">Voice Personality</label>
                                    <select
                                        value={selectedVoice}
                                        onChange={(e) => {
                                            const v = e.target.value;
                                            setSelectedVoice(v);
                                            geminiNativeEngine.setVoice(v);
                                            ttsEngine.setVoice(v);
                                        }}
                                        className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-[16px] sm:text-xs focus:outline-none focus:border-[#d8f95a]/60"
                                    >
                                        <option value="Aoede" className="bg-[#111317]">Aoede (Warm &amp; Conversational)</option>
                                        <option value="Kore" className="bg-[#111317]">Kore (Bright &amp; Youthful)</option>
                                        <option value="Puck" className="bg-[#111317]">Puck (Energetic &amp; Expressive)</option>
                                        <option value="Charon" className="bg-[#111317]">Charon (Deep &amp; Grounded)</option>
                                        <option value="Fenrir" className="bg-[#111317]">Fenrir (Authoritative &amp; Crisp)</option>
                                    </select>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-1.5">
                                        <label className="text-[11px] text-white/60">Call Speaker Volume</label>
                                        <span className="text-[11px] font-mono font-bold text-[#d8f95a]">{Math.round(speakerVolume * 100)}%</span>
                                    </div>
                                    <input
                                        type="range"
                                        min="0"
                                        max="1.5"
                                        step="0.05"
                                        value={speakerVolume}
                                        onChange={(e) => {
                                            const val = parseFloat(e.target.value);
                                            setSpeakerVolume(val);
                                            geminiNativeEngine.setSpeakerVolume(val);
                                            ttsEngine.setVolume(val);
                                        }}
                                        className="w-full accent-[#d8f95a] cursor-pointer"
                                    />
                                    <p className="text-[10px] text-white/40 mt-1">
                                        Up to 150% clean boosted gain with brickwall peak limiter.
                                    </p>
                                </div>

                                {canSelectSpeaker && availableSpeakers.length > 0 && (
                                    <div>
                                        <label className="block text-[11px] text-white/60 mb-1.5">Speaker Output Device</label>
                                        <select
                                            value={selectedSpeakerId}
                                            onChange={(e) => {
                                                const id = e.target.value;
                                                setSelectedSpeakerId(id);
                                                geminiNativeEngine.setSpeakerDevice(id);
                                                ttsEngine.setOutputDevice(id);
                                            }}
                                            className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-[16px] sm:text-xs focus:outline-none focus:border-[#d8f95a]/60"
                                        >
                                            <option value="" className="bg-[#111317]">
                                                Default Speaker{selectedSpeakerLabel ? ` (${selectedSpeakerLabel})` : ''}
                                            </option>
                                            {availableSpeakers.map((sp) => (
                                                <option key={sp.deviceId} value={sp.deviceId} className="bg-[#111317]">
                                                    {sp.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* TAB 2: WAKE WORD */}
                        {activeSettingsTab === 'wakeword' && (
                            <div className="space-y-4 text-xs">
                                <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/5 border border-white/10">
                                    <div>
                                        <p className="font-semibold text-white">Wake Word Detection</p>
                                        <p className="text-[11px] text-white/50">Listen for &ldquo;Hey Juju&rdquo;</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={toggleWakeWordListening}
                                        className={`min-h-[36px] px-3.5 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer shrink-0 ${
                                            wakeWordListening ? 'bg-[#d8f95a] text-black font-bold' : 'bg-white/10 text-white'
                                        }`}
                                    >
                                        {wakeWordListening ? 'Enabled' : 'Disabled'}
                                    </button>
                                </div>

                                <div>
                                    <label className="block text-[11px] text-white/60 mb-1.5">Picovoice AccessKey (Optional)</label>
                                    <input
                                        type="password"
                                        value={accessKeyInput}
                                        onChange={(e) => setAccessKeyInput(e.target.value)}
                                        placeholder="Enter key for on-device WASM"
                                        className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-[16px] sm:text-xs focus:outline-none focus:border-[#d8f95a]/60"
                                    />
                                    <p className="text-[11px] text-white/45 mt-1.5">
                                        If left blank, Juju automatically uses zero-config continuous listening.
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* TAB 3: PRONUNCIATION DICTIONARY */}
                        {activeSettingsTab === 'dictionary' && (
                            <div className="space-y-3 text-xs">
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                        type="text"
                                        placeholder="Word (e.g. WorkOS)"
                                        value={newWord}
                                        onChange={(e) => setNewWord(e.target.value)}
                                        className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-[16px] sm:text-xs focus:outline-none focus:border-[#d8f95a]/60"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Phonetic (e.g. വർക്ക് ഓ എസ്)"
                                        value={newPhonetic}
                                        onChange={(e) => setNewPhonetic(e.target.value)}
                                        className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-[16px] sm:text-xs focus:outline-none focus:border-[#d8f95a]/60"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (newWord.trim() && newPhonetic.trim()) {
                                                const updated = { ...customDict, [newWord.trim().toLowerCase()]: newPhonetic.trim() };
                                                setCustomDict(updated);
                                                saveCustomDictionary(updated);
                                                setNewWord('');
                                                setNewPhonetic('');
                                            }
                                        }}
                                        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#d8f95a] hover:bg-[#c9eb47] font-bold text-[#111317] transition-colors cursor-pointer shrink-0"
                                    >
                                        Add
                                    </button>
                                </div>

                                <div className="max-h-40 overflow-y-auto overscroll-contain space-y-1.5">
                                    {Object.entries(customDict).map(([word, phonetic]) => (
                                        <div
                                            key={word}
                                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/5 border border-white/5"
                                        >
                                            <span className="truncate">
                                                <strong className="text-white">{word}</strong> → {phonetic}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const updated = { ...customDict };
                                                    delete updated[word];
                                                    setCustomDict(updated);
                                                    saveCustomDictionary(updated);
                                                }}
                                                className="p-1.5 text-rose-400 hover:text-rose-300 cursor-pointer shrink-0"
                                                aria-label={`Delete ${word}`}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
