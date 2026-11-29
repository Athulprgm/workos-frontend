import { memo, useState, useRef, useEffect } from 'react';
import {
    Mic,
    Square,
    ChevronUp,
    ChevronDown,
    Settings2,
    Sparkles,
    Send,
    AlertCircle,
    Volume2,
    VolumeX,
    Languages,
    CornerDownLeft,
    Flame,
    Clock,
    FileText,
} from 'lucide-react';
import { JujuFlow } from './JujuFlow';
import { ASSISTANT_STATES } from './JujuAssistant';

/**
 * Juju Intelligence — Minimalist Siri / Apple Intelligence Floating Pill
 *
 * Implements:
 * - Collapsed state: Apple Dynamic Island minimal glass capsule with live Siri soundwaves
 * - Expanded state: Siri Chromatic Orb centerpiece, Apple Voice Waveform, and glassmorphic conversational card
 * - Apple Intelligence screen & perimeter chromatic aurora glow
 * - Tactile Siri glowing mic button and instant quick-action prompts
 * - Real-time microphone audio amplitude reactivity
 * - 100% mobile, desktop, and Safari-optimized with safe area support
 */

const QUICK_SUGGESTIONS = [
    { label: 'Pending tasks', icon: Flame, text: 'Show my pending tasks' },
    { label: 'Log 30m', icon: Clock, text: 'Log 30 minutes on current project' },
    { label: 'Today\'s report', icon: FileText, text: 'Generate today\'s report' },
];

