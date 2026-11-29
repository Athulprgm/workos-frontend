import { useEffect, useRef, memo } from 'react';

/**
 * Juju Intelligence — Minimalist Siri Chromatic Orb
 *
 * Implements Apple Intelligence / Siri-inspired fluid visual identity:
 * - Chromatic liquid plasma orb with 3D harmonic surface deformation
 * - Multi-layered iridescent gradients (cyan, purple, magenta, blue, amber gold)
 * - Concentric glowing wave rings reactive to microphone volume
 * - Internal swirling chromatic filaments with additive screen blending
 * - Responsive states: IDLE, LISTENING, PROCESSING, SPEAKING, SUCCESS, ERROR
 * - High-DPR retina canvas with battery-friendly requestAnimationFrame loop
 * - Respects prefers-reduced-motion
 */

export const SIRI_PALETTE = {
    cyan: { r: 56, g: 189, b: 248 },       // #38BDF8 Electric Sky Cyan
    purple: { r: 168, g: 85, b: 247 },     // #A855F7 Iris Violet
    magenta: { r: 236, g: 72, b: 153 },    // #EC4899 Neon Magenta
    blue: { r: 59, g: 130, b: 246 },       // #3B82F6 Royal Azure
    amber: { r: 251, g: 191, b: 36 },      // #FBBF24 Radiant Gold
    mint: { r: 45, g: 212, b: 191 },       // #2DD4BF Mint Confirmation
    error: { r: 244, g: 63, b: 94 },       // #F43F5E Rose Crimson
    white: { r: 255, g: 255, b: 255 },
};

