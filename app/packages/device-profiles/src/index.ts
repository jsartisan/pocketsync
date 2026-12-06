import type { DeviceProfile, DeviceProfileDraft } from './types';
import androidEsde from '../profiles/android-esde.json';
import knulli from '../profiles/knulli.json';
import muos from '../profiles/muos.json';
import onion from '../profiles/onion-os.json';
import retroarch from '../profiles/retroarch.json';
import steamdeck from '../profiles/steamdeck.json';

export type * from './types';

type ProfileFile = Omit<DeviceProfile, 'createdAt' | 'updatedAt'> & {
  createdAt: string;
  updatedAt: string;
};

/**
 * Built-in profiles are data files in `../profiles/`, shared with the Rust backend, so they can
 * be edited without code changes.
 */
const fromFile = (file: ProfileFile): DeviceProfile => ({
  ...file,
  createdAt: new Date(file.createdAt),
  updatedAt: new Date(file.updatedAt),
});

const files: ProfileFile[] = [onion, knulli, muos, retroarch, steamdeck, androidEsde] as ProfileFile[];

const profiles: Record<string, DeviceProfile> = Object.fromEntries(
  files.map((file) => [file.id, fromFile(file)])
);

// API functions
export const getDeviceProfile = (id: string): DeviceProfile | null => {
  return profiles[id] || null;
};

export const getAllDeviceProfiles = (): DeviceProfile[] => {
  return Object.values(profiles);
};

export const getDeviceProfileIds = (): string[] => {
  return Object.keys(profiles);
};

export function cloneProfile(baseProfileId: string, newName: string): DeviceProfileDraft {
  const baseProfile = getDeviceProfile(baseProfileId);
  if (!baseProfile) {
    throw new Error(`Base profile with ID "${baseProfileId}" not found.`);
  }
  const { id: _id, ...rest } = baseProfile;

  return {
    ...structuredClone(rest),
    name: newName,
    isBuiltIn: false,
  };
}
