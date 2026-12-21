# Supported Gaming Systems

Pokketsync supports the following gaming systems with automatic ROM detection and organization.

### Nintendo Consoles

- **NES** (Nintendo Entertainment System, 1985) - `.nes`
- **SNES** (Super Nintendo Entertainment System, 1990) - `.sfc`, `.snes`, `.smc`
- **N64** (Nintendo 64, 1996) - `.n64`, `.v64`, `.z64`
- **GameCube** (Nintendo GameCube, 2001) - `.iso`, `.rvz`, `.gcm`
- **Wii** (Nintendo Wii, 2006) - `.wbfs`, `.rvz`, `.iso`, `.wia`
- **Wii U** (Nintendo Wii U, 2012) - `.wux`, `.wud`, `.wua`
- **Switch** (Nintendo Switch, 2017) - `.nsp`, `.xci`, `.nsz`, `.xcz`
- **Virtual Boy** (Nintendo Virtual Boy, 1995) - `.vb`

### Nintendo Handhelds

- **Game Boy** (Nintendo Game Boy, 1989) - `.gb`, `.dmg`
- **Game Boy Color** (Nintendo Game Boy Color, 1998) - `.gbc`
- **Game Boy Advance** (Nintendo Game Boy Advance, 2001) - `.gba`
- **Nintendo DS** (Nintendo DS, 2004) - `.nds`
- **Nintendo DSi** (Nintendo DSi, 2009) - `.nds`, `.dsi`, `.srl`
- **3DS** (Nintendo 3DS, 2011) - `.3ds`, `.cci`, `.cia`, `.cxi`

### Sega Systems

- **Genesis** (Sega Genesis / Mega Drive, 1988) - `.md`, `.gen`, `.smd`
- **Master System** (Sega Master System, 1986) - `.sms`
- **Game Gear** (Sega Game Gear, 1990) - `.gg`

### Sony Systems

- **PlayStation** (Sony PlayStation, 1994) - `.chd`, `.pbp`
- **PS2** (PlayStation 2, 2000) - `.iso`, `.chd`, `.cso`
- **PSP** (PlayStation Portable, 2004) - `.iso`

### Atari Systems

- **Atari 2600** (Atari 2600, 1977) - `.a26`, `.bin`
- **Lynx** (Atari Lynx, 1989) - `.lnx`

### Other Systems

- **Neo Geo Pocket** (SNK Neo Geo Pocket / Pocket Color, 1998) - `.ngp`, `.ngc`
- **PC Engine** (NEC PC Engine / TurboGrafx-16, 1987) - `.pce`
- **MSX** (MSX / MSX2, 1983) - `.dsk`, `.mx1`, `.mx2`, `.rom`, `.cas`, `.m3u`
- **WonderSwan** (Bandai WonderSwan / WonderSwan Color, 1999) - `.ws`, `.wsc`
- **Arcade** (MAME, 1971+) - `.zip`, `.bin`

## How the system is chosen

A folder named after a system (`switch`, `ps2`, `gamecube`, `fbneo`, as ES-DE and EmuDeck lay out a library) sets the system for every file below it, however deep. When a file's extension belongs to that system, the folder decides. Otherwise the extension decides when only one system uses it. Files whose system can't be told apart, such as an `.iso` outside any system folder, are skipped.

Inside an arcade folder (`arcade`, `mame`, `fbneo`, `neogeo` and similar), each `.zip` is imported as a romset without looking inside it.

## Archive Files (ZIP/7Z)

Pokketsync supports compressed ROM files in `.zip` and `.7z` formats with automatic detection:

- **Import**: Pokketsync looks inside archives and processes single ROM files for system detection and RetroAchievements verification
- **Storage**: Archive files remain compressed in your library
- **Sync**: Compressed files are copied to your device as-is (not extracted)
- **Requirement**: Archives must contain exactly one supported ROM file, no larger than 64 MB

This saves storage space while maintaining compatibility with most emulators that can read compressed ROMs directly.

## Known Issues

**PlayStation (PSX) and PS2** `.cue` + `.bin` dumps aren't imported yet, because a game spans several files. Single-file `.chd`, `.pbp` and `.iso` dumps work.

**Switch** updates and DLC packages are skipped. Pokketsync imports the base game, told apart by the title ID in the filename (updates end in `800`). A cartridge with an update built in imports as one game.

**PS3** and installed **Wii U** folders (`code`/`content`/`meta`) aren't imported, because each game is a folder rather than a file.

**Nintendo DS** hashing for RetroAchievements identification is currently turned off, so DS games import but aren't matched against the RA database.

## Missing a System?

Don't see your favorite gaming system listed? [Open an issue](https://github.com/jsartisan/pokketsync/issues) and let me know what you'd like added.

Many systems may already work but just haven't been tested yet. Including details like:

- System name and manufacturer
- Common ROM file extensions
- Whether it requires BIOS files

This helps prioritize which systems to add next!
