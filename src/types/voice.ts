export type VoiceState = 'IDLE' | 'CONNECTING' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'INTERRUPTED' | 'RECONNECTING' | 'MUTED' | 'ERROR' | 'DISCONNECTED';

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    text: string;
    timestamp: string;
}

export interface VoiceConfirmation {
    action?: string;
    title?: string;
    warning?: string;
    [key: string]: any;
}

export interface TrawbitOrbProps {
    state: VoiceState;
    audioLevel?: number; // 0.0 to 1.0 real-time amplitude
    size?: 'mini' | 'compact' | 'medium' | 'expanded';
    className?: string;
    onClick?: (e?: React.MouseEvent) => void;
}

export interface TrawbitWaveformProps {
    state: VoiceState;
    audioLevel?: number;
    barCount?: number;
    className?: string;
}

export interface TrawbitDynamicIslandProps {
    state: VoiceState;
    audioLevel?: number;
    isOpen: boolean;
    onToggleOpen: () => void;
    onMicClick?: (e?: React.MouseEvent) => void;
    onStopClick?: (e?: React.MouseEvent) => void;
    onRetry?: () => void;
    wakeWordListening?: boolean;
    wakeActive?: boolean;
}

export interface TrawbitVoicePanelProps {
    isOpen: boolean;
    state: VoiceState;
    audioLevel: number;
    transcriptInput: string;
    latestResponse: string;
    speakingText?: string;
    isMuted: boolean;
    onToggleMute: () => void;
    onEndSession: () => void;
    onClose: () => void;
    onMinimize: () => void;
    onStartListening: () => void;
    onStopListening: () => void;
    onStopSpeaking: () => void;
    onSubmitText: (text: string) => void;
    chatHistory: ChatMessage[];
    pendingConfirmation?: VoiceConfirmation | null;
    onConfirmAction?: () => void;
    onCancelConfirmation?: () => void;
    sttLang?: string;
    onToggleLang?: () => void;
    wakeWordListening?: boolean;
    onToggleWakeWord?: () => void;
    onOpenSettings?: () => void;
}
