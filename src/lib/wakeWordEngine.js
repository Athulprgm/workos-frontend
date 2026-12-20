/**
 * Work OS — Dedicated Wake-Word Engine
 *
 * Implements:
 * 1. Zero-Config Built-in Browser Wake-Word Detection (Active by default, NO Picovoice Console or API key needed).
 * 2. High-tolerance phonetic pattern matching for "Hey Juju", "Hi Juju", "Juju", "Joo joo", "ഹേ ജൂജു" (Malayalam).
 * 3. Optional enterprise Picovoice Porcupine WASM engine when an AccessKey is configured.
 * 4. Automatic clean microphone handover: cleanly detaches listeners before command STT starts to prevent Chrome audio conflicts.
 * 5. Automatic extraction of trailing commands (e.g. "Hey Juju, show my pending tasks").
 * 6. Robust microphone lifecycle: requests permission only after user enables it, stops all audio tracks on disable/unmount.
 */

import { PorcupineWorker, BuiltInKeyword } from '@picovoice/porcupine-web';
import { WebVoiceProcessor } from '@picovoice/web-voice-processor';

export const WAKE_WORD_STORAGE_KEYS = {
    ACCESS_KEY: 'juju_picovoice_access_key',
    KEYWORD_URL: 'juju_picovoice_keyword_url',
    BUILTIN_KEYWORD: 'juju_picovoice_builtin_keyword',
    SENSITIVITY: 'juju_picovoice_sensitivity',
    AUTO_START: 'juju_wake_auto_start',
};

export const WAKE_STATUS = {
    IDLE: 'IDLE',
    REQUESTING_PERMISSION: 'REQUESTING_PERMISSION',
    PORCUPINE_ACTIVE: 'PORCUPINE_ACTIVE',
    CONTINUOUS_ACTIVE: 'CONTINUOUS_ACTIVE',
    MIC_DENIED: 'MIC_DENIED',
    ERROR: 'ERROR',
};

/**
 * High-tolerance detection for stop/dismiss voice commands:
 * "Juju stop", "stop it", "stop", "stop and close", "close chat", "exit", etc.
 */
