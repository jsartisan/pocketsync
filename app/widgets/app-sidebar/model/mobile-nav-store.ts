import { proxy, useSnapshot } from 'valtio';
import { useRouterState } from '@tanstack/react-router';

export type MobileNavSheet = 'devices' | 'more';

/** The open sheet and the page it was opened on, so navigating away closes it. */
const store = proxy<{ sheet: MobileNavSheet | null; openedOn: string }>({
  sheet: null,
  openedOn: '',
});

export const mobileNavActions = {
  open: (sheet: MobileNavSheet, href: string) => {
    store.sheet = sheet;
    store.openedOn = href;
  },
  close: () => {
    store.sheet = null;
  },
};

export function useOpenMobileNavSheet() {
  const { sheet, openedOn } = useSnapshot(store);
  const href = useRouterState({ select: (state) => state.location.href });
  return { sheet: openedOn === href ? sheet : null, href };
}
