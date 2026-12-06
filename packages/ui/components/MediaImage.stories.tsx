import type { Meta, StoryObj } from '@storybook/react-vite';

import { MediaImage } from './MediaImage';

const RATIOS = [
  { aspectRatio: '1', seed: 'perfume-bottle', width: 480, height: 480 },
  { aspectRatio: '4/3', seed: 'studio-set', width: 640, height: 480 },
  { aspectRatio: '16/9', seed: 'campaign-hero', width: 960, height: 540 },
  { aspectRatio: '3/4', seed: 'lookbook', width: 480, height: 640 },
];

const meta = {
  title: 'Components/MediaImage',
  component: MediaImage,
  args: {
    src: 'https://picsum.photos/seed/campaign-hero/960/540',
    alt: 'Autumn campaign hero shot',
    aspectRatio: '16/9',
    className: 'w-full',
  },
  decorators: [
    (Story) => (
      <div className="w-96 rounded-lg">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MediaImage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Loading: Story = {
  args: { src: undefined, alt: 'Generating hero shot' },
};

export const AspectRatios: Story = {
  decorators: [
    (Story) => (
      <div className="w-[40rem]">
        <Story />
      </div>
    ),
  ],
  render: () => (
    <div className="grid grid-cols-4 items-start gap-3">
      {RATIOS.map(({ aspectRatio, height, seed, width }) => (
        <div key={seed} className="flex flex-col gap-1 rounded-md">
          <MediaImage
            src={`https://picsum.photos/seed/${seed}/${width}/${height}`}
            alt={`${aspectRatio} sample`}
            aspectRatio={aspectRatio}
            className="w-full"
          />
          <span className="text-muted-foreground text-xs">{aspectRatio}</span>
        </div>
      ))}
    </div>
  ),
};

export const TableCellCover: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <div className="size-10 shrink-0 rounded-md">
        <MediaImage
          src="https://picsum.photos/seed/sneaker-brief/80/80"
          alt="Sneaker launch brief cover"
          className="size-full object-cover"
        />
      </div>
      <div className="flex flex-col">
        <span className="text-sm font-medium">Sneaker launch brief</span>
        <span className="text-muted-foreground text-xs">
          24 deliverables · due Friday
        </span>
      </div>
    </div>
  ),
};
