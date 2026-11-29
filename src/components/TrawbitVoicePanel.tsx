import React, { useState, useRef } from 'react';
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
    Square,
    Keyboard,
    CornerDownLeft,
    Sparkles,
    Flame,
    Clock,
    FileText,
} from 'lucide-react';
import { VoiceState, TrawbitVoicePanelProps } from '../types/voice';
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
    { label: 'Daily report', icon: FileText, text: 'Generate today\'s report' },
];

/**
 * Juju AI — Siri Chromatic Voice Panel (Apple Intelligence with #D8F95A Signature)
 *
 * Implements:
 * - Living 3D Chromatic Plasma Siri Orb with real-time acoustic reactive scaling in #D8F95A
 * - Multi-color Apple Voice Waveforms in electric lime spectrum
 * - Live real-time transcript streaming with kinetic typography
 * - Glassmorphic card with Apple Intelligence #D8F95A perimeter aurora glow
 * - Tactile Siri glowing mic button and instant quick-action prompt capsules
 * - Dual input modes: Natural Voice + Keyboard typing
 * - Language switcher pill (English / മലയാളം)
 */
export const TrawbitVoicePanel: React.FC<ExtendedVoicePanelProps> = ({
    isOpen,
    state = 'IDLE',
    audioLevel = 0,
    transcriptInput = '',
    latestResponse = '',
    speakingText = '',
    isMuted = false,
    onClose,
    onMinimize,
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
    const textInputRef = useRef<HTMLInputElement>(null);

    if (!isOpen) return null;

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

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-auto select-none">
                {/* 1. BACKDROP BLUR */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    onClick={onClose}
                    className="fixed inset-0 bg-black/65 backdrop-blur-2xl cursor-pointer"
                />

                {/* 1.5 APPLE INTELLIGENCE FULL-SCREEN AURORA PERIMETER GLOW (Like Siri & Google Assistant) */}
                <div
                    className="absolute inset-0 border-[3px] sm:border-[4px] pointer-events-none transition-all duration-700 animate-pulse"
                    style={{
                        borderImage:
                            'linear-gradient(135deg, rgba(216,249,90,0.95), rgba(163,230,53,0.9), rgba(52,211,153,0.9), rgba(234,252,147,0.95), rgba(216,249,90,0.95)) 1',
                        filter: 'blur(1.5px)',
                    }}
                />
                <div
                    className="absolute inset-0 pointer-events-none opacity-30"
                    style={{
                        boxShadow:
                            'inset 0 0 60px rgba(216,249,90,0.5), inset 0 0 120px rgba(163,230,53,0.35)',
                    }}
                />

                {/* 2. CENTERED FLOATING SIRI CONVERSATIONAL CARD */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.88, y: 24 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.88, y: 20 }}
                    transition={{
                        type: 'spring',
                        stiffness: 400,
                        damping: 28,
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="relative w-full max-w-[400px] sm:max-w-[440px] rounded-[38px] bg-[#070b14]/90 backdrop-blur-3xl border border-white/[0.14] shadow-[0_30px_90px_rgba(0,0,0,0.95),0_0_60px_rgba(216,249,90,0.25)] p-5 sm:p-6 flex flex-col items-center justify-center overflow-hidden"
                >
                    {/* Top Ambient Chromatic Aurora Light Bleed in #D8F95A */}
                    <div className="absolute top-0 inset-x-0 h-36 bg-gradient-to-b from-[#d8f95a]/20 via-[#a3e635]/10 to-transparent pointer-events-none" />
                    <div className="absolute inset-x-4 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#d8f95a]/80 to-transparent pointer-events-none" />

                    {/* TOP HEADER BAR */}
                    <div className="w-full flex items-center justify-between z-10 mb-2">
                        {/* Juju Identity */}
                        <div className="flex items-center gap-2">
                            <TrawbitIcon className="w-4 h-4 drop-shadow-[0_0_8px_rgba(216,249,90,0.9)]" />
                            <span className="text-xs font-semibold tracking-wide text-white/90">
                                Juju Intelligence
                            </span>
                        </div>

                        {/* Top Bar Actions: Mode, Language & Close */}
                        <div className="flex items-center gap-1.5">
                            {/* Live Streaming / Humanoid Mode Switcher Pill */}
                            {onToggleMode && (
                                <button
                                    type="button"
                                    onClick={onToggleMode}
                                    className={`px-2.5 py-1 rounded-full border text-[10px] font-extrabold transition-all flex items-center gap-1 cursor-pointer ${
                                        mode === 'live'
                                            ? 'bg-[#d8f95a]/20 border-[#d8f95a]/50 text-[#d8f95a] shadow-[0_0_10px_rgba(216,249,90,0.3)]'
                                            : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                                    }`}
                                    title="Toggle between Gemini Live Streaming and Humanoid Voice"
                                >
                                    <span className={`w-1.5 h-1.5 rounded-full ${mode === 'live' ? 'bg-[#d8f95a] animate-ping' : 'bg-white/30'}`} />
                                    <span>{mode === 'live' ? 'LIVE STREAM' : 'HUMANOID'}</span>
                                </button>
                            )}

                            {/* Language Switcher Pill */}
                            {onToggleLang && (
                                <button
                                    type="button"
                                    onClick={onToggleLang}
                                    className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white/80 hover:text-white border border-white/10 text-[11px] font-medium transition-all cursor-pointer"
                                    title="Click to toggle language (English / Malayalam)"
                                >
                                    <Globe className="w-3 h-3 text-[#d8f95a]" />
                                    <span>{sttLang === 'ml-IN' ? 'മലയാളം' : 'English'}</span>
                                </button>
                            )}

                            {/* Wake Word Indicator */}
                            {onToggleWakeWord && (
                                <button
                                    type="button"
                                    onClick={onToggleWakeWord}
                                    className={`px-2 py-1 rounded-full border text-[10px] font-mono transition-all flex items-center gap-1 cursor-pointer ${
                                        wakeWordListening
                                            ? 'bg-[#d8f95a]/15 border-[#d8f95a]/35 text-[#d8f95a]'
                                            : 'bg-white/5 border-white/10 text-white/40'
                                    }`}
                                    title={wakeWordListening ? 'Wake Word Active' : 'Wake Word Disabled'}
                                >
                                    <span className={`w-1.5 h-1.5 rounded-full ${wakeWordListening ? 'bg-[#d8f95a] animate-pulse' : 'bg-white/30'}`} />
                                    <span>{wakeWordListening ? 'Wake: ON' : 'Wake: OFF'}</span>
                                </button>
                            )}

                            {/* Close Button */}
                            <button
                                type="button"
                                onClick={onClose}
                                className="flex items-center justify-center w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-white/50 hover:text-white transition-colors cursor-pointer border border-white/10 ml-0.5"
                                title="Close Juju"
                                aria-label="Close"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>

                    {/* STATUS PILL BADGE */}
                    <div className="my-1.5">
                        {isError ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-medium shadow-[0_0_12px_rgba(244,63,94,0.3)]">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-ping" />
                                Voice Error
                            </span>
                        ) : audioSuspended ? (
                            <span
                                onClick={onStartListening}
                                className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-medium cursor-pointer"
                            >
                                <Mic className="w-3 h-3 text-amber-400 animate-pulse" />
                                Tap orb to activate microphone
                            </span>
                        ) : isListening ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#d8f95a]/20 text-[#d8f95a] border border-[#d8f95a]/30 text-xs font-medium shadow-[0_0_12px_rgba(216,249,90,0.4)]">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#d8f95a] animate-pulse" />
                                Listening to your voice...
                            </span>
                        ) : isThinking ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#d8f95a]/20 text-[#d8f95a] border border-[#d8f95a]/30 text-xs font-medium shadow-[0_0_12px_rgba(216,249,90,0.35)]">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#d8f95a] animate-spin" />
                                Thinking with Juju intelligence...
                            </span>
                        ) : isSpeaking ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#eafc93]/20 text-[#eafc93] border border-[#eafc93]/30 text-xs font-medium shadow-[0_0_12px_rgba(234,252,147,0.35)]">
                                <Volume2 className="w-3 h-3 text-[#d8f95a] animate-pulse" />
                                Juju is speaking...
                            </span>
                        ) : isMutedState ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/[0.06] text-rose-300 text-xs font-medium border border-rose-500/30">
                                <Mic className="w-3 h-3 text-rose-400" />
                                Microphone muted — tap orb to listen
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/[0.06] text-white/70 text-xs font-medium border border-white/10">
                                <Mic className="w-3 h-3 text-[#d8f95a]" />
                                Tap orb or speak command
                            </span>
                        )}
                    </div>

                    {/* ACTIVE MICROPHONE PICKER & LIVE SIGNAL METER */}
                    {mode === 'live' && (availableMics.length > 0 || selectedMicLabel || micWarning) && (
                        <div className="w-full flex flex-col items-center gap-1 mt-0.5 mb-1 z-10">
                            {availableMics.length > 0 && onSelectMic && (
                                <div className="inline-flex items-center gap-1.5 max-w-[90%] px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[10px] text-white/75">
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
                                        className="bg-transparent text-white/85 focus:outline-none truncate max-w-[230px] cursor-pointer"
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
                                <p className="text-[10px] text-amber-300/95 bg-amber-500/10 border border-amber-500/25 rounded-xl px-2.5 py-1 max-w-[92%] text-center leading-snug">
                                    {micWarning}
                                </p>
                            )}
                        </div>
                    )}

                    {/* MAIN CENTERPIECE: SIRI ORB (#D8F95A LIME SIGNATURE) */}
                    <div className="my-2">
                        <TrawbitOrb
                            state={state}
                            audioLevel={audioLevel}
                            size="expanded"
                            onClick={handleOrbClick}
                            className="cursor-pointer hover:scale-[1.03] active:scale-[0.97] transition-transform drop-shadow-[0_0_40px_rgba(216,249,90,0.45)]"
                        />
                    </div>

                    {/* MULTI-COLOR APPLE VOICE WAVEFORM IN #D8F95A */}
                    <div className="w-full mt-2 flex justify-center">
                        <TrawbitVoiceWaveform state={state} audioLevel={audioLevel} />
                    </div>

                    {/* REAL-TIME TRANSCRIPT & LIVE FEEDBACK CONTAINER */}
                    <div className="w-full mt-3 min-h-[64px] max-h-[140px] flex flex-col items-center justify-center text-center px-1">
                        {isError ? (
                            <div className="flex flex-col items-center gap-2 p-3 w-full rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-200 text-xs">
                                <div className="flex items-center gap-1.5 font-medium">
                                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                                    <span>{micError || 'Microphone error. Please check permissions.'}</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={onStartListening}
                                    className="px-3 py-1 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                                >
                                    <RefreshCw className="w-3 h-3" />
                                    Retry Mic
                                </button>
                            </div>
                        ) : transcriptInput && transcriptInput.trim().length > 0 ? (
                            <motion.div
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="w-full p-3 rounded-2xl bg-white/[0.06] border border-white/10 text-white shadow-inner flex items-center justify-between gap-2"
                            >
                                <p className="text-sm font-medium text-[#eafc93] text-left line-clamp-3 italic">
                                    &ldquo;{transcriptInput}&rdquo;
                                </p>
                                <button
                                    type="button"
                                    onClick={() => onSubmitText(transcriptInput.trim())}
                                    className="shrink-0 p-2 rounded-xl bg-[#d8f95a] hover:bg-[#c9eb47] text-[#111317] font-bold transition-colors cursor-pointer shadow-[0_0_14px_rgba(216,249,90,0.6)]"
                                    title="Send command"
                                >
                                    <Send className="w-3.5 h-3.5" />
                                </button>
                            </motion.div>
                        ) : isListening ? (
                            <p className="text-xs text-white/70 font-normal">
                                {sttLang === 'ml-IN'
                                    ? 'മലയാളത്തിൽ സംസാരിക്കൂ... "വേക്ക് അപ്പ് കോൾ", അല്ലെങ്കിൽ ഒരു ടാസ്ക് പറയൂ'
                                    : 'Speak naturally... e.g. "Show my pending tasks", "Log 30m", or "Wake up call"'}
                            </p>
                        ) : isSpeaking ? (
                            <p className="text-xs text-[#eafc93] font-medium line-clamp-3 leading-relaxed px-1">
                                {speakingText || latestResponse}
                            </p>
                        ) : isThinking ? (
                            <p className="text-xs text-[#d8f95a]/90 font-medium animate-pulse">
                                Executing command in WorkOS...
                            </p>
                        ) : latestResponse ? (
                            <p className="text-xs text-white/90 font-normal line-clamp-3 leading-relaxed">
                                {latestResponse}
                            </p>
                        ) : (
                            <p className="text-xs text-white/50 font-normal">
                                Say &ldquo;Wake Up&rdquo; or tap the microphone to manage tasks, create projects, or get reports.
                            </p>
                        )}
                    </div>

                    {/* QUICK ACTION PROMPT CHIPS */}
                    {!isListening && !isThinking && (
                        <div className="w-full mt-3 flex items-center justify-center gap-1.5 flex-wrap">
                            {QUICK_SUGGESTIONS.map((item, idx) => {
                                const IconComp = item.icon;
                                return (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={() => handleSuggestionClick(item.text)}
                                        className="px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 hover:border-[#d8f95a]/50 text-[11px] font-medium text-white/75 hover:text-white transition-all cursor-pointer flex items-center gap-1 active:scale-95"
                                    >
                                        <IconComp className="w-3 h-3 text-[#d8f95a]" />
                                        <span>{item.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* EXPANDABLE TEXT INPUT FOR TYPING COMMANDS */}
                    {showKeyboard && (
                        <form onSubmit={handleTextSubmit} className="w-full mt-3 flex items-center gap-2 animate-fade-in">
                            <div className="relative flex-1">
                                <input
                                    ref={textInputRef}
                                    type="text"
                                    value={textInput}
                                    onChange={(e) => setTextInput(e.target.value)}
                                    placeholder="Type a request to Juju..."
                                    className="w-full px-3.5 py-2 pr-9 rounded-2xl bg-white/[0.08] border border-white/20 text-white text-xs focus:outline-none focus:border-[#d8f95a]/70 focus:bg-white/[0.12] transition-colors placeholder:text-white/40"
                                />
                                <button
                                    type="submit"
                                    disabled={!textInput.trim()}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#d8f95a] hover:text-[#c9eb47] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    <CornerDownLeft className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </form>
                    )}

                    {/* BOTTOM ACTION BAR */}
                    <div className="w-full mt-4 flex items-center justify-between pt-2 border-t border-white/[0.08]">
                        {/* Keyboard Toggle Button */}
                        <button
                            type="button"
                            onClick={() => {
                                setShowKeyboard((prev) => !prev);
                                if (!showKeyboard) {
                                    setTimeout(() => textInputRef.current?.focus(), 60);
                                }
                            }}
                            className={`p-2.5 rounded-full border transition-all flex items-center justify-center cursor-pointer ${
                                showKeyboard
                                    ? 'bg-white/20 border-white/40 text-white'
                                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10'
                            }`}
                            title="Type command"
                        >
                            <Keyboard className="w-4 h-4" />
                        </button>

                        {/* Central Glowing Siri Mic Button (#D8F95A LIME SIGNATURE) */}
                        <button
                            type="button"
                            onClick={handleOrbClick}
                            className={`flex items-center justify-center h-12 w-12 rounded-full transition-all duration-300 cursor-pointer shadow-lg active:scale-95 ${
                                isListening
                                    ? 'bg-[#d8f95a] hover:bg-[#c9eb47] text-[#111317] shadow-[0_0_28px_rgba(216,249,90,0.85)] scale-105'
                                    : isSpeaking
                                    ? 'bg-[#eafc93] hover:bg-[#d8f95a] text-[#111317] shadow-[0_0_24px_rgba(234,252,147,0.8)]'
                                    : 'bg-gradient-to-tr from-[#d8f95a] via-[#c9eb47] to-[#a3e635] hover:opacity-95 text-[#111317] shadow-[0_0_28px_rgba(216,249,90,0.65)] hover:scale-105'
                            }`}
                            title={isListening ? 'Tap to finish speaking' : 'Tap to speak to Juju'}
                            aria-label="Microphone"
                        >
                            {isListening ? (
                                <Square className="h-4 w-4 fill-current" />
                            ) : isSpeaking ? (
                                <Square className="h-4 w-4 fill-current" />
                            ) : (
                                <Mic className="h-5 w-5 stroke-[2.2]" />
                            )}
                        </button>

                        {/* Stop Voice / Voice Mute Action */}
                        {isSpeaking ? (
                            <button
                                type="button"
                                onClick={onStopSpeaking}
                                className="p-2.5 rounded-full bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 transition-colors flex items-center justify-center cursor-pointer"
                                title="Stop voice speaking"
                            >
                                <VolumeX className="w-4 h-4" />
                            </button>
                        ) : (
                            <div className="w-9" />
                        )}
                    </div>

                    {/* DESTRUCTIVE ACTION CONFIRMATION BANNER */}
                    {pendingConfirmation && (
                        <div className="mt-4 w-full p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex flex-col gap-2 animate-fade-in z-20">
                            <div className="flex items-center gap-2 text-rose-300 text-xs font-semibold">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                <span>{pendingConfirmation.title || pendingConfirmation.action || 'Confirm Action'}</span>
                            </div>
                            <p className="text-[11px] text-white/80">
                                {pendingConfirmation.warning || 'Are you sure you want to proceed?'}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                                <button
                                    type="button"
                                    onClick={onConfirmAction}
                                    className="flex-1 py-1.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors cursor-pointer shadow-md"
                                >
                                    Confirm
                                </button>
                                <button
                                    type="button"
                                    onClick={onCancelConfirmation}
                                    className="flex-1 py-1.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs transition-colors cursor-pointer"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}
                </motion.div>
            </div>
        </AnimatePresence>
    );
};
