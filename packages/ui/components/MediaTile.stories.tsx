import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import {
  IconDownload,
  IconMaximize,
  IconSparkles,
  IconVideo,
} from '@tabler/icons-react';

import { Icon } from './Icon';
import { Badge } from './Badge';
import { toast } from './Toast';
import { Button } from './Button';
import {
  MediaTile,
  MediaTileBadge,
  MediaTileError,
  MediaTileHoverActions,
  MediaTileImage,
  MediaTileRemove,
  MediaTileSelectBadge,
  MediaTileStatus,
} from './MediaTile';

const SRC = 'https://picsum.photos/seed/piccaso/480/480';

const meta = {
  title: 'Components/MediaTile',
  component: MediaTile,
} satisfies Meta<typeof MediaTile>;

export default meta;
type Story = StoryObj<typeof MediaTile>;

export const Static: Story = {
  render: () => (
    <MediaTile className="size-48">
      <MediaTileImage
        src={SRC}
        alt="Sample"
        className="size-full object-cover"
      />
    </MediaTile>
  ),
};

function SelectableTile() {
  const [selected, setSelected] = useState(false);

  return (
    <MediaTile
      className="size-48"
      selected={selected}
      selectLabel="Select sample"
      onSelect={() => setSelected((value) => !value)}
    >
      <MediaTileImage
        src={SRC}
        alt="Sample"
        className="size-full object-cover"
      />
      <MediaTileSelectBadge />
    </MediaTile>
  );
}

export const Selectable: Story = { render: () => <SelectableTile /> };

export const Removable: Story = {
  render: () => (
    <MediaTile size="sm" className="size-24">
      <MediaTileImage
        src={SRC}
        alt="Sample"
        className="size-full object-cover"
      />
      <MediaTileRemove onPress={() => {}} />
    </MediaTile>
  ),
};

export const WithBadges: Story = {
  render: () => (
    <MediaTile className="size-48">
      <MediaTileImage
        src="https://picsum.photos/seed/runway-clip/480/480"
        alt="Runway clip"
        className="size-full object-cover"
      />
      <MediaTileBadge position="top-left">
        <Badge variant="secondary">
          <IconSparkles />
          Upscaled
        </Badge>
      </MediaTileBadge>
      <MediaTileBadge position="bottom-right">
        <Badge>
          <IconVideo />
          0:08
        </Badge>
      </MediaTileBadge>
    </MediaTile>
  ),
};

export const Status: Story = {
  render: () => (
    <MediaTile className="size-48" aria-label="Analysing linen dress upload">
      <MediaTileImage
        src="https://picsum.photos/seed/linen-upload/480/480"
        alt=""
        dimmed
        className="size-full object-cover"
      />
      <MediaTileStatus label="Analysing…" />
    </MediaTile>
  ),
};

export const LoadingImage: Story = {
  render: () => (
    <MediaTile className="size-48" aria-label="Generating image">
      <MediaTileImage alt="" className="size-full object-cover" />
    </MediaTile>
  ),
};

function FailedUploadTile() {
  const [isRetrying, setIsRetrying] = useState(false);

  return (
    <MediaTile className="size-48">
      <MediaTileImage
        src="https://picsum.photos/seed/failed-upload/480/480"
        alt="leather-tote-side.jpg"
        dimmed
        className="size-full object-cover"
      />
      <MediaTileError
        label="Upload failed"
        isRetrying={isRetrying}
        onRetry={() => {
          setIsRetrying(true);
          setTimeout(() => setIsRetrying(false), 1500);
        }}
      />
    </MediaTile>
  );
}

export const ErrorWithRetry: Story = { render: () => <FailedUploadTile /> };

export const HoverActions: Story = {
  render: () => (
    <MediaTile className="size-48">
      <MediaTileImage
        src="https://picsum.photos/seed/generated-look/480/480"
        alt="Generated look 3"
        className="size-full object-cover"
      />
      <MediaTileHoverActions>
        <Button
          size="icon-xs"
          variant="glass"
          aria-label="Open Generated look 3"
          onPress={() => toast('Opened Generated look 3')}
        >
          <Icon icon={IconMaximize} size="xs" />
        </Button>
        <Button
          size="icon-xs"
          variant="glass"
          aria-label="Download Generated look 3"
          onPress={() => toast('Downloading Generated look 3')}
        >
          <Icon icon={IconDownload} size="xs" />
        </Button>
      </MediaTileHoverActions>
    </MediaTile>
  ),
};

const REFERENCE_SEEDS = [
  'ref-front',
  'ref-back',
  'ref-detail',
  'ref-swatch',
  'ref-model',
  'ref-flatlay',
  'ref-label',
  'ref-packaging',
];

function SmallTileGrid() {
  const [selected, setSelected] = useState<string[]>(['ref-back']);

  const toggle = (seed: string) =>
    setSelected((current) =>
      current.includes(seed)
        ? current.filter((item) => item !== seed)
        : [...current, seed],
    );

  return (
    <div className="grid w-80 grid-cols-4 gap-2">
      {REFERENCE_SEEDS.map((seed) => (
        <MediaTile
          key={seed}
          size="sm"
          className="aspect-square"
          selected={selected.includes(seed)}
          selectLabel={`Select ${seed}`}
          onSelect={() => toggle(seed)}
        >
          <MediaTileImage
            src={`https://picsum.photos/seed/${seed}/160/160`}
            alt={seed}
            className="size-full object-cover"
          />
          <MediaTileSelectBadge />
        </MediaTile>
      ))}
    </div>
  );
}

export const SmallGrid: Story = { render: () => <SmallTileGrid /> };
