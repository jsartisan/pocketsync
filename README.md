<img width="150" height="150" alt="Pocketsync logo" src="docs/public/logo.svg" />

# Pocketsync

Pocketsync is a desktop app for macOS and Windows that keeps one master game library on an external SSD and sets up your retro handhelds from it. You organize ROMs, BIOS files, covers and saves once, in one place. Pocketsync then copies the right files into the right folders for each device.

Built on [ROMie](https://github.com/jzimz/romie) (MIT), by JZimz.

## Why Pocketsync

Every handheld frontend expects its own folder names, its own media layout and its own save paths. Keeping three devices in step by hand means copying the same games three times and fixing paths each time. Pocketsync treats the SSD as the source of truth and translates it for each device at sync time, so adding a device is a profile, not a rebuild.

The goal is end-to-end device setup from that one library:

- ROMs, sorted per system
- BIOS files
- Covers, screenshots and other scraped media
- Saves and save states, copied to the device first and backed up later
- Emulator and frontend configuration, later on

Everything runs locally. There is no server and no account.

## Target devices

- **Steam Deck** with EmuDeck. This is the first target.
- **Android handhelds** such as the AYN Thor and Retroid Pocket, with ES-DE and RetroArch. These come next.
- **Linux firmware handhelds** through the profiles inherited from ROMie: Onion OS (Miyoo Mini and Mini+), muOS and Knulli (Anbernic and other ARM handhelds), and a generic RetroArch layout.
- **Anything else** through a custom profile. Download the template, adjust it for your device and upload it.

Device profiles are data files, so a new device or a changed folder layout does not need a code change. The Steam Deck and Android profiles are still on the roadmap below. Today the shipped profiles are the ROMie ones.

## Library layout

Pocketsync keeps the master library in one folder on the SSD:

```
Emulation/
├── roms/<system>/                          # one folder per ES-DE system name
├── bios/
├── saves/<emulator>/<system>/
├── states/<emulator>/<system>/
├── media/<system>/
│   ├── covers/
│   ├── screenshots/
│   ├── titlescreens/
│   └── videos/
└── pocketsync/                             # app database, device profiles, sync history
```

System folders use ES-DE's system names. Emulators are installed on each device, not stored in the library. Device profiles map this layout onto each device's folders when you sync. The app moves to this layout in stages. Today your ROMs stay where you import them from, and the app database lives in the app's own data folder.

## What works today

- **Library management.** Import a ROM folder, detect each game's system and normalize file names to proper titles. Zip and 7z archives that hold one ROM stay compressed.
- **Playlists.** Tag games into collections and sync a playlist to a device.
- **Device sync.** Copy ROMs to an SD card or device folder with the folder structure its profile expects.
- **RetroAchievements.** Match ROMs by hash against the RetroAchievements database and show your achievement progress. Your API key is encrypted with Electron's `safeStorage` and never leaves your machine.
- **Library views.** Switch the library between list, grid and details layouts.
- **Styles.** Pick one of nine looks (Default, Pixel, Flat, CRT terminal, Synthwave, Pocket LCD, Deck, Neon split and Wave), each with a light and a dark palette.

See the [supported systems](SUPPORTED_SYSTEMS.md) for every system and file extension the importer recognizes.

## Roadmap

These are planned and not in the app yet:

1. Android profile for ES-DE and RetroArch (AYN Thor, Retroid Pocket)
2. Steam Deck profile for EmuDeck
3. Incremental sync that copies only what changed
4. BIOS sync
5. Covers and metadata from a scraper, written into each frontend's media folders
6. RetroArch save backup from the device to the library
7. Two-way save sync
8. Emulator and frontend setup on the device
9. Move the library to the layout above

Track work and report bugs in [GitHub issues](https://github.com/jsartisan/pocketsync/issues).

## Download

There are no Pocketsync releases yet. Build it from source as described below.

## Development

Pocketsync is an Electron app with a React and TypeScript renderer, built with Vite through Electron Forge. Data lives in SQLite through Drizzle ORM. A Tauri 2 build with a Rust backend is growing beside it in `src-tauri/` and will replace Electron.

One command checks for everything the app needs, installs what's missing, and starts it:

```bash
task dev           # or: pnpm dev
```

It makes sure Node 26 (pinned in `.nvmrc`) is in use, installing it with fnm, mise or nvm if needed. It also installs pnpm if it's missing, runs `pnpm install` when the lockfile changed, and starts the Electron app. `task dev:tauri` (or `pnpm dev:tauri`) also installs Rust and the system webview libraries, then starts the Tauri build. `task setup` installs everything without starting anything. `task` is [go-task](https://taskfile.dev) (`brew install go-task`).

```bash
task test          # Vitest suite and Rust tests
task lint          # oxlint, ESLint, type check and Prettier
pnpm package       # build a packaged Electron app
```

[`AGENTS.md`](AGENTS.md) describes the project structure, code style and conventions. [`CONTRIBUTING.md`](CONTRIBUTING.md) covers bug reports and pull requests.

## License and credits

Pocketsync is released under the MIT license. See [`LICENSE`](LICENSE).

Pocketsync started as an import of [ROMie](https://github.com/jzimz/romie) by JZimz, also MIT. The library import, RetroAchievements matching, playlists, device sync and the Onion OS, muOS, Knulli and RetroArch profiles come from ROMie. ROMie's license and copyright notice stay in this repository.

Pocketsync adds:

- A React renderer on a React Aria and Tailwind CSS component kit, replacing ROMie's Vue UI
- List, grid and details layouts for the library
- Nine switchable styles with light and dark palettes
- The Pocketsync name and logo
- The external SSD library, Android and Steam Deck work in the roadmap above

Pocketsync is an independent project. It is not affiliated with or endorsed by Valve, AYN, Retroid, RetroAchievements, ES-DE, EmuDeck, RetroArch or any console maker. Product names are used only to say which devices and tools Pocketsync works with.
