import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TrawbitDynamicIslandProps } from '../types/voice';
import { TrawbitOrb } from './TrawbitOrb';

interface SiriFloatingOrbProps extends TrawbitDynamicIslandProps {
    wakeWordListening?: boolean;
    onQuickPrompt?: (text: string) => void;
}

/**
 * Juju AI — Siri Chromatic Floating Dynamic Island Orb (#D8F95A Electric Lime Signature)
 *
 * Implements:
 * - Clean, distraction-free 3D Chromatic Plasma Siri Orb floating trigger with #D8F95A signature glow
 * - Apple Intelligence #D8F95A perimeter aurora glow (when speech is active)
 * - Real-time acoustic reactivity
 * - One-tap microphone activation
 */
export const TrawbitDynamicIsland: React.FC<SiriFloatingOrbProps> = ({
    state = 'IDLE',
    audioLevel = 0,
    isOpen,
    onToggleOpen,
    onMicClick,
    onStopClick,
    onRetry,
    wakeActive = false,
}) => {
    // When the expanded panel is open, hide the collapsed floating orb
    if (isOpen) {
        return null;
    }

    const isListening = state === 'LISTENING';
    const isThinking = state === 'THINKING';
    const isSpeaking = state === 'SPEAKING';
    const isError = state === 'ERROR';
    const isActive = isListening || isThinking || isSpeaking;

    return (
        <>
            {/* ============================================================== */}
            {/* 1. APPLE INTELLIGENCE FULL-SCREEN #D8F95A PERIMETER AURORA GLOW*/}
            {/* Active only during speech listening / speaking / thinking     */}
            {/* ============================================================== */}
            <AnimatePresence>
                {isActive && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.45 }}
                        aria-hidden="true"
                        className="fixed inset-0 pointer-events-none z-40 select-none siri-edge-glow"
                    />
                )}
            </AnimatePresence>

            {/* ============================================================== */}
            {/* 2. MINIMALIST FLOATING SIRI ORB TRIGGER                         */}
            {/* ============================================================== */}
            <aside
                aria-label="Juju AI Voice Assistant"
                className="fixed z-50 pointer-events-auto select-none flex flex-col items-center"
                style={{
                    right: 'max(1rem, calc(env(safe-area-inset-right, 0px) + 0.75rem))',
                    bottom: 'max(1rem, calc(env(safe-area-inset-bottom, 0px) + 0.75rem))',
                }}
            >
                {/* THE 100% ROUND SIRI CHROMATIC ORB TRIGGER BUTTON (#D8F95A LIME SIGNATURE) */}
                <motion.div
                    whileHover={{ scale: 1.08, y: -2 }}
                    whileTap={{ scale: 0.92 }}
                    transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 24,
                    }}
                    className="relative cursor-pointer"
                >
                    <TrawbitOrb
                        state={state}
                        audioLevel={audioLevel}
                        size="compact"
                        showCenterIcon={true}
                        interactive={true}
                        onClick={(e) => {
                            if (e && typeof e.stopPropagation === 'function') {
                                e.stopPropagation();
                            }
                            if (isError && onRetry) {
                                onRetry();
                                return;
                            }
                            if (onMicClick) {
                                onMicClick(e);
                            } else {
                                onToggleOpen();
                            }
                        }}
                    />
                    {wakeActive && state === 'IDLE' && (
                        <span
                            title='Hands-free active: Say "Hey Juju" to open'
                            className="absolute -top-0.5 -right-0.5 flex h-3 w-3 pointer-events-none"
                        >
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#d8f95a] opacity-75" />
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-[#d8f95a] border-2 border-[#070b14]" />
                        </span>
                    )}
                </motion.div>
            </aside>
        </>
    );
};
