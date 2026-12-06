import type { Decorator, Preview } from '@storybook/react-vite';

import { useState } from 'react';
import { withThemeByClassName } from '@storybook/addon-themes';
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router';

import { Toaster } from '../components/Toast';
import './preview.css';

// Link and LinkButton are TanStack `createLink`s, so they need a router above
// them. One route that renders the story is enough.
const withRouter: Decorator = (Story) => {
  const [router] = useState(() =>
    createRouter({
      routeTree: createRootRoute({ component: () => <Story /> }),
      history: createMemoryHistory({ initialEntries: ['/'] }),
    }),
  );

  return <RouterProvider router={router} />;
};

const preview: Preview = {
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    controls: { expanded: true },
  },
  decorators: [
    (Story) => (
      <div className="p-6 font-sans">
        <Story />
        <Toaster />
      </div>
    ),
    withRouter,
    withThemeByClassName({
      themes: { light: '', dark: 'dark' },
      defaultTheme: 'light',
    }),
  ],
};

export default preview;
