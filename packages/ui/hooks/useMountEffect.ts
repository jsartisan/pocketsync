import { useEffect, type EffectCallback } from 'react';

/**
 * Runs once on mount and cleans up on unmount. To rerun it for a new id,
 * give the component a `key` instead of adding dependencies.
 */
export function useMountEffect(effect: EffectCallback) {
  useEffect(effect, []);
}
