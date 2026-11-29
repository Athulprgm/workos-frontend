import { memo } from 'react';
import { TrawbitOrb } from './TrawbitOrb';

/**
 * JujuOrb compatibility adapter.
 * Seamlessly routes calls to the TrawbitOrb component.
 */
export const JujuOrb = memo(function JujuOrb({
    state = 'IDLE',
    audioLevel = 0,
    size = 'compact',
    onClick = null,
    className = '',
}) {
    const orbSize =
        size === 'mini' || size === 'symbol' || size === 'button'
            ? 'mini'
            : size === 'hero' || size === 'expanded'
            ? 'expanded'
            : 'compact';

    // Normalize state to VoiceState
    const normalizedState =
        state === 'LISTENING_FOR_COMMAND' || state === 'WAKE_WORD_DETECTED'
            ? 'LISTENING'
            : state === 'PROCESSING' || state === 'EXECUTING_ACTION'
            ? 'THINKING'
            : state === 'SPEAKING'
            ? 'SPEAKING'
            : state === 'ERROR'
            ? 'ERROR'
            : 'IDLE';

    return (
        <TrawbitOrb
            state={normalizedState}
            audioLevel={audioLevel}
            size={orbSize}
            onClick={onClick}
            className={className}
        />
    );
});
