import { readFileSync } from 'node:fs';
import { defineConfig, type Rolldown, type UserConfig } from 'tsdown';

const manifest = JSON.parse(
  readFileSync(new URL('package.json', import.meta.url), 'utf8'),
) as {
  dependencies: Record<string, string>;
  peerDependencies: Record<string, string>;
};

const external = [
  ...Object.keys(manifest.dependencies),
  ...Object.keys(manifest.peerDependencies),
];

/**
 * Components and hooks run in the browser, so each of their modules is a
 * client module for React Server Components. Rolldown keeps a source's own
 * `'use client'`, but about half the components that use hooks have none,
 * so every module there gets it. `lib` stays without it, so a server can
 * call `cn`.
 */
function useClient(): Rolldown.Plugin {
  return {
    name: 'piccaso-ui:use-client',
    renderChunk(code, chunk) {
      if (!/^(components|hooks)\/.*\.mjs$/.test(chunk.fileName)) return null;
      if (/^(['"])use client\1/.test(code)) return null;
      return `'use client';\n${code}`;
    },
  };
}

export default defineConfig({
  entry: [
    'components/**/*.{ts,tsx}',
    'hooks/*.ts',
    'lib/*.{ts,tsx}',
    '!**/__tests__/**',
    '!**/*.stories.tsx',
  ],
  unbundle: true,
  format: 'esm',
  platform: 'browser',
  dts: {
    tsconfig: false,
    compilerOptions: {
      target: 'ES2022',
      lib: ['ES2022', 'DOM', 'DOM.Iterable'],
      jsx: 'react-jsx',
      strict: true,
      types: [],
    },
  },
  outDir: 'dist',
  copy: [{ from: 'styles/*.css', to: 'dist/styles' }],
  deps: { onlyBundle: [], onlyImport: external },
  plugins: [useClient()],
  // Each module keeps its directive, since `unbundle` emits one per source.
  inputOptions: (options) => ({
    ...options,
    onLog(level, log, handler) {
      if (log.code !== 'MODULE_LEVEL_DIRECTIVE') handler(level, log);
    },
  }),
} satisfies UserConfig);
