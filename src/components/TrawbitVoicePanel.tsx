import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    X,
    AlertCircle,
    Send,
    Globe,
    RefreshCw,
    Volume2,
    VolumeX,
    Mic,
    MicOff,
    Square,
    Keyboard,
    CornerDownLeft,
    Sparkles,
    Flame,
    Clock,
    FileText,
    Settings2,
} from 'lucide-react';
import { TrawbitVoicePanelProps } from '../types/voice';
import { TrawbitOrb } from './TrawbitOrb';
import { TrawbitVoiceWaveform } from './TrawbitVoiceWaveform';
import { TrawbitIcon } from './TrawbitIcon';

interface MicDeviceInfo {
    deviceId: string;
    label: string;
}

interface ExtendedVoicePanelProps extends TrawbitVoicePanelProps {
    micError?: string | null;
    audioSuspended?: boolean;
    availableMics?: MicDeviceInfo[];
    selectedMicId?: string;
    selectedMicLabel?: string;
    micWarning?: string | null;
    onSelectMic?: (deviceId: string) => void;
    wakeWordListening?: boolean;
    onToggleWakeWord?: () => void;
    mode?: 'live' | 'rest';
    onToggleMode?: () => void;
}

const QUICK_SUGGESTIONS = [
    { label: 'Wake-up call', icon: Sparkles, text: 'Wake up call' },
    { label: 'Pending tasks', icon: Flame, text: 'Show my pending tasks' },
    { label: 'Log 30m', icon: Clock, text: 'Log 30 minutes on current project' },
    { label: 'Daily report', icon: FileText, text: "Generate today's report" },
];

/**
 * Juju AI — Siri Chromatic Voice Panel (Apple Intelligence with #D8F95A Signature)
 *
 * Mobile & iPhone first:
 * - Bottom-anchored floating Siri glass sheet on mobile (< sm), centered modal on desktop
 * - Safe-area inset support (Dynamic Island notch + Home Indicator)
 * - visualViewport tracking so iOS virtual keyboard never clips the input or controls
 * - 16px mobile input/select font size to prevent iOS Safari auto-zoom
 * - >= 40-44px Apple HIG touch targets across all header and dock actions
 * - GPU-friendly Apple Intelligence perimeter edge glow
 */
