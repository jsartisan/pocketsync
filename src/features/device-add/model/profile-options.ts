import type { DeviceProfile } from '@romie/device-profiles';

export type ProfileOption = { id: string; name: string };
export type ProfileSection = { id: string; title: string; options: ProfileOption[] };
export type ProfileOptions =
  { kind: 'flat'; options: ProfileOption[] } | { kind: 'grouped'; sections: ProfileSection[] };

export const DEFAULT_PROFILE_ID = 'onion-os';

/** Flat while every profile is built in; split into standard and custom once the user uploads one. */
export function profileOptions(profiles: DeviceProfile[]): ProfileOptions {
  const standard: ProfileOption[] = [];
  const custom: ProfileOption[] = [];
  for (const profile of profiles) {
    (profile.isBuiltIn ? standard : custom).push({ id: profile.id, name: profile.name });
  }
  if (custom.length === 0) return { kind: 'flat', options: standard };
  return {
    kind: 'grouped',
    sections: [
      { id: 'standard', title: 'Standard Profiles', options: standard },
      { id: 'custom', title: 'Custom Profiles', options: custom },
    ],
  };
}
