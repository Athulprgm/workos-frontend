/**
 * Work OS — Juju Real-Time Audio Analyser
 * 
 * Uses Web Audio API AnalyserNode to capture real microphone input amplitude
 * with background-noise thresholding and smoothing for audio-reactive animations.
 * Guarantees complete cleanup of MediaStreams, AudioContexts, and frame loops.
 */

export class AudioVisualizer {
    constructor() {
        this.audioContext = null;
        this.analyser = null;
        this.source = null;
        this.stream = null;
        this.animFrameId = null;
        this.isRunning = false;

        // Current smoothed amplitude: float from 0.0 to 1.0
        this.currentAmplitude = 0;
        this.targetAmplitude = 0;

        // Noise floor threshold (values below this are ignored to filter ambient room noise)
        this.noiseFloor = 0.08;

        // Callbacks for subscribers (e.g. Canvas animation loop)
        this.subscribers = new Set();
        this.lastNotifyTime = 0;
        this.lastNotifiedAmplitude = 0;
    }

    /**
     * Start listening to microphone input
     * @returns {Promise<boolean>} success
     */
    async start() {
        if (this.isRunning) return true;

        if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
            console.warn('[AudioVisualizer] MediaDevices not supported in this environment');
            return false;
        }

        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return false;

            this.stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
            });

            this.audioContext = new AudioCtx();
            if (this.audioContext.state === 'suspended') {
                await this.audioContext.resume();
            }

            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 128;
            this.analyser.smoothingTimeConstant = 0.75;

            this.source = this.audioContext.createMediaStreamSource(this.stream);
            this.source.connect(this.analyser);

            this.isRunning = true;
            this._runLoop();
            return true;
        } catch (err) {
            console.warn('[AudioVisualizer] Failed to initialize mic analyser:', err);
            this.stop();
            throw err;
        }
    }

    /**
     * Frame-by-frame volume calculation without triggering React re-renders
     */
    _runLoop() {
        if (!this.isRunning || !this.analyser) return;

        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const checkAudio = () => {
            if (!this.isRunning || !this.analyser) return;

            this.analyser.getByteFrequencyData(dataArray);

            let sum = 0;
            // Focus on voice range bins (first 70% of frequency bins)
            const count = Math.max(1, Math.floor(bufferLength * 0.75));
            for (let i = 0; i < count; i++) {
                sum += dataArray[i];
            }

            const rawAverage = (sum / count) / 255; // 0.0 to 1.0

            // Apply noise floor threshold & curve
            let normalized = 0;
            if (rawAverage > this.noiseFloor) {
                normalized = (rawAverage - this.noiseFloor) / (1 - this.noiseFloor);
                // Non-linear perception curve
                normalized = Math.min(1.0, Math.pow(normalized, 0.85) * 1.4);
            }

            this.targetAmplitude = normalized;

            // Smooth linear interpolation (lerp)
            this.currentAmplitude += (this.targetAmplitude - this.currentAmplitude) * 0.25;

            // Throttle notifications to ~40ms (25fps) to eliminate React UI render thrashing
            const now = performance.now();
            const deltaAmp = Math.abs(this.currentAmplitude - this.lastNotifiedAmplitude);
            if (now - this.lastNotifyTime >= 40 || deltaAmp > 0.08) {
                this.lastNotifyTime = now;
                this.lastNotifiedAmplitude = this.currentAmplitude;
                this.subscribers.forEach((cb) => {
                    try {
                        cb(this.currentAmplitude);
                    } catch {
                        // ignore
                    }
                });
            }

            this.animFrameId = requestAnimationFrame(checkAudio);
        };

        this.animFrameId = requestAnimationFrame(checkAudio);
    }

    /**
     * Subscribe to amplitude updates (called on animation frames)
     */
    subscribe(callback) {
        this.subscribers.add(callback);
        return () => this.subscribers.delete(callback);
    }

    /**
     * Get current smoothed amplitude instantly (0.0 to 1.0)
     */
    getAmplitude() {
        return this.currentAmplitude;
    }

    /**
     * Complete cleanup of tracks, AudioContext, and animation frame
     */
    stop() {
        this.isRunning = false;
        this.currentAmplitude = 0;
        this.targetAmplitude = 0;

        if (this.animFrameId) {
            cancelAnimationFrame(this.animFrameId);
            this.animFrameId = null;
        }

        if (this.source) {
            try {
                this.source.disconnect();
            } catch {
                // ignore
            }
            this.source = null;
        }

        if (this.stream) {
            try {
                this.stream.getTracks().forEach((track) => track.stop());
            } catch {
                // ignore
            }
            this.stream = null;
        }

        if (this.audioContext && this.audioContext.state !== 'closed') {
            try {
                this.audioContext.close();
            } catch {
                // ignore
            }
            this.audioContext = null;
        }

        this.analyser = null;

        // Reset subscribers
        this.subscribers.forEach((cb) => {
            try {
                cb(0);
            } catch {
                // ignore
            }
        });
    }
}
