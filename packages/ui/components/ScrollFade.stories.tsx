import type { Meta, StoryObj } from '@storybook/react-vite';

import { Badge } from './Badge';
import { ScrollFade } from './ScrollFade';

const SKILLS = [
  'Ghost mannequin',
  'On-model lifestyle',
  'Flat lay',
  'Background swap',
  'Colorway variants',
  'Packshot cleanup',
  'Jewelry macro',
  'Seasonal campaign',
  'Social crop set',
  'Fabric close-up',
  'Shadow and reflection',
  'Model diversity set',
  'Storefront banner',
  'Lookbook spread',
];

const STYLES = [
  'Editorial',
  'Minimal studio',
  'Golden hour',
  'Film grain',
  'High key',
  'Moody',
  'Pastel',
  'Street',
  'Monochrome',
  'Y2K flash',
  'Nordic daylight',
];

const meta = {
  title: 'Components/ScrollFade',
  component: ScrollFade,
} satisfies Meta<typeof ScrollFade>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Vertical: Story = {
  render: (args) => (
    <ScrollFade {...args} className="h-64 w-64">
      <ul className="flex flex-col">
        {SKILLS.map((skill) => (
          <li key={skill} className="py-2 text-sm">
            {skill}
          </li>
        ))}
      </ul>
    </ScrollFade>
  ),
};

export const Horizontal: Story = {
  args: { orientation: 'horizontal' },
  render: (args) => (
    <ScrollFade {...args} className="flex w-80 gap-2">
      {STYLES.map((style) => (
        <Badge key={style} variant="secondary" className="shrink-0">
          {style}
        </Badge>
      ))}
    </ScrollFade>
  ),
};

export const PinnedFirstChild: Story = {
  args: { orientation: 'horizontal', startInset: '4.5rem' },
  render: (args) => (
    <ScrollFade {...args} className="flex w-80 items-center gap-2">
      <div className="bg-background sticky left-0 z-10 flex w-18 shrink-0 items-center">
        <Badge>All styles</Badge>
      </div>
      {STYLES.map((style) => (
        <Badge key={style} variant="secondary" className="shrink-0">
          {style}
        </Badge>
      ))}
    </ScrollFade>
  ),
};

export const NothingToScroll: Story = {
  render: (args) => (
    <ScrollFade {...args} className="h-64 w-64">
      <ul className="flex flex-col">
        {SKILLS.slice(0, 4).map((skill) => (
          <li key={skill} className="py-2 text-sm">
            {skill}
          </li>
        ))}
      </ul>
    </ScrollFade>
  ),
};
