import { useSyncExternalStore } from 'react';

import type { AppTheme } from '@/types/settings';

let isDark = false;
const listeners = new Set<() => void>();

function apply(value: boolean) {
  isDark = value;
  document.documentElement.classList.toggle('dark', value);
  for (const listener of listeners) listener();
}

/** Mirrors the main process's native theme onto the `.dark` class the ui kit styles from. */
export function initDarkMode() {
  void window.darkMode.value().then(apply);
  window.darkMode.onChange(apply);
}

export async function toggleDarkMode() {
  apply(await window.darkMode.toggle());
}

/** Points the main process's native theme at `theme`; the `.dark` class follows. */
export async function applyTheme(theme: AppTheme) {
  if (theme === 'system') {
    await window.darkMode.system();
    apply(await window.darkMode.value());
    return;
  }
  if ((theme === 'dark') !== (await window.darkMode.value())) await toggleDarkMode();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useIsDarkMode = () => useSyncExternalStore(subscribe, () => isDark);
