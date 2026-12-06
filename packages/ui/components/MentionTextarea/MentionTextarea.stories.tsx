import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';

import type { MentionItem, MentionTextareaProps } from './types';

import { MentionTextarea } from './MentionTextarea';

const MENTIONS: MentionItem[] = [
  {
    id: 'productImage',
    label: 'Product image',
    imageUrl: 'https://picsum.photos/seed/linen-jacket/64/64',
  },
  {
    id: 'backgroundImage',
    label: 'Background',
    imageUrl: 'https://picsum.photos/seed/beach-dusk/64/64',
  },
  { id: 'brandName', label: 'Brand name' },
  { id: 'lightingPreset', label: 'Lighting preset' },
  { id: 'campaignTagline', label: 'Campaign tagline' },
];

const meta = {
  title: 'Components/MentionTextarea',
  component: MentionTextarea,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="mx-auto w-full max-w-xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MentionTextarea>;

export default meta;
type Story = StoryObj<typeof MentionTextarea>;

function MentionDemo({
  initialValue = '',
  ...props
}: Partial<MentionTextareaProps> & { initialValue?: string }) {
  const [value, setValue] = useState(initialValue);

  return (
    <div className="space-y-3">
      <MentionTextarea
        mentions={MENTIONS}
        placeholder="Add context for this generation… Type @ to reference an input"
        {...props}
        value={value}
        onChange={setValue}
      />
      <div className="space-y-1">
        <span className="text-muted-foreground text-xs font-medium">
          Serialized value
        </span>
        <pre className="bg-muted min-h-9 rounded-md p-2 text-xs whitespace-pre-wrap">
          {value}
        </pre>
      </div>
    </div>
  );
}

export const Empty: Story = { render: () => <MentionDemo /> };

export const WithMentions: Story = {
  render: () => (
    <MentionDemo initialValue="Place {{productImage}} on {{backgroundImage}} with the {{lightingPreset}} look. Keep the {{brandName}} logo out of frame." />
  ),
};

export const DefaultVariant: Story = {
  render: () => (
    <MentionDemo
      variant="default"
      initialValue="End every caption with {{campaignTagline}}."
    />
  ),
};

export const NoMentionItems: Story = {
  render: () => (
    <MentionDemo
      mentions={[]}
      placeholder="This skill has no inputs to reference yet"
    />
  ),
};
