import React, { useId, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, Square, RotateCcw } from 'lucide-react';
import { VoiceState, TrawbitOrbProps } from '../types/voice';

export interface ExtendedTrawbitOrbProps extends TrawbitOrbProps {
    showCenterIcon?: boolean;
    interactive?: boolean;
}

/**
 * Juju AI — Siri Chromatic Living Fluid Orb (#D8F95A Electric Lime Signature)
 *
 * Implements:
 * - WorkOS signature #D8F95A Electric Lime core with luminous chartreuse caustics
 * - Organic fluid harmonic S-waves blending #D8F95A, #EAFC93, #A3E635, and Emerald #34D399
 * - Volumetric diffuse corona with real-time acoustic reactivity (scales dynamically to audio decibels)
 * - Rotating iridescent chromatic perimeter rim with refractive caustics
 * - 3D crystal glass dome with specular highlights and Fresnel rim lighting
 * - Responsive states: IDLE, LISTENING, THINKING, SPEAKING, MUTED, ERROR
 * - Sizes: mini (36px), compact (64px, for floating orb trigger), expanded (200px, for voice panel)
 */
export const TrawbitOrb: React.FC<ExtendedTrawbitOrbProps> = ({
    state = 'IDLE',
    audioLevel = 0,
    size = 'expanded',
    className = '',
    onClick,
    showCenterIcon = false,
    interactive = false,
}) => {
    const rawId = useId();
    const uid = rawId.replace(/:/g, '');

    // Dimension classes based on variant
    const dimensionClasses = useMemo(() => {
        switch (size) {
            case 'mini':
                return 'w-9 h-9';
            case 'compact':
                return 'w-14 h-14 sm:w-16 sm:h-16';
            case 'medium':
                return 'w-24 h-24 min-[390px]:w-28 min-[390px]:h-28 sm:w-32 sm:h-32';
            case 'expanded':
            default:
                return 'w-32 h-32 min-[390px]:w-36 min-[390px]:h-36 sm:w-44 sm:h-44 md:w-48 md:h-48';
        }
    }, [size]);

    const isCompact = size === 'compact' || size === 'mini';
    const isListening = state === 'LISTENING';
    const isThinking = state === 'THINKING';
    const isSpeaking = state === 'SPEAKING';
    const isMuted = state === 'MUTED';
    const isError = state === 'ERROR';

    // Acoustic gain for smooth audio reactivity
    const audioReactiveScale = isListening || isSpeaking
        ? 1 + Math.min(audioLevel * 0.16, 0.16)
        : 1;

    const audioGlowIntensity = isListening || isSpeaking
        ? Math.min(0.8 + audioLevel * 0.5, 1.3)
        : 0.75;

    return (
        <div
            onClick={onClick}
            className={`relative flex items-center justify-center select-none ${dimensionClasses} ${className} ${
                interactive || onClick ? 'cursor-pointer active:scale-95 transition-transform duration-200' : ''
            }`}
            style={{
                perspective: '1000px',
            }}
        >
            {/* 1. VOLUMETRIC CORONA / AMBIENT #D8F95A LIME BLOOM */}
            <motion.div
                animate={{
                    scale: isThinking
                        ? [1, 1.18, 1]
                        : isListening
                        ? [audioReactiveScale, audioReactiveScale * 1.14, audioReactiveScale]
                        : isSpeaking
                        ? [1.05, 1.15, 1.05]
                        : [1, 1.06, 1],
                    opacity: isMuted
                        ? 0.2
                        : isError
                        ? 0.55
                        : audioGlowIntensity,
                    rotate: isThinking ? [0, 180, 360] : [0, 90, 0],
                }}
                transition={{
                    scale: {
                        duration: isThinking ? 2.0 : isListening ? 0.35 : 3.2,
                        repeat: Infinity,
                        ease: 'easeInOut',
                    },
                    opacity: {
                        duration: 1.5,
                        repeat: Infinity,
                        ease: 'easeInOut',
                    },
                    rotate: {
                        duration: isThinking ? 6 : 24,
                        repeat: Infinity,
                        ease: isThinking ? 'linear' : 'easeInOut',
                    },
                }}
                className={`absolute inset-[-20%] rounded-full blur-2xl sm:blur-3xl pointer-events-none transition-colors duration-700 -z-10 ${
                    isError
                        ? 'bg-rose-500/50'
                        : isMuted
                        ? 'bg-slate-700/30'
                        : isThinking
                        ? 'bg-gradient-to-tr from-[#d8f95a]/70 via-[#eafc93]/60 to-[#a3e635]/65'
                        : isListening
                        ? 'bg-gradient-to-tr from-[#d8f95a]/80 via-[#a3e635]/70 to-[#34d399]/65'
                        : isSpeaking
                        ? 'bg-gradient-to-tr from-[#eafc93]/70 via-[#d8f95a]/60 to-[#a3e635]/50'
                        : 'bg-gradient-to-tr from-[#d8f95a]/50 via-[#a3e635]/45 to-[#2dd4bf]/40'
                }`}
            />

            {/* 2. ACOUSTIC RIPPLE EXPANSION (Active during voice listening) */}
            {isListening && (
                <motion.div
                    initial={{ scale: 0.9, opacity: 0.85 }}
                    animate={{ scale: 1.48 + audioLevel * 0.35, opacity: 0 }}
                    transition={{
                        duration: 1.3,
                        repeat: Infinity,
                        ease: 'easeOut',
                    }}
                    className="absolute inset-0 rounded-full border border-[#d8f95a]/70 pointer-events-none"
                    style={{
                        boxShadow: '0 0 18px rgba(216, 249, 90, 0.55)',
                    }}
                />
            )}

            {/* 3. ROTATING IRIDESCENT CHROMATIC RIM (Apple Intelligence Perimeter Halo in Lime) */}
            <motion.div
                animate={{
                    rotate: 360,
                }}
                transition={{
                    duration: isThinking ? 3.5 : isListening ? 7 : 16,
                    repeat: Infinity,
                    ease: 'linear',
                }}
                className="absolute inset-[-2px] rounded-full p-[1.5px] pointer-events-none"
                style={{
                    background: isError
                        ? 'linear-gradient(135deg, #f43f5e, #fb7185, #fda4af)'
                        : isMuted
                        ? 'linear-gradient(135deg, #475569, #64748b)'
                        : 'linear-gradient(135deg, #d8f95a, #eafc93, #a3e635, #34d399, #fef08a, #d8f95a)',
                    mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                    WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                    WebkitMaskComposite: 'xor',
                    maskComposite: 'exclude',
                    opacity: isMuted ? 0.3 : 0.95,
                }}
            />

            {/* 4. THE MAIN 3D LIVING FLUID SPHERE */}
            <motion.div
                animate={{
                    scale: audioReactiveScale,
                }}
                transition={{
                    type: 'spring',
                    stiffness: 340,
                    damping: 22,
                }}
                className={`relative w-full h-full rounded-full overflow-hidden transition-all duration-500 ${
                    isError
                        ? 'shadow-[0_0_35px_rgba(244,63,94,0.5),inset_0_0_20px_rgba(244,63,94,0.3)] border border-rose-400/40'
                        : isMuted
                        ? 'shadow-[0_0_15px_rgba(255,255,255,0.1)] border border-white/10'
                        : 'shadow-[0_12px_45px_rgba(0,0,0,0.85),0_0_35px_rgba(216,249,90,0.5),inset_0_0_24px_rgba(216,249,90,0.35)] border border-[#d8f95a]/40'
                }`}
                style={{
                    background: isError
                        ? 'radial-gradient(circle at 45% 35%, #881337 0%, #3a0515 60%, #0c0205 100%)'
                        : isMuted
                        ? 'radial-gradient(circle at 45% 35%, #1e293b 0%, #0f172a 60%, #020617 100%)'
                        : 'radial-gradient(circle at 45% 35%, #1c260a 0%, #0d1404 55%, #040701 100%)',
                }}
            >
                {/* 4A. DEEP LIQUID NEBULA INTERIOR (#D8F95A Neon Core) */}
                <motion.div
                    animate={{
                        rotate: isThinking ? [0, 360] : [-15, 15, -15],
                        scale: isListening ? [1, 1.12, 1] : isSpeaking ? [1, 1.08, 1] : [1, 1.04, 1],
                    }}
                    transition={{
                        rotate: {
                            duration: isThinking ? 5 : 12,
                            repeat: Infinity,
                            ease: isThinking ? 'linear' : 'easeInOut',
                        },
                        scale: {
                            duration: isListening ? 1.2 : 3,
                            repeat: Infinity,
                            ease: 'easeInOut',
                        },
                    }}
                    className="absolute -inset-1/4 rounded-full opacity-90 blur-md pointer-events-none"
                    style={{
                        background: isMuted
                            ? 'radial-gradient(circle at 50% 50%, #334155 0%, transparent 65%)'
                            : isError
                            ? 'radial-gradient(circle at 50% 50%, rgba(244,63,94,0.9) 0%, rgba(190,18,60,0.7) 40%, transparent 75%)'
                            : 'radial-gradient(circle at 40% 50%, rgba(216,249,90,0.95) 0%, rgba(163,230,53,0.85) 30%, rgba(52,211,153,0.75) 55%, rgba(234,252,147,0.6) 75%, transparent 100%)',
                        mixBlendMode: 'screen',
                    }}
                />

                {/* 4B. ORGANIC FLUID HARMONIC S-WAVES (#D8F95A Electric Lime Living Ribbon) */}
                <motion.div
                    animate={{
                        y: isListening ? [0, -8, 0] : isSpeaking ? [0, -9, 3, 0] : [0, -4, 0],
                        x: isThinking ? [-12, 12, -12] : [0, 6, 0],
                        rotate: isThinking ? [0, 180, 360] : [0, 4, -4, 0],
                    }}
                    transition={{
                        duration: isThinking ? 3 : isSpeaking ? 2.2 : 4.5,
                        repeat: Infinity,
                        ease: 'easeInOut',
                    }}
                    className="absolute inset-0 pointer-events-none"
                    style={{ mixBlendMode: 'screen' }}
                >
                    <svg
                        viewBox="0 0 200 200"
                        className="w-full h-full"
                        preserveAspectRatio="none"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <defs>
                            <linearGradient id={`siriWaveLime1_${size}`} x1="0%" y1="100%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="#4ADE80" stopOpacity="0.85" />
                                <stop offset="30%" stopColor="#A3E635" stopOpacity="0.9" />
                                <stop offset="70%" stopColor="#D8F95A" stopOpacity="0.95" />
                                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
                            </linearGradient>
                            <linearGradient id={`siriWaveLime2_${size}`} x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.8" />
                                <stop offset="45%" stopColor="#D8F95A" stopOpacity="0.85" />
                                <stop offset="85%" stopColor="#A3E635" stopOpacity="0.9" />
                                <stop offset="100%" stopColor="#FEF08A" stopOpacity="0.75" />
                            </linearGradient>
                            <filter id={`siriWaveBlur_${size}`} x="-15%" y="-15%" width="130%" height="130%">
                                <feGaussianBlur stdDeviation={isCompact ? '2' : '4'} />
                            </filter>
                        </defs>

                        {/* Lower secondary harmonic wave (Mint / Lime / Chartreuse) */}
                        <path
                            d="M -10 135 C 35 95, 75 165, 135 142 C 175 125, 192 148, 210 162 L 210 210 L -10 210 Z"
                            fill={`url(#siriWaveLime2_${size})`}
                            filter={`url(#siriWaveBlur_${size})`}
                            opacity={isMuted ? '0.2' : isError ? '0.4' : '0.8'}
                        />

                        {/* Primary fluid chromatic wave (#D8F95A Electric Lime) */}
                        <path
                            d="M -10 112 C 40 85, 72 145, 128 122 C 168 105, 186 128, 210 138 L 210 210 L -10 210 Z"
                            fill={`url(#siriWaveLime1_${size})`}
                            filter={`url(#siriWaveBlur_${size})`}
                            opacity={isMuted ? '0.25' : isError ? '0.5' : '0.94'}
                        />

                        {/* High-frequency luminescent crest highlight */}
                        <path
                            d="M -10 110 C 40 83, 72 143, 128 120 C 168 103, 186 126, 210 136"
                            stroke="rgba(255, 255, 255, 0.95)"
                            strokeWidth={isCompact ? '1.5' : '2.4'}
                            fill="none"
                            opacity={isMuted ? '0.1' : '0.9'}
                            filter={`url(#siriWaveBlur_${size})`}
                        />
                    </svg>
                </motion.div>

                {/* 4C. INTERNAL SWIRLING FILAMENT ORBITS (For 3D depth) */}
                {!isCompact && (
                    <motion.div
                        animate={{
                            rotate: isThinking ? -360 : [-20, 20, -20],
                            scale: [0.95, 1.05, 0.95],
                        }}
                        transition={{
                            rotate: {
                                duration: isThinking ? 4 : 10,
                                repeat: Infinity,
                                ease: isThinking ? 'linear' : 'easeInOut',
                            },
                            scale: {
                                duration: 3,
                                repeat: Infinity,
                                ease: 'easeInOut',
                            },
                        }}
                        className="absolute inset-4 rounded-full opacity-65 pointer-events-none border border-[#d8f95a]/45"
                        style={{
                            boxShadow: 'inset 0 0 18px rgba(216, 249, 90, 0.55), 0 0 14px rgba(163, 230, 53, 0.55)',
                            transform: 'rotateX(55deg) rotateY(15deg)',
                        }}
                    />
                )}

                {/* 4D. 3D CRYSTAL OPTICAL GLASS HIGHLIGHTS */}
                {/* Top specular curvature reflection */}
                <div
                    className="absolute inset-x-2 top-1 h-1/2 rounded-full pointer-events-none opacity-85"
                    style={{
                        background:
                            'linear-gradient(180deg, rgba(255, 255, 255, 0.6) 0%, rgba(216, 249, 90, 0.2) 40%, transparent 80%)',
                        filter: 'blur(0.5px)',
                    }}
                />

                {/* Razor specular rim light */}
                <div
                    className="absolute inset-0 rounded-full pointer-events-none"
                    style={{
                        boxShadow: isMuted
                            ? 'inset 0 1px 1px rgba(255,255,255,0.2)'
                            : 'inset 0 1.5px 2px rgba(255, 255, 255, 0.8), inset 0 -3px 10px rgba(216, 249, 90, 0.55), inset 0 0 24px rgba(163, 230, 53, 0.45)',
                    }}
                />

                {/* 4E. CENTERPIECE ICON (FOR BUTTON / COMPACT MODES) */}
                {showCenterIcon && (
                    <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                        <AnimatePresence mode="wait">
                            {state === 'IDLE' && (
                                <motion.div
                                    key="icon-idle"
                                    initial={{ scale: 0.6, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0.6, opacity: 0 }}
                                    transition={{ duration: 0.2 }}
                                    className="flex items-center justify-center text-[#111317]"
                                    style={{
                                        filter: 'drop-shadow(0 0 8px rgba(216, 249, 90, 0.9)) drop-shadow(0 0 14px rgba(255, 255, 255, 0.9))',
                                    }}
                                >
                                    <Mic className={`${isCompact ? 'w-5 h-5 sm:w-6 sm:h-6' : 'w-8 h-8'} text-[#111317]`} />
                                </motion.div>
                            )}

                            {state === 'LISTENING' && (
                                <motion.div
                                    key="icon-listening"
                                    initial={{ scale: 0.6, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0.6, opacity: 0 }}
                                    transition={{ duration: 0.2 }}
                                    className="flex items-center gap-[3px] h-6 px-1"
                                >
                                    {[0.4, 0.75, 1.0, 0.7, 0.45].map((mult, i) => (
                                        <motion.span
                                            key={i}
                                            animate={{
                                                height: [
                                                    Math.max(4, Math.round(18 * mult * (0.35 + audioLevel * 0.75))),
                                                    Math.max(5, Math.round(24 * mult * (0.55 + audioLevel * 0.85))),
                                                    Math.max(4, Math.round(18 * mult * (0.35 + audioLevel * 0.75))),
                                                ],
                                            }}
                                            transition={{
                                                duration: 0.28 + (i % 3) * 0.08,
                                                repeat: Infinity,
                                                ease: 'easeInOut',
                                            }}
                                            className="w-[2.5px] rounded-full"
                                            style={{
                                                backgroundColor: i === 2 ? '#ffffff' : '#d8f95a',
                                                boxShadow: '0 0 8px rgba(216, 249, 90, 0.95)',
                                            }}
                                        />
                                    ))}
                                </motion.div>
                            )}

                            {state === 'THINKING' && (
                                <motion.div
                                    key="icon-thinking"
                                    initial={{ scale: 0.6, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0.6, opacity: 0 }}
                                    transition={{ duration: 0.2 }}
                                    className="flex items-center gap-1.5"
                                >
                                    {[0, 1, 2].map((dot) => (
                                        <motion.span
                                            key={dot}
                                            animate={{
                                                scale: [0.75, 1.45, 0.75],
                                                opacity: [0.4, 1, 0.4],
                                            }}
                                            transition={{
                                                duration: 0.75,
                                                repeat: Infinity,
                                                delay: dot * 0.18,
                                                ease: 'easeInOut',
                                            }}
                                            className="w-1.5 h-1.5 rounded-full bg-[#d8f95a] shadow-[0_0_10px_#d8f95a]"
                                        />
                                    ))}
                                </motion.div>
                            )}

                            {state === 'SPEAKING' && (
                                <motion.div
                                    key="icon-speaking"
                                    initial={{ scale: 0.6, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0.6, opacity: 0 }}
                                    transition={{ duration: 0.2 }}
                                    className="flex items-center justify-center"
                                >
                                    <Square className={`${isCompact ? 'w-4 h-4' : 'w-6 h-6'} fill-[#111317] text-[#111317] drop-shadow-[0_0_10px_rgba(216,249,90,0.9)]`} />
                                </motion.div>
                            )}

                            {state === 'MUTED' && (
                                <motion.div
                                    key="icon-muted"
                                    initial={{ scale: 0.6, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0.6, opacity: 0 }}
                                    className="text-rose-400 drop-shadow-[0_0_8px_rgba(244,63,94,0.7)]"
                                >
                                    <MicOff className={`${isCompact ? 'w-5 h-5' : 'w-7 h-7'}`} />
                                </motion.div>
                            )}

                            {state === 'ERROR' && (
                                <motion.div
                                    key="icon-error"
                                    initial={{ scale: 0.6, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0.6, opacity: 0 }}
                                    className="text-rose-400 drop-shadow-[0_0_8px_rgba(244,63,94,0.7)]"
                                >
                                    <RotateCcw className={`${isCompact ? 'w-5 h-5' : 'w-7 h-7'}`} />
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                )}
            </motion.div>
        </div>
    );
};
