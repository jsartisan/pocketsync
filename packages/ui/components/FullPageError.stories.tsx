import type { Meta, StoryObj } from '@storybook/react-vite';

import { FullPageError } from './FullPageError';

const meta = {
  title: 'Components/FullPageError',
  component: FullPageError,
  parameters: {
    layout: 'fullscreen',
    docs: { story: { inline: false, height: 480 } },
  },
  argTypes: {
    error: { control: false },
  },
} satisfies Meta<typeof FullPageError>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  args: {
    title: 'Something went wrong',
    description:
      'An unexpected error occurred. You can try again or reload the page.',
    retryLabel: 'Try again',
    onRetry: () => {},
  },
};

export const WithErrorDetails: Story = {
  args: {
    title: 'Campaign failed to load',
    description: 'We could not fetch this campaign. Your images are safe.',
    error: new Error(
      'GET /campaigns/spring-essentials failed: 502 Bad Gateway',
    ),
    onRetry: () => {},
  },
};

export const WithoutRetry: Story = {
  args: {
    title: 'Workspace unavailable',
    description:
      'This workspace is temporarily offline. Reload the page in a few minutes.',
  },
};
