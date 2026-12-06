import { useSyncExternalStore } from 'react';

import type { AppStyle, AppTheme } from '@/types/settings';

type Appearance = { systemDark: boolean; style: AppStyle };

let appearance: Appearance = { systemDark: false, style: 'default' };
const listeners = new Set<() => void>();

function update(next: Partial<Appearance>) {
  appearance = { ...appearance, ...next };
  const root = document.documentElement;
  root.classList.toggle('dark', appearance.systemDark);
  if (appearance.style === 'default') delete root.dataset.theme;
  else root.dataset.theme = appearance.style;
  for (const listener of listeners) listener();
}

const applySystemDark = (systemDark: boolean) => update({ systemDark });

/** Mirrors the main process's native theme and the saved style onto the root element the ui kit styles from. */
export function initAppearance() {
  void window.darkMode.value().then(applySystemDark);
  window.darkMode.onChange(applySystemDark);
  void window.settings.get().then((settings) => update({ style: settings.style }));
}

export async function toggleDarkMode() {
  applySystemDark(await window.darkMode.toggle());
}

/** Points the main process's native theme at `theme`; the `.dark` class follows. */
export async function applyTheme(theme: AppTheme) {
  if (theme === 'system') {
    await window.darkMode.system();
    applySystemDark(await window.darkMode.value());
    return;
  }
  if ((theme === 'dark') !== (await window.darkMode.value())) await toggleDarkMode();
}

export const applyStyle = (style: AppStyle) => update({ style });

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useAppearance = () => useSyncExternalStore(subscribe, () => appearance);

export const useIsDarkMode = () => useAppearance().systemDark;
