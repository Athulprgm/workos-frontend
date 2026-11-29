import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { VoiceState, TrawbitWaveformProps } from '../types/voice';

/**
 * Juju AI — Siri Chromatic Fluid Voice Waveform (#D8F95A Signature)
 *
 * Implements:
 * - Symmetrical Gaussian distribution with fluid height dynamics
 * - WorkOS #D8F95A Electric Lime gradient spectrum (#FFFFFF -> #EAFC93 -> #D8F95A -> #A3E635 -> #34D399)
 * - Real-time acoustic reactivity with phase variance
 * - Luminous lime bloom glow
 */
export const TrawbitVoiceWaveform: React.FC<TrawbitWaveformProps> = ({
    state = 'IDLE',
    audioLevel = 0,
    barCount = 33, // Odd number for symmetrical layout
    className = '',
}) => {
    const isListening = state === 'LISTENING';
    const isSpeaking = state === 'SPEAKING';
    const isThinking = state === 'THINKING';
    const isMuted = state === 'MUTED';

    // Precalculate symmetrical Gaussian baseline envelope
    const bars = useMemo(() => {
        const centerIndex = Math.floor(barCount / 2);
        const result = [];

        for (let i = 0; i < barCount; i++) {
            const distanceFromCenter = Math.abs(i - centerIndex);
            const normalizedDistance = distanceFromCenter / centerIndex; // 0 at center, 1 at ends

            // Bell envelope curve: 1 at center, tapering down smoothly to 0.15 at edges
            const envelope = Math.exp(-Math.pow(normalizedDistance * 2.1, 2));

            // Max baseline height in px
            const baseHeight = Math.max(4, Math.round(envelope * 22));
            const maxActiveHeight = Math.max(6, Math.round(envelope * 44));

            // Color calculation centered on #D8F95A
            let colorStyle = 'from-[#d8f95a] via-[#a3e635] to-[#4ade80]';
            let shadowColor = 'rgba(216, 249, 90, 0.7)';

            if (distanceFromCenter < 4) {
                colorStyle = 'from-white via-[#eafc93] to-[#d8f95a]';
                shadowColor = 'rgba(255, 255, 255, 0.9)';
            } else if (distanceFromCenter < 9) {
                colorStyle = 'from-[#d8f95a] via-[#c9eb47] to-[#a3e635]';
                shadowColor = 'rgba(216, 249, 90, 0.8)';
            } else if (distanceFromCenter < 13) {
                colorStyle = 'from-[#a3e635] via-[#4ade80] to-[#2dd4bf]';
                shadowColor = 'rgba(163, 230, 53, 0.65)';
            } else {
                colorStyle = 'from-[#4ade80] via-[#2dd4bf] to-[#059669]';
                shadowColor = 'rgba(52, 211, 153, 0.5)';
            }

            result.push({
                index: i,
                distanceFromCenter,
                envelope,
                baseHeight,
                maxActiveHeight,
                colorStyle,
                shadowColor,
            });
        }
        return result;
    }, [barCount]);

    return (
        <div
            className={`flex items-center justify-center gap-[2px] min-[380px]:gap-[3px] sm:gap-[4px] h-10 sm:h-12 px-2 max-w-full overflow-hidden select-none ${className}`}
            aria-label="Apple Voice Waveform"
        >
            {bars.map((bar) => {
                // Calculate dynamic height based on audioLevel and state
                let targetHeight = bar.baseHeight;

                if (isListening || isSpeaking) {
                    const phaseFactor = Math.sin((bar.index / barCount) * Math.PI * 4);
                    const dynamicGain = Math.max(0, audioLevel * 1.6 + phaseFactor * 0.15);
                    const extra = (bar.maxActiveHeight - bar.baseHeight) * dynamicGain;
                    targetHeight = Math.max(4, Math.min(bar.maxActiveHeight + 6, bar.baseHeight + extra));
                } else if (isThinking) {
                    targetHeight = Math.max(3, bar.baseHeight * 0.75);
                } else if (isMuted) {
                    targetHeight = Math.max(2, bar.baseHeight * 0.35);
                }

                return (
                    <motion.div
                        key={bar.index}
                        animate={{
                            height: isThinking
                                ? [bar.baseHeight * 0.5, bar.baseHeight * 1.15, bar.baseHeight * 0.5]
                                : targetHeight,
                            opacity: isMuted
                                ? 0.25
                                : isListening || isSpeaking
                                ? Math.min(1, 0.75 + audioLevel * 0.4)
                                : 0.65,
                        }}
                        transition={
                            isThinking
                                ? {
                                      duration: 1.1,
                                      repeat: Infinity,
                                      delay: bar.distanceFromCenter * 0.035,
                                      ease: 'easeInOut',
                                  }
                                : {
                                      type: 'spring',
                                      stiffness: 420,
                                      damping: 24,
                                  }
                        }
                        className={`w-[2px] min-[380px]:w-[2.5px] rounded-full transition-colors duration-300 shrink-0 ${
                            isMuted
                                ? 'bg-slate-500'
                                : state === 'ERROR'
                                ? 'bg-rose-400'
                                : `bg-gradient-to-t ${bar.colorStyle}`
                        }`}
                        style={{
                            minHeight: '3.5px',
                            boxShadow: isMuted ? 'none' : `0 0 8px ${bar.shadowColor}`,
                        }}
                    />
                );
            })}
        </div>
    );
};
