import { impactFeedback, selectionFeedback } from '@tauri-apps/plugin-haptics';

export type HapticKind = 'selection' | 'light' | 'medium' | 'heavy';

/**
 * A short tap from the vibration motor, as native controls give on a long press or a toggle.
 * Needs `tauri-plugin-haptics` in the app. On desktop, or without the plugin, it does nothing.
 */
export function haptic(kind: HapticKind = 'selection'): void {
  const feedback = kind === 'selection' ? selectionFeedback() : impactFeedback(kind);
  void feedback.catch(() => {});
}
