import { memo } from 'react';
import { TrawbitDynamicIsland } from './TrawbitDynamicIsland';

/**
 * JujuDynamicIsland compatibility wrapper.
 * Directly routes to the TrawbitDynamicIsland component.
 */
export const JujuDynamicIsland = memo(function JujuDynamicIsland(props) {
    return <TrawbitDynamicIsland {...props} />;
});
