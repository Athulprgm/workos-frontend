/**
 * Work OS — Human Natural Speech Engine
 *
 * Designed to sound warm, human, and natural (eliminates robotic SAPI desktop voices).
 *
 * Features:
 * 1. Web Audio Human Acoustic Sweetening DSP chain:
 *    - 240Hz low-mid chest warmth (+2.2dB)
 *    - 3100Hz consonant presence & speech clarity (+1.5dB)
 *    - 7500Hz high-shelf softener (-1.8dB) to remove metallic sibilance & harsh robot edge
 *    - Soft dynamics compressor
 * 2. Natural Malayalam & Indian English voice selection (Microsoft Sobhana Natural, Neerja Natural, Google).
 * 3. Automatic phonetic conversion when no native Malayalam voice is installed, preventing robotic character-spelling.
 * 4. Rejection of all outdated robotic Windows desktop SAPI voices (David, Zira, Mark, eSpeak).
 */

import { api } from './api';
import { cleanForSpeech, splitIntoSpeechChunks, isMalayalam, convertToPhoneticManglish } from './ttsProcessor';

class NaturalTtsEngine {
    constructor() {
        this.audioCtx = null;
        this.activeSource = null;
        this.activeAudio = null;
        this.activeUtterances = [];
        this.keepAliveTimer = null;
        this.isPlaying = false;
        this.isPaused = false;
        this.listeners = new Set();
        this.currentText = '';

        this.settings = {
            voice: 'Aoede',
            rate: 1.0,
            pitch: 1.0,
        };

        this.cachedVoices = [];
        if (typeof window !== 'undefined' && window.speechSynthesis) {
            try {
                this.cachedVoices = window.speechSynthesis.getVoices() || [];
                window.speechSynthesis.onvoiceschanged = () => {
                    this.cachedVoices = window.speechSynthesis.getVoices() || [];
                };
            } catch { /* ignore */ }
        }
    }

    subscribe(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    _setSpeakingState(isPlaying, isPaused = false) {
        this.isPlaying = isPlaying;
        this.isPaused = isPaused;
        if (typeof window !== 'undefined') {
            window.__jujuIsSpeaking = isPlaying && !isPaused;
        }
        this._notifyListeners();
    }

    _clearKeepAlive() {
        if (this.keepAliveTimer) {
            clearInterval(this.keepAliveTimer);
            this.keepAliveTimer = null;
        }
    }

    _notifyListeners() {
        const state = this.getState();
        this.listeners.forEach((fn) => {
            try { fn(state); } catch { /* ignore */ }
        });
    }

    getState() {
        return {
            isPlaying: this.isPlaying,
            isPaused:  this.isPaused,
            settings:  { ...this.settings },
            voices:    this.cachedVoices,
        };
    }

    setVoice(voice) {
        this.settings.voice = voice;
        this._notifyListeners();
    }

    setRate(rate) {
        this.settings.rate = Math.max(0.5, Math.min(2.0, rate));
        this._notifyListeners();
    }

    setPitch(pitch) {
        this.settings.pitch = Math.max(0.5, Math.min(2.0, pitch));
        this._notifyListeners();
    }

    _getAudioContext() {
        if (!this.audioCtx || this.audioCtx.state === 'closed') {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (AudioContextClass) {
                this.audioCtx = new AudioContextClass();
            }
        }
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
            this.audioCtx.resume().catch(() => {});
        }
        return this.audioCtx;
    }

    async speak(rawText, callbacks = {}) {
        this.stop();

        const cleaned = cleanForSpeech(rawText || '').trim();
        if (!cleaned && !callbacks.audio) return;

        this.currentText = cleaned;
        this._setSpeakingState(true, false);
        callbacks.onStart?.({ text: cleaned });

        // Fast path: pre-synthesized neural audio
        if (callbacks.audio) {
            try {
                await this._playNeuralAudioWithDSP(callbacks.audio, callbacks.mimeType || 'audio/wav', callbacks);
                return;
            } catch {
                // fall through to synthesis
            }
        }

        // Try backend neural TTS endpoint
        try {
            const res = await api.ai.tts({
                text: cleaned,
                voice: callbacks.voice || this.settings.voice,
            });

            if (!this.isPlaying || this.currentText !== cleaned) return;

            if (res?.success && res.audio) {
                const audioData = Array.isArray(res.audio) ? res.audio[0] : res.audio;
                await this._playNeuralAudioWithDSP(audioData, res.mime_type || 'audio/wav', callbacks);
                return;
            }
        } catch {
            // Neural backend unavailable; use high-fidelity browser natural voice
        }

        this._speakWithHumanBrowserVoice(cleaned, callbacks);
    }