export const JujuFloatingPill = memo(function JujuFloatingPill({
    assistantState = ASSISTANT_STATES.IDLE,
    audioLevel = 0, // 0.0 to 1.0 real-time amplitude
    input = '', // live speech transcript
    latestResponse = '',
    speakingText = '',
    wakeWordListening = false,
    onToggleWakeWord = () => {},
    sttLang = 'en-IN',
    onToggleLang = () => {},
    isOpen = false,
    onToggleOpen = () => {},
    onStartListening = () => {},
    onStopListening = () => {},
    onStopSpeaking = () => {},
    onTogglePauseSpeaking = () => {},
    onSubmitText = () => {},
    isSpeaking = false,
    isPaused = false,
    micError = null,
    pendingConfirmation = null,
    onConfirmAction = () => {},
    onCancelConfirmation = () => {},
    onOpenSettings = () => {},
}) {
    const [textInput, setTextInput] = useState('');
    const [showTextInput, setShowTextInput] = useState(false);
    const [rippleCount, setRippleCount] = useState(0);
    const textInputRef = useRef(null);

    const isListening = assistantState === ASSISTANT_STATES.LISTENING_FOR_COMMAND || assistantState === ASSISTANT_STATES.WAKE_WORD_DETECTED;
    const isProcessing =
        assistantState === ASSISTANT_STATES.PROCESSING ||
        assistantState === ASSISTANT_STATES.EXECUTING_ACTION;
    const isSuccess = assistantState === 'SUCCESS';
    const isError = assistantState === ASSISTANT_STATES.ERROR || !!micError;

    // Trigger ripple on listening mode
    useEffect(() => {
        if (isListening) {
            setRippleCount((prev) => prev + 1);
        }
    }, [isListening]);

    const handleMicClick = (e) => {
        if (e && typeof e.stopPropagation === 'function') {
            e.stopPropagation();
        }
        if (isSpeaking) {
            onStopSpeaking();
        } else if (isListening) {
            onStopListening(true);
        } else {
            setRippleCount((prev) => prev + 1);
            onStartListening();
        }
    };

    const handleFormSubmit = (e) => {
        e?.preventDefault();
        if (textInput.trim()) {
            onSubmitText(textInput.trim());
            setTextInput('');
            setShowTextInput(false);
        }
    };

    // Minimal human-readable status
    const getStatusText = () => {
        if (micError) return micError;
        if (isListening) return 'Listening to you...';
        if (isProcessing) return 'Thinking...';
        if (isSpeaking) return 'Speaking...';
        if (isSuccess) return 'Done';
        if (isError) return 'Action encountered an issue';
        if (wakeWordListening) return 'Standing by ("Wake up", "Hey Juju", "Eda mone")';
        return 'Juju Intelligence';
    };

    return (
        <aside
            aria-label="Juju Living Intelligence Assistant"
            className="fixed top-0 left-1/2 -translate-x-1/2 z-50 pointer-events-auto select-none max-w-[calc(100vw-1rem)]"
            style={{
                paddingTop: 'max(0.6rem, env(safe-area-inset-top, 0.6rem))',
                width: isOpen ? 'min(calc(100vw - 1rem), 410px)' : 'auto',
                transition: 'width 420ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
        >
            {/* ============================================================== */}
            {/* APPLE INTELLIGENCE MULTI-LAYERED CHROMATIC AURORA GLOW         */}
            {/* ============================================================== */}
            <div
                className={`absolute inset-x-2 -top-1 h-14 rounded-full blur-2xl pointer-events-none transition-all duration-700 -z-10 ${
                    isListening
                        ? 'opacity-85 bg-gradient-to-r from-sky-400 via-purple-500 to-pink-500 scale-110'
                        : isProcessing
                        ? 'opacity-75 bg-gradient-to-r from-violet-500 via-indigo-500 to-cyan-400 scale-105'
                        : isSpeaking
                        ? 'opacity-70 bg-gradient-to-r from-indigo-500 via-purple-500 to-amber-400'
                        : isSuccess
                        ? 'opacity-75 bg-teal-400 scale-105'
                        : isError
                        ? 'opacity-60 bg-rose-500'
                        : isOpen
                        ? 'opacity-40 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600'
                        : 'opacity-25 bg-purple-600/40'
                }`}
            />

            {/* MAIN FLOATING CAPSULE CONTAINER */}
            <div
                onClick={() => {
                    if (!isOpen) onToggleOpen();
                }}
                className={`group relative overflow-hidden text-[#F8FAFC] backdrop-blur-3xl transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    isOpen
                        ? 'rounded-[2.4rem] border border-white/20 p-4 sm:p-5 shadow-[0_25px_80px_rgba(0,0,0,0.9),0_0_45px_rgba(168,85,247,0.25)]'
                        : 'rounded-full border border-white/15 px-3.5 py-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.7),0_0_20px_rgba(168,85,247,0.18)] hover:border-white/30 hover:shadow-[0_14px_45px_rgba(0,0,0,0.8),0_0_30px_rgba(56,189,248,0.28)] cursor-pointer'
                }`}
                style={{
                    backgroundColor: isOpen ? 'rgba(8, 10, 16, 0.92)' : 'rgba(10, 12, 20, 0.85)',
                }}
            >
                {/* Ethereal Iridescent Border Trim (Apple Intelligence Style) */}
                <div
                    className={`absolute inset-0 rounded-[inherit] pointer-events-none transition-all duration-500 border ${
                        isListening
                            ? 'border-cyan-400/60 shadow-[inset_0_0_20px_rgba(56,189,248,0.25)]'
                            : isProcessing
                            ? 'border-purple-400/50 shadow-[inset_0_0_20px_rgba(168,85,247,0.2)]'
                            : isSpeaking
                            ? 'border-indigo-400/45 shadow-[inset_0_0_15px_rgba(99,102,241,0.2)]'
                            : isSuccess
                            ? 'border-teal-400/60 shadow-[inset_0_0_18px_rgba(45,212,191,0.3)]'
                            : isError
                            ? 'border-rose-400/50'
                            : 'border-white/[0.08]'
                    }`}
                />

                {/* ============================================================== */}
                {/* 1. COLLAPSED MINIMAL SIRI DYNAMIC ISLAND PILL                   */}
                {/* ============================================================== */}
                {!isOpen && (
                    <div className="flex items-center gap-2.5 h-7">
                        {/* Siri Mini Chromatic Orb */}
                        <JujuFlow
                            size="symbol"
                            state={assistantState}
                            audioLevel={audioLevel}
                            rippleTrigger={rippleCount}
                        />

                        {/* Audio-Reactive Siri Soundwave (Visible when Listening or Speaking) */}
                        {(isListening || isSpeaking) ? (
                            <div className="flex items-center gap-1 h-3.5 px-0.5">
                                <span
                                    className="w-0.5 rounded-full bg-cyan-400 transition-all duration-75"
                                    style={{ height: `${Math.max(4, Math.min(14, 4 + audioLevel * 14))}px` }}
                                />
                                <span
                                    className="w-0.5 rounded-full bg-purple-400 transition-all duration-75"
                                    style={{ height: `${Math.max(6, Math.min(16, 6 + audioLevel * 18))}px` }}
                                />
                                <span
                                    className="w-0.5 rounded-full bg-pink-400 transition-all duration-75"
                                    style={{ height: `${Math.max(4, Math.min(14, 4 + audioLevel * 12))}px` }}
                                />
                            </div>
                        ) : null}

                        {/* Title & Minimal Status */}
                        <div className="flex items-center gap-1.5 pr-0.5">
                            <span className="text-[13px] font-medium tracking-tight text-white/95">
                                {isListening ? 'Listening' : isSpeaking ? 'Speaking' : isProcessing ? 'Thinking' : 'Juju'}
                            </span>

                            {/* Minimal Siri Glow Indicator */}
                            <span
                                className={`h-1.5 w-1.5 rounded-full transition-all duration-300 ${
                                    isListening
                                        ? 'bg-cyan-400 animate-ping shadow-[0_0_8px_#38bdf8]'
                                        : isSpeaking
                                        ? 'bg-purple-400 animate-pulse shadow-[0_0_8px_#c084fc]'
                                        : isProcessing
                                        ? 'bg-pink-400 animate-pulse'
                                        : isSuccess
                                        ? 'bg-teal-400'
                                        : isError
                                        ? 'bg-rose-400'
                                        : wakeWordListening
                                        ? 'bg-teal-400/90 shadow-[0_0_6px_#2dd4bf]'
                                        : 'bg-white/30'
                                }`}
                            />
                        </div>

                        {/* Expand Icon */}
                        <ChevronDown className="h-3 w-3 text-white/40 group-hover:text-white/80 transition-colors ml-0.5" />
                    </div>
                )}

                {/* ============================================================== */}
                {/* 2. EXPANDED STATE — ULTRA-MINIMAL SIRI INTERACTION CARD        */}
                {/* ============================================================== */}
                {isOpen && (
                    <div className="flex flex-col gap-3 max-h-[calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-2.5rem)] overflow-y-auto overscroll-contain no-scrollbar">
                        {/* HEADER: Minimal Identity + Capsule Badges + Close */}
                        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/[0.08]">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                    <Sparkles className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                                    <span className="text-xs font-semibold tracking-wide text-white/85 truncate">
                                        <span className="min-[390px]:hidden">Juju AI</span>
                                        <span className="hidden min-[390px]:inline">Juju Intelligence</span>
                                    </span>
                                </div>

                                {/* Minimal Interactive Wake-Word Toggle */}
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onToggleWakeWord();
                                    }}
                                    className={`text-[10px] px-2 py-1 rounded-full border font-mono transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                                        wakeWordListening
                                            ? 'bg-teal-500/15 border-teal-500/35 text-teal-300 hover:bg-teal-500/25 shadow-[0_0_10px_rgba(45,212,191,0.2)]'
                                            : 'bg-white/5 border-white/10 text-white/40 hover:text-white/70 hover:bg-white/10'
                                    }`}
                                    title={wakeWordListening ? 'Wake Word Active: Say "Wake Up", "Hey Juju", or "Eda mone"' : 'Click to enable voice wake word'}
                                >
                                    <span className={`h-1.5 w-1.5 rounded-full ${wakeWordListening ? 'bg-teal-400 animate-pulse' : 'bg-white/30'}`} />
                                    <span className="hidden sm:inline">{wakeWordListening ? 'Wake: ON' : 'Wake: OFF'}</span>
                                    <span className="sm:hidden">Wake</span>
                                </button>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                {/* Language Capsule: English / Malayalam */}
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onToggleLang();
                                    }}
                                    className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] text-white/80 font-medium transition-colors cursor-pointer"
                                    title="Switch Language"
                                >
                                    <Languages className="h-3 w-3 text-cyan-300 shrink-0" />
                                    <span className="min-[390px]:hidden">{sttLang === 'ml-IN' ? 'ML' : 'EN'}</span>
                                    <span className="hidden min-[390px]:inline">{sttLang === 'ml-IN' ? 'മലയാളം' : 'English'}</span>
                                </button>

                                {/* Settings Drawer Button */}
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onOpenSettings();
                                    }}
                                    className="w-8 h-8 flex items-center justify-center rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white/60 hover:text-white transition-colors cursor-pointer"
                                    title="Assistant Settings"
                                    aria-label="Settings"
                                >
                                    <Settings2 className="h-3.5 w-3.5" />
                                </button>

                                {/* Collapse Button */}
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onToggleOpen();
                                    }}
                                    className="w-8 h-8 flex items-center justify-center rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white/60 hover:text-white transition-colors cursor-pointer"
                                    title="Collapse"
                                    aria-label="Collapse"
                                >
                                    <ChevronUp className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </div>

                        {/* CENTER VISUAL: THE SIRI CHROMATIC ORB & SOUNDWAVE */}
                        <div className="flex flex-col items-center justify-center pt-1 pb-1">
                            <JujuFlow
                                size="expanded"
                                state={assistantState}
                                audioLevel={audioLevel}
                                rippleTrigger={rippleCount}
                                onClick={handleMicClick}
                                className="cursor-pointer hover:scale-105 active:scale-95 transition-transform duration-300"
                            />

                            {/* Siri 7-Bar Organic Audio Waveform (Active during speech) */}
                            {isListening && (
                                <div className="flex items-center gap-1.5 mt-3 h-5">
                                    {[0.4, 0.7, 1.0, 0.85, 0.5, 0.9, 0.6].map((mult, idx) => (
                                        <span
                                            key={idx}
                                            className="w-1 rounded-full bg-gradient-to-t from-cyan-400 via-purple-400 to-pink-400 transition-all duration-75 shadow-[0_0_8px_rgba(56,189,248,0.5)]"
                                            style={{
                                                height: `${Math.max(4, Math.min(20, 4 + audioLevel * 24 * mult))}px`,
                                            }}
                                        />
                                    ))}
                                </div>
                            )}

                            {/* Assistant Status Subtitle */}
                            <p
                                className={`text-xs mt-2.5 font-medium tracking-wide text-center transition-colors duration-300 ${
                                    isSuccess
                                        ? 'text-teal-300'
                                        : isListening
                                        ? 'text-cyan-300'
                                        : isProcessing
                                        ? 'text-purple-300'
                                        : isSpeaking
                                        ? 'text-indigo-300'
                                        : isError
                                        ? 'text-rose-300'
                                        : 'text-white/60'
                                }`}
                            >
                                {getStatusText()}
                            </p>
                        </div>

                        {/* CONVERSATIONAL CARD / LIVE TRANSCRIPTION */}
                        <div className="min-h-[64px] max-h-[140px] overflow-y-auto px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-sm text-white/90 leading-relaxed font-sans shadow-inner">
                            {isListening ? (
                                <div className="flex items-start gap-2.5">
                                    <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping mt-1.5 shrink-0 shadow-[0_0_8px_#38bdf8]" />
                                    <p className="italic text-cyan-100 font-normal">
                                        {input ? `"${input}"` : 'Listening... Say your request or command.'}
                                    </p>
                                </div>
                            ) : isProcessing ? (
                                <div className="flex items-center gap-2 text-purple-200/90">
                                    <span className="h-2 w-2 rounded-full bg-purple-400 animate-pulse shrink-0" />
                                    <p>Thinking with Juju intelligence...</p>
                                </div>
                            ) : isSpeaking ? (
                                <div className="flex items-start gap-2.5">
                                    <Volume2 className="h-4 w-4 text-purple-400 mt-0.5 shrink-0 animate-pulse" />
                                    <p className="text-white/95 font-normal">
                                        {speakingText || latestResponse || 'Speaking...'}
                                    </p>
                                </div>
                            ) : latestResponse ? (
                                <p className="text-white/90 font-normal">
                                    {latestResponse}
                                </p>
                            ) : (
                                <p className="text-white/50 text-center py-1.5 text-xs">
                                    Say &quot;Wake Up&quot; or tap the microphone to manage tasks, create projects, or get reports.
                                </p>
                            )}
                        </div>

                        {/* QUICK ACTION PROMPT CHIPS (Minimal 1-Tap Siri Actions) */}
                        {!isListening && !isProcessing && (
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-center pt-0.5">
                                {QUICK_SUGGESTIONS.map((s, idx) => {
                                    const IconComponent = s.icon;
                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onSubmitText(s.text);
                                            }}
                                            className="shrink-0 min-h-[34px] flex items-center gap-1 px-3 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-[11px] text-white/75 hover:text-white transition-all cursor-pointer hover:border-white/20 active:scale-95"
                                        >
                                            <IconComponent className="h-3 w-3 text-cyan-300 shrink-0" />
                                            <span>{s.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {/* DESTRUCTIVE ACTION CONFIRMATION PROMPT */}
                        {pendingConfirmation && (
                            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-col gap-2 animate-fade-in">
                                <div className="flex items-center gap-2 text-rose-300 text-xs font-semibold">
                                    <AlertCircle className="h-4 w-4 shrink-0" />
                                    <span>Confirmation Required: {pendingConfirmation.action || 'Destructive Action'}</span>
                                </div>
                                <p className="text-[11px] text-white/80">
                                    {pendingConfirmation.warning || 'Are you sure you want to proceed with this modification?'}
                                </p>
                                <div className="flex items-center gap-2 mt-1">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onConfirmAction();
                                        }}
                                        className="flex-1 py-1.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors cursor-pointer shadow-lg"
                                    >
                                        Yes, Execute
                                    </button>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onCancelConfirmation();
                                        }}
                                        className="flex-1 py-1.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs transition-colors cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* EXPANDABLE TEXT INPUT BAR */}
                        {showTextInput && (
                            <form onSubmit={handleFormSubmit} className="flex items-center gap-2 animate-fade-in pt-0.5">
                                <div className="relative flex-1">
                                    <input
                                        ref={textInputRef}
                                        type="text"
                                        enterKeyHint="send"
                                        value={textInput}
                                        onChange={(e) => setTextInput(e.target.value)}
                                        placeholder="Type request to Juju..."
                                        className="w-full min-h-[42px] px-3.5 py-2 pr-10 rounded-2xl bg-white/[0.08] border border-white/20 text-white text-[16px] sm:text-xs focus:outline-none focus:border-cyan-400/60 focus:bg-white/[0.12] transition-colors placeholder:text-white/40"
                                    />
                                    <button
                                        type="submit"
                                        disabled={!textInput.trim()}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-cyan-300 hover:text-cyan-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        <CornerDownLeft className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* BOTTOM ACTION BAR: ICONIC JUJU GLOW MIC & CONTROLS */}
                        <div className="flex items-center justify-between pt-1">
                            {/* Keyboard toggle */}
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setShowTextInput((prev) => !prev);
                                    if (!showTextInput) {
                                        setTimeout(() => textInputRef.current?.focus(), 60);
                                    }
                                }}
                                className={`h-10 px-3 rounded-full border transition-all flex items-center justify-center cursor-pointer ${
                                    showTextInput
                                        ? 'bg-white/20 border-white/40 text-white'
                                        : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10'
                                }`}
                                title="Type Command"
                            >
                                <Send className="h-3.5 w-3.5" />
                            </button>

                            {/* Centered Glowing Juju Microphone Orb Button */}
                            <button
                                type="button"
                                onClick={handleMicClick}
                                className={`flex items-center justify-center h-12 w-12 rounded-full transition-all duration-300 cursor-pointer shadow-lg active:scale-95 ${
                                    isListening
                                        ? 'bg-cyan-400 hover:bg-cyan-300 text-black shadow-[0_0_28px_rgba(56,189,248,0.7)] scale-105'
                                        : isSpeaking
                                        ? 'bg-amber-400 hover:bg-amber-300 text-black shadow-[0_0_24px_rgba(251,191,36,0.6)]'
                                        : 'bg-gradient-to-tr from-sky-400 via-purple-500 to-pink-500 hover:opacity-95 text-white shadow-[0_0_28px_rgba(168,85,247,0.55)] hover:scale-105'
                                }`}
                                title={isListening ? 'Tap to finish speaking' : 'Tap to speak to Juju'}
                                aria-label="Microphone"
                            >
                                {isListening ? (
                                    <Square className="h-4 w-4 fill-current" />
                                ) : isSpeaking ? (
                                    <Square className="h-4 w-4 fill-current" />
                                ) : (
                                    <Mic className="h-5 w-5" />
                                )}
                            </button>

                            {/* Stop Voice button */}
                            {isSpeaking ? (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onStopSpeaking();
                                    }}
                                    className="h-10 px-3 rounded-full bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 transition-colors flex items-center justify-center cursor-pointer"
                                    title="Stop Voice"
                                >
                                    <VolumeX className="h-3.5 w-3.5" />
                                </button>
                            ) : (
                                <div className="w-10" />
                            )}
                        </div>
                    </div>
                )}
            </div>
        </aside>
    );
});
