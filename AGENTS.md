# Pokketsync Development Guide

Canonical instructions for coding agents and contributors in this repo. `CLAUDE.md` points here. The repo runs only Claude Code, so this file and `.agents/` may name Claude Code tools and paths.

Pokketsync is built on [ROMie](https://github.com/jzimz/romie) (MIT, by JZimz). Keep its `LICENSE` and the "Built on ROMie (MIT)" credit. Internal names such as the `@romie/*` workspace packages and the `.romie` data folder come from ROMie; leave them unless a change renames them on purpose.

## Project Overview

Pokketsync is a ROM manager app built with Tauri 2, a Rust backend and a React and TypeScript renderer. Its main purpose is to let users import and organize their ROM libraries easily. The key value proposition is the ability to create and sync playlists (tags) of ROMs to an SD card, which can then be plugged into a portable retro handheld device.

**Core Features:**

- Import and organize ROM libraries with automatic metadata detection
- User-defined tagging system (playlists)
- Device profiles for multiple retro handhelds
- Seamless SD card syncing
- RetroAchievements integration for game identification and metadata

**Supported Devices:**

- MiyooMini+ (primary target)
- Generic profiles for other devices

## Tech Stack

- **Runtime:** Tauri 2, with the backend in Rust (`src-tauri/`)
- **Frontend:** React 19, the same stack as Pawan's Piccaso app (`piccadotso/platform`, `apps/studio`)
- **Language:** TypeScript in the renderer, Rust in the backend
- **UI Components:** `packages/ui`, Piccaso's React Aria + Tailwind CSS v4 kit (shadcn-style), copied in as the `ui` workspace package. Icons from `@tabler/icons-react`
- **Routing:** TanStack Router, code-based routes with hash history (`app/router.tsx`, `app/routes/`)
- **Data and state:** React Query for everything read from Rust commands, Valtio for client-only UI state
- **Package manager:** pnpm workspaces (`packages/*`)
- **Storage:** SQLite through rusqlite (`src-tauri/src/db.rs`). The Drizzle schema in `db/schema.ts` generates the SQL migrations in `drizzle/` (`pnpm db:generate`), and `src-tauri/build.rs` embeds them
- **Build Tool:** Vite 8 for the renderer, the Tauri CLI for the app

## Development Setup

Requires Node 26 LTS (see `.nvmrc`; `nvm use`, `fnm use`, or `mise use node@26`). `pnpm install` refuses other versions via `engineStrict` in `pnpm-workspace.yaml`, and CI reads the same `.nvmrc`.

```bash
# Check and install Node 26, pnpm, Rust, the webview libraries and dependencies, then start the app
task dev           # or: pnpm dev

# Build the installers for your platform (tauri build)
pnpm package

# oxlint, type check and Prettier
pnpm lint

# Run the Vitest suite; task test also runs the Rust tests
pnpm test

# Build RetroAchievements game database
pnpm build:game-db
```

## Project Structure

```
src-tauri/                  # Tauri app and Rust backend
├── src/lib.rs              # Commands the renderer invokes, app setup
├── src/                    # Import, library, devices, sync, media, RetroAchievements, secrets
├── tests/fixtures/         # Fixtures for the Rust tests
├── vendor/rcheevos/        # Vendored RetroAchievements hashing library
└── tauri.conf.json         # Window, build and bundle config
db/schema.ts                # Drizzle schema that generates drizzle/ migrations
drizzle/                    # SQL migrations, embedded into the Rust build
app/
├── app/                    # Renderer providers, global CSS, app shell, Tauri bridge (FSD layer, so app/app/)
├── pages/                  # One slice per screen, kept thin (FSD layer)
├── widgets/                # Compound blocks: sidebar, toolbar, ROM browser (FSD layer)
├── features/               # User interactions: sync, import, settings, ROM detail (FSD layer)
├── entities/               # ROM, device and settings hooks and UI (FSD layer)
├── shared/                 # Query client, query keys, small shared UI (FSD layer)
├── routes/                 # TanStack Router route definitions
├── router.tsx              # Route tree and hash history
├── renderer.tsx            # Renderer entry
├── utils/                  # Utility functions
├── types/                  # TypeScript type definitions
├── data/                   # Static data
│   └── ra/                 # RetroAchievements game database (JSON files)
├── packages/               # Internal packages (workspace packages)
│   └── device-profiles/    # Device profile definitions (Onion, muOS, Knulli, RetroArch)
├── assets/                 # Static assets (fonts, app icons)
└── errors/                 # Error definitions
```

## Rules index

Agent rules live in `.agents/rules/`, and Claude Code loads them through the `.claude/rules` symlink. A rule with a `paths:` frontmatter block loads when you touch a matching file; one without loads in every session.

| Rule                                   | Read it when                                                        |
| -------------------------------------- | ------------------------------------------------------------------- |
| [`pstack.md`](.agents/rules/pstack.md) | You follow a pstack skill or playbook. Where this repo overrides it |

## Working method

The working method comes from pstack, vendored under `.agents/` (skills in `.agents/skills/`, agents in `.agents/agents/`, exposed to Claude Code through the `.claude/skills` and `.claude/agents` symlinks). [`pstack.md`](.agents/rules/pstack.md) says how it is vendored and where this repo overrides it.

- To prove a change works, launch the Tauri app (`pnpm dev`) and check the change there, and run `pnpm test` (Vitest) and `cargo test` in `src-tauri/`. Run `pnpm lint`, `cargo clippy --all-targets` and `cargo fmt --check` before you call a change done.
- Cloud checkouts can be shallow. When `git rev-parse --is-shallow-repository` prints `true`, run `git fetch --unshallow` before you search history or merge the base branch.

## Code Style

### General Principles

- Use TypeScript for all code - prioritize type safety
- React function components, one per file, PascalCase file names, props declared as a named `XxxProps` type
- The renderer follows Piccaso's Feature-Sliced Design: `app → pages → widgets → features → entities → shared`. A layer imports only from layers below it, and a slice never imports from another slice in the same layer
- No `useEffect` or `useLayoutEffect`. Use derived values, event handlers, React Query, `key` resets, and `useSyncExternalStore` for IPC event subscriptions (see `app/shared/lib/app-update.ts`). `useMountEffect` from `ui/hooks/useMountEffect` is the escape hatch
- IPC reads and writes go through React Query hooks in `entities/*/hooks`. Query keys live only in `app/shared/model/query-keys.ts`. A mutation sets `meta: { errorMessage }` and the query client toasts its failure
- Prefer early `continue`/`return` with a counter over building intermediate filtered arrays
- Keep logic out of JSX: use named handler functions instead of inline expressions on event props

### Styling

- Tailwind CSS v4 utility classes with the ui kit's theme tokens (`bg-background`, `text-muted-foreground`, `bg-sidebar`). No hex colours outside data such as system badge colours
- Merge classes with `cn()` from `ui/lib/utils`
- Keep `packages/ui` as Piccaso ships it. When a visual bug comes from a kit component, fix it in the component

### UI components

Read `packages/ui/components/INDEX.md` before writing UI. All reusable UI comes from `ui/components/<Name>`. Never write raw `<button>`, `<input>`, `<select>`, `<textarea>`, `<a>` or `<table>` in renderer code; oxlint rejects them. Icons are Tabler icons wrapped in `<Icon icon={IconName} size="sm" />`.

```tsx
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconRefresh } from '@tabler/icons-react';

import { useRefreshRomsMutation } from '@/entities/rom/hooks/useRomMutations';

export type RefreshButtonProps = {
  label: string;
};

export function RefreshButton({ label }: RefreshButtonProps) {
  const refresh = useRefreshRomsMutation();
  const handlePress = () => refresh.mutate();
  return (
    <Button variant="outline" onPress={handlePress} isDisabled={refresh.isPending}>
      <Icon icon={IconRefresh} size="sm" />
      {label}
    </Button>
  );
}
```

## Architecture Decisions

### Device Profiles

Device profiles map system codes to target directories on SD cards. Built-in profiles are JSON data files in `app/packages/device-profiles/profiles/`, embedded into the Rust backend and read by the renderer; users can also upload custom profiles. Profiles define:

- System folder mappings
- File organization structure
- Supported file extensions per system

### Security

- RetroAchievements and SteamGridDB API keys are stored in the OS keychain through the `keyring` crate (`src-tauri/src/secrets.rs`)
- User credentials never leave the local machine
- All ROM operations happen locally (no cloud upload)

## Linting

- `oxlint` with Piccaso's shared config (`packages/lint`) lints the whole repo, and its React rules (no effects, no raw interactive HTML, one component per file) apply to the renderer layers
- Rust code is checked with `cargo clippy --all-targets` and formatted with `cargo fmt`
- `packages/` is copied from Piccaso, so prettier and oxlint skip it

## Development Workflow

### Issue Writing Style

Write GitHub issues conversationally:

- One-liner summary of what needs to be done
- Why it matters in 1-2 sentences
- Steps or hints if it's not obvious
- Acceptance criteria: "done when…"
- Avoid corporate buzzwords - keep it human and actionable

### Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines.

## Common Patterns

### Tauri commands

The renderer calls Rust through the `window.*` APIs typed in `app/types/electron-api.ts`. `app/app/tauri/install-tauri-bridge.ts` installs them before the app renders, and each one invokes a Tauri command.

```rust
// src-tauri/src/lib.rs, registered in tauri::generate_handler!
#[tauri::command]
fn rom_stats(db: State<Db>) -> CommandResult<library::RomStats> {
    with_db(&db, library::rom_stats)
}
```

```typescript
// app/app/tauri/install-tauri-bridge.ts
window.rom = {
  stats: () => invoke<RomDatabaseStats>('rom_stats'),
  // ...
};
```

### Data hooks

```typescript
import { useRomsQuery } from '@/entities/rom/hooks/useRomsQuery';
import { useUpdateRomMutation } from '@/entities/rom/hooks/useRomMutations';

const { data: roms = [], isPending } = useRomsQuery();
const updateRom = useUpdateRomMutation();
updateRom.mutate({ id, update: { favorite: true } });
```

### Error Handling

- Rust errors are logged with the `log` crate (`log::error!`), which `tauri-plugin-log` writes to stdout and the app's log folder
- User-facing errors use `toast` from `ui/components/Toast`; failed mutations are toasted by the query client
- Always validate file operations (disk space, permissions, etc.)

## Quirks & Known Issues

- Device detection is manual (user selects SD card path)
- ROM verification against RA database happens during import
- Large ROM collections (>1000 files) may slow down initial load
- RetroAchievements hashes come from the vendored rcheevos library, for every system, Nintendo DS included

## Resources

- [Tauri Documentation](https://v2.tauri.app)
- [React Documentation](https://react.dev)
- [React Aria Components](https://react-spectrum.adobe.com/react-aria/)
- [TanStack Router](https://tanstack.com/router) and [TanStack Query](https://tanstack.com/query)
- [Valtio](https://valtio.dev)
- [RetroAchievements API](https://api-docs.retroachievements.org)
