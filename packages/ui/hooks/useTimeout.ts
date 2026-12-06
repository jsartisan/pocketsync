import { useEffect, useEffectEvent } from 'react';

/**
 * Calls the latest callback once, `delayMs` after the delay is set or changes,
 * or after `restartKey` changes; `null` cancels it.
 */
export function useTimeout(
  callback: () => void,
  delayMs: number | null,
  restartKey?: unknown,
) {
  const onTimeout = useEffectEvent(callback);
  useEffect(() => {
    if (delayMs === null) return;
    const id = setTimeout(() => onTimeout(), delayMs);
    return () => clearTimeout(id);
  }, [delayMs, restartKey]);
}
