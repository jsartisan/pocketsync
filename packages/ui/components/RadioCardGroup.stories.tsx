import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  IconBolt,
  IconDiamond,
  IconPhoto,
  IconVideo,
  type Icon as TablerIcon,
} from '@tabler/icons-react';

import { Icon } from './Icon';
import { RadioCard, RadioCardGroup } from './RadioCardGroup';

function CardBody({
  description,
  icon,
  title,
}: {
  description: string;
  icon: TablerIcon;
  title: string;
}) {
  return (
    <>
      <Icon icon={icon} size="lg" />
      <div className="flex flex-col gap-1">
        <div className="text-sm font-medium">{title}</div>
        <div className="text-muted-foreground text-xs">{description}</div>
      </div>
    </>
  );
}

const meta = {
  title: 'Components/RadioCardGroup',
  component: RadioCardGroup,
  args: {
    label: 'What are you creating?',
    children: (
      <>
        <RadioCard value="image">
          <CardBody
            icon={IconPhoto}
            title="Images"
            description="Product shots, lifestyle scenes and ads."
          />
        </RadioCard>
        <RadioCard value="video">
          <CardBody
            icon={IconVideo}
            title="Video"
            description="Short clips billed per second."
          />
        </RadioCard>
      </>
    ),
  },
  argTypes: { children: { control: false } },
  decorators: [
    (Story) => (
      <div className="w-[32rem]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RadioCardGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Preselected: Story = {
  args: {
    defaultValue: 'image',
    description: 'Unselected cards dim once a choice is made.',
  },
};

export const ThreeColumns: Story = {
  args: {
    label: 'Quality',
    gridClassName: 'grid-cols-3',
    defaultValue: 'balanced',
    children: (
      <>
        <RadioCard value="draft">
          <CardBody icon={IconBolt} title="Draft" description="Fastest." />
        </RadioCard>
        <RadioCard value="balanced">
          <CardBody icon={IconPhoto} title="Balanced" description="Default." />
        </RadioCard>
        <RadioCard value="premium">
          <CardBody
            icon={IconDiamond}
            title="Premium"
            description="Highest detail."
          />
        </RadioCard>
      </>
    ),
  },
};

export const Invalid: Story = {
  args: { isInvalid: true, errorMessage: 'Pick what you want to create.' },
};

export const Disabled: Story = {
  args: { isDisabled: true, defaultValue: 'image' },
};
