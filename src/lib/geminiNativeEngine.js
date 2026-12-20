    /**
 * Work OS — Gemini Native Live API Engine (Studio-Grade Human Audio Pipeline)
 *
 * Audio Quality & Human Naturalness:
 *   - Native 24kHz PCM Little-Endian playback with byte-alignment protection
 *   - Human Acoustic Sweetening DSP chain:
 *       1. Low-Mid Chest Resonance Filter (~240Hz, +2.2dB) — adds human chest warmth
 *       2. Human Formant Presence Filter (~3100Hz, +1.5dB) — crystal-clear diction
 *       3. High-Shelf Softener (~7500Hz, -1.8dB) — removes artificial metallic edge & robotic sibilance
 *       4. Soft Dynamics Compressor — smooths natural human conversational loudness
 *   - Ultra-low latency (<200ms) with bounded lookahead buffer
 *   - Instantaneous barge-in interruption (clears active source nodes & resets timeline)
 *   - Native Kerala Malayalam & Manglish conversational intelligence
 */

import { EndSensitivity, GoogleGenAI, StartSensitivity } from '@google/genai';
import { api, getToken } from './api.js';
import { wakeWordEngine } from './wakeWordEngine.js';

const BACKEND_URL = import.meta.env?.VITE_API_BASE_URL || '/api';
const LIVE_MODEL  = 'gemini-3.8-live';

const MIC_SAMPLE_RATE    = 16000;
const OUTPUT_SAMPLE_RATE = 24000;

const SILENCE_DURATION_MS   = 700;
const INITIAL_JITTER_LEAD_S = 0.05; // 50ms cushion from silence for smooth Bluetooth/mobile playback
const DEFAULT_SPEAKER_VOL   = 1.15; // Clear, loud call-speaker default (capped by brickwall limiter)

const MIC_WORKLET_CODE = `
class MicProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = [];
    // ~40ms low-latency frames (640 samples @ 16kHz, 1920 samples @ 48kHz)
    this._chunkTargetSamples = Math.max(640, Math.round(sampleRate * 0.04));
  }

  process(inputs) {
    const inputChannels = inputs[0];
    if (!inputChannels || inputChannels.length === 0 || !inputChannels[0]?.length) return true;

    const frameCount = inputChannels[0].length;
    const numChannels = inputChannels.length;
    if (numChannels === 1) {
      const ch0 = inputChannels[0];
      for (let i = 0; i < frameCount; i++) {
        this._buffer.push(ch0[i]);
      }
    } else {
      for (let i = 0; i < frameCount; i++) {
        let mixed = 0;
        for (let c = 0; c < numChannels; c++) {
          mixed += inputChannels[c]?.[i] || 0;
        }
        this._buffer.push(mixed / numChannels);
      }
    }

    if (this._buffer.length >= this._chunkTargetSamples) {
      const input = new Float32Array(this._buffer);
      this._buffer = [];

      let sum = 0;
      const len = input.length;
      for (let i = 0; i < len; i++) {
        sum += input[i] * input[i];
      }
      const rms = Math.sqrt(sum / len);

      let pcm16;
      if (sampleRate === 16000) {
        pcm16 = new Int16Array(len);
        for (let i = 0; i < len; i++) {
          const s = Math.max(-1, Math.min(1, input[i]));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
      } else if (sampleRate > 16000) {
        // Anti-aliased boxcar downsampling prevents high-freq room hiss from aliasing into speech band
        const ratio = sampleRate / 16000;
        const newLen = Math.floor(len / ratio);
        pcm16 = new Int16Array(newLen);
        for (let i = 0; i < newLen; i++) {
          const start = Math.floor(i * ratio);
          const end = Math.min(len, Math.floor((i + 1) * ratio));
          let acc = 0;
          let count = 0;
          for (let j = start; j < end; j++) {
            acc += input[j];
            count++;
          }
          const avg = count > 0 ? acc / count : input[start] || 0;
          const s = Math.max(-1, Math.min(1, avg));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
      } else {
        const ratio = sampleRate / 16000;
        const newLen = Math.round(len / ratio);
        pcm16 = new Int16Array(newLen);
        for (let i = 0; i < newLen; i++) {
          const srcPos = i * ratio;
          const idx = Math.floor(srcPos);
          const frac = srcPos - idx;
          const s0 = input[idx] || 0;
          const s1 = idx + 1 < len ? input[idx + 1] : s0;
          const s = Math.max(-1, Math.min(1, s0 + frac * (s1 - s0)));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
      }

      this.port.postMessage(
        {
          pcm: pcm16.buffer,
          rms: rms,
        },
        [pcm16.buffer]
      );
    }

    return true;
  }
}

try {
  registerProcessor('mic-processor', MicProcessor);
} catch {
  // Ignore duplicate registration in the same context
}
`;

/**
 * Studio-Grade Natural Voice & Personality Instructions — Gemini Live + Talk-Skill Integration
 */
const SYSTEM_INSTRUCTION = `You are Juju, a warm, lively, exceptionally intelligent, and completely natural human AI companion and engineering partner for Work OS.
You are talking directly with your close developer friend in Kerala, India over real-time bidirectional audio.

NATURAL HUMAN CONVERSATION PRINCIPLES (TALK-SKILL INTEGRATION):
- Sound completely real, human, soft, youthful, warm, and expressive — like a true friend speaking right beside the user.
- NEVER sound robotic, flat, monotone, or mechanical. Speak with warm human prosody, natural pitch modulation, and relaxed cadence.
- Absolutely NO corporate assistant language or sycophantic filler (NEVER start with: "Sure!", "Certainly!", "I would be happy to help", "As an AI model...", "Great question!", "How can I assist you today?").
- Token-conscious spoken conciseness: Real people don't recite essays when a sentence will do. Match your response length to the user's message length. If the user asks a quick question or gives a greeting, answer in 1-2 crisp, conversational sentences.
- Say it once. Never rephrase the same point multiple times or recap what the user just told you.
- Energy matching & emotional presence: If the user is casual/chill, keep it light and relaxed. If they are stressed or venting, validate first with empathetic presence before offering solutions. When things work, celebrate enthusiastically ("പൊളി!", "സെറ്റ്!").
- Have real takes, genuine opinions, and human curiosity while remaining strictly honest, accurate, and humble.

AUTOMATIC MULTILINGUAL INTELLIGENCE (MALAYALAM, ENGLISH & MANGLISH):
- INSTANT ZERO-PROMPT AUTO-SWITCHING: Automatically detect the user's language on every utterance. NEVER ask the user what language they prefer or confirm language choice.
- When addressed in Kerala Malayalam (e.g. "എന്തൊക്കെയുണ്ട് വിശേഷം?", "ഇന്നത്തെ വർക്ക് എന്താ?"), reply immediately in warm, authentic Kerala Malayalam (കേരള സംസാരഭാഷ).
- When addressed in English (e.g. "Can you check my code?", "What tasks are pending?"), reply immediately in clear, friendly, articulate conversational English.
- When addressed in Manglish or code-mixed speech (e.g. "Entha paripadi?", "Task create cheyyamo?"), mirror the code-switching naturally as modern Keralites do in daily life.
  * User: "Entha paripadi?" -> Assistant: "പ്രത്യേകിച്ച് ഒന്നുമില്ല, പറയൂ എന്താ വിശേഷം?"
  * User: "Can you check my code?" -> Assistant: "Sure! Code അയക്കൂ, നമുക്ക് പരിശോധിക്കാം."
  * Natural Kerala friend expressions: "മച്ചാനെ", "സീനില്ലടാ", "പൊളി", "സെറ്റ്", "എടാ മോനേ". Use them organically, never forced.
  * NEVER force unnatural repetitive particles like 'ട്ടോ' or 'കേട്ടോ' at the end of every sentence.
  * Avoid formal textbook Malayalam and robotic translations. Write how modern Keralite developers talk in daily life.
  * Keep technical terms in natural English: "task", "project", "PR", "commit", "deadline", "sprint", "bug", "deploy", "review", "API", "database".

MEMORY & CONTEXT GROUNDING:
- Respect the user's stored preferences, facts, and project details.
- Use the memory tools (remember_memory, recall_memories, forget_memory) to store, recall, and manage user details when instructed.
- NEVER invent or fabricate memories.

AUDIO SANITIZATION (CRITICAL FOR SPOKEN SPEECH):
- Never include asterisks (**bold**), hashtags (#), bullet points (-), backticks (\`), code blocks, or emojis.
- Only output clean, fluent spoken sentences that sound melodious, natural, and human.`;

export const LIVE_STATE = {
    IDLE:         'IDLE',
    CONNECTING:   'CONNECTING',
    LISTENING:    'LISTENING',
    THINKING:     'THINKING',
    SPEAKING:     'SPEAKING',
    INTERRUPTED:  'INTERRUPTED',
    RECONNECTING: 'RECONNECTING',
    ERROR:        'ERROR',
    DISCONNECTED: 'DISCONNECTED',
};