export const TrawbitVoicePanel: React.FC<ExtendedVoicePanelProps> = ({
    isOpen,
    state = 'IDLE',
    audioLevel = 0,
    transcriptInput = '',
    latestResponse = '',
    speakingText = '',
    isMuted = false,
    onToggleMute,
    onClose,
    onStartListening,
    onStopListening,
    onStopSpeaking,
    onSubmitText,
    pendingConfirmation = null,
    onConfirmAction,
    onCancelConfirmation,
    sttLang = 'en-IN',
    onToggleLang,
    wakeWordListening = true,
    onToggleWakeWord,
    onOpenSettings,
    micError = null,
    audioSuspended = false,
    availableMics = [],
    selectedMicId = '',
    selectedMicLabel = '',
    micWarning = null,
    onSelectMic,
    mode = 'live',
    onToggleMode,
}) => {
    const [textInput, setTextInput] = useState('');
    const [showKeyboard, setShowKeyboard] = useState(false);
    const [viewportBox, setViewportBox] = useState<{ height: number | null; offsetTop: number }>({
        height: null,
        offsetTop: 0,
    });
    const textInputRef = useRef<HTMLInputElement>(null);

    // Lock background body scroll on iOS/mobile when panel is open
    useEffect(() => {
        if (!isOpen) return;
        const prevOverflow = document.body.style.overflow;
        const prevTouchAction = document.body.style.touchAction;
        document.body.style.overflow = 'hidden';
        document.body.style.touchAction = 'none';
        return () => {
            document.body.style.overflow = prevOverflow;
            document.body.style.touchAction = prevTouchAction;
        };
    }, [isOpen]);

    // Track iOS Safari visualViewport so virtual keyboard never obscures the sheet
    useEffect(() => {
        if (!isOpen || typeof window === 'undefined' || !window.visualViewport) {
            setViewportBox({ height: null, offsetTop: 0 });
            return;
        }
        const vv = window.visualViewport;
        const updateViewport = () => {
            setViewportBox({
                height: Math.round(vv.height),
                offsetTop: Math.round(vv.offsetTop),
            });
        };
        updateViewport();
        vv.addEventListener('resize', updateViewport);
        vv.addEventListener('scroll', updateViewport);
        return () => {
            vv.removeEventListener('resize', updateViewport);
            vv.removeEventListener('scroll', updateViewport);
        };
    }, [isOpen]);

    // Reset keyboard toggle cleanly when closing
    useEffect(() => {
        if (!isOpen) {
            setShowKeyboard(false);
        }
    }, [isOpen]);

    const isListening = state === 'LISTENING';
    const isSpeaking = state === 'SPEAKING';
    const isThinking = state === 'THINKING';
    const isMutedState = state === 'MUTED' || isMuted;
    const isError = state === 'ERROR' || Boolean(micError);

    const handleOrbClick = () => {
        if (audioSuspended) {
            onStartListening();
        } else if (isListening) {
            onStopListening();
        } else if (isSpeaking) {
            onStopSpeaking();
        } else {
            onStartListening();
        }
    };

    const handleTextSubmit = (e?: React.FormEvent) => {
        e?.preventDefault();
        if (textInput.trim().length > 0) {
            onSubmitText(textInput.trim());
            setTextInput('');
            setShowKeyboard(false);
        }
    };

    const handleSuggestionClick = (promptText: string) => {
        onSubmitText(promptText);
    };

    const isCompactMobileKeyboard = showKeyboard && viewportBox.height !== null && viewportBox.height < 560;

    return (
        <AnimatePresence>
            {isOpen && (
                <div
                    className="fixed inset-x-0 z-50 flex items-end sm:items-center justify-center px-2.5 sm:p-4 pointer-events-auto select-none"
                    style={{
                        top: viewportBox.offsetTop ? `${viewportBox.offsetTop}px` : 0,
                        height: viewportBox.height ? `${viewportBox.height}px` : '100dvh',
                        paddingTop: 'max(0.65rem, env(safe-area-inset-top, 0.65rem))',
                        paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom, 0.6rem))',
                    }}
                >
                    {/* 1. BACKDROP BLUR */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/65 backdrop-blur-xl cursor-pointer"
                    />

                    {/* 1.5 APPLE INTELLIGENCE FULL-SCREEN PERIMETER AURORA GLOW */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.35 }}
                        aria-hidden="true"
                        className="fixed inset-0 pointer-events-none siri-edge-glow"
                    />

                    {/* 2. SIRI CONVERSATIONAL FLOATING SHEET (BOTTOM-DOCKED ON IPHONE, CENTERED ON DESKTOP) */}
                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Juju Intelligence Voice Assistant"
                        initial={{ opacity: 0, scale: 0.94, y: 40 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.94, y: 36 }}
                        transition={{
                            type: 'spring',
                            stiffness: 420,
                            damping: 32,
                            mass: 0.85,
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="relative w-full max-w-[440px] max-h-full rounded-[30px] sm:rounded-[38px] bg-[#070b14]/92 siri-glass-panel border border-white/[0.15] shadow-[0_24px_80px_rgba(0,0,0,0.95),0_0_50px_rgba(216,249,90,0.22)] px-4 pt-2.5 pb-4 sm:p-6 flex flex-col items-center overflow-hidden"
                    >
                        {/* iOS Bottom Sheet Drag / Grabber Indicator (Mobile only) */}
                        <div className="sm:hidden w-9 h-1 rounded-full bg-white/25 mb-2.5 shrink-0" aria-hidden="true" />

                        {/* Top Ambient Chromatic Aurora Light Bleed in #D8F95A */}
                        <div className="absolute top-0 inset-x-0 h-32 bg-gradient-to-b from-[#d8f95a]/20 via-[#a3e635]/8 to-transparent pointer-events-none" />
                        <div className="absolute inset-x-6 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#d8f95a]/80 to-transparent pointer-events-none" />

                        {/* TOP HEADER BAR — ZERO-OVERFLOW RESPONSIVE LAYOUT */}
                        <div className="w-full flex items-center justify-between gap-2 z-10 mb-2 shrink-0">
                            {/* Juju Identity */}
                            <div className="flex items-center gap-1.5 min-w-0">
                                <TrawbitIcon className="w-4 h-4 drop-shadow-[0_0_8px_rgba(216,249,90,0.9)] shrink-0" />
                                <span className="text-xs font-semibold tracking-wide text-white/90 truncate">
                                    <span className="min-[400px]:hidden">Juju AI</span>
                                    <span className="hidden min-[400px]:inline">Juju Intelligence</span>
                                </span>
                            </div>

                            {/* Top Bar Actions: Mode, Language, Wake, Settings & Close */}
                            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                                {onToggleMode && (
                                    <button
                                        type="button"
                                        onClick={onToggleMode}
                                        className={`h-8 sm:h-7 px-2 sm:px-2.5 rounded-full border text-[10px] font-extrabold transition-all flex items-center gap-1 cursor-pointer ${
                                            mode === 'live'
                                                ? 'bg-[#d8f95a]/20 border-[#d8f95a]/50 text-[#d8f95a] shadow-[0_0_10px_rgba(216,249,90,0.25)]'
                                                : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                                        }`}
                                        title="Toggle between Gemini Live Streaming and Humanoid Voice"
                                    >
                                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${mode === 'live' ? 'bg-[#d8f95a] animate-ping' : 'bg-white/30'}`} />
                                        <span className="min-[400px]:hidden">{mode === 'live' ? 'LIVE' : 'VOICE'}</span>
                                        <span className="hidden min-[400px]:inline">{mode === 'live' ? 'LIVE' : 'HUMANOID'}</span>
                                    </button>
                                )}

                                {onToggleLang && (
                                    <button
                                        type="button"
                                        onClick={onToggleLang}
                                        className="h-8 sm:h-7 flex items-center gap-1 px-2 sm:px-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white/85 hover:text-white border border-white/10 text-[11px] font-medium transition-all cursor-pointer"
                                        title="Click to toggle language (English / Malayalam)"
                                    >
                                        <Globe className="w-3 h-3 text-[#d8f95a] shrink-0" />
                                        <span className="min-[400px]:hidden">{sttLang === 'ml-IN' ? 'ML' : 'EN'}</span>
                                        <span className="hidden min-[400px]:inline">{sttLang === 'ml-IN' ? 'മലയാളം' : 'English'}</span>
                                    </button>
                                )}

                                {onToggleWakeWord && (
                                    <button
                                        type="button"
                                        onClick={onToggleWakeWord}
                                        className={`h-8 sm:h-7 px-2 rounded-full border text-[10px] font-mono transition-all flex items-center gap-1 cursor-pointer ${
                                            wakeWordListening
                                                ? 'bg-[#d8f95a]/15 border-[#d8f95a]/35 text-[#d8f95a]'
                                                : 'bg-white/5 border-white/10 text-white/45'
                                        }`}
                                        title={wakeWordListening ? 'Wake Word Active' : 'Wake Word Disabled'}
                                        aria-label={wakeWordListening ? 'Disable wake word' : 'Enable wake word'}
                                    >
                                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${wakeWordListening ? 'bg-[#d8f95a] animate-pulse' : 'bg-white/30'}`} />
                                        <span className="hidden sm:inline">{wakeWordListening ? 'Wake: ON' : 'Wake: OFF'}</span>
                                        <span className="sm:hidden">Wake</span>
                                    </button>
                                )}

                                {onOpenSettings && (
                                    <button
                                        type="button"
                                        onClick={onOpenSettings}
                                        className="flex items-center justify-center w-9 h-9 sm:w-7 sm:h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-white/65 hover:text-white transition-colors cursor-pointer border border-white/10"
                                        title="Juju & Voice Settings"
                                        aria-label="Assistant Settings"
                                    >
                                        <Settings2 className="w-3.5 h-3.5" />
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="flex items-center justify-center w-9 h-9 sm:w-7 sm:h-7 rounded-full bg-white/[0.08] hover:bg-white/[0.18] text-white/75 hover:text-white transition-colors cursor-pointer border border-white/15"
                                    title="Close Juju"
                                    aria-label="Close"
                                >
                                    <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                </button>
                            </div>
                        </div>

                        {/* SCROLLABLE MIDDLE CONTENT (PREVENTS CLIPPING ON IPHONE SE / LANDSCAPE / KEYBOARD) */}
                        <div className="w-full flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar flex flex-col items-center">
                            {/* STATUS PILL BADGE */}
                            <div className="my-1 shrink-0">
                                {isError ? (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-medium shadow-[0_0_12px_rgba(244,63,94,0.3)]">
                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-ping" />
                                        Voice Error
                                    </span>
                                ) : audioSuspended ? (
                                    <button
                                        type="button"
                                        onClick={onStartListening}
                                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-medium cursor-pointer"
                                    >
                                        <Mic className="w-3 h-3 text-amber-400 animate-pulse" />
                                        Tap orb to activate microphone
                                    </button>
                                ) : isListening ? (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#d8f95a]/20 text-[#d8f95a] border border-[#d8f95a]/30 text-xs font-medium shadow-[0_0_12px_rgba(216,249,90,0.4)]">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#d8f95a] animate-pulse" />
                                        Listening to your voice...
                                    </span>
                                ) : isThinking ? (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#d8f95a]/20 text-[#d8f95a] border border-[#d8f95a]/30 text-xs font-medium shadow-[0_0_12px_rgba(216,249,90,0.35)]">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#d8f95a] animate-spin" />
                                        Thinking with Juju...
                                    </span>
                                ) : isSpeaking ? (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#eafc93]/20 text-[#eafc93] border border-[#eafc93]/30 text-xs font-medium shadow-[0_0_12px_rgba(234,252,147,0.35)]">
                                        <Volume2 className="w-3 h-3 text-[#d8f95a] animate-pulse" />
                                        Juju is speaking...
                                    </span>
                                ) : isMutedState ? (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] text-rose-300 text-xs font-medium border border-rose-500/30">
                                        <MicOff className="w-3 h-3 text-rose-400" />
                                        Microphone muted — tap orb
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] text-white/75 text-xs font-medium border border-white/10">
                                        <Mic className="w-3 h-3 text-[#d8f95a]" />
                                        Tap orb or speak command
                                    </span>
                                )}
                            </div>

                            {/* ACTIVE MICROPHONE PICKER & LIVE SIGNAL METER */}
                            {mode === 'live' && (availableMics.length > 0 || selectedMicLabel || micWarning) && !isCompactMobileKeyboard && (
                                <div className="w-full flex flex-col items-center gap-1 mt-1 mb-1 z-10 shrink-0">
                                    {availableMics.length > 0 && onSelectMic && (
                                        <div className="inline-flex items-center gap-1.5 max-w-[92%] px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 text-white/80">
                                            <span
                                                className={`w-1.5 h-1.5 rounded-full shrink-0 transition-all ${
                                                    micWarning
                                                        ? 'bg-amber-400'
                                                        : audioLevel > 0.08
                                                        ? 'bg-[#d8f95a] shadow-[0_0_8px_#d8f95a]'
                                                        : 'bg-emerald-400/70'
                                                }`}
                                            />
                                            <select
                                                value={selectedMicId || ''}
                                                onChange={(e) => onSelectMic(e.target.value)}
                                                aria-label="Select Microphone Input"
                                                className="bg-transparent text-[16px] sm:text-[11px] leading-tight text-white/85 focus:outline-none truncate max-w-[210px] sm:max-w-[240px] cursor-pointer"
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
                                        </div>
                                    )}
                                    {micWarning && !isError && (
                                        <p className="text-[11px] text-amber-300/95 bg-amber-500/10 border border-amber-500/25 rounded-xl px-2.5 py-1 max-w-[95%] text-center leading-snug">
                                            {micWarning}
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* MAIN CENTERPIECE: SIRI ORB (#D8F95A LIME SIGNATURE) */}
                            <div className={`${isCompactMobileKeyboard ? 'my-1' : 'my-2'} shrink-0`}>
                                <TrawbitOrb
                                    state={state}
                                    audioLevel={audioLevel}
                                    size={isCompactMobileKeyboard ? 'medium' : 'expanded'}
                                    onClick={handleOrbClick}
                                    className="cursor-pointer hover:scale-[1.03] active:scale-[0.97] transition-transform drop-shadow-[0_0_32px_rgba(216,249,90,0.45)]"
                                />
                            </div>

                            {/* MULTI-COLOR APPLE VOICE WAVEFORM IN #D8F95A */}
                            {!isCompactMobileKeyboard && (
                                <div className="w-full mt-1 flex justify-center shrink-0">
                                    <TrawbitVoiceWaveform state={state} audioLevel={audioLevel} />
                                </div>
                            )}

                            {/* REAL-TIME TRANSCRIPT & LIVE FEEDBACK CONTAINER */}
                            <div className="w-full mt-2.5 min-h-[52px] max-h-[120px] sm:max-h-[150px] overflow-y-auto overscroll-contain flex flex-col items-center justify-start text-center px-1">
                                {isError ? (
                                    <div className="flex flex-col items-center gap-2 p-3 w-full rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-200 text-xs">
                                        <div className="flex items-center gap-1.5 font-medium text-left">
                                            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                                            <span>{micError || 'Microphone error. Please check permissions.'}</span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={onStartListening}
                                            className="px-3.5 py-1.5 min-h-[36px] rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <RefreshCw className="w-3.5 h-3.5" />
                                            Retry Mic
                                        </button>
                                    </div>
                                ) : transcriptInput && transcriptInput.trim().length > 0 ? (
                                    <motion.div
                                        initial={{ opacity: 0, y: 4 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="w-full p-2.5 sm:p-3 rounded-2xl bg-white/[0.06] border border-white/10 text-white shadow-inner flex items-center justify-between gap-2"
                                    >
                                        <p className="text-sm font-medium text-[#eafc93] text-left italic break-words flex-1">
                                            &ldquo;{transcriptInput}&rdquo;
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => onSubmitText(transcriptInput.trim())}
                                            className="shrink-0 w-9 h-9 flex items-center justify-center rounded-xl bg-[#d8f95a] hover:bg-[#c9eb47] text-[#111317] font-bold transition-colors cursor-pointer shadow-[0_0_14px_rgba(216,249,90,0.6)]"
                                            title="Send command"
                                            aria-label="Send transcript"
                                        >
                                            <Send className="w-4 h-4" />
                                        </button>
                                    </motion.div>
                                ) : isListening ? (
                                    <p className="text-xs sm:text-[13px] text-white/75 font-normal py-2">
                                        {sttLang === 'ml-IN'
                                            ? 'മലയാളത്തിൽ സംസാരിക്കൂ... "വേക്ക് അപ്പ് കോൾ", അല്ലെങ്കിൽ ഒരു ടാസ്ക് പറയൂ'
                                            : 'Speak naturally... e.g. "Show my pending tasks", "Log 30m", or "Wake up call"'}
                                    </p>
                                ) : isSpeaking ? (
                                    <p className="text-xs sm:text-[13px] text-[#eafc93] font-medium leading-relaxed px-1 py-1 break-words">
                                        {speakingText || latestResponse}
                                    </p>
                                ) : isThinking ? (
                                    <p className="text-xs sm:text-[13px] text-[#d8f95a]/90 font-medium animate-pulse py-2">
                                        Executing command in WorkOS...
                                    </p>
                                ) : latestResponse ? (
                                    <p className="text-xs sm:text-[13px] text-white/90 font-normal leading-relaxed px-1 py-1 break-words">
                                        {latestResponse}
                                    </p>
                                ) : (
                                    <p className="text-xs text-white/55 font-normal py-2 px-2">
                                        Say &ldquo;Wake Up&rdquo; or tap the microphone to manage tasks, create projects, or get reports.
                                    </p>
                                )}
                            </div>

                            {/* QUICK ACTION PROMPT CHIPS — HORIZONTAL SWIPEABLE STRIP ON MOBILE */}
                            {!isListening && !isThinking && !showKeyboard && (
                                <div className="w-full mt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-center px-0.5 py-0.5 shrink-0">
                                    {QUICK_SUGGESTIONS.map((item, idx) => {
                                        const IconComp = item.icon;
                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => handleSuggestionClick(item.text)}
                                                className="shrink-0 min-h-[34px] px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 hover:border-[#d8f95a]/50 text-[11px] font-medium text-white/80 hover:text-white transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                                            >
                                                <IconComp className="w-3 h-3 text-[#d8f95a] shrink-0" />
                                                <span>{item.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {/* DESTRUCTIVE ACTION CONFIRMATION BANNER */}
                            {pendingConfirmation && (
                                <div className="mt-3 w-full p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex flex-col gap-2 animate-fade-in z-20 shrink-0">
                                    <div className="flex items-center gap-2 text-rose-300 text-xs font-semibold">
                                        <AlertCircle className="w-4 h-4 shrink-0" />
                                        <span>{pendingConfirmation.title || pendingConfirmation.action || 'Confirm Action'}</span>
                                    </div>
                                    <p className="text-xs text-white/80">
                                        {pendingConfirmation.warning || 'Are you sure you want to proceed?'}
                                    </p>
                                    <div className="flex items-center gap-2 mt-1">
                                        <button
                                            type="button"
                                            onClick={onConfirmAction}
                                            className="flex-1 min-h-[40px] py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors cursor-pointer shadow-md"
                                        >
                                            Confirm
                                        </button>
                                        <button
                                            type="button"
                                            onClick={onCancelConfirmation}
                                            className="flex-1 min-h-[40px] py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs transition-colors cursor-pointer"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* EXPANDABLE TEXT INPUT FOR TYPING COMMANDS (16px FONT ON MOBILE PREVENTS IPHONE AUTO-ZOOM) */}
                        {showKeyboard && (
                            <form onSubmit={handleTextSubmit} className="w-full mt-2.5 flex items-center gap-2 animate-fade-in shrink-0">
                                <div className="relative flex-1">
                                    <input
                                        ref={textInputRef}
                                        type="text"
                                        enterKeyHint="send"
                                        autoComplete="off"
                                        value={textInput}
                                        onChange={(e) => setTextInput(e.target.value)}
                                        placeholder="Type a request to Juju..."
                                        className="w-full min-h-[44px] px-4 py-2.5 pr-11 rounded-2xl bg-white/[0.08] border border-white/20 text-white text-[16px] sm:text-xs focus:outline-none focus:border-[#d8f95a]/70 focus:bg-white/[0.12] transition-colors placeholder:text-white/45"
                                    />
                                    <button
                                        type="submit"
                                        disabled={!textInput.trim()}
                                        aria-label="Send message"
                                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-xl text-[#d8f95a] hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                                    >
                                        <CornerDownLeft className="h-4 w-4" />
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* BOTTOM SIRI ACTION DOCK */}
                        <div className="w-full mt-3 grid grid-cols-3 items-center pt-2.5 border-t border-white/[0.08] shrink-0">
                            {/* Left: Keyboard Toggle Button */}
                            <div className="flex justify-start">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const next = !showKeyboard;
                                        setShowKeyboard(next);
                                        if (next) {
                                            setTimeout(() => textInputRef.current?.focus(), 60);
                                        }
                                    }}
                                    className={`w-11 h-11 sm:w-10 sm:h-10 rounded-full border transition-all flex items-center justify-center cursor-pointer ${
                                        showKeyboard
                                            ? 'bg-white/20 border-white/40 text-white'
                                            : 'bg-white/5 border-white/10 text-white/70 hover:text-white hover:bg-white/10'
                                    }`}
                                    title="Type command"
                                    aria-label="Toggle keyboard input"
                                >
                                    <Keyboard className="w-4 h-4" />
                                </button>
                            </div>

                            {/* Center: Glowing Siri Mic Button (#D8F95A LIME SIGNATURE) */}
                            <div className="flex justify-center">
                                <button
                                    type="button"
                                    onClick={handleOrbClick}
                                    className={`flex items-center justify-center h-14 w-14 sm:h-12 sm:w-12 rounded-full transition-all duration-300 cursor-pointer shadow-lg active:scale-95 ${
                                        isListening
                                            ? 'bg-[#d8f95a] hover:bg-[#c9eb47] text-[#111317] shadow-[0_0_28px_rgba(216,249,90,0.85)] scale-105'
                                            : isSpeaking
                                            ? 'bg-[#eafc93] hover:bg-[#d8f95a] text-[#111317] shadow-[0_0_24px_rgba(234,252,147,0.8)]'
                                            : 'bg-gradient-to-tr from-[#d8f95a] via-[#c9eb47] to-[#a3e635] hover:opacity-95 text-[#111317] shadow-[0_0_28px_rgba(216,249,90,0.65)] hover:scale-105'
                                    }`}
                                    title={isListening ? 'Tap to finish speaking' : 'Tap to speak to Juju'}
                                    aria-label={isListening ? 'Stop listening' : isSpeaking ? 'Stop speaking' : 'Microphone'}
                                >
                                    {isListening || isSpeaking ? (
                                        <Square className="h-4 w-4 fill-current" />
                                    ) : (
                                        <Mic className="h-5 w-5 stroke-[2.2]" />
                                    )}
                                </button>
                            </div>

                            {/* Right: Stop Voice / Mute Toggle */}
                            <div className="flex justify-end">
                                {isSpeaking ? (
                                    <button
                                        type="button"
                                        onClick={onStopSpeaking}
                                        className="w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 transition-colors flex items-center justify-center cursor-pointer"
                                        title="Stop voice speaking"
                                        aria-label="Stop speaking"
                                    >
                                        <VolumeX className="w-4 h-4" />
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={onToggleMute}
                                        className={`w-11 h-11 sm:w-10 sm:h-10 rounded-full border transition-colors flex items-center justify-center cursor-pointer ${
                                            isMutedState
                                                ? 'bg-rose-500/20 border-rose-500/35 text-rose-300 hover:bg-rose-500/30'
                                                : 'bg-white/5 border-white/10 text-white/70 hover:text-white hover:bg-white/10'
                                        }`}
                                        title={isMutedState ? 'Unmute microphone' : 'Mute microphone'}
                                        aria-label={isMutedState ? 'Unmute microphone' : 'Mute microphone'}
                                    >
                                        {isMutedState ? <MicOff className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                                    </button>
                                )}
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
};
