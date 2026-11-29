/**
 * Work OS — Assistant Sound Synthesizer (Zero Assets / Pure Web Audio API)
 *
 * Provides authentic, pleasant acoustic cues inspired by top AI assistants:
 * 1. playGoogleChime() - Upbeat two-tone bubble chime (Google Assistant).
 * 2. playSiriChime()   - Iconic warm double-tone beep (Apple Siri).
 * 3. playAlexaChime()  - Resonant single bell ping (Amazon Alexa).
 * 4. playJujuChime()   - Harmonious rising dual-tone chord (Work OS Juju).
 * 5. playWakeChime(persona) - Unified router.
 * 6. playSuccessChime() - Harmonious major triad when action completes.
 * 7. playDismissChime() - Gentle descending tone on cancel/stop.
 */

let sharedAudioCtx = null;

function getAudioContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
        sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
}

/**
 * 🌟 Google Assistant: Bright, cheerful two-tone bubble pop (E5 -> A5)
 */
export function playGoogleChime() {
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;

        // Tone 1: 659.25 Hz (E5)
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(659.25, now);
        gain1.gain.setValueAtTime(0.14, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.12);

        // Tone 2: 880.00 Hz (A5)
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(880.0, now + 0.08);
        gain2.gain.setValueAtTime(0.18, now + 0.08);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(now + 0.08);
        osc2.stop(now + 0.28);
    } catch {
        // audio context blocked by browser autoplay policy
    }
}

/**
 * 🍎 Siri: Iconic double-tap beep (Low tone -> High tone)
 */
export function playSiriChime() {
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;

        // First beep: 480 Hz (A4-ish)
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(480, now);
        gain1.gain.setValueAtTime(0.13, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.07);

        // Second beep: 800 Hz
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(800, now + 0.09);
        gain2.gain.setValueAtTime(0.15, now + 0.09);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(now + 0.09);
        osc2.stop(now + 0.22);
    } catch {
        // ignore
    }
}

/**
 * 🔵 Alexa: Signature single resonant bell ping with soft overtone
 */
export function playAlexaChime() {
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;

        // Fundamental ping: 830.6 Hz (G#5)
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(830.6, now);
        gain1.gain.setValueAtTime(0.16, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.38);

        // Overtone shimmer: 1661.2 Hz (octave harmonic)
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(1661.2, now);
        gain2.gain.setValueAtTime(0.04, now);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(now);
        osc2.stop(now + 0.18);
    } catch {
        // ignore
    }
}

/**
 * ⚡ Juju Classic: D5 (587.33 Hz) -> A5 (880 Hz)
 */
export function playJujuChime() {
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;

        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(587.33, now);
        gain1.gain.setValueAtTime(0.12, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.16);

        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(880.0, now + 0.07);
        gain2.gain.setValueAtTime(0.16, now + 0.07);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(now + 0.07);
        osc2.stop(now + 0.32);
    } catch {
        // ignore
    }
}

/**
 * Unified Wake Chime Router
 * @param {'google' | 'siri' | 'alexa' | 'juju'} persona
 */
export function playWakeChime(persona = 'google') {
    switch (persona?.toLowerCase()) {
        case 'siri':
            playSiriChime();
            break;
        case 'alexa':
            playAlexaChime();
            break;
        case 'juju':
            playJujuChime();
            break;
        case 'google':
        default:
            playGoogleChime();
            break;
    }
}

/**
 * Harmonious success chime: C5 (523Hz) -> E5 (659Hz) -> G5 (784Hz)
 */
export function playSuccessChime() {
    try {
        const ctx = getAudioContext();
        if (!ctx) return;

        const now = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99];

        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + i * 0.06;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.1, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.22);
        });
    } catch {
        // ignore
    }
}

/**
 * Subtle descending dismiss tone
 */
export function playDismissChime() {
    try {
        const ctx = getAudioContext();
        if (!ctx) return;

        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(293.66, now + 0.15);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
    } catch {
        // ignore
    }
}