export const JujuFlow = memo(function JujuFlow({
    state = 'IDLE',
    audioLevel = 0, // 0.0 to 1.0 real-time amplitude
    size = 'compact', // 'symbol' (32px) | 'compact' (68px) | 'expanded' (140px) | 'hero' (200px)
    rippleTrigger = 0,
    className = '',
    onClick = null,
}) {
    const canvasRef = useRef(null);
    const audioLevelRef = useRef(audioLevel);
    const stateRef = useRef(state);
    const animFrameRef = useRef(null);
    const timeRef = useRef(0);
    const rippleRef = useRef({ radius: 0, alpha: 0, active: false });
    const lastRippleTriggerRef = useRef(rippleTrigger);

    useEffect(() => {
        audioLevelRef.current = audioLevel;
    }, [audioLevel]);

    useEffect(() => {
        stateRef.current = state;
    }, [state]);

    // Activation ripple
    useEffect(() => {
        if (rippleTrigger && rippleTrigger !== lastRippleTriggerRef.current) {
            lastRippleTriggerRef.current = rippleTrigger;
            rippleRef.current = { radius: 6, alpha: 1.0, active: true };
        }
    }, [rippleTrigger]);

    const dimensions = {
        symbol: 32,
        compact: 68,
        expanded: 136,
        hero: 192,
    }[size] || 68;

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d', { alpha: true });
        if (!ctx) return;

        const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2.5) : 1;
        const width = dimensions;
        const height = dimensions;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.scale(dpr, dpr);

        const prefersReducedMotion =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // Micro celestial dust particles
        const particleCount = size === 'symbol' ? 6 : size === 'compact' ? 14 : 24;
        const particles = Array.from({ length: particleCount }, (_, i) => ({
            angle: Math.random() * Math.PI * 2,
            distance: (0.35 + Math.random() * 0.45) * width,
            speed: (0.4 + Math.random() * 0.8) * (i % 2 === 0 ? 1 : -1),
            radius: 0.8 + Math.random() * 1.4,
            alpha: 0.3 + Math.random() * 0.5,
            hueShift: i * 0.3,
        }));

        let smoothedAudio = 0;
        let lastTimestamp = performance.now();
        let successTransition = 0;

        const render = (now) => {
            const dt = Math.min(50, now - lastTimestamp) / 1000;
            lastTimestamp = now;

            const currentState = stateRef.current;
            const targetAudio = audioLevelRef.current;

            // Audio smoothing
            if (targetAudio > smoothedAudio) {
                smoothedAudio += (targetAudio - smoothedAudio) * 0.38;
            } else {
                smoothedAudio += (targetAudio - smoothedAudio) * 0.14;
            }

            // State transitions
            const isSuccess = currentState === 'SUCCESS';
            if (isSuccess && successTransition < 1) {
                successTransition = Math.min(1, successTransition + dt * 4);
            } else if (!isSuccess && successTransition > 0) {
                successTransition = Math.max(0, successTransition - dt * 2.5);
            }

            // Siri dynamic animation speed
            let speed = 1.0;
            if (prefersReducedMotion) {
                speed = 0.1;
            } else if (currentState === 'PROCESSING' || currentState === 'EXECUTING_ACTION') {
                speed = 2.6; // Rapid cosmic swirl
            } else if (currentState === 'LISTENING' || currentState === 'LISTENING_FOR_COMMAND' || currentState === 'WAKE_WORD_DETECTED') {
                speed = 1.4 + smoothedAudio * 2.2; // Fluid reactive speech waves
            } else if (currentState === 'SPEAKING') {
                speed = 1.6 + smoothedAudio * 1.2;
            } else {
                speed = 0.85; // Hypnotic organic breathing
            }

            timeRef.current += dt * speed;
            const t = timeRef.current;

            ctx.clearRect(0, 0, width, height);

            const cx = width / 2;
            const cy = height / 2;

            // -------------------------------------------------------------
            // 1. SIRI RIPPLE EXPANSION (Activation Aura)
            // -------------------------------------------------------------
            if (rippleRef.current.active && !prefersReducedMotion) {
                const r = rippleRef.current;
                r.radius += dt * width * 1.5;
                r.alpha -= dt * 1.6;

                if (r.alpha <= 0 || r.radius >= width * 0.8) {
                    r.active = false;
                } else {
                    ctx.save();
                    ctx.beginPath();
                    ctx.arc(cx, cy, r.radius, 0, Math.PI * 2);
                    ctx.strokeStyle = `rgba(56, 189, 248, ${r.alpha * 0.7})`;
                    ctx.lineWidth = 1.6;
                    ctx.shadowColor = 'rgba(168, 85, 247, 0.8)';
                    ctx.shadowBlur = 10;
                    ctx.stroke();
                    ctx.restore();
                }
            }

            // -------------------------------------------------------------
            // 2. OUTER AMBIENT CHROMATIC AURA (Apple Intelligence Bloom)
            // -------------------------------------------------------------
            ctx.save();
            const baseAura = width * (0.38 + (currentState === 'LISTENING' ? smoothedAudio * 0.16 : 0.04));
            const auraGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, baseAura);

            let primaryColor = SIRI_PALETTE.purple;
            let secondaryColor = SIRI_PALETTE.cyan;

            if (successTransition > 0) {
                primaryColor = SIRI_PALETTE.mint;
                secondaryColor = SIRI_PALETTE.cyan;
            } else if (currentState === 'ERROR') {
                primaryColor = SIRI_PALETTE.error;
                secondaryColor = SIRI_PALETTE.amber;
            } else if (currentState === 'LISTENING' || currentState === 'LISTENING_FOR_COMMAND') {
                primaryColor = SIRI_PALETTE.cyan;
                secondaryColor = SIRI_PALETTE.magenta;
            }

            const auraIntensity = currentState === 'IDLE' ? 0.22 : 0.45 + smoothedAudio * 0.35;
            auraGrad.addColorStop(0, `rgba(${primaryColor.r}, ${primaryColor.g}, ${primaryColor.b}, ${auraIntensity})`);
            auraGrad.addColorStop(0.55, `rgba(${secondaryColor.r}, ${secondaryColor.g}, ${secondaryColor.b}, ${auraIntensity * 0.4})`);
            auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

            ctx.fillStyle = auraGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, baseAura, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // -------------------------------------------------------------
            // 3. FLUID CHROMATIC SPHERICAL MESH (The Siri Orb)
            // -------------------------------------------------------------
            // Render 3 intertwined chromatic liquid shells
            const shells = [
                {
                    color: SIRI_PALETTE.cyan,
                    phase: 0,
                    harmonic: 1.0,
                    radiusMult: 0.34,
                    alpha: 0.85,
                },
                {
                    color: SIRI_PALETTE.magenta,
                    phase: Math.PI * 0.65,
                    harmonic: 1.35,
                    radiusMult: 0.32,
                    alpha: 0.78,
                },
                {
                    color: SIRI_PALETTE.purple,
                    phase: Math.PI * 1.3,
                    harmonic: 0.85,
                    radiusMult: 0.35,
                    alpha: 0.72,
                },
            ];

            ctx.save();
            ctx.globalCompositeOperation = 'screen';

            shells.forEach((shell, index) => {
                let color = shell.color;
                if (successTransition > 0) {
                    color = SIRI_PALETTE.mint;
                } else if (currentState === 'ERROR') {
                    color = SIRI_PALETTE.error;
                }

                ctx.beginPath();

                // Dynamic liquid harmonic amplitude
                let deformAmp = width * 0.035;
                if (currentState === 'LISTENING' || currentState === 'LISTENING_FOR_COMMAND') {
                    deformAmp += smoothedAudio * width * 0.12;
                } else if (currentState === 'SPEAKING') {
                    deformAmp += Math.sin(t * 7 + shell.phase) * width * 0.05 + smoothedAudio * width * 0.06;
                } else if (currentState === 'PROCESSING') {
                    deformAmp *= 1.2 + Math.sin(t * 6 + shell.phase) * 0.4;
                }

                const baseRadius = width * shell.radiusMult;
                const segments = size === 'symbol' ? 32 : 64;

                for (let i = 0; i <= segments; i++) {
                    const theta = (i / segments) * Math.PI * 2;

                    // Siri liquid harmonic wave calculation
                    const wave1 = Math.sin(theta * 3 + t * shell.harmonic + shell.phase);
                    const wave2 = Math.cos(theta * 2 - t * 1.1 + shell.phase * 0.5);
                    const wave3 = Math.sin(theta * 5 + t * 2.2);

                    const r = Math.max(4, baseRadius + (wave1 * 0.5 + wave2 * 0.35 + wave3 * 0.15) * deformAmp);

                    const x = cx + Math.cos(theta) * r;
                    const y = cy + Math.sin(theta) * r;

                    if (i === 0) {
                        ctx.moveTo(x, y);
                    } else {
                        ctx.lineTo(x, y);
                    }
                }

                ctx.closePath();

                // Inner Siri fluid gradient fill
                const shellGrad = ctx.createRadialGradient(
                    cx + Math.cos(t * 1.2 + index) * width * 0.06,
                    cy + Math.sin(t * 1.2 + index) * width * 0.06,
                    0,
                    cx,
                    cy,
                    baseRadius * 1.3,
                );
                shellGrad.addColorStop(0, `rgba(${color.r}, ${color.g}, ${color.b}, ${shell.alpha})`);
                shellGrad.addColorStop(0.65, `rgba(${color.r}, ${color.g}, ${color.b}, ${shell.alpha * 0.45})`);
                shellGrad.addColorStop(1, `rgba(${color.r}, ${color.g}, ${color.b}, 0.05)`);

                ctx.fillStyle = shellGrad;
                ctx.fill();

                // Glowing chromatic perimeter stroke
                ctx.lineWidth = size === 'symbol' ? 1.2 : 2.0;
                ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${shell.alpha * 0.9})`;
                ctx.shadowColor = `rgba(${color.r}, ${color.g}, ${color.b}, 0.7)`;
                ctx.shadowBlur = size === 'symbol' ? 4 : 12;
                ctx.stroke();
            });

            ctx.restore();

            // -------------------------------------------------------------
            // 4. SWIRLING INTERNAL CHROMATIC FILAMENT RINGS
            // -------------------------------------------------------------
            if (!prefersReducedMotion && size !== 'symbol') {
                ctx.save();
                ctx.globalCompositeOperation = 'screen';

                const filamentCount = 2;
                for (let f = 0; f < filamentCount; f++) {
                    ctx.beginPath();
                    const fPhase = (f * Math.PI) + t * (currentState === 'PROCESSING' ? 3.0 : 1.2);
                    const fRadius = width * (0.16 + (f * 0.08) + smoothedAudio * 0.05);

                    ctx.ellipse(cx, cy, fRadius, fRadius * 0.45, fPhase, 0, Math.PI * 2);
                    ctx.lineWidth = 1.4;
                    const filColor = f === 0 ? SIRI_PALETTE.cyan : SIRI_PALETTE.amber;
                    ctx.strokeStyle = `rgba(${filColor.r}, ${filColor.g}, ${filColor.b}, 0.55)`;
                    ctx.shadowColor = `rgba(${filColor.r}, ${filColor.g}, ${filColor.b}, 0.6)`;
                    ctx.shadowBlur = 8;
                    ctx.stroke();
                }

                ctx.restore();
            }

            // -------------------------------------------------------------
            // 5. CELESTIAL AMBIENT PARTICLES
            // -------------------------------------------------------------
            if (!prefersReducedMotion && size !== 'symbol') {
                ctx.save();
                ctx.globalCompositeOperation = 'screen';

                particles.forEach((p) => {
                    p.angle += dt * p.speed * (currentState === 'PROCESSING' ? 2.5 : 1.0);
                    let dist = p.distance;
                    if (currentState === 'PROCESSING') {
                        dist *= 0.7 + Math.sin(t * 3 + p.angle) * 0.2;
                    } else if (currentState === 'LISTENING') {
                        dist += smoothedAudio * width * 0.15;
                    }

                    const px = cx + Math.cos(p.angle) * dist;
                    const py = cy + Math.sin(p.angle) * dist;

                    const pAlpha = p.alpha * (0.6 + Math.sin(t * 2 + p.angle) * 0.4);

                    ctx.beginPath();
                    ctx.arc(px, py, p.radius, 0, Math.PI * 2);
                    ctx.fillStyle = `rgba(255, 255, 255, ${pAlpha})`;
                    ctx.shadowColor = 'rgba(56, 189, 248, 0.8)';
                    ctx.shadowBlur = 4;
                    ctx.fill();
                });

                ctx.restore();
            }

            // -------------------------------------------------------------
            // 6. SPECULAR LUMINESCENT PEARL CORE (Center Focus)
            // -------------------------------------------------------------
            ctx.save();
            const coreRadius = size === 'symbol' ? 3.0 : 6.0 + smoothedAudio * 4.5;
            const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreRadius * 2);
            coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
            coreGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.85)');
            coreGrad.addColorStop(0.7, `rgba(${primaryColor.r}, ${primaryColor.g}, ${primaryColor.b}, 0.5)`);
            coreGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

            ctx.fillStyle = coreGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, coreRadius * 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            animFrameRef.current = requestAnimationFrame(render);
        };

        animFrameRef.current = requestAnimationFrame(render);

        return () => {
            if (animFrameRef.current) {
                cancelAnimationFrame(animFrameRef.current);
            }
        };
    }, [dimensions, size]);

    return (
        <div
            className={`relative flex items-center justify-center select-none ${className}`}
            style={{ width: dimensions, height: dimensions }}
            onClick={onClick}
            role={onClick ? 'button' : undefined}
            tabIndex={onClick ? 0 : undefined}
        >
            <canvas
                ref={canvasRef}
                style={{
                    width: dimensions,
                    height: dimensions,
                    display: 'block',
                }}
            />
        </div>
    );
});
