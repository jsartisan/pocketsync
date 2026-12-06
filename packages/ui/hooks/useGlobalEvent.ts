import { useEffect, useEffectEvent } from 'react';

type GlobalEventOptions = { enabled?: boolean; capture?: boolean };

export function useWindowEvent<K extends keyof WindowEventMap>(
  type: K,
  handler: (event: WindowEventMap[K]) => void,
  options?: GlobalEventOptions,
) {
  useGlobalEvent(globalThis.window, type, handler, options);
}

export function useDocumentEvent<K extends keyof DocumentEventMap>(
  type: K,
  handler: (event: DocumentEventMap[K]) => void,
  options?: GlobalEventOptions,
) {
  useGlobalEvent(globalThis.document, type, handler, options);
}

function useGlobalEvent<E extends Event>(
  target: EventTarget,
  type: string,
  handler: (event: E) => void,
  { enabled = true, capture = false }: GlobalEventOptions = {},
) {
  // The cleanup detaches the listener only once effects flush, after the
  // disabling render is already on screen. Checking `enabled` here drops an
  // event that lands in that gap.
  const onEvent = useEffectEvent((event: E) => {
    if (enabled) handler(event);
  });
  useEffect(() => {
    if (!enabled) return;
    const listener = (event: Event) => onEvent(event as E);
    target.addEventListener(type, listener, capture);
    return () => target.removeEventListener(type, listener, capture);
  }, [target, type, enabled, capture]);
}
