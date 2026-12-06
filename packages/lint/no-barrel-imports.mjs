import { readFileSync } from 'node:fs';
import { basename, dirname, join, sep } from 'node:path';
import ts from 'typescript';

import { importSources } from './import-sources.mjs';

const NODE_MODULES = `${sep}node_modules${sep}`;
const INDEX_FILE = /^index\.(?:ts|tsx|js)$/;
const RE_EXPORT =
  /export\s+(?:type\s+)?(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s+from\s+['"][^'"]+['"];?/g;
const COMMENT = /\/\*[\s\S]*?\*\/|\/\/.*$/gm;
const PACKAGE_NAME = /^(?:@[^/]+\/)?[^./@][^/]*/;

// Only compiler options are read, so the include globs are never walked.
const configHost = { ...ts.sys, readDirectory: () => [] };
const projectByDir = new Map();

function projectFor(dir) {
  if (!projectByDir.has(dir)) {
    const config = join(dir, 'tsconfig.json');
    const parent = dirname(dir);
    let project;
    if (ts.sys.fileExists(config)) {
      const { config: json } = ts.readConfigFile(config, ts.sys.readFile);
      const { options } = ts.parseJsonConfigFileContent(json, configHost, dir);
      project = {
        options,
        cache: ts.createModuleResolutionCache(dir, (name) => name, options),
      };
    } else if (parent === dir) {
      const options = {
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        allowJs: true,
      };
      project = { options, cache: undefined };
    } else project = projectFor(parent);
    projectByDir.set(dir, project);
  }
  return projectByDir.get(dir);
}

/**
 * The source file `specifier` resolves to, the way the file's tsconfig
 * resolves it, or null for a package from npm or one that does not resolve.
 */
function resolveSource(filename, specifier) {
  const { options, cache } = projectFor(dirname(filename));
  const file = ts.resolveModuleName(specifier, filename, options, ts.sys, cache)
    .resolvedModule?.resolvedFileName;
  return file && !file.includes(NODE_MODULES) ? file : null;
}

/**
 * Whether `specifier` names an entry point that its package declares, in its
 * `exports` map or, for the bare package name, as its `main`.
 */
function isPackageEntry(specifier, file) {
  const name = PACKAGE_NAME.exec(specifier)?.[0];
  if (!name) return false;
  for (let dir = dirname(file); dir !== dirname(dir); dir = dirname(dir)) {
    const manifest = join(dir, 'package.json');
    if (!ts.sys.fileExists(manifest)) continue;
    const pkg = JSON.parse(readFileSync(manifest, 'utf8'));
    if (pkg.name === name)
      return (
        pkg.exports !== undefined ||
        (specifier === name && pkg.main !== undefined)
      );
  }
  return false;
}

const barrelCache = new Map();

// A barrel is an index file made only of re-exports.
function isBarrel(file) {
  if (!INDEX_FILE.test(basename(file))) return false;
  if (!barrelCache.has(file)) {
    const source = readFileSync(file, 'utf8').replace(COMMENT, '');
    barrelCache.set(
      file,
      source.trim() !== '' && source.replace(RE_EXPORT, '').trim() === '',
    );
  }
  return barrelCache.get(file);
}

export const noBarrelImports = {
  meta: {
    type: 'problem',
    docs: { description: 'Import the module file, not an index barrel.' },
  },
  create(context) {
    return importSources((node, specifier) => {
      const target = resolveSource(context.filename, specifier);
      if (target && isBarrel(target) && !isPackageEntry(specifier, target)) {
        context.report({
          node,
          message: `\`${specifier}\` is a barrel. Import the file that defines the export.`,
        });
      }
    });
  },
};
