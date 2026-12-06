import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';

import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { FloatingActionDock } from './FloatingActionDock';

const meta = {
  title: 'Components/FloatingActionDock',
  component: FloatingActionDock,
  // The dock is `position: fixed`, so each docs preview needs its own iframe
  // or every story's dock lands on the bottom of the docs page.
  parameters: { docs: { story: { inline: false, height: 240 } } },
  args: { isOpen: true, label: 'Unsaved changes' },
} satisfies Meta<typeof FloatingActionDock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <FloatingActionDock {...args}>
      <span className="text-sm font-medium">Unsaved changes</span>
      <div className="flex items-center gap-1.5">
        <Button variant="ghost" size="sm">
          Discard
        </Button>
        <Button size="sm">Save</Button>
      </div>
    </FloatingActionDock>
  ),
};

function UnsavedChangesDemo() {
  const [isDirty, setIsDirty] = useState(false);

  return (
    <>
      <Button variant="outline" onPress={() => setIsDirty(true)}>
        Rename skill
      </Button>
      <FloatingActionDock isOpen={isDirty} label="Unsaved changes">
        <span className="text-sm font-medium">Unsaved changes</span>
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="sm" onPress={() => setIsDirty(false)}>
            Discard
          </Button>
          <Button size="sm" onPress={() => setIsDirty(false)}>
            Save
          </Button>
        </div>
      </FloatingActionDock>
    </>
  );
}

export const UnsavedChanges: Story = {
  render: () => <UnsavedChangesDemo />,
};

const OUTPUTS = ['Front view', 'Side view', 'Detail shot', 'Lifestyle scene'];

function SelectionDemo() {
  const [selected, setSelected] = useState<string[]>([]);

  const toggle = (output: string) =>
    setSelected((current) =>
      current.includes(output)
        ? current.filter((item) => item !== output)
        : [...current, output],
    );

  return (
    <>
      <div className="flex flex-col gap-3">
        {OUTPUTS.map((output) => (
          <Checkbox
            key={output}
            isSelected={selected.includes(output)}
            onChange={() => toggle(output)}
          >
            {output}
          </Checkbox>
        ))}
      </div>
      <FloatingActionDock
        isOpen={selected.length > 0}
        label={`${selected.length} selected`}
      >
        <span className="text-sm font-medium tabular-nums">
          {selected.length} selected
        </span>
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="sm" onPress={() => setSelected([])}>
            Clear
          </Button>
          <Button variant="outline" size="sm">
            Download
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onPress={() => setSelected([])}
          >
            Delete
          </Button>
        </div>
      </FloatingActionDock>
    </>
  );
}

export const Selection: Story = { render: () => <SelectionDemo /> };
