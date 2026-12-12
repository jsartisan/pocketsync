#!/usr/bin/env node
// Checks every tool Pocketsync needs, installs what's missing, then starts the app.
// Runs on whatever Node is on PATH, so it sticks to APIs old Node versions have.

import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const setupOnly = args.includes('--setup-only');
const isMac = platform() === 'darwin';
const isLinux = platform() === 'linux';
const home = homedir();

function log(message) {
  console.log(`\x1b[36m[dev]\x1b[0m ${message}`);
}

function fail(message) {
  console.error(`\x1b[31m[dev]\x1b[0m ${message}`);
  process.exit(1);
}

function has(command) {
  const probe = isWindows() ? 'where' : 'which';
  return spawnSync(probe, [command], { stdio: 'ignore' }).status === 0;
}

function isWindows() {
  return platform() === 'win32';
}

// Windows installs pnpm, npm and corepack as .cmd shims, which spawn can only start through a shell.
function spawnInherit(command, commandArgs) {
  return spawnSync(command, commandArgs, { stdio: 'inherit', cwd: root, shell: isWindows() });
}

function run(command, commandArgs) {
  return spawnInherit(command, commandArgs).status === 0;
}

function prependPath(dir) {
  process.env.PATH = `${dir}${isWindows() ? ';' : ':'}${process.env.PATH}`;
}

// ─── Node ───────────────────────────────────────────────────────────────────

const wantedMajor = readFileSync(join(root, '.nvmrc'), 'utf8')
  .trim()
  .replace(/^v/, '')
  .split('.')[0];

function nodeMajor() {
  try {
    return execFileSync('node', ['--version'], { encoding: 'utf8' }).trim().slice(1).split('.')[0];
  } catch {
    return null;
  }
}

/** Version folders that node managers keep, each mapped to its `bin` dir. */
function installedNodeBins() {
  const managers = [
    { dir: join(home, '.nvm/versions/node'), bin: (v) => join(v, 'bin') },
    { dir: join(home, '.local/share/fnm/node-versions'), bin: (v) => join(v, 'installation/bin') },
    {
      dir: join(home, 'Library/Application Support/fnm/node-versions'),
      bin: (v) => join(v, 'installation/bin'),
    },
    { dir: join(home, '.local/share/mise/installs/node'), bin: (v) => join(v, 'bin') },
  ];
  const bins = [];
  for (const { dir, bin } of managers) {
    if (!existsSync(dir)) continue;
    for (const version of readdirSync(dir)) {
      if (version.replace(/^v/, '').split('.')[0] !== wantedMajor) continue;
      const path = bin(join(dir, version));
      if (existsSync(join(path, 'node'))) bins.push(path);
    }
  }
  return bins.sort().reverse();
}

function installNode() {
  log(`Installing Node ${wantedMajor}...`);
  if (has('fnm')) return run('fnm', ['install', wantedMajor]);
  if (has('mise')) return run('mise', ['install', `node@${wantedMajor}`]);
  const nvmScript = join(home, '.nvm/nvm.sh');
  if (existsSync(nvmScript)) {
    return run('bash', ['-c', `source "${nvmScript}" && nvm install ${wantedMajor}`]);
  }
  if (isMac && has('brew')) {
    return run('brew', ['install', 'fnm']) && run('fnm', ['install', wantedMajor]);
  }
  return false;
}

function ensureNode() {
  if (nodeMajor() === wantedMajor) return log(`Node ${wantedMajor} found`);
  let bins = installedNodeBins();
  if (bins.length === 0) {
    if (!installNode()) {
      fail(
        `Node ${wantedMajor} is missing and no node manager was found. Install fnm (https://github.com/Schniz/fnm) and run this again.`
      );
    }
    bins = installedNodeBins();
  }
  if (bins.length === 0)
    fail(`Node ${wantedMajor} was installed but not found. Open a new terminal and retry.`);
  prependPath(bins[0]);
  log(`Using Node ${wantedMajor} from ${bins[0]}`);
}

// ─── pnpm ───────────────────────────────────────────────────────────────────

function ensurePnpm() {
  if (has('pnpm')) return log('pnpm found');
  log('Installing pnpm...');
  const ok = run('corepack', ['enable', 'pnpm']) || run('npm', ['install', '-g', 'pnpm']);
  if (!ok || !has('pnpm')) fail('Could not install pnpm. See https://pnpm.io/installation');
}

// ─── Rust and the Tauri system libraries ────────────────────────────────────

function ensureRust() {
  const cargoBin = join(home, '.cargo/bin');
  if (!has('cargo') && existsSync(join(cargoBin, 'cargo'))) prependPath(cargoBin);
  if (has('cargo')) return log('Rust found');
  if (isWindows()) fail('Rust is missing. Install it from https://rustup.rs and run this again.');
  log('Installing Rust with rustup...');
  if (
    !run('sh', ['-c', "curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y"])
  ) {
    fail('Could not install Rust. See https://rustup.rs');
  }
  prependPath(cargoBin);
}

const LINUX_TAURI_PACKAGES = [
  'libwebkit2gtk-4.1-dev',
  'libgtk-3-dev',
  'librsvg2-dev',
  'libayatana-appindicator3-dev',
  'build-essential',
  'libssl-dev',
  'pkg-config',
];

function ensureTauriSystemLibs() {
  if (isMac) {
    if (spawnSync('xcode-select', ['-p'], { stdio: 'ignore' }).status === 0) {
      return log('Xcode command line tools found');
    }
    run('xcode-select', ['--install']);
    fail('Finish the Xcode command line tools install that just opened, then run this again.');
  }
  if (!isLinux) return;
  if (spawnSync('pkg-config', ['--exists', 'webkit2gtk-4.1'], { stdio: 'ignore' }).status === 0) {
    return log('WebKitGTK found');
  }
  if (!has('apt-get')) {
    fail('WebKitGTK 4.1 is missing. See https://v2.tauri.app/start/prerequisites/#linux');
  }
  log('Installing WebKitGTK and friends with apt (asks for your password)...');
  const apt = (aptArgs) =>
    process.getuid?.() === 0 ? run('apt-get', aptArgs) : run('sudo', ['apt-get', ...aptArgs]);
  const ok = apt(['update']) && apt(['install', '-y', ...LINUX_TAURI_PACKAGES]);
  if (!ok) fail('Could not install the Tauri system libraries.');
}

// ─── Dependencies ───────────────────────────────────────────────────────────

const INSTALL_MARKER = join(root, 'node_modules/.pocketsync-installed-lock');

function lockHash() {
  return createHash('sha256')
    .update(readFileSync(join(root, 'pnpm-lock.yaml')))
    .digest('hex');
}

function ensureDeps() {
  if (existsSync(INSTALL_MARKER) && readFileSync(INSTALL_MARKER, 'utf8') === lockHash()) {
    return log('Dependencies up to date');
  }
  log('Installing dependencies...');
  if (!run('pnpm', ['install', '--frozen-lockfile'])) fail('pnpm install failed');
  mkdirSync(dirname(INSTALL_MARKER), { recursive: true });
  writeFileSync(INSTALL_MARKER, lockHash());
}

// ─── Main ───────────────────────────────────────────────────────────────────

ensureNode();
ensurePnpm();
ensureRust();
ensureTauriSystemLibs();
ensureDeps();

if (setupOnly) {
  log('Everything is set up');
  process.exit(0);
}

log('Starting the app (pnpm tauri dev)...');
process.exit(spawnInherit('pnpm', ['tauri', 'dev']).status ?? 1);