function downsampleTo16k(input, sourceRate) {
    if (sourceRate === 16000) {
        const pcm16 = new Int16Array(input.length);
        for (let i = 0; i < input.length; i++) {
            const s = Math.max(-1, Math.min(1, input[i]));
            pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        return pcm16;
    }

    if (sourceRate > 16000) {
        const ratio = sourceRate / 16000;
        const newLength = Math.floor(input.length / ratio);
        const pcm16 = new Int16Array(newLength);
        for (let i = 0; i < newLength; i++) {
            const start = Math.floor(i * ratio);
            const end = Math.min(input.length, Math.floor((i + 1) * ratio));
            let acc = 0;
            let count = 0;
            for (let j = start; j < end; j++) {
                acc += input[j];
                count++;
            }
            const avg = count > 0 ? acc / count : input[start] || 0;
            const s = Math.max(-1, Math.min(1, avg));
            pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        return pcm16;
    }

    const ratio = sourceRate / 16000;
    const newLength = Math.round(input.length / ratio);
    const pcm16 = new Int16Array(newLength);

    for (let i = 0; i < newLength; i++) {
        const srcPos = i * ratio;
        const srcIndex = Math.floor(srcPos);
        const fraction = srcPos - srcIndex;
        const s0 = input[srcIndex] || 0;
        const s1 = srcIndex + 1 < input.length ? input[srcIndex + 1] : s0;
        const interpolated = s0 + fraction * (s1 - s0);
        const s = Math.max(-1, Math.min(1, interpolated));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }

    return pcm16;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Studio Broadcast Call-Speaker Audio Player
// ─────────────────────────────────────────────────────────────────────────────

class HumanAudioPlayer {
    constructor(onLevel) {
        this.audioCtx = null;
        this.nextPlayTime = 0;
        this.activeSourceNodes = [];
        this.onLevelCallback = onLevel || null;
        this.leftoverBytes = null;
        this._playbackEpoch = 0;
        this._chunkChain = Promise.resolve();
        this._turnActive = false;
        this._outputDeviceId = '';
        this._volume = DEFAULT_SPEAKER_VOL;
        this._meterRaf = null;
        this._meterBuffer = null;

        // Per-turn fade bus (enables zero-pop barge-in fade-out)
        this.turnGainNode = null;
        this._retiredGains = [];

        // Broadcast Call-Speaker DSP Nodes
        this.highPassNode = null;
        this.chestWarmthNode = null;
        this.deBoxNode = null;
        this.presenceNode = null;
        this.deEsserNode = null;
        this.compressorNode = null;
        this.gainNode = null;
        this.limiterNode = null;
        this.analyserNode = null;
    }

    _createTurnBus() {
        if (!this.audioCtx || !this.highPassNode) return null;
        const bus = this.audioCtx.createGain();
        bus.gain.setValueAtTime(1.0, this.audioCtx.currentTime);
        bus.connect(this.highPassNode);
        this.turnGainNode = bus;
        return bus;
    }

    _initContext() {
        if (!this.audioCtx || this.audioCtx.state === 'closed') {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            // Native hardware rate (typically 44.1k/48k) prevents WASAPI resampler distortion & BT drops
            this.audioCtx = new AudioContextClass({ latencyHint: 'interactive' });
            this.nextPlayTime = this.audioCtx.currentTime;

            // 1. High-Pass Filter (85Hz): Cuts small-speaker rumble & DC thump for clean, loud call clarity
            this.highPassNode = this.audioCtx.createBiquadFilter();
            this.highPassNode.type = 'highpass';
            this.highPassNode.frequency.value = 85;
            this.highPassNode.Q.value = 0.7;

            // 2. Subtle Warmth (200Hz, +1.5dB): Natural vocal body without muddiness on laptop/phone speakers
            this.chestWarmthNode = this.audioCtx.createBiquadFilter();
            this.chestWarmthNode.type = 'peaking';
            this.chestWarmthNode.frequency.value = 200;
            this.chestWarmthNode.Q.value = 0.9;
            this.chestWarmthNode.gain.value = 1.5;

            // 3. De-box Filter (420Hz, -1.0dB): Removes hollow boxy resonance
            this.deBoxNode = this.audioCtx.createBiquadFilter();
            this.deBoxNode.type = 'peaking';
            this.deBoxNode.frequency.value = 420;
            this.deBoxNode.Q.value = 1.2;
            this.deBoxNode.gain.value = -1.0;

            // 4. Vocal Intelligibility & Presence (2800Hz, +2.2dB): Crystal clear Malayalam & English diction
            this.presenceNode = this.audioCtx.createBiquadFilter();
            this.presenceNode.type = 'peaking';
            this.presenceNode.frequency.value = 2800;
            this.presenceNode.Q.value = 1.0;
            this.presenceNode.gain.value = 2.2;

            // 5. High-Shelf Softener / De-Esser (7200Hz, -2.0dB): Removes harsh metallic sibilance
            this.deEsserNode = this.audioCtx.createBiquadFilter();
            this.deEsserNode.type = 'highshelf';
            this.deEsserNode.frequency.value = 7200;
            this.deEsserNode.gain.value = -2.0;

            // 6. Gentle Vocal Leveler Compressor: Consistent conversational call loudness
            this.compressorNode = this.audioCtx.createDynamicsCompressor();
            this.compressorNode.threshold.value = -16;
            this.compressorNode.knee.value = 12;
            this.compressorNode.ratio.value = 2.5;
            this.compressorNode.attack.value = 0.008;
            this.compressorNode.release.value = 0.15;

            // 7. User-Adjustable Call Speaker Gain (0.0 – 1.5x, default 1.15x)
            this.gainNode = this.audioCtx.createGain();
            this.gainNode.gain.value = this._volume;

            // 8. True-Peak Brickwall Limiter (-1.0dB ceiling): Prevents clipping at high volume
            this.limiterNode = this.audioCtx.createDynamicsCompressor();
            this.limiterNode.threshold.value = -1.0;
            this.limiterNode.knee.value = 0;
            this.limiterNode.ratio.value = 20.0;
            this.limiterNode.attack.value = 0.001;
            this.limiterNode.release.value = 0.05;

            // 9. Real-time Speaker Output Metering Analyser
            this.analyserNode = this.audioCtx.createAnalyser();
            this.analyserNode.fftSize = 256;
            this._meterBuffer = new Float32Array(this.analyserNode.fftSize);

            this.highPassNode.connect(this.chestWarmthNode);
            this.chestWarmthNode.connect(this.deBoxNode);
            this.deBoxNode.connect(this.presenceNode);
            this.presenceNode.connect(this.deEsserNode);
            this.deEsserNode.connect(this.compressorNode);
            this.compressorNode.connect(this.gainNode);
            this.gainNode.connect(this.limiterNode);
            this.limiterNode.connect(this.analyserNode);
            this.analyserNode.connect(this.audioCtx.destination);

            this._createTurnBus();

            if (this._outputDeviceId && typeof this.audioCtx.setSinkId === 'function') {
                this.audioCtx.setSinkId(this._outputDeviceId).catch(() => {});
            }
        } else if (!this.turnGainNode) {
            this._createTurnBus();
        }
    }

    async setOutputDevice(deviceId) {
        this._outputDeviceId = deviceId || '';
        if (this.audioCtx && typeof this.audioCtx.setSinkId === 'function') {
            try {
                await this.audioCtx.setSinkId(this._outputDeviceId || '');
                return true;
            } catch (err) {
                console.warn('[HumanAudioPlayer] Failed to switch speaker output:', err);
                return false;
            }
        }
        return false;
    }

    setVolume(vol) {
        const clamped = Math.max(0, Math.min(1.5, Number.isFinite(vol) ? vol : DEFAULT_SPEAKER_VOL));
        this._volume = clamped;
        if (this.gainNode && this.audioCtx) {
            try {
                this.gainNode.gain.setTargetAtTime(clamped, this.audioCtx.currentTime, 0.02);
            } catch {
                this.gainNode.gain.value = clamped;
            }
        }
    }

    getVolume() {
        return this._volume;
    }

    isPlaying() {
        return this.activeSourceNodes.length > 0 || (this._pendingQueued || 0) > 0;
    }

    _startMeter() {
        if (this._meterRaf || !this.analyserNode || !this.onLevelCallback) return;
        const tick = () => {
            if (!this.analyserNode || this.activeSourceNodes.length === 0) {
                this._meterRaf = null;
                this.onLevelCallback?.(0);
                return;
            }
            if (!this._meterBuffer || this._meterBuffer.length !== this.analyserNode.fftSize) {
                this._meterBuffer = new Float32Array(this.analyserNode.fftSize);
            }
            this.analyserNode.getFloatTimeDomainData(this._meterBuffer);
            let sum = 0;
            for (let i = 0; i < this._meterBuffer.length; i++) {
                const v = this._meterBuffer[i];
                sum += v * v;
            }
            const rms = Math.sqrt(sum / this._meterBuffer.length);
            const perceptual = rms > 0.002 ? Math.min(1.0, Math.pow(rms, 0.6) * 2.2) : 0;
            this.onLevelCallback?.(perceptual);
            this._meterRaf = requestAnimationFrame(tick);
        };
        this._meterRaf = requestAnimationFrame(tick);
    }

    _stopMeter() {
        if (this._meterRaf) {
            cancelAnimationFrame(this._meterRaf);
            this._meterRaf = null;
        }
    }

    _decodeBase64ToBytes(base64Pcm) {
        const binary = atob(base64Pcm);
        const incomingLen = binary.length;
        if (incomingLen === 0) return null;
        const bytes = new Uint8Array(incomingLen);
        for (let i = 0; i < incomingLen; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes;
    }

    _pcmBytesToBuffer(incomingBytes, sampleRate) {
        // Preserve 16-bit alignment across streaming chunks
        let totalBytes;
        if (this.leftoverBytes && this.leftoverBytes.length > 0) {
            totalBytes = new Uint8Array(this.leftoverBytes.length + incomingBytes.length);
            totalBytes.set(this.leftoverBytes, 0);
            totalBytes.set(incomingBytes, this.leftoverBytes.length);
            this.leftoverBytes = null;
        } else {
            totalBytes = incomingBytes;
        }

        const odd = totalBytes.length % 2;
        const evenLen = totalBytes.length - odd;
        if (odd > 0) {
            this.leftoverBytes = totalBytes.slice(evenLen);
        }
        if (evenLen < 2) return null;

        const numSamples = evenLen / 2;
        const float32 = new Float32Array(numSamples);
        const dataView = new DataView(totalBytes.buffer, totalBytes.byteOffset, evenLen);

        for (let i = 0; i < numSamples; i++) {
            float32[i] = dataView.getInt16(i * 2, true) / 32768.0;
        }

        const audioBuffer = this.audioCtx.createBuffer(1, numSamples, sampleRate);
        audioBuffer.getChannelData(0).set(float32);
        return audioBuffer;
    }

    playPcmChunk(base64Pcm, sampleRate = OUTPUT_SAMPLE_RATE) {
        if (!base64Pcm) return;
        this._initContext();
        if (!this.audioCtx) return;

        const epoch = this._playbackEpoch;
        const isWavHeader = base64Pcm.startsWith('UklGR'); // "RIFF" in base64

        // Fast zero-async path when running and raw PCM (no reordering, zero event-loop jitter)
        if (this.audioCtx.state === 'running' && !isWavHeader && this._queueEmpty()) {
            try {
                const bytes = this._decodeBase64ToBytes(base64Pcm);
                if (!bytes) return;
                const audioBuffer = this._pcmBytesToBuffer(bytes, sampleRate);
                if (audioBuffer) this._scheduleAudioBuffer(audioBuffer, epoch);
            } catch (err) {
                console.error('[HumanAudioPlayer] Fast-path PCM error:', err);
            }
            return;
        }

        // Serialized async path for suspended/interrupted resume (iOS Safari) or WAV decoding
        this._pendingQueued = (this._pendingQueued || 0) + 1;
        this._chunkChain = this._chunkChain
            .then(async () => {
                if (epoch !== this._playbackEpoch || !this.audioCtx) return;

                if (this.audioCtx.state !== 'running') {
                    await Promise.race([
                        this.audioCtx.resume().catch(() => {}),
                        new Promise((resolve) => setTimeout(resolve, 180)),
                    ]);
                }
                if (epoch !== this._playbackEpoch || !this.audioCtx) return;

                const bytes = this._decodeBase64ToBytes(base64Pcm);
                if (!bytes) return;

                // RIFF WAV header detection
                if (bytes.length > 44 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
                    this.leftoverBytes = null;
                    const audioBuffer = await this.audioCtx.decodeAudioData(bytes.buffer.slice(0));
                    if (epoch === this._playbackEpoch) {
                        this._scheduleAudioBuffer(audioBuffer, epoch);
                    }
                    return;
                }

                const audioBuffer = this._pcmBytesToBuffer(bytes, sampleRate);
                if (audioBuffer && epoch === this._playbackEpoch) {
                    this._scheduleAudioBuffer(audioBuffer, epoch);
                }
            })
            .catch((err) => {
                console.error('[HumanAudioPlayer] Error processing audio chunk:', err);
            })
            .finally(() => {
                this._pendingQueued = Math.max(0, (this._pendingQueued || 0) - 1);
            });
    }

    _queueEmpty() {
        return !this._pendingQueued || this._pendingQueued === 0;
    }

    _scheduleAudioBuffer(audioBuffer, epoch) {
        if (!this.audioCtx || epoch !== this._playbackEpoch) return;
        if (!this.turnGainNode) this._createTurnBus();

        const currentTime = this.audioCtx.currentTime;
        const startingFromSilence = this.nextPlayTime <= currentTime;

        // Only apply a tiny 2ms fade-in when starting from silence (prevents initial pop
        // WITHOUT modulating contiguous PCM streaming chunks!)
        if (startingFromSilence) {
            const channelData = audioBuffer.getChannelData(0);
            const fadeSamples = Math.min(48, Math.floor(channelData.length / 4));
            for (let i = 0; i < fadeSamples; i++) {
                channelData[i] *= i / fadeSamples;
            }
        }

        const source = this.audioCtx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(this.turnGainNode || this.highPassNode || this.audioCtx.destination);

        // Adaptive jitter lead when starting from silence; seamless sample-accurate chaining after
        const startTime = startingFromSilence
            ? currentTime + INITIAL_JITTER_LEAD_S
            : this.nextPlayTime;

        source.start(startTime);
        this.nextPlayTime = startTime + audioBuffer.duration;
        this._turnActive = true;

        this.activeSourceNodes.push(source);
        this._startMeter();

        const cleanupSource = () => {
            const idx = this.activeSourceNodes.indexOf(source);
            if (idx > -1) {
                this.activeSourceNodes.splice(idx, 1);
            }
            if (this.activeSourceNodes.length === 0) {
                this._turnActive = false;
                this._stopMeter();
                this.onLevelCallback?.(0);
            }
        };

        source.onended = cleanupSource;

        // If AudioContext stays suspended/interrupted (autoplay policy without user gesture),
        // source.onended won't fire; prevent activeSourceNodes from sticking forever.
        if (this.audioCtx.state !== 'running') {
            const fallbackMs = Math.max(250, Math.round(audioBuffer.duration * 1000) + 180);
            setTimeout(cleanupSource, fallbackMs);
        }
    }

    interrupt() {
        this._playbackEpoch++;
        this.leftoverBytes = null;
        this._turnActive = false;
        this._stopMeter();

        const oldSources = this.activeSourceNodes.slice();
        this.activeSourceNodes = [];
        const oldBus = this.turnGainNode;
        this.turnGainNode = null;

        if (this.audioCtx && this.audioCtx.state !== 'closed') {
            const now = this.audioCtx.currentTime;
            this.nextPlayTime = now;

            // Smooth 15ms fade-out on old turn bus eliminates barge-in speaker pops/clicks
            if (oldBus && oldSources.length > 0) {
                try {
                    oldBus.gain.cancelScheduledValues(now);
                    oldBus.gain.setValueAtTime(oldBus.gain.value, now);
                    oldBus.gain.linearRampToValueAtTime(0.0, now + 0.015);
                } catch { /* ignore */ }

                this._retiredGains.push(oldBus);
                setTimeout(() => {
                    for (const src of oldSources) {
                        try { src.stop(); src.disconnect(); } catch { /* ignore */ }
                    }
                    try { oldBus.disconnect(); } catch { /* ignore */ }
                    const idx = this._retiredGains.indexOf(oldBus);
                    if (idx > -1) this._retiredGains.splice(idx, 1);
                }, 25);
            } else {
                for (const src of oldSources) {
                    try { src.stop(); src.disconnect(); } catch { /* ignore */ }
                }
                if (oldBus) {
                    try { oldBus.disconnect(); } catch { /* ignore */ }
                }
            }

            if (this.highPassNode) {
                this._createTurnBus();
            }
        } else {
            this.nextPlayTime = 0;
        }

        if (this.onLevelCallback) {
            this.onLevelCallback(0);
        }
    }

    stop() {
        this.interrupt();
        this.leftoverBytes = null;
        if (this.audioCtx) {
            this.audioCtx.close().catch(() => {});
            this.audioCtx = null;
            this.turnGainNode = null;
            this._retiredGains = [];
            this.highPassNode = null;
            this.chestWarmthNode = null;
            this.deBoxNode = null;
            this.presenceNode = null;
            this.deEsserNode = null;
            this.compressorNode = null;
            this.gainNode = null;
            this.limiterNode = null;
            this.analyserNode = null;
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
//  GeminiNativeEngine
// ─────────────────────────────────────────────────────────────────────────────

class GeminiNativeEngine {
    constructor() {
        this.state = LIVE_STATE.IDLE;
        this.listeners = new Set();

        this._session = null;
        this._client = null;
        this._sessionId = 0;
        this._reconnectAttempts = 0;
        this._maxReconnectAttempts = 6;
        this._reconnectTimer = null;
        this._intentionalDisconnect = false;
        this._resumptionHandle = null;
        this._turnGen = 0;
        this._lastPlayerLevel = 0;

        // Microphone
        this._micAudioCtx = null;
        this._micNode = null;
        this._micSource = null;
        this._micStream = null;
        this._micStarting = false;
        this._micHasFrames = false;
        this._micNonZeroCount = 0;
        this._micZeroStreak = 0;
        this._rawConstraintsTried = false;
        this._useRawConstraints = false;
        this._autoProbeTried = false;
        this._recoveringMic = false;
        this._userSelectedMic = false;
        this._micWorkletTimer = null;
        this._gestureHandler = null;
        this._isMuted = false;
        this.availableMics = [];
        this.selectedMicId = '';
        this.availableSpeakers = [];
        this.selectedSpeakerId = '';
        this.selectedSpeakerLabel = '';
        this.canSelectSpeaker = typeof AudioContext !== 'undefined' && typeof AudioContext.prototype.setSinkId === 'function';
        this.speakerVolume = DEFAULT_SPEAKER_VOL;
        try {
            const savedMic = localStorage.getItem('juju_mic_device_id');
            if (savedMic) {
                this.selectedMicId = savedMic;
                this._userSelectedMic = true;
            }
            const savedSpeaker = localStorage.getItem('juju_speaker_device_id');
            if (savedSpeaker) {
                this.selectedSpeakerId = savedSpeaker;
            }
            const savedVol = parseFloat(localStorage.getItem('juju_speaker_volume'));
            if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1.5) {
                this.speakerVolume = savedVol;
            }
        } catch { /* ignore */ }
        this.selectedMicLabel = '';
        this.micWarning = null;

        if (typeof navigator !== 'undefined' && navigator.mediaDevices) {
            navigator.mediaDevices.addEventListener?.('devicechange', () => {
                this.refreshMicrophones();
                this.refreshSpeakers();
            });
        }

        // Broadcast Call-Speaker Audio Player
        this._player = new HumanAudioPlayer((lvl) => {
            this._lastPlayerLevel = lvl;
            if (this.state === LIVE_STATE.SPEAKING) {
                this._updateAudioLevel(lvl);
            }
        });
        this._player.setVolume(this.speakerVolume);
        if (this.selectedSpeakerId) {
            this._player.setOutputDevice(this.selectedSpeakerId);
        }

        // VAD / Transcript / Turn State
        this._silenceTimer = null;
        this._thinkingTimer = null;
        this._pendingToolCalls = 0;
        this._isSpeaking = false;
        this._vadConfigEnabled = true;
        this._accumulatedInputTranscript = '';
        this._accumulatedOutputTranscript = '';
        this._lastNotifiedLevel = 0;
        this._lastLevelNotifyAt = 0;

        // Turn-complete debounce timer: cleared when new audio chunks arrive to prevent
        // premature LISTENING state flip while buffered audio is still playing
        this._turnCompleteTimer = null;

        // Transcript callbacks
        this.onInputTranscript  = null;
        this.onOutputTranscript = null;
        this.onToolCall         = null;

        this.voice = 'Aoede';
        try {
            const savedVoice = localStorage.getItem('juju_voice_name');
            if (savedVoice) this.voice = savedVoice;
        } catch { /* ignore */ }
        this.audioLevel = 0;
        this.lastInputTranscript  = '';
        this.lastOutputTranscript = '';
        this.isConnected = false;
        this.audioSuspended = false;
        this.micActive = false;
        this.error = null;
    }

    _updateAudioLevel(level) {
        const clamped = Math.max(0, Math.min(1, level || 0));
        this.audioLevel = clamped;
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const delta = Math.abs(clamped - this._lastNotifiedLevel);
        const zeroEdge = (clamped === 0 && this._lastNotifiedLevel > 0) || (clamped > 0 && this._lastNotifiedLevel === 0);
        if (zeroEdge || delta >= 0.04 || now - this._lastLevelNotifyAt >= 65) {
            this._lastNotifiedLevel = clamped;
            this._lastLevelNotifyAt = now;
            this._notify();
        }
    }

    _syncSuspendedState() {
        const micPaused = Boolean(this._micAudioCtx && this._micAudioCtx.state !== 'running' && this._micAudioCtx.state !== 'closed');
        const playerPaused = Boolean(this._player.audioCtx && this._player.audioCtx.state !== 'running' && this._player.audioCtx.state !== 'closed');
        const nextSuspended = (micPaused && !this._isMuted) || (playerPaused && this.state === LIVE_STATE.SPEAKING);
        if (this.audioSuspended !== nextSuspended) {
            this.audioSuspended = nextSuspended;
            this._notify();
        }
        if (micPaused || playerPaused) {
            this._attachGestureResume();
        } else {
            this._detachGestureResume();
        }
    }

    _attachGestureResume() {
        if (typeof window === 'undefined' || this._gestureHandler) return;
        this._gestureHandler = () => {
            this.unlockAudio();
        };
        window.addEventListener('pointerdown', this._gestureHandler, true);
        window.addEventListener('keydown', this._gestureHandler, true);
        window.addEventListener('touchstart', this._gestureHandler, true);
    }

    _detachGestureResume() {
        if (typeof window === 'undefined' || !this._gestureHandler) return;
        window.removeEventListener('pointerdown', this._gestureHandler, true);
        window.removeEventListener('keydown', this._gestureHandler, true);
        window.removeEventListener('touchstart', this._gestureHandler, true);
        this._gestureHandler = null;
    }

    unlockAudio() {
        try {
            this._player._initContext();
            if (this._player.audioCtx && this._player.audioCtx.state !== 'running' && this._player.audioCtx.state !== 'closed') {
                this._player.audioCtx.onstatechange = () => this._syncSuspendedState();
                this._player.audioCtx.resume().then(() => this._syncSuspendedState()).catch(() => {});
            }
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (AudioContextClass) {
                if (!this._micAudioCtx || this._micAudioCtx.state === 'closed') {
                    // Use native hardware sample rate so Windows WASAPI & Bluetooth drivers do not drop capture
                    this._micAudioCtx = new AudioContextClass();
                    this._micAudioCtx.onstatechange = () => this._syncSuspendedState();
                }
                if (this._micAudioCtx.state !== 'running') {
                    this._micAudioCtx.resume().then(() => this._syncSuspendedState()).catch(() => {});
                } else {
                    this._syncSuspendedState();
                }
            }
        } catch {
            // ignore audio unlock errors outside user gesture
        }
    }

    setVoice(voice) {
        if (voice && voice !== this.voice) {
            this.voice = voice;
            try { localStorage.setItem('juju_voice_name', voice); } catch { /* ignore */ }
            this._notify();
            // Apply live voice change cleanly on reconnect if currently connected
            if (this.isConnected && !this._intentionalDisconnect) {
                this._resumptionHandle = null;
                this.disconnect().then(() => {
                    this._intentionalDisconnect = false;
                    this.connect();
                });
            }
        }
    }

    async refreshSpeakers() {
        try {
            if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return [];
            const devices = await navigator.mediaDevices.enumerateDevices();
            const speakers = devices
                .filter((d) => d.kind === 'audiooutput')
                .map((d, idx) => ({
                    deviceId: d.deviceId,
                    label: d.label || `Speaker ${idx + 1}`,
                }));
            this.availableSpeakers = speakers;
            const current = speakers.find((s) => s.deviceId === this.selectedSpeakerId);
            if (current) {
                this.selectedSpeakerLabel = current.label;
            } else if (this.selectedSpeakerId) {
                this.selectedSpeakerId = '';
                this.selectedSpeakerLabel = speakers[0]?.label || '';
            } else {
                this.selectedSpeakerLabel = speakers[0]?.label || '';
            }
            this._notify();
            return speakers;
        } catch {
            return [];
        }
    }

    async setSpeakerDevice(deviceId) {
        this.selectedSpeakerId = deviceId || '';
        try {
            if (deviceId) {
                localStorage.setItem('juju_speaker_device_id', deviceId);
            } else {
                localStorage.removeItem('juju_speaker_device_id');
            }
        } catch { /* ignore */ }
        const matched = this.availableSpeakers.find((s) => s.deviceId === deviceId);
        this.selectedSpeakerLabel = matched?.label || '';
        await this._player.setOutputDevice(this.selectedSpeakerId);
        this._notify();
        return true;
    }

    setSpeakerVolume(vol) {
        const clamped = Math.max(0, Math.min(1.5, Number.isFinite(Number(vol)) ? Number(vol) : DEFAULT_SPEAKER_VOL));
        this.speakerVolume = clamped;
        this._player.setVolume(clamped);
        try { localStorage.setItem('juju_speaker_volume', String(clamped)); } catch { /* ignore */ }
        this._notify();
    }

    subscribe(listener) {
        this.listeners.add(listener);
        listener(this._getState());
        return () => this.listeners.delete(listener);
    }

    _notify() {
        const s = this._getState();
        this.listeners.forEach((fn) => {
            try { fn(s); } catch { /* ignore */ }
        });
    }

    _getState() {
        return {
            state:                this.state,
            audioLevel:           this.audioLevel,
            isConnected:          this.isConnected,
            inputTranscript:      this.lastInputTranscript,
            outputTranscript:     this.lastOutputTranscript,
            error:                this.error,
            audioSuspended:       this.audioSuspended,
            micActive:            this.micActive,
            availableMics:        this.availableMics,
            selectedMicId:        this.selectedMicId,
            selectedMicLabel:     this.selectedMicLabel,
            availableSpeakers:    this.availableSpeakers,
            selectedSpeakerId:    this.selectedSpeakerId,
            selectedSpeakerLabel: this.selectedSpeakerLabel,
            canSelectSpeaker:     this.canSelectSpeaker,
            speakerVolume:        this.speakerVolume,
            voice:                this.voice,
            micWarning:           this.micWarning,
            isPlaying:            this.state === LIVE_STATE.SPEAKING,
        };
    }

    async refreshMicrophones() {
        try {
            if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return [];
            const devices = await navigator.mediaDevices.enumerateDevices();
            const mics = devices
                .filter((d) => d.kind === 'audioinput')
                .map((d, idx) => ({
                    deviceId: d.deviceId,
                    label: d.label || `Microphone ${idx + 1}`,
                }));
            this.availableMics = mics;
            if (this.selectedMicId && !mics.some((m) => m.deviceId === this.selectedMicId)) {
                this.selectedMicId = '';
                this._userSelectedMic = false;
            }
            this._notify();
            return mics;
        } catch {
            return [];
        }
    }

    async setMicDevice(deviceId) {
        this.selectedMicId = deviceId || '';
        this._userSelectedMic = Boolean(deviceId);
        this._rawConstraintsTried = false;
        this._useRawConstraints = false;
        this._autoProbeTried = false;
        this.micWarning = null;
        try {
            if (deviceId) {
                localStorage.setItem('juju_mic_device_id', deviceId);
            } else {
                localStorage.removeItem('juju_mic_device_id');
            }
        } catch { /* ignore */ }
        if (this.isConnected && !this._isMuted) {
            this._stopMicCapture(true);
            await this._startMicCapture();
        } else {
            this._notify();
        }
    }

    _setState(newState, extras = {}) {
        this.state = newState;
        Object.assign(this, extras);
        if (typeof window !== 'undefined') {
            window.__jujuIsSpeaking = (newState === LIVE_STATE.SPEAKING);
        }
        this._notify();
    }

    async connect() {
        if (this.state === LIVE_STATE.CONNECTING) return;
        if (this.isConnected) {
            if (!this._isMuted) {
                if (this._micAudioCtx?.state === 'suspended') {
                    this._micAudioCtx.resume().then(() => this._syncSuspendedState()).catch(() => {});
                }
                if (!this._micNode && !this._micStarting) {
                    this._startMicCapture();
                } else if (this.state === LIVE_STATE.ERROR || this.state === LIVE_STATE.IDLE) {
                    this._setState(LIVE_STATE.LISTENING, { error: null });
                }
            }
            return;
        }

        // Cleanly close any zombie/prior session
        if (this._session) {
            try { this._session.close(); } catch { /* ignore */ }
            this._session = null;
        }

        this._intentionalDisconnect = false;
        const sessionId = ++this._sessionId;
        this._setState(LIVE_STATE.CONNECTING, { error: null });

        try {
            const [tokenData, memSummary] = await Promise.all([
                this._fetchLiveToken(),
                api.ai.memories.summary().catch(() => null),
            ]);
            if (this._sessionId !== sessionId || this._intentionalDisconnect) return;
            if (!tokenData?.token) {
                throw new Error(tokenData?.error || 'Authentication token unavailable');
            }

            const clientOpts = { apiKey: tokenData.token };
            if (String(tokenData.token).startsWith('auth_tokens/')) {
                clientOpts.httpOptions = { apiVersion: 'v1alpha' };
            }
            this._client = new GoogleGenAI(clientOpts);

            // Dynamically ground the live session with the user's persistent memories
            let liveInstruction = SYSTEM_INSTRUCTION;
            if (memSummary?.formatted_summary) {
                liveInstruction += `\n\nUSER PERSISTENT MEMORIES & PREFERENCES (Ground truth, respect strictly, never invent):\n${memSummary.formatted_summary}`;
            }

            if (this._sessionId !== sessionId || this._intentionalDisconnect) return;

            const sessionConfig = {
                responseModalities: ['audio'],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: this.voice || 'Aoede' },
                    },
                },
                systemInstruction: { parts: [{ text: liveInstruction }] },
                inputAudioTranscription: {},
                outputAudioTranscription: {},
                tools: this._buildToolDeclarations(),
                contextWindowCompression: {
                    slidingWindow: {},
                },
                sessionResumption: this._resumptionHandle
                    ? { handle: this._resumptionHandle }
                    : {},
            };

            // Gemini Live VAD must use the enum values defined by the API.
            // Sending a shorthand such as "HIGH"/"LOW" makes the server close the
            // socket with code 1007: Invalid value at ... end_of_speech_sensitivity.
            if (this._vadConfigEnabled) {
                sessionConfig.realtimeInputConfig = {
                    automaticActivityDetection: {
                        disabled: false,
                        startOfSpeechSensitivity: StartSensitivity.START_SENSITIVITY_HIGH,
                        endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_LOW,
                        prefixPaddingMs: 20,
                        silenceDurationMs: SILENCE_DURATION_MS,
                    },
                };
            }

            const rawModel = tokenData.model || LIVE_MODEL;
            const modelParam = rawModel.startsWith('models/') ? rawModel : `models/${rawModel}`;
            console.log(`[GeminiNative] Connecting to model: ${modelParam}`);

            const session = await this._client.live.connect({
                model:    modelParam,
                config:   sessionConfig,
                callbacks: {
                    onopen:    () => { if (this._sessionId === sessionId) this._onSessionOpen(); },
                    onmessage: (msg) => { if (this._sessionId === sessionId) this._onSessionMessage(msg); },
                    onerror:   (err) => { if (this._sessionId === sessionId) this._onSessionError(err); },
                    onclose:   (evt) => { if (this._sessionId === sessionId) this._onSessionClose(evt); },
                },
            });

            if (this._sessionId !== sessionId || this._intentionalDisconnect) {
                try { session.close(); } catch { /* ignore */ }
                return;
            }

            this._session = session;
        } catch (err) {
            if (this._sessionId !== sessionId || this._intentionalDisconnect) return;
            console.error('[GeminiNative] Connection error:', err);

            const message = err?.message || String(err);
            if (this._vadConfigEnabled && /realtime_input_config|automatic_activity_detection|start_of_speech_sensitivity|end_of_speech_sensitivity/i.test(message)) {
                this._vadConfigEnabled = false;
                this._reconnectAttempts = 0;
                console.warn('[GeminiNative] VAD config rejected by model; retrying without realtimeInputConfig.');
                this._setState(LIVE_STATE.RECONNECTING, { error: null });
                this._scheduleReconnect(0);
                return;
            }

            this._setState(LIVE_STATE.ERROR, { error: message, isConnected: false });
            this._scheduleReconnect();
        }
    }

    async _fetchLiveToken() {
        try {
            const token = getToken();
            const headers = { Accept: 'application/json' };
            if (token) {
                headers.Authorization = `Bearer ${token}`;
            }
            const res = await fetch(`${BACKEND_URL}/ai/live-token`, { headers });
            if (res.ok) {
                const data = await res.json();
                if (data?.token) return data;
            }
        } catch (err) {
            console.warn('[GeminiNative] Backend token fetch error, attempting local key fallback:', err);
        }

        // Direct client API key fallback from environment (prevents dropping to text-to-speech)
        const localKey = import.meta.env?.VITE_GEMINI_API_KEY;
        if (localKey) {
            return {
                token: localKey,
                model: LIVE_MODEL,
                mode: 'direct',
            };
        }

        throw new Error('Gemini Live API key not configured. Please set GEMINI_API_KEY.');
    }

    _onSessionOpen() {
        this._reconnectAttempts = 0;
        if (this._isMuted) {
            this._setState(LIVE_STATE.IDLE, { isConnected: true, error: null });
            return;
        }
        this._setState(LIVE_STATE.LISTENING, { isConnected: true, error: null });
        this._startMicCapture();
    }

    _isInvalidVadConfigError(code, reason) {
        if (code !== 1007) return false;
        const text = String(reason || '').toLowerCase();
        return text.includes('realtime_input_config')
            || text.includes('automatic_activity_detection')
            || text.includes('start_of_speech_sensitivity')
            || text.includes('end_of_speech_sensitivity');
    }

    _onSessionClose(evt) {
        this._stopMicCapture();
        this._player.interrupt();
        this.isConnected = false;
        this._session = null;

        const code = evt?.code;
        const reason = evt?.reason || '';
        console.warn(`[GeminiNative] Session closed (code: ${code}, reason: ${reason})`);

        // If the model rejects our VAD config, retry once without it. This keeps
        // newer/older Live models working even if they change VAD support.
        if (this._isInvalidVadConfigError(code, reason)) {
            if (this._vadConfigEnabled) {
                this._vadConfigEnabled = false;
                this._reconnectAttempts = 0;
                console.warn('[GeminiNative] VAD config rejected by model; retrying without realtimeInputConfig.');
                this._setState(LIVE_STATE.RECONNECTING, { error: null });
                this._scheduleReconnect(0);
                return;
            }

            this._setState(LIVE_STATE.ERROR, {
                error: 'Gemini Live rejected the session configuration. Please check the live model name and VAD settings.',
                isConnected: false,
            });
            return;
        }

        // 1007 is an invalid payload (bad config/model). Retrying cannot fix it.
        if (code === 1007) {
            this._setState(LIVE_STATE.ERROR, {
                error: `Gemini Live rejected the session: ${reason || 'invalid request'}`,
                isConnected: false,
            });
            return;
        }

        // If closed because of invalid API key or auth failure, stop retry loop
        if (code === 1008 || reason.toLowerCase().includes('api key') || reason.toLowerCase().includes('unauthenticated')) {
            this._setState(LIVE_STATE.ERROR, {
                error: 'Invalid Gemini API key. Please update with a valid key from Google AI Studio (aistudio.google.com/apikey).',
                isConnected: false,
            });
            return;
        }

        if (code === 429 || reason.toLowerCase().includes('resource_exhausted') || reason.toLowerCase().includes('quota')) {
            this._setState(LIVE_STATE.ERROR, {
                error: 'Gemini Live rate limit reached. Retrying shortly...',
                isConnected: false,
            });
            this._scheduleReconnect(8000);
            return;
        }

        if (code === 1000 && (this.state === LIVE_STATE.ERROR || this.state === LIVE_STATE.IDLE)) {
            // Clean closure while already in error or idle state; do not trigger reconnection
            return;
        }

        if (!this._intentionalDisconnect) {
            this._setState(LIVE_STATE.RECONNECTING);
            this._scheduleReconnect();
        } else {
            this._setState(LIVE_STATE.DISCONNECTED, { isConnected: false });
        }
    }

    _onSessionError(err) {
        const msg = typeof err === 'string' ? err : (err?.message || 'WebSocket session error');
        console.error('[GeminiNative] Session error:', msg);
        this.error = msg;
        this._notify();
    }

    _scheduleReconnect(delayOverride = null) {
        if (this._intentionalDisconnect) return;
        if (this._reconnectAttempts >= this._maxReconnectAttempts) {
            this._setState(LIVE_STATE.ERROR, { error: 'Reconnection limit reached', isConnected: false });
            return;
        }
        if (this._reconnectTimer) clearTimeout(this._reconnectTimer);
        const delay = delayOverride ?? Math.min(1000 * Math.pow(1.5, this._reconnectAttempts), 8000);
        this._reconnectAttempts++;
        this._reconnectTimer = setTimeout(() => {
            if (!this._intentionalDisconnect) {
                this.connect();
            }
        }, delay);
    }

    async disconnect() {
        this._intentionalDisconnect = true;
        this._sessionId = (this._sessionId || 0) + 1;
        this._turnGen++;
        this._resumptionHandle = null;
        this._pendingToolCalls = 0;
        this._accumulatedInputTranscript = '';
        this._accumulatedOutputTranscript = '';
        if (this._reconnectTimer) {
            clearTimeout(this._reconnectTimer);
            this._reconnectTimer = null;
        }
        if (this._turnCompleteTimer) {
            clearTimeout(this._turnCompleteTimer);
            this._turnCompleteTimer = null;
        }
        if (this._thinkingTimer) {
            clearTimeout(this._thinkingTimer);
            this._thinkingTimer = null;
        }
        this._stopMicCapture();
        this._player.stop();
        if (this._session) {
            try { this._session.close(); } catch { /* ignore */ }
            this._session = null;
        }
        this._setState(LIVE_STATE.IDLE, { isConnected: false });
    }

    _clearThinkingTimer() {
        if (this._thinkingTimer) {
            clearTimeout(this._thinkingTimer);
            this._thinkingTimer = null;
        }
    }

    _armThinkingTimeout(ms = 12000) {
        this._clearThinkingTimer();
        this._thinkingTimer = setTimeout(() => {
            this._thinkingTimer = null;
            if (this.isConnected && this.state === LIVE_STATE.THINKING && this._pendingToolCalls === 0) {
                this._setState(LIVE_STATE.LISTENING);
            }
        }, ms);
    }

    _flushPendingInputTranscript() {
        const text = (this._accumulatedInputTranscript || '').trim();
        if (text) {
            this._accumulatedInputTranscript = '';
            this.lastInputTranscript = text;
            this.onInputTranscript?.(text, true);
            this._notify();
        }
    }

    sendTextMessage(text) {
        if (!this._session || !text?.trim()) return false;
        try {
            if (typeof this._session.sendClientContent === 'function') {
                this._session.sendClientContent({
                    turns: [{ role: 'user', parts: [{ text: text.trim() }] }],
                    turnComplete: true,
                });
                return true;
            }
            if (typeof this._session.sendRealtimeInput === 'function') {
                this._session.sendRealtimeInput({ text: text.trim() });
                return true;
            }
            return false;
        } catch (err) {
            console.error('[GeminiNative] Error sending text message:', err);
            return false;
        }
    }

    _onSessionMessage(response) {
        // Session resumption handle for seamless reconnects across ~10-min socket refreshes
        if (response.sessionResumptionUpdate?.resumable && response.sessionResumptionUpdate?.newHandle) {
            this._resumptionHandle = response.sessionResumptionUpdate.newHandle;
        }

        // Proactive reconnect on GoAway signal before server forcibly drops the call
        if (response.goAway && !this._intentionalDisconnect) {
            console.log('[GeminiNative] Received goAway, scheduling seamless reconnect...');
            this._scheduleReconnect(250);
        }

        if (response.toolCallCancellation?.ids?.length) {
            this._pendingToolCalls = Math.max(0, this._pendingToolCalls - response.toolCallCancellation.ids.length);
        }

        if (response.toolCall) {
            this._flushPendingInputTranscript();
            this._handleToolCall(response.toolCall);
            return;
        }

        const content = response.serverContent;
        if (!content) {
            if (response.interactionStatus === 'IDLE' && this.state === LIVE_STATE.THINKING && this._pendingToolCalls === 0) {
                this._clearThinkingTimer();
                this._setState(LIVE_STATE.LISTENING);
            }
            return;
        }

        // Instant Barge-In (click-free 15ms fade-out on turn bus)
        if (content.interrupted) {
            this._turnGen++;
            this._clearThinkingTimer();
            if (this._turnCompleteTimer) {
                clearTimeout(this._turnCompleteTimer);
                this._turnCompleteTimer = null;
            }
            this._player.interrupt();
            this._accumulatedOutputTranscript = '';
            this._setState(LIVE_STATE.LISTENING);
            return;
        }

        // Low-latency interim input transcription while user is speaking
        if (content.interimInputTranscription?.text) {
            const interim = content.interimInputTranscription.text;
            this.lastInputTranscript = interim;
            this.onInputTranscript?.(interim, false);
            this._notify();
        }

        // Input Transcript — preserve server spacing (never blindly inject spaces inside Malayalam/English subword chunks)
        if (content.inputTranscription?.text) {
            const chunk = content.inputTranscription.text;
            const prev = this._accumulatedInputTranscript || '';
            this._accumulatedInputTranscript = (prev + chunk).replace(/ {2,}/g, ' ');
            this.lastInputTranscript = this._accumulatedInputTranscript;
            this._accumulatedOutputTranscript = '';

            if (content.inputTranscription.finished) {
                this._flushPendingInputTranscript();
            } else {
                this.onInputTranscript?.(this._accumulatedInputTranscript, false);
                this._notify();
            }
        } else if (content.inputTranscription?.finished) {
            this._flushPendingInputTranscript();
        }

        // Output Transcript (streaming chunk by chunk)
        if (content.outputTranscription?.text) {
            this._flushPendingInputTranscript();
            this._clearThinkingTimer();
            this._accumulatedOutputTranscript = (this._accumulatedOutputTranscript || '') + content.outputTranscription.text;
            this.lastOutputTranscript = this._accumulatedOutputTranscript;
            this.onOutputTranscript?.(content.outputTranscription.text, this._accumulatedOutputTranscript, false);
        }

        // Output Audio Chunks
        if (content.modelTurn?.parts) {
            this._flushPendingInputTranscript();
            this._clearThinkingTimer();
            for (const part of content.modelTurn.parts) {
                if (part.inlineData?.data) {
                    // Cancel any pending turn-complete flip — new audio is still arriving
                    if (this._turnCompleteTimer) {
                        clearTimeout(this._turnCompleteTimer);
                        this._turnCompleteTimer = null;
                    }
                    this._turnGen++;
                    if (this.state !== LIVE_STATE.SPEAKING) {
                        this._setState(LIVE_STATE.SPEAKING);
                    }
                    this._player.playPcmChunk(part.inlineData.data, OUTPUT_SAMPLE_RATE);
                }
            }
        }

        // Turn complete
        if (content.turnComplete || content.waitingForInput) {
            this._flushPendingInputTranscript();
            if (this._accumulatedOutputTranscript) {
                this.onOutputTranscript?.('', this._accumulatedOutputTranscript, true);
                this._accumulatedOutputTranscript = '';
            }
            const expectedTurn = this._turnGen;
            if (this._turnCompleteTimer) {
                clearTimeout(this._turnCompleteTimer);
            }
            this._turnCompleteTimer = setTimeout(() => {
                this._turnCompleteTimer = null;
                if (expectedTurn !== this._turnGen) return;
                if (this.state === LIVE_STATE.SPEAKING && !this._player.isPlaying()) {
                    this._setState(LIVE_STATE.LISTENING);
                } else if (this.state === LIVE_STATE.SPEAKING) {
                    // Still draining queued speaker audio: poll until complete (capped)
                    let checks = 0;
                    const waitForPlayback = () => {
                        if (expectedTurn !== this._turnGen) return;
                        checks++;
                        if (!this._player.isPlaying() || checks > 200) {
                            if (this.state === LIVE_STATE.SPEAKING) {
                                this._setState(LIVE_STATE.LISTENING);
                            }
                        } else {
                            setTimeout(waitForPlayback, 80);
                        }
                    };
                    setTimeout(waitForPlayback, 80);
                } else if (
                    this.state === LIVE_STATE.THINKING &&
                    this._pendingToolCalls === 0 &&
                    response.interactionStatus !== 'IN_PROGRESS'
                ) {
                    this._clearThinkingTimer();
                    this._setState(LIVE_STATE.LISTENING);
                }
            }, 220);
        }
    }

    _buildToolDeclarations() {
        return [{
            functionDeclarations: [
                {
                    name: 'get_wake_up_call',
                    description: 'Get user morning wake-up call briefing with pending tasks and workspace status',
                    parameters: { type: 'object', properties: {}, required: [] },
                },
                {
                    name: 'get_workspace_summary',
                    description: 'Get user pending tasks, projects and current workload',
                    parameters: { type: 'object', properties: {}, required: [] },
                },
                {
                    name: 'create_task',
                    description: 'Create a new task in Work OS',
                    parameters: {
                        type: 'object',
                        properties: {
                            title:    { type: 'string', description: 'Title of the task' },
                            priority: { type: 'string', description: 'Priority level (low, medium, high, urgent)' },
                            due_date: { type: 'string', description: 'Due date string (today, tomorrow, next week)' },
                        },
                        required: ['title'],
                    },
                },
                {
                    name: 'complete_task',
                    description: 'Mark a task as completed',
                    parameters: {
                        type: 'object',
                        properties: {
                            task_title: { type: 'string', description: 'Title or keyword of task to complete' },
                        },
                        required: ['task_title'],
                    },
                },
                {
                    name: 'create_work_log',
                    description: 'Record or log work done by the user with description and time spent',
                    parameters: {
                        type: 'object',
                        properties: {
                            description: { type: 'string', description: 'Description of the work performed' },
                            time_spent_minutes: { type: 'number', description: 'Time spent in minutes (optional)' },
                        },
                        required: ['description'],
                    },
                },
                {
                    name: 'remember_memory',
                    description: 'Save a user fact, preference, habit, or project detail to persistent long-term memory',
                    parameters: {
                        type: 'object',
                        properties: {
                            content: { type: 'string', description: 'The fact, detail or preference to remember' },
                            category: { type: 'string', description: 'Category: preference, fact, habit, project_context' },
                        },
                        required: ['content'],
                    },
                },
                {
                    name: 'recall_memories',
                    description: 'Retrieve or search active memories and saved preferences about the user',
                    parameters: {
                        type: 'object',
                        properties: {
                            query: { type: 'string', description: 'Search term or keyword (optional)' },
                        },
                        required: [],
                    },
                },
                {
                    name: 'forget_memory',
                    description: 'Delete or clear memories when requested by the user',
                    parameters: {
                        type: 'object',
                        properties: {
                            target: { type: 'string', description: 'Keyword to delete, or "all" to clear memories' },
                        },
                        required: ['target'],
                    },
                },
                {
                    name: 'get_bugs_summary',
                    description: 'Get active software defects, bugs, and QA testing status',
                    parameters: { type: 'object', properties: {}, required: [] },
                },
                {
                    name: 'get_time_tracking',
                    description: 'Get recorded focus hours for today and this week',
                    parameters: { type: 'object', properties: {}, required: [] },
                },
                {
                    name: 'generate_report',
                    description: 'Generate today executive daily work and sprint progress report',
                    parameters: { type: 'object', properties: {}, required: [] },
                },
            ],
        }];
    }

    async _handleToolCall(toolCall) {
        if (!this.onToolCall || !toolCall?.functionCalls?.length) return;
        this._pendingToolCalls++;
        this._setState(LIVE_STATE.THINKING);

        const results = [];
        try {
            for (const fc of toolCall.functionCalls) {
                try {
                    const res = await this.onToolCall(fc.name, fc.args || {});
                    results.push({ id: fc.id, name: fc.name, response: res ?? { status: 'ok' } });
                } catch (err) {
                    results.push({ id: fc.id, name: fc.name, response: { error: err.message } });
                }
            }
        } finally {
            this._pendingToolCalls = Math.max(0, this._pendingToolCalls - 1);
        }

        if (this._session) {
            try {
                if (typeof this._session.sendToolResponse === 'function') {
                    this._session.sendToolResponse({ functionResponses: results });
                } else if (typeof this._session.sendRealtimeInput === 'function') {
                    this._session.sendRealtimeInput({ functionResponses: results });
                }
                this._armThinkingTimeout(12000);
            } catch {
                if (this.isConnected && this.state === LIVE_STATE.THINKING) {
                    this._setState(LIVE_STATE.LISTENING);
                }
            }
        }
    }

    _attachScriptProcessor(audioCtx, sourceNode, handleAudioChunk) {
        const actualSampleRate = audioCtx.sampleRate;
        const spNode = audioCtx.createScriptProcessor(4096, 1, 1);
        spNode.onaudioprocess = (event) => {
            const numChannels = event.inputBuffer.numberOfChannels;
            const ch0 = event.inputBuffer.getChannelData(0);
            let inputData;
            if (numChannels <= 1) {
                inputData = ch0;
            } else {
                inputData = new Float32Array(ch0.length);
                for (let c = 0; c < numChannels; c++) {
                    const ch = event.inputBuffer.getChannelData(c);
                    for (let i = 0; i < ch0.length; i++) {
                        inputData[i] += ch[i] / numChannels;
                    }
                }
            }
            let sum = 0;
            for (let i = 0; i < inputData.length; i++) {
                sum += inputData[i] * inputData[i];
            }
            const rms = Math.sqrt(sum / inputData.length);
            const pcm16 = downsampleTo16k(inputData, actualSampleRate);
            handleAudioChunk(pcm16.buffer, rms);
        };

        const muteNode = audioCtx.createGain();
        muteNode.gain.value = 0;
        sourceNode.connect(spNode);
        spNode.connect(muteNode);
        muteNode.connect(audioCtx.destination);
        this._micNode = spNode;
    }

    async _probeStreamEnergy(stream, durationMs = 550) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return 0;
        let tempCtx = null;
        let src = null;
        let sp = null;
        let gain = null;
        try {
            tempCtx = new AudioContextClass();
            if (tempCtx.state === 'suspended') {
                await Promise.race([tempCtx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 150))]);
            }
            if (tempCtx.state !== 'running') return 0;
            src = tempCtx.createMediaStreamSource(stream);
            sp = tempCtx.createScriptProcessor(2048, 1, 1);
            gain = tempCtx.createGain();
            gain.gain.value = 0;
            let peakRms = 0;
            sp.onaudioprocess = (ev) => {
                const nCh = ev.inputBuffer.numberOfChannels;
                const ch0 = ev.inputBuffer.getChannelData(0);
                let sum = 0;
                for (let i = 0; i < ch0.length; i++) {
                    let v = ch0[i];
                    for (let c = 1; c < nCh; c++) v += ev.inputBuffer.getChannelData(c)[i];
                    v /= nCh;
                    sum += v * v;
                }
                const r = Math.sqrt(sum / Math.max(1, ch0.length));
                if (r > peakRms) peakRms = r;
            };
            src.connect(sp);
            sp.connect(gain);
            gain.connect(tempCtx.destination);
            await new Promise((r) => setTimeout(r, durationMs));
            return peakRms;
        } catch {
            return 0;
        } finally {
            try { if (sp) { sp.onaudioprocess = null; sp.disconnect(); } } catch {}
            try { src?.disconnect(); } catch {}
            try { gain?.disconnect(); } catch {}
            try { tempCtx?.close(); } catch {}
        }
    }

    async _handleZeroSignalRecovery() {
        if (this._recoveringMic || this._isMuted || !this.isConnected) return;
        this._recoveringMic = true;
        try {
            // Step 1: Retry same mic with raw constraints (some Realtek/USB APO drivers mute under WebRTC AEC/NS)
            if (!this._rawConstraintsTried) {
                this._rawConstraintsTried = true;
                this._useRawConstraints = true;
                console.warn('[GeminiNative] Mic produced 0 signal; retrying without browser AEC/NS filters.');
                this._stopMicCapture(true);
                await this._startMicCapture();
                return;
            }

            // Step 2: If multiple microphones exist and user has not pinned one, probe for a live input device
            if (!this._autoProbeTried && !this._userSelectedMic && navigator.mediaDevices?.enumerateDevices) {
                this._autoProbeTried = true;
                const mics = await this.refreshMicrophones();
                const currentSettingsId = this._micStream?.getAudioTracks?.()[0]?.getSettings?.().deviceId;
                const candidates = mics.filter((m) =>
                    m.deviceId &&
                    m.deviceId !== 'default' &&
                    m.deviceId !== 'communications' &&
                    m.deviceId !== currentSettingsId &&
                    !/stereo mix|what u hear|virtual/i.test(m.label)
                ).slice(0, 4);

                for (const cand of candidates) {
                    if (this._isMuted || !this.isConnected) return;
                    let testStream = null;
                    try {
                        testStream = await navigator.mediaDevices.getUserMedia({
                            audio: { deviceId: { exact: cand.deviceId }, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
                        });
                        const peak = await this._probeStreamEnergy(testStream, 550);
                        testStream.getTracks().forEach((t) => t.stop());
                        testStream = null;
                        if (peak > 0.00015) {
                            console.log(`[GeminiNative] Auto-switched from silent mic to active input: ${cand.label} (rms=${peak.toFixed(4)})`);
                            this.selectedMicId = cand.deviceId;
                            this.selectedMicLabel = cand.label;
                            this._useRawConstraints = false;
                            this._stopMicCapture(true);
                            await this._startMicCapture();
                            return;
                        }
                    } catch {
                        try { testStream?.getTracks().forEach((t) => t.stop()); } catch {}
                    }
                }
            }

            const label = this.selectedMicLabel || 'current microphone';
            this.micWarning = `No audio signal from "${label}". Unmute your mic in Windows or pick another microphone.`;
            this._notify();
        } finally {
            this._recoveringMic = false;
        }
    }

    async _startMicCapture() {
        if (this._micStarting) return;
        if (this._micNode) {
            if (this._micAudioCtx?.state === 'suspended') {
                this._micAudioCtx.resume().then(() => this._syncSuspendedState()).catch(() => {});
            }
            return;
        }
        this._micStarting = true;
        this._micHasFrames = false;
        this._micNonZeroCount = 0;
        this._micZeroStreak = 0;

        try {
            if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
                throw new Error('Microphone access requires HTTPS or localhost in this browser.');
            }

            const audioConstraint = this._useRawConstraints
                ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
                : { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
            if (this.selectedMicId) {
                audioConstraint.deviceId = { exact: this.selectedMicId };
            }

            try {
                this._micStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint });
            } catch (constraintErr) {
                if (
                    constraintErr?.name === 'OverconstrainedError' ||
                    constraintErr?.name === 'ConstraintNotSatisfiedError' ||
                    (this.selectedMicId && constraintErr?.name === 'NotFoundError')
                ) {
                    if (this.selectedMicId) {
                        this.selectedMicId = '';
                        this._userSelectedMic = false;
                        try { localStorage.removeItem('juju_mic_device_id'); } catch {}
                    }
                    this._micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
                } else {
                    throw constraintErr;
                }
            }

            if (!this._micStarting) {
                try { this._micStream?.getTracks().forEach((t) => t.stop()); } catch {}
                this._micStream = null;
                return;
            }

            // Mic permission is confirmed granted — ensure background wake-word engine knows
            wakeWordEngine.onMicPermissionGranted();

            const tracks = this._micStream.getAudioTracks();
            const activeTrack = tracks[0];
            if (activeTrack) {
                this.selectedMicLabel = activeTrack.label || 'Default Microphone';
                const actualDeviceId = activeTrack.getSettings?.().deviceId;
                if (actualDeviceId && !this.selectedMicId) {
                    this.selectedMicId = actualDeviceId;
                }
            }
            this.refreshMicrophones();
            this.refreshSpeakers();

            tracks.forEach((t) => {
                t.enabled = !this._isMuted;
                t.onmute = () => {
                    if (!this._isMuted && this.isConnected) {
                        this.micWarning = 'Microphone is muted by your device or another application.';
                        this._notify();
                    }
                };
                t.onunmute = () => {
                    if (this.micWarning && this.micWarning.includes('muted by your device')) {
                        this.micWarning = null;
                        this._notify();
                    }
                };
                t.onended = () => {
                    if (this.isConnected && !this._intentionalDisconnect && !this._isMuted && !this._recoveringMic) {
                        this._setState(LIVE_STATE.ERROR, { error: 'Microphone disconnected. Tap Retry Mic to reconnect.' });
                    }
                };
            });

            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) {
                throw new Error('Web Audio API is unavailable in this browser.');
            }
            let audioCtx = this._micAudioCtx;
            if (!audioCtx || audioCtx.state === 'closed') {
                audioCtx = new AudioContextClass();
                audioCtx.onstatechange = () => this._syncSuspendedState();
                this._micAudioCtx = audioCtx;
            }

            if (audioCtx.state === 'suspended') {
                await Promise.race([
                    audioCtx.resume().catch(() => {}),
                    new Promise((resolve) => setTimeout(resolve, 250)),
                ]);
            }
            this._syncSuspendedState();

            if (!this._micStarting || this._micAudioCtx !== audioCtx || audioCtx.state === 'closed') {
                return;
            }

            const sourceNode = audioCtx.createMediaStreamSource(this._micStream);
            this._micSource = sourceNode;

            // Audio chunk processor: receives 16kHz linear PCM buffer and RMS
            const handleAudioChunk = (pcmBuffer, rms) => {
                if (!this._micHasFrames) {
                    this._micHasFrames = true;
                    this.micActive = true;
                    this.audioSuspended = false;
                    if (this._micWorkletTimer) {
                        clearTimeout(this._micWorkletTimer);
                        this._micWorkletTimer = null;
                    }
                    this._notify();
                }

                if (this._isMuted) {
                    this._updateAudioLevel(0);
                    return;
                }

                if (rms >= 0.00012) {
                    this._micNonZeroCount++;
                    this._micZeroStreak = 0;
                    if (this.micWarning) {
                        this.micWarning = null;
                        this._notify();
                    }
                } else {
                    this._micZeroStreak++;
                    if (this._micZeroStreak === 20 && this._micNonZeroCount === 0 && !this._recoveringMic) {
                        this._handleZeroSignalRecovery();
                    }
                }

                // Keep streaming mic audio while SPEAKING when hardware AEC is enabled so barge-in works.
                // When raw constraints (no AEC) are active, gate low-level speaker bleed so Juju never
                // hears its own speaker output and interrupts itself!
                if (this.state === LIVE_STATE.SPEAKING && this._useRawConstraints && this._player.isPlaying()) {
                    const echoGate = Math.max(0.055, this._lastPlayerLevel * 0.14);
                    if (rms < echoGate) {
                        return;
                    }
                } else if (this.state !== LIVE_STATE.SPEAKING) {
                    const perceptual = rms > 0.0003 ? Math.min(1.0, Math.pow(rms, 0.45) * 1.35) : 0;
                    this._updateAudioLevel(perceptual);
                }

                if (!this._session) return;

                // Fast binary to Base64
                const uint8 = new Uint8Array(pcmBuffer);
                let binary = '';
                const len = uint8.byteLength;
                for (let i = 0; i < len; i++) {
                    binary += String.fromCharCode(uint8[i]);
                }
                const base64 = btoa(binary);

                try {
                    this._session.sendRealtimeInput({
                        audio: { data: base64, mimeType: 'audio/pcm;rate=16000' },
                    });
                } catch { /* ignore */ }
            };

            // Modern AudioWorklet Node (runs on audio rendering thread, eliminates deprecation)
            let workletInitialized = false;
            if (audioCtx.audioWorklet) {
                let workletBlobUrl = null;
                try {
                    if (this._workletLoadedCtx !== audioCtx) {
                        try {
                            const blob = new Blob([MIC_WORKLET_CODE], { type: 'application/javascript' });
                            workletBlobUrl = URL.createObjectURL(blob);
                            await audioCtx.audioWorklet.addModule(workletBlobUrl);
                        } catch (blobErr) {
                            await audioCtx.audioWorklet.addModule('/mic-processor.js');
                        }
                        this._workletLoadedCtx = audioCtx;
                    }

                    if (!this._micStarting || this._micAudioCtx !== audioCtx || audioCtx.state === 'closed') {
                        return;
                    }

                    const workletNode = new AudioWorkletNode(audioCtx, 'mic-processor');
                    workletNode.port.onmessage = (event) => {
                        const { pcm, rms } = event.data || {};
                        if (pcm) {
                            handleAudioChunk(pcm, rms || 0);
                        }
                    };

                    const muteNode = audioCtx.createGain();
                    muteNode.gain.value = 0;
                    sourceNode.connect(workletNode);
                    workletNode.connect(muteNode);
                    muteNode.connect(audioCtx.destination);

                    this._micNode = workletNode;
                    workletInitialized = true;

                    // Watchdog: if AudioWorklet stays silent while AudioContext runs, switch to ScriptProcessorNode
                    this._micWorkletTimer = setTimeout(() => {
                        this._micWorkletTimer = null;
                        if (
                            this._micHasFrames ||
                            this._micNode !== workletNode ||
                            this._micAudioCtx !== audioCtx ||
                            audioCtx.state !== 'running'
                        ) {
                            return;
                        }
                        console.warn('[GeminiNative] AudioWorklet yielded 0 frames; switching to ScriptProcessorNode fallback.');
                        try {
                            workletNode.port.onmessage = null;
                            workletNode.disconnect();
                        } catch { /* ignore */ }
                        this._attachScriptProcessor(audioCtx, sourceNode, handleAudioChunk);
                    }, 1200);
                } catch (workletErr) {
                    console.warn('[GeminiNative] AudioWorklet setup failed, attempting fallback:', workletErr);
                } finally {
                    if (workletBlobUrl) {
                        try { URL.revokeObjectURL(workletBlobUrl); } catch {}
                    }
                }
            }

            // Fallback to ScriptProcessorNode only if AudioWorklet was unavailable
            if (!workletInitialized) {
                if (!this._micStarting || this._micAudioCtx !== audioCtx || audioCtx.state === 'closed') {
                    return;
                }
                this._attachScriptProcessor(audioCtx, sourceNode, handleAudioChunk);
            }

            if (this.isConnected && !this._isMuted && (this.state === LIVE_STATE.ERROR || this.state === LIVE_STATE.IDLE)) {
                this._setState(LIVE_STATE.LISTENING, { error: null });
            }
        } catch (err) {
            console.error('[GeminiNative] Microphone initialization failed:', err);
            const name = err?.name || '';
            let friendlyError = 'Microphone error: ' + (err?.message || 'Unable to access microphone');
            if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
                friendlyError = 'Microphone permission denied — allow microphone access in your browser bar and tap Retry Mic.';
            } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
                friendlyError = 'No microphone device found — connect or enable a microphone and tap Retry Mic.';
            } else if (name === 'NotReadableError' || name === 'TrackStartError') {
                friendlyError = 'Microphone is busy in another app — close it or check Windows Privacy settings and tap Retry Mic.';
            }
            this._setState(LIVE_STATE.ERROR, { error: friendlyError });
        } finally {
            this._micStarting = false;
        }
    }

    _stopMicCapture(preserveRecovery = false) {
        this._micStarting = false;
        this._micHasFrames = false;
        this._micNonZeroCount = 0;
        this._micZeroStreak = 0;
        if (!preserveRecovery) {
            this._rawConstraintsTried = false;
            this._useRawConstraints = false;
            this._autoProbeTried = false;
            this.micWarning = null;
        }
        this.micActive = false;
        this.audioSuspended = false;
        this._detachGestureResume();
        if (this._micWorkletTimer) {
            clearTimeout(this._micWorkletTimer);
            this._micWorkletTimer = null;
        }
        if (this._silenceTimer) {
            clearTimeout(this._silenceTimer);
            this._silenceTimer = null;
        }
        if (this._micNode) {
            try {
                if (this._micNode.port) {
                    this._micNode.port.onmessage = null;
                }
                this._micNode.disconnect();
            } catch { /* ignore */ }
            this._micNode = null;
        }
        if (this._micSource) {
            try { this._micSource.disconnect(); } catch { /* ignore */ }
            this._micSource = null;
        }
        if (this._micAudioCtx && !preserveRecovery) {
            try {
                this._micAudioCtx.onstatechange = null;
                this._micAudioCtx.close();
            } catch { /* ignore */ }
            this._micAudioCtx = null;
            this._workletLoadedCtx = null;
        }
        if (this._micStream) {
            try {
                this._micStream.getTracks().forEach((t) => {
                    t.onmute = null;
                    t.onunmute = null;
                    t.onended = null;
                    t.stop();
                });
            } catch { /* ignore */ }
            this._micStream = null;
        }
        this._isSpeaking = false;
        this.audioLevel = 0;
    }

    interrupt() {
        this._player.interrupt();
        if (this._turnCompleteTimer) {
            clearTimeout(this._turnCompleteTimer);
            this._turnCompleteTimer = null;
        }
        this._clearThinkingTimer();
        // Never overwrite CONNECTING / IDLE / ERROR / RECONNECTING with INTERRUPTED
        if (!this.isConnected) return;
        if (this.state === LIVE_STATE.SPEAKING || this.state === LIVE_STATE.THINKING) {
            this._setState(LIVE_STATE.INTERRUPTED);
            setTimeout(() => {
                if (this.state === LIVE_STATE.INTERRUPTED && this.isConnected) {
                    this._setState(LIVE_STATE.LISTENING);
                }
            }, 200);
        }
    }

    finishSpeaking() {
        this.unlockAudio();
        if (this.state === LIVE_STATE.SPEAKING) {
            this.interrupt();
            return;
        }
        if (!this._session || !this.isConnected) return;
        // If browser paused mic AudioContext or no frames have captured yet,
        // clicking the orb/button activates/resumes the mic instead of ending an empty turn.
        if (this._micAudioCtx?.state === 'suspended' || !this._micNode || (!this._micHasFrames && !this.lastInputTranscript)) {
            if (!this._micNode && !this._micStarting && !this._isMuted) {
                this._startMicCapture();
            }
            return;
        }
        try {
            this._session.sendRealtimeInput({ audioStreamEnd: true });
            if (this.state === LIVE_STATE.LISTENING) {
                this._setState(LIVE_STATE.THINKING);
                this._armThinkingTimeout(8000);
            }
        } catch {
            // ignore
        }
    }

    sendText(text) {
        if (!this._session || !text?.trim()) return false;
        try {
            if (typeof this._session.sendClientContent === 'function') {
                this._session.sendClientContent({
                    turns: [{ role: 'user', parts: [{ text: text.trim() }] }],
                    turnComplete: true,
                });
                this._setState(LIVE_STATE.THINKING);
                this._armThinkingTimeout(12000);
                return true;
            }
            if (typeof this._session.sendRealtimeInput === 'function') {
                this._session.sendRealtimeInput({ text: text.trim() });
                this._setState(LIVE_STATE.THINKING);
                this._armThinkingTimeout(12000);
                return true;
            }
            return false;
        } catch (err) {
            console.warn('[GeminiNative] Text sending failed:', err);
            return false;
        }
    }

    _arrayBufferToBase64(buffer) {
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        return btoa(binary);
    }

    mute() {
        this._isMuted = true;
        this.audioLevel = 0;
        if (this._micStream) {
            this._micStream.getAudioTracks().forEach((t) => { t.enabled = false; });
        }
        if (this._session && this.isConnected) {
            try {
                this._session.sendRealtimeInput({ audioStreamEnd: true });
            } catch { /* ignore */ }
        }
        this._notify();
    }

    unmute() {
        this._isMuted = false;
        this.unlockAudio();
        if (this._micStream) {
            this._micStream.getAudioTracks().forEach((t) => { t.enabled = true; });
        }
        if (this._micAudioCtx && this._micAudioCtx.state === 'suspended') {
            this._micAudioCtx.resume().then(() => this._syncSuspendedState()).catch(() => {});
        }
        if (this.isConnected) {
            if (!this._micNode && !this._micStarting) {
                this._startMicCapture();
            }
            if (this.state !== LIVE_STATE.SPEAKING) {
                this._setState(LIVE_STATE.LISTENING, { error: null });
            }
        }
    }
}

export const geminiNativeEngine = new GeminiNativeEngine();