export function isStopCommand(text) {
    if (!text || typeof text !== 'string') return false;
    const rawTrimmed = text.trim();
    const clean = rawTrimmed.toLowerCase().replace(/[-_]/g, ' ').replace(/[.,!?'"।]/g, '').replace(/\s+/g, ' ').trim();
    if (!clean) return false;

    const stopPhrases = [
        'juju stop',
        'stop juju',
        'juju stop it',
        'stop it',
        'stop',
        'stop listening',
        'stop speaking',
        'stop talking',
        'stop and close',
        'juju stop and close',
        'stop it and close',
        'close juju',
        'juju close',
        'close chat',
        'close it',
        'close this',
        'close',
        'shut down',
        'shut up',
        'hang up',
        'end call',
        'cancel',
        'exit',
        'quit',
        'dismiss',
        'stop the ai',
        'stop ai',
        'juju stop the ai',
        'close the ai',
        'close ai',
        'bye juju',
        'goodbye juju',
        'ok bye juju',
        'okay bye juju',
        'bye',
        'goodbye',
    ];

    if (stopPhrases.includes(clean)) return true;

    // Only match multi-word explicit dismiss phrases when the utterance is short (command-length),
    // preventing mid-sentence phrases like "help me stop it from crashing" from hanging up calls.
    if (clean.split(' ').length <= 5) {
        if (/^(?:ok(?:ay)?\s+|please\s+)?(?:juju\s+stop|stop\s+juju|stop\s+(?:listening|speaking|talking)|stop\s+and\s+close|close\s+juju|juju\s+close|close\s+(?:the\s+)?(?:chat|ai|call)|stop\s+(?:the\s+)?(?:ai|call)|end\s+(?:the\s+)?call|hang\s+up|shut\s*down|bye\s+juju|goodbye\s+juju)(?:\s+please|\s+now)?$/i.test(clean)) {
            return true;
        }
    }

    // Malayalam stop phrases must match as standalone commands, NOT substrings
    // (e.g. 'മതി' must NOT match 'സമ്മതിച്ചു', 'അനുമതി', or 'മതിയാകും').
    const mlClean = rawTrimmed.replace(/[.,!?'"।]/g, '').replace(/\s+/g, ' ').trim();
    const malayalamStop = new Set([
        'നിർത്തൂ',
        'നിർത്തു',
        'നിർത്തടാ',
        'നിർത്തൂ ജൂജു',
        'ജൂജു നിർത്തൂ',
        'മതി',
        'മതി നിർത്തൂ',
        'സ്റ്റോപ്പ്',
        'ക്ലോസ്',
        'ക്ലോസ് ചെയ്യൂ',
        'ക്ലോസ് ചെയ്യ്',
        'കോൾ കട്ട് ചെയ്യൂ',
        'ബൈ',
        'ബൈ ജൂജു',
    ]);
    if (malayalamStop.has(mlClean)) return true;

    return false;
}

/**
 * High-tolerance detection for standalone wake voice commands:
 * "Hey Juju", "Hi Juju", "Wake up", "Start the AI", etc.
 * Only matches pure wake greetings so full questions like "Hey Juju what are my tasks?"
 * are NEVER swallowed or cleared.
 */
export function isWakeCommand(text) {
    if (!text || typeof text !== 'string') return false;
    const rawTrimmed = text.trim();
    const clean = rawTrimmed.toLowerCase().replace(/[-_]/g, ' ').replace(/[.,!?'"।]/g, '').replace(/\s+/g, ' ').trim();
    if (!clean) return false;

    const wakePhrases = [
        'hey juju',
        'hi juju',
        'hello juju',
        'ok juju',
        'okay juju',
        'he juju',
        'hay juju',
        'hey jojo',
        'hey jeju',
        'hey joojoo',
        'hey joo joo',
        'hey ju ju',
        'juju',
        'wake up',
        'wakeup',
        'wake up juju',
        'start the ai',
        'start ai',
        'hey juju start the ai',
        'hey juju start ai',
        'hey juju start',
        'juju start the ai',
        'juju start ai',
        'juju start',
        'start the assistant',
        'open the ai',
        'open ai',
        'open juju',
    ];

    if (wakePhrases.includes(clean)) return true;

    const mlClean = rawTrimmed.replace(/[.,!?'"।]/g, '').replace(/\s+/g, ' ').trim();
    const malayalamWake = new Set([
        'ഹേ ജൂജു',
        'ഹേ ജുജു',
        'ജൂജു',
        'ജുജു',
        'വേക്കപ്പ്',
        'വേക് അപ്പ്',
        'ഉണരൂ',
        'ഉണരൂ ജൂജു',
        'എടാ മോനേ',
    ]);
    if (malayalamWake.has(mlClean)) return true;

    return false;
}

class WakeWordEngine {
    constructor() {
        this.status = WAKE_STATUS.IDLE;
        this.statusMessage = 'Wake-word detection idle';
        this.listeners = new Set();
        this.porcupineWorker = null;
        this.mediaStream = null;
        this.continuousRecognition = null;
        this.onWakeWordDetectedCallback = null;
        this.onStopCommandCallback = null;
        this.isListening = false;
        this.restartTimeout = null;
        this.isPausedForCommand = false;
        this._consecutiveErrors = 0;
        this._lastRestartAt = 0;
        this._permissionWatcherAttached = false;
        this._permissionStatus = null;
        this.lang = this._getStored('juju_stt_lang', 'en-IN');

        this.settings = {
            accessKey: this._getStored(WAKE_WORD_STORAGE_KEYS.ACCESS_KEY, import.meta.env?.VITE_PICOVOICE_ACCESS_KEY || ''),
            keywordUrl: this._getStored(WAKE_WORD_STORAGE_KEYS.KEYWORD_URL, import.meta.env?.VITE_PICOVOICE_KEYWORD_URL || ''),
            builtinKeyword: this._getStored(WAKE_WORD_STORAGE_KEYS.BUILTIN_KEYWORD, 'Jarvis'),
            sensitivity: parseFloat(this._getStored(WAKE_WORD_STORAGE_KEYS.SENSITIVITY, '0.6')),
        };
    }

    _getStored(key, fallback) {
        try {
            return localStorage.getItem(key) ?? fallback;
        } catch {
            return fallback;
        }
    }

    _setStored(key, value) {
        try {
            localStorage.setItem(key, String(value));
        } catch {
            // ignore
        }
    }

    subscribe(listener) {
        this.listeners.add(listener);
        listener(this.getState());
        return () => this.listeners.delete(listener);
    }

    _notify() {
        const state = this.getState();
        this.listeners.forEach((fn) => {
            try {
                fn(state);
            } catch (err) {
                console.error('[WakeWordEngine] Listener error', err);
            }
        });
    }

    getState() {
        return {
            status: this.status,
            statusMessage: this.statusMessage,
            isListening: this.isListening,
            settings: { ...this.settings },
            hasAccessKey: Boolean(this.settings.accessKey && this.settings.accessKey.trim().length > 10),
            isPorcupine: this.status === WAKE_STATUS.PORCUPINE_ACTIVE,
        };
    }

    setLanguage(newLang) {
        this.lang = newLang || 'en-IN';
        this._setStored('juju_stt_lang', this.lang);
        if (this.isListening && !this.porcupineWorker) {
            this._pauseRecognition();
            this._startContinuousListener();
        }
    }

    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings };
        if (newSettings.accessKey !== undefined) this._setStored(WAKE_WORD_STORAGE_KEYS.ACCESS_KEY, newSettings.accessKey);
        if (newSettings.keywordUrl !== undefined) this._setStored(WAKE_WORD_STORAGE_KEYS.KEYWORD_URL, newSettings.keywordUrl);
        if (newSettings.builtinKeyword !== undefined) this._setStored(WAKE_WORD_STORAGE_KEYS.BUILTIN_KEYWORD, newSettings.builtinKeyword);
        if (newSettings.sensitivity !== undefined) this._setStored(WAKE_WORD_STORAGE_KEYS.SENSITIVITY, newSettings.sensitivity);
        this._notify();

        if (this.isListening) {
            this.stop();
            this.start(this.onWakeWordDetectedCallback, this.onStopCommandCallback);
        }
    }

    /**
     * Watch browser microphone permission status so "Hey Juju" starts automatically
     * as soon as the user grants microphone permission.
     */
    async _watchMicrophonePermission() {
        if (this._permissionWatcherAttached) return;
        if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
        this._permissionWatcherAttached = true;

        try {
            const permStatus = await navigator.permissions.query({ name: 'microphone' });
            this._permissionStatus = permStatus;

            const handlePermChange = () => {
                if (permStatus.state === 'granted' && this.isListening && !this.isPausedForCommand) {
                    this.onMicPermissionGranted();
                } else if (permStatus.state === 'denied') {
                    this.status = WAKE_STATUS.MIC_DENIED;
                    this.statusMessage = 'Microphone permission denied. Allow mic in browser settings for "Hey Juju".';
                    this._notify();
                }
            };

            if (typeof permStatus.addEventListener === 'function') {
                permStatus.addEventListener('change', handlePermChange);
            } else {
                permStatus.onchange = handlePermChange;
            }
        } catch {
            // Safari/iOS may not support navigator.permissions.query({ name: 'microphone' })
        }
    }

    /**
     * Notify the wake-word engine that microphone permission was just granted
     * (e.g. from getUserMedia in Live mode or permission prompt).
     */
    onMicPermissionGranted() {
        if (!this.isListening || this.isPausedForCommand) return;
        this._consecutiveErrors = 0;
        if (this.status === WAKE_STATUS.MIC_DENIED || this.status === WAKE_STATUS.ERROR) {
            this.status = WAKE_STATUS.IDLE;
        }
        if (!this.porcupineWorker && !this.continuousRecognition) {
            this._startContinuousListener();
        }
    }

    /**
     * Start the wake-word engine.
     * Works 100% out-of-the-box using the built-in browser engine (NO key required).
     * If a Picovoice AccessKey is present, optionally utilizes the Porcupine WASM worker.
     *
     * @param {Function} onWakeWordDetected Callback: ({ keyword, command }) => void
     */
    async start(onWakeWordDetected, onStopCommand) {
        if (onWakeWordDetected) this.onWakeWordDetectedCallback = onWakeWordDetected;
        if (onStopCommand) this.onStopCommandCallback = onStopCommand;
        this.isListening = true;
        this.isPausedForCommand = false;
        this._consecutiveErrors = 0;
        this._watchMicrophonePermission();

        const accessKey = this.settings.accessKey?.trim();

        if (accessKey) {
            this.status = WAKE_STATUS.REQUESTING_PERMISSION;
            this.statusMessage = 'Initializing Porcupine Web Worker...';
            this._notify();
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                this.mediaStream = stream;

                let keywordConfig;
                if (this.settings.keywordUrl && this.settings.keywordUrl.trim()) {
                    keywordConfig = {
                        publicPath: this.settings.keywordUrl.trim(),
                        label: 'Hey Juju',
                        sensitivity: this.settings.sensitivity || 0.6,
                    };
                } else {
                    const builtin = BuiltInKeyword[this.settings.builtinKeyword] || BuiltInKeyword.Jarvis;
                    keywordConfig = {
                        builtin: builtin,
                        sensitivity: this.settings.sensitivity || 0.6,
                    };
                }

                const keywordCallback = (detection) => {
                    if (detection && typeof this.onWakeWordDetectedCallback === 'function') {
                        // Suppress self-wake word echo while assistant is speaking through speakers
                        if (typeof window !== 'undefined' && window.__jujuIsSpeaking) {
                            console.log('[WakeWordEngine] Suppressed Porcupine detection because assistant is speaking');
                            return;
                        }
                        console.log('[WakeWordEngine] Porcupine detected wake word:', detection);
                        this.onWakeWordDetectedCallback({
                            keyword: keywordConfig.label || this.settings.builtinKeyword,
                            command: '',
                            rawText: keywordConfig.label || 'Hey Juju',
                        });
                    }
                };

                this.porcupineWorker = await PorcupineWorker.create(
                    accessKey,
                    [keywordConfig],
                    keywordCallback,
                );

                await WebVoiceProcessor.subscribe(this.porcupineWorker);

                this.status = WAKE_STATUS.PORCUPINE_ACTIVE;
                this.statusMessage = `Porcupine Active: Listening for "${keywordConfig.label || this.settings.builtinKeyword}"`;
                this.isListening = true;
                this._notify();
                return;
            } catch (porcupineErr) {
                console.warn('[WakeWordEngine] Porcupine init failed, using built-in browser listener:', porcupineErr);
                if (this.mediaStream) {
                    this.mediaStream.getTracks().forEach((track) => track.stop());
                    this.mediaStream = null;
                }
            }
        }

        // Direct zero-config browser SpeechRecognition wake-word engine
        this._startContinuousListener();
    }

    /**
     * Built-in Continuous Hotword Stream for "Hey Juju" / "Wake Up" / "Wakeup Call" / "ഹേ ജൂജു"
     */
    _startContinuousListener() {
        if (this.isPausedForCommand || !this.isListening) return;
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            this.status = WAKE_STATUS.ERROR;
            this.statusMessage = 'Speech recognition not supported in this browser. Please use Push-to-Talk.';
            this.isListening = false;
            this._notify();
            return;
        }

        try {
            if (this.continuousRecognition) {
                const prev = this.continuousRecognition;
                this.continuousRecognition = null;
                try {
                    prev.onend = null;
                    prev.onerror = null;
                    prev.onresult = null;
                    prev.onstart = null;
                    prev.abort();
                } catch {
                    // ignore
                }
            }

            const rec = new SpeechRecognition();
            rec.continuous = true;
            rec.interimResults = true;
            rec.lang = this.lang || 'en-IN';

            rec.onstart = () => {
                this._consecutiveErrors = 0;
                this.status = WAKE_STATUS.CONTINUOUS_ACTIVE;
                this.statusMessage = 'Listening for "Wake Up", "Wakeup Call", or "Hey Juju"...';
                this.isListening = true;
                this._notify();
            };

            rec.onresult = (event) => {
                this._consecutiveErrors = 0;
                // If assistant is currently speaking through speakers, suppress wake word detection
                // to prevent acoustic echo from cancelling or interrupting the reply voice!
                if (typeof window !== 'undefined' && window.__jujuIsSpeaking) {
                    return;
                }

                for (let i = event.resultIndex; i < event.results.length; ++i) {
                    const text = event.results[i][0].transcript.trim();
                    const normalizedText = text.replace(/[-_]/g, ' ');
                    const lower = normalizedText.toLowerCase().replace(/[,.!?]/g, ' ');

                    // 1. Check for Command 2: Stop / Dismiss ("Juju stop", "stop it", "stop and close", "close")
                    if (isStopCommand(text) || isStopCommand(lower)) {
                        console.log('[WakeWordEngine] Stop command recognized in stream:', text);
                        this._pauseRecognition();
                        if (typeof this.onStopCommandCallback === 'function') {
                            this.onStopCommandCallback({ rawText: text });
                        }
                        break;
                    }

                    // 2. Check for Command 1: Wake Word ("Hey Juju", "Start the AI", "Wake up call", "Eda mone")
                    // Avoid matching generic standalone words like "start", "open", "bro", "eda" alone.
                    const wakeRegex = /(?:\b(?:hey|hi|hello|ok|okay|he|hay|give\s*me\s*(?:a\s*|my\s*)?|i\s*need\s*(?:a\s*)?|can\s*you\s*give\s*me\s*(?:a\s*)?|morning)\b\s*)?(?:\b(?:wake[-\s]*up[-\s]*call|wakeup[-\s]*call|wake[-\s]*up\s*juju|wakeup\s*juju|hey\s*juju\s+and\s+wake[-\s]*up|wake[-\s]*up\s+and\s+hey\s*juju|start\s*(?:the\s*)?ai|start\s*ai|open\s*(?:the\s*)?ai|open\s*juju|wake[-\s]*up|wakeup|hey\s*juju|hi\s*juju|hello\s*juju|ok\s*juju|okay\s*juju|he\s*juju|hay\s*juju|hey\s*jojo|hi\s*jojo|ok\s*jojo|hey\s*jeju|hey\s*joojoo|hey\s*joo\s*joo|hey\s*ju\s+ju|hey\s*chuchu|hey\s*you\s+you|hey\s*zoozoo|hey\s*gigi|a\s*juju|juju|joo\s*joo|ju\s*ju|hey\s*siri|hey\s*google|ok\s*google|eda\s*mone|eda\s*mwone|eda\s*mwonu|machane|machaane)\b|(?:^|\s|[.,!?])(?:വേക്കപ്പ്[-\s]*കോൾ|വേക്കപ്പ്|വേക്\s*അപ്പ്|വേക്കപ്|ഹേ\s*ജൂജു|ജൂജു|ജുജു|ഹേ\s*ജുജു|മച്ചാനേ|എടാ\s*മോനേ|എടാ\s*മോനെ|എടാ\s*ജൂജു|ഉണരൂ|യുണരൂ|ഉണരൂ\s*ജൂജു)(?:$|\s|[.,!?]))/iu;

                    const isWake =
                        isWakeCommand(text) ||
                        isWakeCommand(lower) ||
                        wakeRegex.test(text) ||
                        wakeRegex.test(lower) ||
                        lower.includes('start the ai') ||
                        lower.includes('start ai') ||
                        lower.includes('wake up call') ||
                        lower.includes('wakeup call') ||
                        lower.includes('wake up') ||
                        lower.includes('wakeup') ||
                        lower.includes('hey juju') ||
                        lower.includes('hi juju') ||
                        lower.includes('hello juju') ||
                        lower.includes('ok juju') ||
                        lower.includes('he juju') ||
                        lower.includes('hay juju') ||
                        lower.includes('hey jojo') ||
                        lower.includes('hey joojoo') ||
                        lower.includes('hey joo joo') ||
                        lower.includes('hey ju ju') ||
                        lower.includes('juju') ||
                        lower.includes('joo joo') ||
                        lower.includes('ju ju') ||
                        lower.includes('hey google') ||
                        lower.includes('ok google') ||
                        lower.includes('hey siri') ||
                        lower.includes('eda mone') ||
                        lower.includes('eda mwone') ||
                        lower.includes('machane') ||
                        text.includes('എടാ മോനേ') ||
                        text.includes('എടാ മോനെ') ||
                        text.includes('വേക്കപ്പ്') ||
                        text.includes('ജൂജു') ||
                        text.includes('ജുജു') ||
                        text.includes('ഉണരൂ');

                    if (isWake) {
                        console.log('[WakeWordEngine] Wake word recognized in:', text);

                        const isWakeUpCall =
                            lower.includes('wake up call') ||
                            lower.includes('wakeup call') ||
                            lower.includes('morning call') ||
                            lower.includes('wake me up') ||
                            lower.includes('വേക്ക് അപ്പ് കോൾ') ||
                            lower.includes('വേക്കപ്പ് കോൾ') ||
                            lower.includes('വെയ്ക്കപ്പ് കോൾ') ||
                            text.includes('വേക്കപ്പ് കോൾ') ||
                            text.includes('വേക്ക് അപ്പ് കോൾ');

                        // Extract trailing command if user spoke command in same breath
                        let trailing = text.replace(wakeRegex, '').trim();
                        trailing = trailing.replace(/\b(?:start\s*(?:the\s*)?ai|start\s*ai|start|open)\b/gi, '').trim();
                        trailing = trailing.replace(/^[,.!?\s-]+/, '').trim();

                        if (isWakeUpCall) {
                            const isJustFiller = /^(?:give\s*me\s*(?:a\s*|my\s*)?|can\s*you\s*(?:give\s*me\s*(?:a\s*)?)?|i\s*want\s*(?:a\s*)?|i\s*need\s*(?:a\s*)?|please|for\s*today|today|morning|for\s*me)*$/i.test(trailing);
                            if (!trailing || isJustFiller) {
                                trailing = 'wakeup call';
                            }
                        }

                        let matchedKeyword = 'Hey Juju';
                        if (lower.includes('start the ai') || lower.includes('start ai')) {
                            matchedKeyword = 'Start the AI';
                        } else if (isWakeUpCall) {
                            matchedKeyword = 'Wakeup Call';
                        } else if (lower.includes('siri')) {
                            matchedKeyword = 'Hey Siri';
                        } else if (lower.includes('google')) {
                            matchedKeyword = 'Hey Google';
                        } else if (lower.includes('alexa')) {
                            matchedKeyword = 'Alexa';
                        } else if (lower.includes('wake')) {
                            matchedKeyword = 'Wake up';
                        } else if (lower.includes('eda') || lower.includes('machu')) {
                            matchedKeyword = 'Eda mone';
                        }

                        // Cleanly detach wake listener before passing control to command processor
                        this._pauseRecognition();

                        if (typeof this.onWakeWordDetectedCallback === 'function') {
                            this.onWakeWordDetectedCallback({
                                keyword: matchedKeyword,
                                command: trailing,
                                rawText: text,
                            });
                        }
                        break;
                    }
                }
            };

            rec.onerror = (event) => {
                if (event.error === 'aborted') {
                    // Intentional pause or abort; do not trigger restart or error
                    return;
                }
                if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
                    this.status = WAKE_STATUS.MIC_DENIED;
                    this.statusMessage = 'Microphone permission needed. Click anywhere to activate voice.';
                    this._notify();

                    this._attachGestureResume();
                    return;
                } else if (event.error === 'audio-capture') {
                    this.status = WAKE_STATUS.ERROR;
                    this.statusMessage = 'No microphone detected for wake-word detection.';
                    this.isListening = false;
                    this._notify();
                    return;
                } else if (event.error === 'no-speech') {
                    // Silence timeout in continuous mode; onend will smoothly restart
                    return;
                } else if (this.isListening && !this.isPausedForCommand) {
                    this._consecutiveErrors += 1;
                    if (this._consecutiveErrors >= 5) {
                        this.status = WAKE_STATUS.ERROR;
                        this.statusMessage = event.error === 'network'
                            ? 'Browser speech service unavailable for wake word. Tap orb to talk via Gemini Live.'
                            : `Wake-word listener paused (${event.error || 'error'}).`;
                        this.isListening = false;
                        this._notify();
                        return;
                    }
                    const backoff = Math.min(1500 * Math.pow(2, this._consecutiveErrors - 1), 12000);
                    this._scheduleRestart(backoff);
                }
            };

            rec.onend = () => {
                // Prevent restart loop if microphone was blocked/not-allowed or errored out
                if (
                    this.isListening &&
                    !this.isPausedForCommand &&
                    this.status !== WAKE_STATUS.MIC_DENIED &&
                    this.status !== WAKE_STATUS.ERROR
                ) {
                    const now = Date.now();
                    const delay = now - this._lastRestartAt < 800 ? 1200 : 400;
                    this._lastRestartAt = now;
                    this._scheduleRestart(delay);
                }
            };

            this.continuousRecognition = rec;
            rec.start();
        } catch (err) {
            console.error('[WakeWordEngine] Failed to start continuous recognition:', err);
            this.status = WAKE_STATUS.ERROR;
            this.statusMessage = 'Could not activate wake word listener.';
            this._notify();
            this._scheduleRestart(1000);
        }
    }

    _attachGestureResume() {
        if (this._gestureListenerAttached) return;
        this._gestureListenerAttached = true;

        const resumeOnGesture = () => {
            window.removeEventListener('click', resumeOnGesture, true);
            window.removeEventListener('keydown', resumeOnGesture, true);
            window.removeEventListener('touchstart', resumeOnGesture, true);
            this._gestureListenerAttached = false;

            if (this.isListening && !this.isPausedForCommand) {
                this.status = WAKE_STATUS.IDLE;
                this._consecutiveErrors = 0;
                // Call synchronously inside gesture handler so iOS Safari preserves the user-gesture token
                this._startContinuousListener();
            }
        };

        window.addEventListener('click', resumeOnGesture, true);
        window.addEventListener('keydown', resumeOnGesture, true);
        window.addEventListener('touchstart', resumeOnGesture, true);
    }

    async requestPermission() {
        try {
            if (navigator.mediaDevices?.getUserMedia) {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                stream.getTracks().forEach((track) => track.stop());
                this.status = WAKE_STATUS.IDLE;
                this._notify();
                this._scheduleRestart(100);
                return true;
            }
        } catch (err) {
            console.warn('[WakeWordEngine] Permission request failed:', err);
            this.status = WAKE_STATUS.MIC_DENIED;
            this.statusMessage = 'Microphone permission denied in browser.';
            this._notify();
            return false;
        }
        return false;
    }

    pause() {
        this.isPausedForCommand = true;
        this._pauseRecognition();
    }

    _scheduleRestart(delay = 400) {
        if (this.isPausedForCommand || !this.isListening) return;
        if (this.restartTimeout) clearTimeout(this.restartTimeout);
        this.restartTimeout = setTimeout(() => {
            if (this.isListening && !this.isPausedForCommand && !this.porcupineWorker) {
                try {
                    this._startContinuousListener();
                } catch {
                    // ignore if already running
                }
            }
        }, delay);
    }

    _pauseRecognition() {
        if (this.restartTimeout) {
            clearTimeout(this.restartTimeout);
            this.restartTimeout = null;
        }

        if (this.continuousRecognition) {
            const rec = this.continuousRecognition;
            this.continuousRecognition = null;
            try {
                rec.onend = null;
                rec.onerror = null;
                rec.onresult = null;
                rec.onstart = null;
                rec.abort();
            } catch {
                // ignore
            }
        }
    }

    resume() {
        this.isPausedForCommand = false;
        this._consecutiveErrors = 0;
        if (this.status === WAKE_STATUS.ERROR || this.status === WAKE_STATUS.MIC_DENIED) {
            this.status = WAKE_STATUS.IDLE;
        }
        if (this.isListening) {
            if (this.porcupineWorker) {
                // Porcupine continues via WebVoiceProcessor
            } else {
                if (this.restartTimeout) clearTimeout(this.restartTimeout);
                this.restartTimeout = setTimeout(() => {
                    if (this.isListening && !this.isPausedForCommand) {
                        this._startContinuousListener();
                    }
                }, 350);
            }
        }
    }

    /**
     * Stop wake-word detection and release all hardware resources.
     */
    async stop() {
        this.isListening = false;
        if (this.restartTimeout) clearTimeout(this.restartTimeout);
        this._cleanup();
        this.status = WAKE_STATUS.IDLE;
        this.statusMessage = 'Wake-word detection paused.';
        this._notify();
    }

    _cleanup() {
        if (this.restartTimeout) {
            clearTimeout(this.restartTimeout);
            this.restartTimeout = null;
        }

        if (this.porcupineWorker) {
            try {
                WebVoiceProcessor.unsubscribe(this.porcupineWorker);
                this.porcupineWorker.terminate();
            } catch (e) {
                console.warn('Error terminating Porcupine worker', e);
            }
            this.porcupineWorker = null;
        }

        if (this.continuousRecognition) {
            try {
                this.continuousRecognition.onend = null;
                this.continuousRecognition.onerror = null;
                this.continuousRecognition.abort();
            } catch {
                // ignore
            }
            this.continuousRecognition = null;
        }

        this._releaseMediaStream();
    }

    _releaseMediaStream() {
        if (this.mediaStream) {
            try {
                this.mediaStream.getTracks().forEach((track) => track.stop());
            } catch {
                // ignore
            }
            this.mediaStream = null;
        }
    }
}

export const wakeWordEngine = new WakeWordEngine();
