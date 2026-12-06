import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import { IconExclamationCircle } from '@tabler/icons-react';

import { Button } from './Button';
import { ErrorBoundary } from './ErrorBoundary';
import { Alert, AlertActions, AlertDescription, AlertIcon } from './Alert';

const meta = {
  title: 'Components/ErrorBoundary',
  component: ErrorBoundary,
  argTypes: {
    children: { control: false },
    fallback: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="w-[480px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ErrorBoundary>;

export default meta;
type Story = StoryObj<typeof ErrorBoundary>;

function ExecutionSummary({
  broken,
  onBreak,
}: {
  broken: boolean;
  onBreak: () => void;
}) {
  if (broken) {
    throw new Error('Execution 7f3a91 returned no outputs');
  }

  return (
    <div className="bg-card shadow-100 flex items-center justify-between gap-4 rounded-lg p-4">
      <div className="flex flex-col">
        <span className="text-sm font-medium">Summer Lookbook</span>
        <span className="text-muted-foreground text-xs">
          8 images · 80 credits
        </span>
      </div>
      <Button variant="destructive" size="sm" onPress={onBreak}>
        Trigger render error
      </Button>
    </div>
  );
}

function FunctionFallbackDemo() {
  const [broken, setBroken] = useState(false);

  return (
    <ErrorBoundary
      fallback={(error, reset) => (
        <Alert variant="destructive">
          <AlertIcon icon={IconExclamationCircle} />
          <AlertDescription>{error.message}</AlertDescription>
          <AlertActions>
            <Button
              variant="outline"
              size="sm"
              onPress={() => {
                setBroken(false);
                reset();
              }}
            >
              Try again
            </Button>
          </AlertActions>
        </Alert>
      )}
    >
      <ExecutionSummary broken={broken} onBreak={() => setBroken(true)} />
    </ErrorBoundary>
  );
}

export const FunctionFallback: Story = {
  render: () => <FunctionFallbackDemo />,
};

function StaticFallbackDemo() {
  const [broken, setBroken] = useState(false);

  return (
    <ErrorBoundary
      fallback={
        <Alert variant="destructive">
          <AlertIcon icon={IconExclamationCircle} />
          <AlertDescription>
            This execution could not be displayed.
          </AlertDescription>
        </Alert>
      }
    >
      <ExecutionSummary broken={broken} onBreak={() => setBroken(true)} />
    </ErrorBoundary>
  );
}

export const StaticFallback: Story = { render: () => <StaticFallbackDemo /> };