    async _playNeuralAudioWithDSP(base64Data, mimeType, callbacks) {
        const audioCtx = this._getAudioContext();
        if (!audioCtx) return;

        try {
            const binaryString = atob(base64Data);
            const len = binaryString.length;
            const bytes = new Uint8Array(len);
            for (let i = 0; i < len; i++) {
                bytes[i] = binaryString.charCodeAt(i);
            }

            // Decode binary audio: WAV container or raw Linear PCM
            let audioBuffer = null;
            const isWav = bytes.length > 44 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
            if (isWav) {
                try {
                    audioBuffer = await audioCtx.decodeAudioData(bytes.buffer.slice(0));
                } catch {
                    audioBuffer = null;
                }
            }

            // Raw 16-bit PCM fallback (Gemini Live Audio / streaming PCM)
            if (!audioBuffer) {
                const sampleRate = (mimeType && mimeType.includes('16000')) ? 16000 : 24000;
                const evenLen = bytes.length - (bytes.length % 2);
                if (evenLen >= 2) {
                    const numSamples = evenLen / 2;
                    const float32 = new Float32Array(numSamples);
                    const dataView = new DataView(bytes.buffer, bytes.byteOffset, evenLen);
                    for (let i = 0; i < numSamples; i++) {
                        float32[i] = dataView.getInt16(i * 2, true) / 32768.0;
                    }
                    audioBuffer = audioCtx.createBuffer(1, numSamples, sampleRate);
                    audioBuffer.getChannelData(0).set(float32);
                }
            }

            if (!audioBuffer || !this.isPlaying) return;

            const source = audioCtx.createBufferSource();
            source.buffer = audioBuffer;
            source.playbackRate.value = 1.0;

            // 1. Sub-Rumble Cut (65Hz highpass, Q: 0.6) - Removes DC thump without muffling voice
            const highPass = audioCtx.createBiquadFilter();
            highPass.type = 'highpass';
            highPass.frequency.value = 65;
            highPass.Q.value = 0.6;

            // 2. Chest Warmth Peaking Filter (~220Hz, +2.8dB) - Eliminates tinny robotic edge
            const chestWarmth = audioCtx.createBiquadFilter();
            chestWarmth.type = 'peaking';
            chestWarmth.frequency.value = 220;
            chestWarmth.Q.value = 0.8;
            chestWarmth.gain.value = 2.8;

            // 3. Human Diction & Formant Presence (~2800Hz, +1.8dB) - Crystal clear Malayalam & English articulation
            const presence = audioCtx.createBiquadFilter();
            presence.type = 'peaking';
            presence.frequency.value = 2800;
            presence.Q.value = 1.0;
            presence.gain.value = 1.8;

            // 4. High-Shelf De-Esser / Anti-Aliasing Softener (~6800Hz, -3.2dB) - Removes harsh metallic sibilance
            const deEsser = audioCtx.createBiquadFilter();
            deEsser.type = 'highshelf';
            deEsser.frequency.value = 6800;
            deEsser.gain.value = -3.2;

            // 5. Speech Dynamics Compressor - Natural conversational volume leveling
            const compressor = audioCtx.createDynamicsCompressor();
            compressor.threshold.value = -12;
            compressor.knee.value = 8;
            compressor.ratio.value = 2.5;
            compressor.attack.value = 0.015;
            compressor.release.value = 0.12;

            // 6. Clean Vocal Gain
            const gainNode = audioCtx.createGain();
            gainNode.gain.value = 1.05;

            // 7. Transparent Brickwall Peak Limiter (-0.5dB) - Prevents digital clipping
            const limiter = audioCtx.createDynamicsCompressor();
            limiter.threshold.value = -0.5;
            limiter.knee.value = 0;
            limiter.ratio.value = 20.0;
            limiter.attack.value = 0.001;
            limiter.release.value = 0.04;

            source.connect(highPass);
            highPass.connect(chestWarmth);
            chestWarmth.connect(presence);
            presence.connect(deEsser);
            deEsser.connect(compressor);
            compressor.connect(gainNode);
            gainNode.connect(limiter);
            limiter.connect(audioCtx.destination);

            this.activeSource = source;

            return new Promise((resolve) => {
                source.onended = () => {
                    if (this.activeSource === source) {
                        this.activeSource = null;
                        this._setSpeakingState(false, false);
                        callbacks.onEnd?.();
                    }
                    resolve();
                };
                source.start(0);
            });
        } catch {
            // fallback
        }
    }

