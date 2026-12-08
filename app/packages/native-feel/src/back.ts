import type { PluginListener } from '@tauri-apps/api/core';
import { onBackButtonPress } from '@tauri-apps/api/app';

/** Handles a back press and returns true, or returns false to let the next one try. */
export type BackHandler = () => boolean;

export type NativeBackOptions = {
  /** The router's history. Back goes here once nothing on screen wants it. */
  history: { canGoBack: () => boolean; back: () => void };
  /**
   * Matches an open overlay that back should close: a modal, drawer, sheet, popover or menu.
   * The default fits react-aria-components, whose overlays are portalled to `<body>`.
   */
  overlaySelector?: string;
};

const DEFAULT_OVERLAY_SELECTOR =
  'body > [data-rac]:has([role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"])';

const handlers: BackHandler[] = [];
let sync = () => {};

/**
 * Claims the back button for screen state that is not a route or an overlay, such as a
 * selection mode. The handler added last runs first. Returns the function that removes it.
 */
export function addBackHandler(handler: BackHandler): () => void {
  handlers.push(handler);
  sync();
  return () => {
    const index = handlers.lastIndexOf(handler);
    if (index !== -1) handlers.splice(index, 1);
    sync();
  };
}

/** Closes the top overlay the way its own Escape key does, so every overlay closes the same way. */
function dismissTopOverlay(selector: string): boolean {
  const overlays = document.querySelectorAll<HTMLElement>(selector);
  const top = overlays[overlays.length - 1];
  if (!top) return false;
  const focused = document.activeElement;
  const target = focused instanceof HTMLElement && top.contains(focused) ? focused : top;
  const escape = new KeyboardEvent('keydown', {
    key: 'Escape',
    code: 'Escape',
    bubbles: true,
    cancelable: true,
  });
  target.dispatchEvent(escape);
  return escape.defaultPrevented;
}

/** One back press, in the order Android users expect: overlay, then screen state, then history. */
export function handleBack({
  history,
  overlaySelector = DEFAULT_OVERLAY_SELECTOR,
}: NativeBackOptions): void {
  if (dismissTopOverlay(overlaySelector)) return;
  for (let index = handlers.length - 1; index >= 0; index--) {
    if (handlers[index]()) return;
  }
  if (history.canGoBack()) history.back();
}

/**
 * Wires the Android back button (and back gesture) to the app. Tauri hands back presses to
 * JavaScript only while a listener is registered, and a listener also stops the system from
 * leaving the app. So the listener exists only while an overlay is open or a handler is added.
 * The rest of the time Android keeps its own behaviour: the webview goes back through history,
 * and on the first screen the system plays its predictive back animation and backgrounds the
 * app without restarting it. Returns the function that removes the wiring.
 */
export function installNativeBack(options: NativeBackOptions): () => void {
  const selector = options.overlaySelector ?? DEFAULT_OVERLAY_SELECTOR;
  let listener: Promise<PluginListener | null> | null = null;

  sync = () => {
    const wanted = handlers.length > 0 || document.querySelector(selector) !== null;
    if (wanted && !listener) {
      listener = onBackButtonPress(() => handleBack(options)).catch(() => null);
    } else if (!wanted && listener) {
      void listener.then((active) => active?.unregister());
      listener = null;
    }
  };

  const observer = new MutationObserver(() => sync());
  observer.observe(document.body, { childList: true });
  sync();

  return () => {
    observer.disconnect();
    handlers.length = 0;
    sync();
    sync = () => {};
  };
}
