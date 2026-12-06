# @picca.so/oxlint-config

Piccaso's [oxlint](https://oxc.rs/docs/guide/usage/linter) config for React and TypeScript code, with five rules of its own:

- `piccaso/no-effect` bans `useEffect` and `useLayoutEffect`, and its disable comments.
- `piccaso/one-component-per-file` allows one React component per file. A compound family that `components/INDEX.md` lists as `Name / NamePart` may share one.
- `piccaso/no-hex-colors` bans hex colours in `className`, `style`, `cn()` and `tv()`. Use theme tokens.
- `piccaso/no-barrel-imports` bans imports of an index file made only of re-exports. An entry point a package declares in its `exports` is fine.
- `piccaso/no-double-cast` bans `as unknown as T` and `as any as T` outside tests.

## Use

Install it next to `oxlint` and `typescript`, then extend it from your `.oxlintrc.json`. oxlint resolves `extends` as a path, so name the file inside `node_modules`:

```json
{
  "extends": ["./node_modules/@picca.so/oxlint-config/oxlintrc.json"],
  "ignorePatterns": ["**/dist"]
}
```

`ignorePatterns` does not carry over through `extends`, so list your own. Override globs are relative to your config.
