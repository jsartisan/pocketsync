# native-feel

Makes a Tauri app's webview behave like a native Android app. It is written to be published later as its own package or Tauri plugin, so it imports nothing from Pocketsync.

It covers four things.

- **Screen motion.** A child screen slides in from the right over its parent, and the parent drifts left and dims. Back plays the reverse. Sibling screens such as tabs fade through. Motion runs on touch screens only, and never when the system asks for reduced motion.
- **Back button.** The Android back button and back gesture close the top overlay first (modal, drawer, sheet, popover or menu), then any handler you add, then go back through history. On the first screen, Android keeps its own behaviour: it plays the predictive back animation and backgrounds the app without restarting it.
- **Touch behaviour.** No grey tap flash, no double-tap zoom delay, no pull-to-refresh or rubber band on the whole page, and no long-press callout or text selection on controls.
- **Haptics.** A short tap from the vibration motor, as native controls give on a long press.

## Requirements

- Tauri 2.9 or later, for `onBackButtonPress`.
- TanStack Router for the screen motion. The back button works with any history that has `canGoBack()` and `back()`.
- react-aria-components for the default overlay detection. Pass `overlaySelector` for another overlay library.
- `tauri-plugin-haptics` and `@tauri-apps/plugin-haptics` for haptics, with the `haptics:allow-selection-feedback` and `haptics:allow-impact-feedback` permissions.

## Use

Pass the view transition to the router.

```ts
import { nativeViewTransition } from '@pocketsync/native-feel/transitions';

export const router = createRouter({
  routeTree,
  history: createHashHistory(),
  defaultViewTransition: nativeViewTransition,
});
```

Mark the element that changes between screens with `native-page`. The rest of the window, such as a tab bar, stays still while screens move.

```tsx
<main className="native-page">
  <Outlet />
</main>
```

Import the stylesheet once.

```css
@import '@pocketsync/native-feel/native-feel.css';
```

Wire the back button once, after the router exists.

```ts
import { installNativeBack } from '@pocketsync/native-feel/back';

installNativeBack({ history: router.history });
```

Claim back for screen state that is not a route or an overlay. The handler returns true when it handled the press.

```ts
import { addBackHandler } from '@pocketsync/native-feel/back';

const remove = addBackHandler(() => {
  if (!selecting) return false;
  clearSelection();
  return true;
});
```

Give a haptic tap.

```ts
import { haptic } from '@pocketsync/native-feel/haptics';

haptic(); // 'selection' (default), 'light', 'medium' or 'heavy'
```

## How back works

Tauri sends back presses to JavaScript only while a listener is registered. A registered listener also stops Android from leaving the app on the first screen. So `installNativeBack` registers the listener only while an overlay is open or a handler is added, and watches `<body>` to know when that changes. The rest of the time the webview goes back through history by itself, and the screen motion still plays, because it is read from the URL and not from who pressed back.

An overlay is closed by sending it the Escape key, the same way a keyboard user closes it. So it closes with its own exit animation and its own `onOpenChange`, and needs no wiring.

## Safe areas

The package does not set safe-area padding. Call `enableEdgeToEdge()` in `MainActivity`, add `viewport-fit=cover` to the viewport meta tag, and pad the top bar and bottom bar with `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`.
