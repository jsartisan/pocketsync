import { proxy, useSnapshot } from 'valtio';

export const settingsDialogStore = proxy({ isOpen: false });

export const settingsDialogActions = {
  open: () => {
    settingsDialogStore.isOpen = true;
  },
  setOpen: (isOpen: boolean) => {
    settingsDialogStore.isOpen = isOpen;
  },
};

export const useSettingsDialogOpen = () => useSnapshot(settingsDialogStore).isOpen;
