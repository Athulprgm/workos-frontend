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
                        transition={{ duration: 0.5 }}
                        className="fixed inset-0 pointer-events-none z-40 select-none overflow-hidden"
                    >
                        {/* Chromatic edge blur bands in #D8F95A */}
                        <div
                            className="absolute inset-0 border-[3px] sm:border-[4px] rounded-none pointer-events-none transition-all duration-700"
                            style={{
                                borderImage:
                                    'linear-gradient(135deg, rgba(216,249,90,0.9), rgba(163,230,53,0.85), rgba(52,211,153,0.85), rgba(234,252,147,0.9), rgba(216,249,90,0.9)) 1',
                                filter: 'blur(1px)',
                            }}
                        />
                        {/* Soft interior diffuse bleed */}
                        <div
                            className="absolute inset-0 pointer-events-none opacity-25"
                            style={{
                                boxShadow:
                                    'inset 0 0 50px rgba(216,249,90,0.45), inset 0 0 100px rgba(163,230,53,0.3)',
                            }}
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ============================================================== */}
            {/* 2. MINIMALIST FLOATING SIRI ORB TRIGGER                         */}
            {/* ============================================================== */}
            <aside
                aria-label="Juju AI Voice Assistant"
                className="fixed right-4 sm:right-6 z-50 pointer-events-auto select-none flex flex-col items-center"
                style={{
                    bottom: 'max(1.25rem, calc(env(safe-area-inset-bottom, 0px) + 0.75rem))',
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
                </motion.div>
            </aside>
        </>
    );
};
