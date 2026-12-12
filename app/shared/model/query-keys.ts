export const queryKeys = {
  roms: {
    all: ['roms'] as const,
    list: () => [...queryKeys.roms.all, 'list'] as const,
    stats: () => [...queryKeys.roms.all, 'stats'] as const,
    metadata: (romId: string) => [...queryKeys.roms.all, 'metadata', romId] as const,
    installed: () => [...queryKeys.roms.all, 'installed'] as const,
    emulators: () => [...queryKeys.roms.all, 'emulators'] as const,
    apps: () => [...queryKeys.roms.all, 'apps'] as const,
    ports: () => [...queryKeys.roms.all, 'ports'] as const,
    systemFiles: () => [...queryKeys.roms.all, 'system-files'] as const,
    setupStatus: () => [...queryKeys.roms.all, 'setup-status'] as const,
  },
  devices: {
    all: ['devices'] as const,
    list: () => [...queryKeys.devices.all, 'list'] as const,
    profiles: () => [...queryKeys.devices.all, 'profiles'] as const,
    storage: () => [...queryKeys.devices.all, 'storage'] as const,
    usbPhones: () => [...queryKeys.devices.all, 'usb-phones'] as const,
    mount: (deviceId: string) => [...queryKeys.devices.all, 'mount', deviceId] as const,
    saves: (deviceId: string) => [...queryKeys.devices.all, 'saves', deviceId] as const,
  },
  settings: {
    all: ['settings'] as const,
    app: () => [...queryKeys.settings.all, 'app'] as const,
    retroAchievements: () => [...queryKeys.settings.all, 'retroachievements'] as const,
    raProfile: () => [...queryKeys.settings.all, 'retroachievements', 'profile'] as const,
  },
  media: {
    covers: () => ['media', 'covers'] as const,
    steamGridDbKey: () => ['media', 'steamgriddb-key'] as const,
  },
  organize: {
    last: () => ['organize', 'last'] as const,
    unavailableReason: (libraryPath: string) =>
      ['organize', 'unavailable-reason', libraryPath] as const,
  },
  darkMode: ['dark-mode'] as const,
};
