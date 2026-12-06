# @picca.so/ui

The React component kit behind [Piccaso](https://picca.so). The components are built on [React Aria](https://react-spectrum.adobe.com/react-aria/) for accessibility and styled with [Tailwind CSS v4](https://tailwindcss.com).

## Install

```sh
npm install @picca.so/ui
```

The kit needs React 19.2 or later in your app:

```sh
npm install react react-dom
```

`Link` and `LinkButton` are TanStack Router links. If you import either, install `@tanstack/react-router` as well. Every other component works without it.

## Set up the styles

The kit ships Tailwind classes, not a compiled stylesheet, so your Tailwind build must read them. In your app's main CSS file, import Tailwind, then the kit's globals, then tell Tailwind where the kit's code is:

```css
@import 'tailwindcss';
@import '@picca.so/ui/styles/globals.css';

@source '../node_modules/@picca.so/ui/dist';
```

The `@source` path is relative to the CSS file. Change it if your CSS file is not one folder below `node_modules`.

`globals.css` defines the theme tokens (`bg-primary`, `text-muted-foreground` and the rest), a `dark` variant, and the React Aria and animation plugins the components use.

## Set the font

The kit's sans-serif stack starts with the `--font-inter` variable. Load a font and set the variable on `<html>`, for example:

```css
:root {
  --font-inter: 'Inter', sans-serif;
}
```

Without it, text falls back to the system font.

## Dark mode

Put the `dark` class on `<html>` or on any element. Everything inside it uses the dark tokens.

## Import components

Import each component, hook and helper from its own path. The package has no index file.

```tsx
import { Button } from '@picca.so/ui/components/Button';
import { PromptInput } from '@picca.so/ui/components/PromptInput/PromptInput';
import { useDocumentEvent } from '@picca.so/ui/hooks/useGlobalEvent';
import { cn } from '@picca.so/ui/lib/utils';

export function Save() {
  return <Button onPress={() => save()}>Save</Button>;
}
```

Buttons take `onPress`, not `onClick`, as React Aria buttons do. Icons come from `@tabler/icons-react`, through `Icon`:

```tsx
import { IconDownload } from '@tabler/icons-react';
import { Icon } from '@picca.so/ui/components/Icon';

<Icon icon={IconDownload} size="sm" />;
```

Every module under `components` and `hooks` is marked `'use client'`, so React Server Components render them on the client. The helpers under `lib` are not, so a server component can call `cn`.

## License

Apache-2.0. See `LICENSE`. Parts of the kit are adapted from shadcn/ui, the React Aria Tailwind starter and AI Elements. `THIRD_PARTY_NOTICES.md` lists them with their licenses.
