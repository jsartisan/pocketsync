import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconExclamationCircle,
  IconInfoCircle,
} from '@tabler/icons-react';

import { Button } from './Button';
import {
  Alert,
  AlertActions,
  AlertDescription,
  AlertIcon,
  AlertLink,
} from './Alert';

const VARIANTS = [
  'info',
  'warning',
  'success',
  'destructive',
  'neutral',
] as const;

const VARIANT_CONTENT = {
  info: {
    icon: IconInfoCircle,
    copy: 'Campaign exports now include the prompt used for each image.',
  },
  warning: {
    icon: IconAlertTriangle,
    copy: 'You have 120 credits left — enough for roughly 12 executions.',
  },
  success: {
    icon: IconCircleCheck,
    copy: 'All 24 uploads finished processing and are ready to use.',
  },
  destructive: {
    icon: IconExclamationCircle,
    copy: 'The last execution failed because the provider timed out.',
  },
  neutral: {
    icon: IconInfoCircle,
    copy: 'A few products in this batch already ran.',
  },
};

const meta = {
  title: 'Components/Alert',
  component: Alert,
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
  },
  decorators: [
    (Story) => (
      <div className="w-[560px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Alert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  args: { variant: 'info' },
  render: (args) => {
    const { copy, icon } = VARIANT_CONTENT[args.variant ?? 'info'];

    return (
      <Alert {...args}>
        <AlertIcon icon={icon} />
        <AlertDescription>{copy}</AlertDescription>
      </Alert>
    );
  },
};

export const Variants: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      {VARIANTS.map((variant) => (
        <Alert key={variant} variant={variant}>
          <AlertIcon icon={VARIANT_CONTENT[variant].icon} />
          <AlertDescription>{VARIANT_CONTENT[variant].copy}</AlertDescription>
        </Alert>
      ))}
    </div>
  ),
};

export const WithLink: Story = {
  render: () => (
    <Alert variant="info">
      <AlertIcon icon={IconInfoCircle} />
      <AlertDescription>
        Brand kits now apply to every skill in the workspace.{' '}
        <AlertLink onPress={() => {}}>Learn more</AlertLink>
      </AlertDescription>
    </Alert>
  ),
};

export const WithActions: Story = {
  render: () => (
    <Alert variant="warning">
      <AlertIcon icon={IconAlertTriangle} />
      <AlertDescription>
        You have 120 credits left this billing period.
      </AlertDescription>
      <AlertActions>
        <Button variant="outline" size="sm">
          View usage
        </Button>
        <Button size="sm">Add credits</Button>
      </AlertActions>
    </Alert>
  ),
};

function DismissibleAlert() {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) {
    return (
      <Button variant="outline" onPress={() => setDismissed(false)}>
        Show again
      </Button>
    );
  }

  return (
    <Alert variant="success" onDismiss={() => setDismissed(true)}>
      <AlertIcon icon={IconCircleCheck} />
      <AlertDescription>
        Spring campaign delivered — 48 images sent to the client.
      </AlertDescription>
    </Alert>
  );
}

export const Dismissible: Story = { render: () => <DismissibleAlert /> };
