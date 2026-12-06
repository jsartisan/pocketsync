import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  Disclosure,
  DisclosureGroup,
  DisclosureHeader,
  DisclosurePanel,
} from './Disclosure';

const meta = {
  title: 'Components/Disclosure',
  component: Disclosure,
  parameters: { layout: 'padded' },
  argTypes: {
    isDisabled: { control: 'boolean' },
    defaultExpanded: { control: 'boolean' },
  },
} satisfies Meta<typeof Disclosure>;

export default meta;
type Story = StoryObj<typeof Disclosure>;

export const Playground: Story = {
  args: { isDisabled: false, defaultExpanded: false },
  render: (args) => (
    <Disclosure {...args} className="w-96">
      <DisclosureHeader>Advanced settings</DisclosureHeader>
      <DisclosurePanel>
        <p className="text-muted-foreground">
          Seed, guidance scale and negative prompt apply to every image in this
          execution.
        </p>
      </DisclosurePanel>
    </Disclosure>
  ),
};

export const WithSummary: Story = {
  render: () => (
    <Disclosure className="w-96">
      <DisclosureHeader summary="4:5 · 4 images · Studio lighting">
        Output settings
      </DisclosureHeader>
      <DisclosurePanel>
        <dl className="text-muted-foreground grid grid-cols-2 gap-y-1">
          <dt>Aspect ratio</dt>
          <dd>4:5</dd>
          <dt>Images per product</dt>
          <dd>4</dd>
          <dt>Lighting</dt>
          <dd>Studio</dd>
        </dl>
      </DisclosurePanel>
    </Disclosure>
  ),
};

export const DefaultExpanded: Story = {
  render: () => (
    <Disclosure defaultExpanded className="w-96">
      <DisclosureHeader>Brand guidelines</DisclosureHeader>
      <DisclosurePanel>
        <p className="text-muted-foreground">
          Neutral backdrops, natural poses, no visible logos other than the
          client&apos;s own.
        </p>
      </DisclosurePanel>
    </Disclosure>
  ),
};

export const Disabled: Story = {
  render: () => (
    <Disclosure isDisabled className="w-96">
      <DisclosureHeader summary="Available on the Enterprise plan">
        Delivery metering
      </DisclosureHeader>
      <DisclosurePanel>Locked.</DisclosurePanel>
    </Disclosure>
  ),
};

const FAQ = [
  {
    id: 'credits',
    question: 'How are credits charged?',
    answer:
      'Each generated image debits credits when the execution finishes. Failed images are refunded automatically.',
  },
  {
    id: 'team',
    question: 'Who can see my campaigns?',
    answer:
      'Everyone in your team. Members outside the team only see campaigns shared with them by link.',
  },
  {
    id: 'skills',
    question: 'Can I edit a published skill?',
    answer:
      'Yes — publish a new version. Running executions keep the version they started with.',
  },
];

export const Group: Story = {
  render: () => (
    <DisclosureGroup defaultExpandedKeys={['credits']} className="w-96">
      {FAQ.map((item) => (
        <Disclosure key={item.id} id={item.id}>
          <DisclosureHeader>{item.question}</DisclosureHeader>
          <DisclosurePanel>
            <p className="text-muted-foreground">{item.answer}</p>
          </DisclosurePanel>
        </Disclosure>
      ))}
    </DisclosureGroup>
  ),
};

export const GroupMultipleExpanded: Story = {
  render: () => (
    <DisclosureGroup
      allowsMultipleExpanded
      defaultExpandedKeys={['credits', 'team']}
      className="w-96"
    >
      {FAQ.map((item) => (
        <Disclosure key={item.id} id={item.id}>
          <DisclosureHeader>{item.question}</DisclosureHeader>
          <DisclosurePanel>
            <p className="text-muted-foreground">{item.answer}</p>
          </DisclosurePanel>
        </Disclosure>
      ))}
    </DisclosureGroup>
  ),
};
