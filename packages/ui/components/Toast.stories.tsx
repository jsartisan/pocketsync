import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from './Button';
import { toast, Toaster } from './Toast';

const meta = {
  title: 'Components/Toast',
  component: Toaster,
} satisfies Meta<typeof Toaster>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Types: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="outline" onPress={() => toast('Campaign duplicated')}>
        Default
      </Button>
      <Button
        variant="outline"
        onPress={() => toast.success('12 images added to Spring Essentials')}
      >
        Success
      </Button>
      <Button
        variant="outline"
        onPress={() => toast.error('Execution failed — provider timed out')}
      >
        Error
      </Button>
      <Button
        variant="outline"
        onPress={() => toast.warning('Only 120 credits left this period')}
      >
        Warning
      </Button>
      <Button
        variant="outline"
        onPress={() => toast.info('Uploads pause for maintenance at 02:00 UTC')}
      >
        Info
      </Button>
    </div>
  ),
};

export const WithDescription: Story = {
  render: () => (
    <Button
      variant="outline"
      onPress={() =>
        toast.success('Upload complete', {
          description: '24 product shots are ready to use in your skills.',
        })
      }
    >
      Show toast
    </Button>
  ),
};

export const WithAction: Story = {
  render: () => (
    <Button
      variant="outline"
      onPress={() =>
        toast('Execution deleted', {
          action: {
            label: 'Undo',
            onClick: () => toast.success('Execution restored'),
          },
        })
      }
    >
      Delete execution
    </Button>
  ),
};

const runExecution = () =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, 2000);
  });

export const PromiseToast: Story = {
  name: 'Promise',
  render: () => (
    <Button
      onPress={() =>
        toast.promise(runExecution(), {
          loading: 'Generating 8 images…',
          success: '8 images generated — 80 credits used',
          error: 'Execution failed',
        })
      }
    >
      Run skill
    </Button>
  ),
};
