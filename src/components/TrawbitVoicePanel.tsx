import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    X,
    AlertCircle,
    Send,
    RefreshCw,
    Volume2,
    VolumeX,
    Mic,
    Square,
    Keyboard,
    CornerDownLeft,
    Settings2,
} from 'lucide-react';
import { TrawbitVoicePanelProps } from '../types/voice';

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
    availableSpeakers?: MicDeviceInfo[];
    selectedSpeakerId?: string;
    selectedSpeakerLabel?: string;
    canSelectSpeaker?: boolean;
    micWarning?: string | null;
    onSelectMic?: (deviceId: string) => void;
    onSelectSpeaker?: (deviceId: string) => void;
    wakeWordListening?: boolean;
    onToggleWakeWord?: () => void;
    mode?: 'live' | 'rest';
    onToggleMode?: () => void;
}

const QUICK_SUGGESTIONS = [
    { label: 'Pending tasks', text: 'Show my pending tasks' },
    { label: 'Log 30m', text: 'Log 30 minutes on current project' },
    { label: 'Daily report', text: "Generate today's report" },
];

/**
 * Renders bold Siri-style hero text with the final word highlighted
 * in a luminous lime-to-cyan gradient.
 */
function renderGradientHeroText(rawText: string, showEllipsis = false) {
    const trimmed = rawText.trim();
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
            {showEllipsis && (
                <span className="text-white/35 tracking-[0.06em]">...</span>
            )}
        </>
    );
}

