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
        this.activeBus = null;
        this.activeAudio = null;
        this.activeUtterances = [];
        this.keepAliveTimer = null;
        this.isPlaying = false;
        this.isPaused = false;
        this.listeners = new Set();
        this.currentText = '';
        this._speakEpoch = 0;
        this._outputDeviceId = '';
        this._volume = 1.15;

        try {
            const savedSpeaker = localStorage.getItem('juju_speaker_device_id');
            if (savedSpeaker) this._outputDeviceId = savedSpeaker;
            const savedVol = parseFloat(localStorage.getItem('juju_speaker_volume'));
            if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1.5) {
                this._volume = savedVol;
            }
        } catch { /* ignore */ }

        this.settings = {
            voice: 'Aoede',
            rate: 1.0,
            pitch: 1.0,
        };
        try {
            const savedVoice = localStorage.getItem('juju_voice_name');
            if (savedVoice) this.settings.voice = savedVoice;
        } catch { /* ignore */ }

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

    async setOutputDevice(deviceId) {
        this._outputDeviceId = deviceId || '';
        if (this.audioCtx && typeof this.audioCtx.setSinkId === 'function') {
            try {
                await this.audioCtx.setSinkId(this._outputDeviceId || '');
                return true;
            } catch {
                return false;
            }
        }
        return false;
    }

    setVolume(vol) {
        const clamped = Math.max(0, Math.min(1.5, Number.isFinite(Number(vol)) ? Number(vol) : 1.15));
        this._volume = clamped;
        if (this._gainNode && this.audioCtx && this.audioCtx.state !== 'closed') {
            try {
                this._gainNode.gain.setTargetAtTime(clamped, this.audioCtx.currentTime, 0.02);
            } catch {
                this._gainNode.gain.value = clamped;
            }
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
                this.audioCtx = new AudioContextClass({ latencyHint: 'interactive' });
                this._dspInput = null;
                this._gainNode = null;
                if (this._outputDeviceId && typeof this.audioCtx.setSinkId === 'function') {
                    this.audioCtx.setSinkId(this._outputDeviceId).catch(() => {});
                }
            }
        }
        if (this.audioCtx && this.audioCtx.state !== 'running' && this.audioCtx.state !== 'closed') {
            this.audioCtx.resume().catch(() => {});
        }
        return this.audioCtx;
    }

    _buildDspChain(audioCtx) {
        if (this._dspInput && this._dspCtx === audioCtx) {
            return this._dspInput;
        }

        // 1. High-Pass (85Hz): Cuts small-speaker rumble & DC thump
        const highPass = audioCtx.createBiquadFilter();
        highPass.type = 'highpass';
        highPass.frequency.value = 85;
        highPass.Q.value = 0.7;

        // 2. Subtle Warmth (200Hz, +1.5dB)
        const chestWarmth = audioCtx.createBiquadFilter();
        chestWarmth.type = 'peaking';
        chestWarmth.frequency.value = 200;
        chestWarmth.Q.value = 0.9;
        chestWarmth.gain.value = 1.5;

        // 3. De-box (420Hz, -1.0dB)
        const deBox = audioCtx.createBiquadFilter();
        deBox.type = 'peaking';
        deBox.frequency.value = 420;
        deBox.Q.value = 1.2;
        deBox.gain.value = -1.0;

        // 4. Vocal Intelligibility & Presence (2800Hz, +2.2dB)
        const presence = audioCtx.createBiquadFilter();
        presence.type = 'peaking';
        presence.frequency.value = 2800;
        presence.Q.value = 1.0;
        presence.gain.value = 2.2;

        // 5. High-Shelf Softener / De-Esser (7200Hz, -2.0dB)
        const deEsser = audioCtx.createBiquadFilter();
        deEsser.type = 'highshelf';
        deEsser.frequency.value = 7200;
        deEsser.gain.value = -2.0;

        // 6. Gentle Vocal Leveler Compressor
        const compressor = audioCtx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 12;
        compressor.ratio.value = 2.5;
        compressor.attack.value = 0.008;
        compressor.release.value = 0.15;

        // 7. Adjustable Call Speaker Gain
        const gainNode = audioCtx.createGain();
        gainNode.gain.value = this._volume;
        this._gainNode = gainNode;

        // 8. True-Peak Brickwall Limiter (-1.0dB)
        const limiter = audioCtx.createDynamicsCompressor();
        limiter.threshold.value = -1.0;
        limiter.knee.value = 0;
        limiter.ratio.value = 20.0;
        limiter.attack.value = 0.001;
        limiter.release.value = 0.05;

        highPass.connect(chestWarmth);
        chestWarmth.connect(deBox);
        deBox.connect(presence);
        presence.connect(deEsser);
        deEsser.connect(compressor);
        compressor.connect(gainNode);
        gainNode.connect(limiter);
        limiter.connect(audioCtx.destination);

        this._dspCtx = audioCtx;
        this._dspInput = highPass;
        return highPass;
    }

    async speak(rawText, callbacks = {}) {
        this.stop();

        const epoch = this._speakEpoch;
        const cleaned = cleanForSpeech(rawText || '').trim();
        if (!cleaned && !callbacks.audio) return;

        this.currentText = cleaned;
        this._setSpeakingState(true, false);
        callbacks.onStart?.({ text: cleaned });

        // Fast path: pre-synthesized neural audio (supports single clip or chunk array)
        if (callbacks.audio) {
            try {
                const played = await this._playAudioSequence(callbacks.audio, callbacks.mimeType || 'audio/wav', callbacks, epoch);
                if (played) return;
            } catch {
                // fall through to synthesis
            }
        }

        if (epoch !== this._speakEpoch) return;

        // Try backend neural TTS endpoint
        try {
            const res = await api.ai.tts({
                text: cleaned,
                voice: callbacks.voice || this.settings.voice,
            });

            if (epoch !== this._speakEpoch || !this.isPlaying || this.currentText !== cleaned) return;

            if (res?.success && res.audio) {
                const played = await this._playAudioSequence(res.audio, res.mime_type || 'audio/wav', callbacks, epoch);
                if (played) return;
            }
        } catch {
            // Neural backend unavailable; use high-fidelity browser natural voice
        }

        if (epoch !== this._speakEpoch) return;
        this._speakWithHumanBrowserVoice(cleaned, callbacks, epoch);
    }

    async _playAudioSequence(audioOrArray, mimeType, callbacks, epoch) {
        const chunks = Array.isArray(audioOrArray) ? audioOrArray.filter(Boolean) : [audioOrArray];
        if (!chunks.length) return false;

        let anyPlayed = false;
        for (let i = 0; i < chunks.length; i++) {
            if (epoch !== this._speakEpoch) return true;
            const isLast = i === chunks.length - 1;
            const ok = await this._playNeuralAudioWithDSP(chunks[i], mimeType, isLast ? callbacks : null, epoch);
            if (ok) anyPlayed = true;
        }
        if (anyPlayed && epoch === this._speakEpoch && this.isPlaying) {
            this._setSpeakingState(false, false);
            callbacks?.onEnd?.();
        }
        return anyPlayed;
    }

    async _playNeuralAudioWithDSP(base64Data, mimeType, callbacks, epoch) {
        const audioCtx = this._getAudioContext();
        if (!audioCtx || epoch !== this._speakEpoch) return false;

        if (audioCtx.state !== 'running') {
            await Promise.race([
                audioCtx.resume().catch(() => {}),
                new Promise((resolve) => setTimeout(resolve, 180)),
            ]);
        }
        if (epoch !== this._speakEpoch) return false;

        try {
            const binaryString = atob(base64Data);
            const len = binaryString.length;
            if (!len) return false;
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

            if (!audioBuffer || epoch !== this._speakEpoch || !this.isPlaying) return false;

            const source = audioCtx.createBufferSource();
            source.buffer = audioBuffer;
            source.playbackRate.value = 1.0;

            const bus = audioCtx.createGain();
            bus.gain.setValueAtTime(1.0, audioCtx.currentTime);
            const dspInput = this._buildDspChain(audioCtx);

            source.connect(bus);
            bus.connect(dspInput);

            this.activeSource = source;
            this.activeBus = bus;

            return new Promise((resolve) => {
                let settled = false;
                const finish = () => {
                    if (settled) return;
                    settled = true;
                    if (this.activeSource === source) {
                        this.activeSource = null;
                        this.activeBus = null;
                        if (callbacks) {
                            this._setSpeakingState(false, false);
                            callbacks.onEnd?.();
                        }
                    }
                    resolve(true);
                };
                source.onended = finish;
                source.start(0);

                // Safety fallback if AudioContext stays suspended on strict autoplay policies
                if (audioCtx.state !== 'running') {
                    setTimeout(finish, Math.max(300, Math.round(audioBuffer.duration * 1000) + 200));
                }
            });
        } catch {
            return false;
        }
    }

    _speakWithHumanBrowserVoice(text, callbacks, epoch) {
        if (typeof window === 'undefined' || !window.speechSynthesis) {
            this._setSpeakingState(false, false);
            callbacks.onError?.(new Error('Speech synthesis not supported'));
            return;
        }

        window.speechSynthesis.cancel();
        this._clearKeepAlive();

        const allVoices = window.speechSynthesis.getVoices() || this.cachedVoices || [];
        const hasMl = isMalayalam(text);

        // Filter OUT robotic desktop SAPI voices first; fall back to allVoices if none remain
        const filteredNatural = allVoices.filter((v) => {
            const name = v.name.toLowerCase();
            return !name.includes('desktop') && !name.includes('espeak') && !name.includes('david') && !name.includes('zira');
        });
        const naturalVoices = filteredNatural.length > 0 ? filteredNatural : allVoices;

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
                v.lang.startsWith('en') && (v.name.toLowerCase().includes('natural') || v.name.toLowerCase().includes('neural') || v.name.toLowerCase().includes('google'))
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
            if (epoch !== this._speakEpoch || !this.isPlaying || index >= chunks.length) {
                this._clearKeepAlive();
                this.activeUtterances = [];
                if (epoch === this._speakEpoch) {
                    this._setSpeakingState(false, false);
                    callbacks.onEnd?.();
                }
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

            // Honor per-call rate/pitch overrides, else fall back to warm conversational defaults
            utterance.pitch = callbacks.pitch ?? this.settings.pitch ?? 1.0;
            utterance.rate = callbacks.rate ?? this.settings.rate ?? 0.98;
            utterance.volume = Math.max(0, Math.min(1, this._volume));

            this.activeUtterances = [utterance];

            utterance.onend = () => {
                if (epoch !== this._speakEpoch || !this.isPlaying) return;
                // Human natural breath pause between sentences (110ms)
                setTimeout(() => {
                    if (epoch === this._speakEpoch && this.isPlaying) {
                        playChunk(index + 1);
                    }
                }, 110);
            };

            utterance.onerror = (e) => {
                if (e.error === 'interrupted' || e.error === 'canceled') return;
                if (index + 1 < chunks.length) {
                    playChunk(index + 1);
                } else {
                    this._clearKeepAlive();
                    if (epoch === this._speakEpoch) {
                        this._setSpeakingState(false, false);
                        callbacks.onEnd?.();
                    }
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
        this._speakEpoch++;
        this.currentText = '';
        this._clearKeepAlive();

        if (typeof window !== 'undefined' && window.speechSynthesis) {
            try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
        }

        const oldSource = this.activeSource;
        const oldBus = this.activeBus;
        this.activeSource = null;
        this.activeBus = null;

        if (oldSource && oldBus && this.audioCtx && this.audioCtx.state !== 'closed') {
            const now = this.audioCtx.currentTime;
            try {
                oldBus.gain.cancelScheduledValues(now);
                oldBus.gain.setValueAtTime(oldBus.gain.value, now);
                oldBus.gain.linearRampToValueAtTime(0.0, now + 0.015);
            } catch { /* ignore */ }
            setTimeout(() => {
                try { oldSource.stop(); oldSource.disconnect(); } catch { /* ignore */ }
                try { oldBus.disconnect(); } catch { /* ignore */ }
            }, 25);
        } else if (oldSource) {
            try {
                oldSource.stop();
                oldSource.disconnect();
            } catch { /* ignore */ }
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
