import type { Meta, StoryObj } from '@storybook/react-vite';

import { useRef, useState } from 'react';

import { Button } from './Button';
import { HiddenFileInput } from './HiddenFileInput';

const meta = {
  title: 'Components/HiddenFileInput',
  component: HiddenFileInput,
  args: { onSelect: () => {} },
} satisfies Meta<typeof HiddenFileInput>;

export default meta;
type Story = StoryObj<typeof meta>;

function PickFiles(args: Story['args']) {
  const input = useRef<HTMLInputElement>(null);
  const [names, setNames] = useState<string[]>([]);
  return (
    <div className="flex items-center gap-3">
      <Button variant="outline" onPress={() => input.current?.click()}>
        Choose files
      </Button>
      <span className="text-muted-foreground text-sm">
        {names.length > 0 ? names.join(', ') : 'No files chosen'}
      </span>
      <HiddenFileInput
        {...args}
        ref={input}
        onSelect={(files) => setNames(files.map((file) => file.name))}
      />
    </div>
  );
}

export const Playground: Story = {
  args: { accept: 'image/*', multiple: true },
  render: (args) => <PickFiles {...args} />,
};
