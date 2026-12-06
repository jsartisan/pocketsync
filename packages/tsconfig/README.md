# @picca.so/tsconfig

The TypeScript settings that the workspace packages share. A package extends
one file and keeps only what is its own: `include`, `exclude`, `paths`,
`types`, `outDir`, `rootDir` and `tsBuildInfoFile`. Those paths resolve
against the file that sets them, so they can never move here.

- `base.json` holds the settings every package uses.
- `react.json` adds the DOM libraries and the JSX transform, for the apps and
  the React packages.
- `library.json` adds declarations, for the typecheck of a package the backend
  loads.
- `build.json` emits CommonJS with declarations, for the `tsconfig.build.json`
  of those packages.

A package lists `"@picca.so/tsconfig": "workspace:*"` in `devDependencies`
and extends a file by name, such as
`"extends": "@picca.so/tsconfig/react.json"`.
