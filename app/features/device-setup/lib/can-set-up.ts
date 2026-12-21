import { thisDeviceName } from '@/shared/lib/this-device';

/** Pokketsync installs emulators and games on Android phones and handhelds, and on a Mac. */
export const canSetUpThisDevice = () => {
  const device = thisDeviceName();
  return device === 'phone' || device === 'Mac';
};