/**
 * Juju AI — Minimalist OLED Siri Voice Overlay
 *
 * Matches the pure black OLED Siri experience:
 * - Full-screen OLED black on mobile/iPhone, sleek rounded OLED card on desktop
 * - Minimalist top status indicator ([lime dot] Listening) & circular Close button
 * - Large kinetic hero typography with lime-to-cyan gradient accent on the active word
 * - Subtle inline metadata row (Language · Mic device + quiet settings trigger)
 * - Soft bottom lime-to-teal-to-blue aurora glow behind a frosted 3-button pill dock
 * - visualViewport keyboard tracking & 16px mobile inputs to prevent iOS Safari auto-zoom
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
    onOpenSettings,
    micError = null,
    audioSuspended = false,
    availableMics = [],
    selectedMicId = '',
    selectedMicLabel = '',
    availableSpeakers = [],
    selectedSpeakerId = '',
    selectedSpeakerLabel = '',
    canSelectSpeaker = false,
    micWarning = null,
    onSelectMic,
    onSelectSpeaker,
    mode = 'live',
}) => {
    const [textInput, setTextInput] = useState('');
    const [showKeyboard, setShowKeyboard] = useState(false);
    const [viewportBox, setViewportBox] = useState<{ height: number | null; offsetTop: number }>({
        height: null,
        offsetTop: 0,
    });
    const textInputRef = useRef<HTMLInputElement>(null);

    // Lock background body scroll while overlay is open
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

    // Track iOS Safari visualViewport so virtual keyboard never obscures the dock/input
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

    const handlePrimaryAction = () => {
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

    // Determine status dot color and label
    const statusLabel = isError
        ? 'Voice Error'
        : audioSuspended
        ? 'Tap to enable audio'
        : isListening
        ? 'Listening'
        : isThinking
        ? 'Thinking'
        : isSpeaking
        ? 'Speaking'
        : isMutedState
        ? 'Muted'
        : 'Ready';

    const statusDotClass = isError
        ? 'bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.9)]'
        : audioSuspended
        ? 'bg-amber-400 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.9)]'
        : isListening
        ? 'bg-[#a3e635] shadow-[0_0_12px_rgba(163,230,53,0.95)] animate-pulse'
        : isThinking
        ? 'bg-[#38bdf8] shadow-[0_0_12px_rgba(56,189,248,0.9)] animate-pulse'
        : isSpeaking
        ? 'bg-[#d8f95a] shadow-[0_0_12px_rgba(216,249,90,0.95)] animate-pulse'
        : isMutedState
        ? 'bg-rose-400/70'
        : 'bg-[#a3e635]/80';

    // Audio-reactive aurora opacity & scale
    const activeGlowOpacity = isError
        ? 0.45
        : isListening || isSpeaking
        ? Math.min(0.95, 0.62 + audioLevel * 0.45)
        : isThinking
        ? 0.72
        : 0.5;

    const activeGlowScale = isListening || isSpeaking ? 1 + Math.min(audioLevel * 0.14, 0.14) : 1;

    const langName = sttLang === 'ml-IN' ? 'Malayalam' : 'English';
    const micDisplayName = selectedMicLabel || (mode === 'live' ? 'System Mic' : 'Voice Mic');
    const activeReplyText = speakingText || latestResponse;

    return (
        <AnimatePresence>
            {isOpen && (
                <div
                    className="fixed inset-x-0 z-50 flex items-stretch sm:items-center justify-center sm:p-5 pointer-events-auto select-none"
                    style={{
                        top: viewportBox.offsetTop ? `${viewportBox.offsetTop}px` : 0,
                        height: viewportBox.height ? `${viewportBox.height}px` : '100dvh',
                    }}
                >
                    {/* Desktop Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/75 backdrop-blur-xl cursor-pointer hidden sm:block"
                    />

                    {/* MAIN OLED BLACK SIRI SURFACE (Full-screen on iPhone, rounded card on Desktop) */}
                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Juju Voice Assistant"
                        initial={{ opacity: 0, y: 24, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 24, scale: 0.98 }}
                        transition={{
                            type: 'spring',
                            stiffness: 400,
                            damping: 32,
                            mass: 0.85,
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="relative w-full h-full sm:max-w-[420px] sm:h-[min(760px,90dvh)] bg-black sm:rounded-[44px] sm:border sm:border-white/[0.12] sm:shadow-[0_32px_100px_rgba(0,0,0,0.95)] flex flex-col justify-between overflow-hidden"
                        style={{
                            paddingTop: 'max(1.1rem, env(safe-area-inset-top, 1.1rem))',
                            paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom, 1.25rem))',
                            paddingLeft: 'max(1.5rem, env(safe-area-inset-left, 1.5rem))',
                            paddingRight: 'max(1.5rem, env(safe-area-inset-right, 1.5rem))',
                        }}
                    >
                        {/* BOTTOM CHROMATIC AURORA GLOW (LIME -> TEAL -> SKY BLUE) */}
                        <motion.div
                            aria-hidden="true"
                            animate={{
                                opacity: activeGlowOpacity,
                                scale: activeGlowScale,
                            }}
                            transition={{
                                opacity: { duration: 0.25 },
                                scale: { type: 'spring', stiffness: 260, damping: 24 },
                            }}
                            className="pointer-events-none absolute -bottom-16 inset-x-[-18%] h-[320px] sm:h-[300px] origin-bottom"
                            style={{
                                background: isError
                                    ? 'radial-gradient(ellipse 75% 70% at 50% 95%, rgba(244, 63, 94, 0.42) 0%, rgba(190, 18, 60, 0.16) 48%, transparent 78%)'
                                    : 'radial-gradient(ellipse 52% 68% at 22% 96%, rgba(145, 206, 65, 0.52) 0%, transparent 72%), radial-gradient(ellipse 56% 72% at 72% 96%, rgba(45, 198, 224, 0.48) 0%, transparent 74%), radial-gradient(ellipse 70% 55% at 50% 100%, rgba(74, 222, 128, 0.26) 0%, transparent 75%)',
                                filter: 'blur(38px)',
                            }}
                        />

                        {/* 1. TOP HEADER BAR */}
                        <div className="relative z-10 flex items-center justify-between pt-1 shrink-0">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusDotClass}`} />
                                <span className="text-[15px] font-medium tracking-[-0.01em] text-white/80 truncate">
                                    {statusLabel}
                                </span>
                                {(isListening || isSpeaking) && (
                                    <span className="inline-flex items-center gap-[3px] h-3.5 ml-0.5" aria-hidden="true">
                                        {[0.5, 0.9, 1.0, 0.7, 0.45].map((mult, idx) => (
                                            <span
                                                key={idx}
                                                className={`w-[2.5px] rounded-full transition-all duration-75 ${
                                                    isSpeaking ? 'bg-[#d8f95a]' : 'bg-[#a3e635]'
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
                                onClick={onClose}
                                className="w-11 h-11 rounded-full bg-white/[0.09] hover:bg-white/[0.16] active:scale-95 border border-white/[0.06] flex items-center justify-center text-white/80 hover:text-white transition-all cursor-pointer shrink-0"
                                title="Close"
                                aria-label="Close Juju"
                            >
                                <X className="w-5 h-5 stroke-[1.8]" />
                            </button>
                        </div>

                        {/* 2. HERO TYPOGRAPHY & INLINE METADATA */}
                        <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-center overflow-y-auto overscroll-contain no-scrollbar py-6">
                            {/* Main Transcript / Prompt / Response */}
                            <div className="w-full">
                                {isError ? (
                                    <div className="space-y-4">
                                        <p className="text-[28px] sm:text-[32px] leading-[1.16] tracking-[-0.025em] font-bold text-rose-300">
                                            {micError || 'Microphone access needed.'}
                                        </p>
                                        <button
                                            type="button"
                                            onClick={onStartListening}
                                            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-full bg-white/[0.1] hover:bg-white/[0.18] text-white text-sm font-medium transition-colors cursor-pointer"
                                        >
                                            <RefreshCw className="w-4 h-4 text-[#a3e635]" />
                                            Retry Mic
                                        </button>
                                    </div>
                                ) : transcriptInput && transcriptInput.trim().length > 0 ? (
                                    <motion.h1
                                        key="live-transcript"
                                        initial={{ opacity: 0.6, y: 4 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="text-[36px] min-[400px]:text-[40px] leading-[1.12] tracking-[-0.03em] font-bold break-words"
                                    >
                                        {renderGradientHeroText(transcriptInput, isListening)}
                                    </motion.h1>
                                ) : isSpeaking && activeReplyText ? (
                                    <motion.div
                                        key="speaking-reply"
                                        initial={{ opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="max-h-[42dvh] overflow-y-auto overscroll-contain no-scrollbar pr-1"
                                    >
                                        <p
                                            className={`${
                                                activeReplyText.length > 140
                                                    ? 'text-[22px] sm:text-[24px] leading-[1.32]'
                                                    : 'text-[28px] sm:text-[32px] leading-[1.18]'
                                            } tracking-[-0.025em] font-semibold text-white/95 break-words`}
                                        >
                                            {activeReplyText}
                                        </p>
                                    </motion.div>
                                ) : isThinking ? (
                                    <h1 className="text-[36px] min-[400px]:text-[40px] leading-[1.12] tracking-[-0.03em] font-bold">
                                        {renderGradientHeroText('Thinking', true)}
                                    </h1>
                                ) : isListening ? (
                                    <h1 className="text-[36px] min-[400px]:text-[40px] leading-[1.12] tracking-[-0.03em] font-bold">
                                        {renderGradientHeroText(
                                            sttLang === 'ml-IN' ? 'സംസാരിക്കൂ' : 'Go ahead, I’m listening',
                                            true
                                        )}
                                    </h1>
                                ) : latestResponse ? (
                                    <div className="max-h-[42dvh] overflow-y-auto overscroll-contain no-scrollbar pr-1">
                                        <p
                                            className={`${
                                                latestResponse.length > 140
                                                    ? 'text-[22px] sm:text-[24px] leading-[1.32]'
                                                    : 'text-[28px] sm:text-[32px] leading-[1.18]'
                                            } tracking-[-0.025em] font-semibold text-white/90 break-words`}
                                        >
                                            {latestResponse}
                                        </p>
                                    </div>
                                ) : (
                                    <h1 className="text-[36px] min-[400px]:text-[40px] leading-[1.12] tracking-[-0.03em] font-bold">
                                        {renderGradientHeroText('How can I help you', true)}
                                    </h1>
                                )}
                            </div>

                            {/* Subtle Metadata Line: "English · MacBook Mic" + Inline Mic Picker & Settings */}
                            <div className="mt-8 flex items-center gap-1.5 flex-wrap text-[15px] text-white/50 font-normal">
                                {onToggleLang ? (
                                    <button
                                        type="button"
                                        onClick={onToggleLang}
                                        className="hover:text-white/85 transition-colors cursor-pointer"
                                        title="Switch Language (English / Malayalam)"
                                    >
                                        {langName}
                                    </button>
                                ) : (
                                    <span>{langName}</span>
                                )}

                                <span aria-hidden="true">·</span>

                                {mode === 'live' && availableMics.length > 0 && onSelectMic ? (
                                    <label className="relative inline-flex items-center cursor-pointer hover:text-white/85 transition-colors max-w-[210px]">
                                        <span className="truncate">{micDisplayName}</span>
                                        <select
                                            value={selectedMicId || ''}
                                            onChange={(e) => onSelectMic(e.target.value)}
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
                                    <span className="truncate max-w-[210px]">{micDisplayName}</span>
                                )}

                                {canSelectSpeaker && availableSpeakers.length > 0 && onSelectSpeaker && (
                                    <>
                                        <span aria-hidden="true">·</span>
                                        <label className="relative inline-flex items-center gap-1 cursor-pointer hover:text-white/85 transition-colors max-w-[180px]" title="Switch Speaker Output">
                                            <Volume2 className="w-3.5 h-3.5 text-[#a3e635]/80 shrink-0" />
                                            <span className="truncate">{selectedSpeakerLabel || 'Speaker'}</span>
                                            <select
                                                value={selectedSpeakerId || ''}
                                                onChange={(e) => onSelectSpeaker(e.target.value)}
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

                                {onOpenSettings && (
                                    <button
                                        type="button"
                                        onClick={onOpenSettings}
                                        className="ml-1 p-1.5 rounded-full text-white/35 hover:text-white/85 hover:bg-white/[0.08] transition-colors cursor-pointer"
                                        title="Juju & Voice Settings"
                                        aria-label="Assistant Settings"
                                    >
                                        <Settings2 className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>

                            {/* Quiet Mic Warning if present */}
                            {micWarning && !isError && (
                                <p className="mt-3 text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-2xl px-3.5 py-2 leading-snug max-w-full">
                                    {micWarning}
                                </p>
                            )}

                            {/* Audio Suspended Tap Banner */}
                            {audioSuspended && !isError && (
                                <button
                                    type="button"
                                    onClick={onStartListening}
                                    className="mt-4 self-start inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-medium cursor-pointer"
                                >
                                    <Mic className="w-3.5 h-3.5 animate-pulse" />
                                    Tap to resume audio
                                </button>
                            )}

                            {/* Quick Action Chips (Shown quietly only when idle & not typing) */}
                            {!isListening && !isThinking && !isSpeaking && !showKeyboard && !transcriptInput && !latestResponse && (
                                <div className="mt-5 flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                                    {QUICK_SUGGESTIONS.map((item, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => onSubmitText(item.text)}
                                            className="shrink-0 px-3.5 py-1.5 min-h-[34px] rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.08] text-xs font-medium text-white/75 hover:text-white transition-all cursor-pointer active:scale-95"
                                        >
                                            {item.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* 3. BOTTOM SECTION: CONFIRMATION / KEYBOARD INPUT / FROSTED 3-BUTTON DOCK */}
                        <div className="relative z-10 w-full flex flex-col items-center gap-3 shrink-0">
                            {/* Destructive Action Confirmation */}
                            {pendingConfirmation && (
                                <div className="w-full p-3.5 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-rose-500/35 flex flex-col gap-2 animate-fade-in">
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
                                            className="flex-1 min-h-[40px] py-2 px-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors cursor-pointer"
                                        >
                                            Confirm
                                        </button>
                                        <button
                                            type="button"
                                            onClick={onCancelConfirmation}
                                            className="flex-1 min-h-[40px] py-2 px-3 rounded-2xl bg-white/10 hover:bg-white/15 text-white text-xs transition-colors cursor-pointer"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Expandable Text Input Bar (16px font on mobile prevents iOS Safari zoom) */}
                            {showKeyboard && (
                                <form onSubmit={handleTextSubmit} className="w-full flex items-center gap-2 animate-fade-in">
                                    <div className="relative flex-1">
                                        <input
                                            ref={textInputRef}
                                            type="text"
                                            enterKeyHint="send"
                                            autoComplete="off"
                                            value={textInput}
                                            onChange={(e) => setTextInput(e.target.value)}
                                            placeholder="Ask Juju..."
                                            className="w-full min-h-[46px] px-4 py-2.5 pr-12 rounded-full bg-white/[0.11] backdrop-blur-2xl border border-white/[0.16] text-white text-[16px] sm:text-sm focus:outline-none focus:border-[#a3e635]/70 transition-colors placeholder:text-white/40"
                                        />
                                        <button
                                            type="submit"
                                            disabled={!textInput.trim()}
                                            aria-label="Send message"
                                            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full bg-white text-black disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition-opacity"
                                        >
                                            {textInput.trim() ? <Send className="h-4 w-4" /> : <CornerDownLeft className="h-4 w-4" />}
                                        </button>
                                    </div>
                                </form>
                            )}

                            {/* FROSTED PILL DOCK: [ Keyboard ]  [ ( Stop/Mic ) ]  [ Speaker/Mute ] */}
                            <div className="inline-flex items-center justify-center gap-6 min-[380px]:gap-8 px-4 py-2.5 rounded-full bg-white/[0.11] siri-glass-panel border border-white/[0.12] shadow-[0_18px_48px_rgba(0,0,0,0.65)]">
                                {/* Left: Keyboard Toggle */}
                                <button
                                    type="button"
                                    onClick={() => {
                                        const next = !showKeyboard;
                                        setShowKeyboard(next);
                                        if (next) {
                                            setTimeout(() => textInputRef.current?.focus(), 60);
                                        }
                                    }}
                                    className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                                        showKeyboard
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
                                    onClick={handlePrimaryAction}
                                    className="w-16 h-16 rounded-full bg-white hover:bg-white/95 active:scale-92 text-black flex items-center justify-center transition-transform cursor-pointer shadow-[0_0_28px_rgba(255,255,255,0.22)]"
                                    title={isListening ? 'Stop listening' : isSpeaking ? 'Stop speaking' : 'Tap to speak'}
                                    aria-label={isListening ? 'Stop listening' : isSpeaking ? 'Stop speaking' : 'Start listening'}
                                >
                                    {isListening || isSpeaking ? (
                                        <Square className="w-5 h-5 fill-black text-black rounded-[3px]" />
                                    ) : (
                                        <Mic className="w-6 h-6 stroke-[2.1] text-black" />
                                    )}
                                </button>

                                {/* Right: Speaker / Mute Control */}
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (isSpeaking) {
                                            onStopSpeaking();
                                        } else {
                                            onToggleMute();
                                        }
                                    }}
                                    className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                                        isMutedState
                                            ? 'bg-rose-500/25 text-rose-300 border border-rose-500/35'
                                            : 'bg-white/[0.08] hover:bg-white/[0.16] text-white/80 hover:text-white'
                                    }`}
                                    title={isSpeaking ? 'Stop speaking' : isMutedState ? 'Unmute audio' : 'Mute audio'}
                                    aria-label={isSpeaking ? 'Stop speaking' : isMutedState ? 'Unmute audio' : 'Mute audio'}
                                >
                                    {isMutedState ? (
                                        <VolumeX className="w-5 h-5 stroke-[1.7]" />
                                    ) : (
                                        <Volume2 className="w-5 h-5 stroke-[1.7]" />
                                    )}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
};