    _speakWithHumanBrowserVoice(text, callbacks) {
        if (typeof window === 'undefined' || !window.speechSynthesis) {
            this._setSpeakingState(false, false);
            callbacks.onError?.(new Error('Speech synthesis not supported'));
            return;
        }

        window.speechSynthesis.cancel();
        this._clearKeepAlive();

        const allVoices = window.speechSynthesis.getVoices() || this.cachedVoices || [];
        const hasMl = isMalayalam(text);

        // Filter OUT robotic desktop SAPI voices
        const naturalVoices = allVoices.filter((v) => {
            const name = v.name.toLowerCase();
            return !name.includes('desktop') && !name.includes('espeak') && !name.includes('david') && !name.includes('zira');
        });

        // 1. Search for native Malayalam neural voice
        let selectedVoice = null;
        let requiresPhoneticManglish = false;

        if (hasMl) {
            selectedVoice = naturalVoices.find((v) =>
                v.lang.startsWith('ml') || v.name.toLowerCase().includes('malayalam') || v.name.toLowerCase().includes('sobhana')
            );
        }

        // 2. If no native Malayalam voice exists in the OS, pick Indian English Natural Female voice
        // and convert text to phonetic Manglish so it sounds like a real Kerala friend speaking!
        if (!selectedVoice) {
            selectedVoice = naturalVoices.find((v) =>
                (v.lang.includes('IN') || v.name.toLowerCase().includes('india') || v.name.toLowerCase().includes('neerja')) &&
                (v.name.toLowerCase().includes('natural') || v.name.toLowerCase().includes('online') || v.name.toLowerCase().includes('neural'))
            ) || naturalVoices.find((v) =>
                v.lang.startsWith('en') && (v.name.toLowerCase().includes('natural') || v.name.toLowerCase().includes('neural'))
            ) || naturalVoices[0];

            if (hasMl) {
                requiresPhoneticManglish = true;
            }
        }

        // Prepare text for speech (phonetic conversion if English voice is reading Malayalam)
        const processedText = requiresPhoneticManglish ? convertToPhoneticManglish(text) : text;
        const chunks = splitIntoSpeechChunks(processedText, 140);

        if (!chunks.length) {
            this._setSpeakingState(false, false);
            callbacks.onEnd?.();
            return;
        }

        this._setSpeakingState(true, false);

        // Keep-alive heartbeat for Chrome
        this.keepAliveTimer = setInterval(() => {
            if (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.speaking) {
                window.speechSynthesis.pause();
                window.speechSynthesis.resume();
            }
        }, 8500);

        const playChunk = (index) => {
            if (!this.isPlaying || index >= chunks.length) {
                this._clearKeepAlive();
                this.activeUtterances = [];
                this._setSpeakingState(false, false);
                callbacks.onEnd?.();
                return;
            }

            const chunkText = chunks[index];
            const utterance = new SpeechSynthesisUtterance(chunkText);

            if (selectedVoice) {
                utterance.voice = selectedVoice;
                utterance.lang = selectedVoice.lang || (hasMl && !requiresPhoneticManglish ? 'ml-IN' : 'en-IN');
            } else {
                utterance.lang = hasMl && !requiresPhoneticManglish ? 'ml-IN' : 'en-IN';
            }

            // Warm, human conversational pitch and comfortable human pace
            utterance.pitch = this.settings.pitch || 1.0;
            utterance.rate = this.settings.rate || 0.98;

            this.activeUtterances = [utterance];

            utterance.onend = () => {
                if (!this.isPlaying) return;
                // Human natural breath pause between sentences (120ms)
                setTimeout(() => {
                    if (this.isPlaying) {
                        playChunk(index + 1);
                    }
                }, 120);
            };

            utterance.onerror = (e) => {
                if (e.error === 'interrupted' || e.error === 'canceled') return;
                if (index + 1 < chunks.length) {
                    playChunk(index + 1);
                } else {
                    this._clearKeepAlive();
                    this._setSpeakingState(false, false);
                    callbacks.onEnd?.();
                }
            };

            window.speechSynthesis.speak(utterance);
        };

        playChunk(0);
    }

    pause() {
        if (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.speaking) {
            window.speechSynthesis.pause();
            this._setSpeakingState(true, true);
        }
    }

    resume() {
        if (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
            this._setSpeakingState(true, false);
        }
    }

    stop() {
        this.currentText = '';
        this._clearKeepAlive();

        if (typeof window !== 'undefined' && window.speechSynthesis) {
            try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
        }

        if (this.activeSource) {
            try {
                this.activeSource.stop();
                this.activeSource.disconnect();
            } catch { /* ignore */ }
            this.activeSource = null;
        }

        this.activeUtterances = [];
        this._setSpeakingState(false, false);
    }

    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings };
        this._notifyListeners();
    }
}

export const ttsEngine = new NaturalTtsEngine();
