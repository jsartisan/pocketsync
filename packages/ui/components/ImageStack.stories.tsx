import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';

import { Button } from './Button';
import { ImageStack, type ImageStackItem } from './ImageStack';

const SEEDS = [
  'linen-dress',
  'ceramic-vase',
  'leather-tote',
  'wool-coat',
  'sneaker',
];

const IMAGES: ImageStackItem[] = SEEDS.map((seed) => ({
  key: seed,
  src: `https://picsum.photos/seed/${seed}/160/160`,
}));

const meta = {
  title: 'Components/ImageStack',
  component: ImageStack,
  args: {
    images: IMAGES.slice(0, 3),
    label: '3 product shots selected',
    maxCards: 3,
    spread: 10,
    offset: 5,
  },
} satisfies Meta<typeof ImageStack>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SingleImage: Story = {
  args: { images: IMAGES.slice(0, 1), label: '1 product shot selected' },
};

export const Large: Story = {
  args: { className: 'size-20', offset: 10 },
};

export const WiderFan: Story = {
  args: {
    images: IMAGES,
    label: '5 product shots selected',
    maxCards: 5,
    spread: 14,
    offset: 8,
    className: 'size-16',
  },
};

function SelectionDock() {
  const [count, setCount] = useState(1);
  const label = `${count} ${count === 1 ? 'image' : 'images'} selected`;

  return (
    <div className="flex items-center gap-4">
      <ImageStack images={IMAGES.slice(0, count)} label={label} />
      <span className="w-32 text-sm">{label}</span>
      <Button
        variant="outline"
        size="sm"
        isDisabled={count === IMAGES.length}
        onPress={() => setCount((value) => value + 1)}
      >
        Select another
      </Button>
      <Button
        variant="ghost"
        size="sm"
        isDisabled={count === 1}
        onPress={() => setCount((value) => value - 1)}
      >
        Deselect
      </Button>
    </div>
  );
}

export const DealAndRetract: Story = { render: () => <SelectionDock /> };
