import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  IconAlertTriangle,
  IconCircleCheck,
  IconExclamationCircle,
  IconInfoCircle,
} from '@tabler/icons-react';

import { Icon } from './Icon';
import { Button } from './Button';
import {
  Banner,
  BannerContent,
  BannerDescription,
  BannerFooter,
  BannerHeader,
  BannerTitle,
} from './Banner';

const VARIANTS = ['warning', 'destructive', 'success', 'info'] as const;

const VARIANT_CONTENT = {
  warning: {
    icon: IconAlertTriangle,
    title: 'Credits running low',
    description:
      'Your workspace has 120 credits left. Executions that need more than that will be refused until you top up.',
  },
  destructive: {
    icon: IconExclamationCircle,
    title: '14 executions failed overnight',
    description:
      'The image provider rejected every request in the Summer Lookbook campaign. No credits were charged.',
  },
  success: {
    icon: IconCircleCheck,
    title: 'Campaign delivered',
    description:
      'All 48 images for Spring Essentials were approved and sent to the client folder.',
  },
  info: {
    icon: IconInfoCircle,
    title: 'Scheduled maintenance on Sunday',
    description:
      'Uploads and executions pause between 02:00 and 03:00 UTC. Queued runs resume on their own.',
  },
};

const meta = {
  title: 'Components/Banner',
  component: Banner,
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
  },
  decorators: [
    (Story) => (
      <div className="w-[480px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Banner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  args: { variant: 'warning' },
  render: (args) => {
    const { description, icon, title } =
      VARIANT_CONTENT[args.variant ?? 'warning'];

    return (
      <Banner {...args}>
        <BannerHeader>
          <Icon icon={icon} size="sm" />
          <BannerTitle>{title}</BannerTitle>
        </BannerHeader>
        <BannerContent>
          <BannerDescription>{description}</BannerDescription>
          <BannerFooter>
            <Button variant="outline" size="sm">
              View details
            </Button>
            <Button variant="outline" size="sm">
              Dismiss
            </Button>
          </BannerFooter>
        </BannerContent>
      </Banner>
    );
  },
};

export const Variants: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      {VARIANTS.map((variant) => (
        <Banner key={variant} variant={variant}>
          <BannerHeader>
            <Icon icon={VARIANT_CONTENT[variant].icon} size="sm" />
            <BannerTitle>{VARIANT_CONTENT[variant].title}</BannerTitle>
          </BannerHeader>
          <BannerContent>
            <BannerDescription>
              {VARIANT_CONTENT[variant].description}
            </BannerDescription>
          </BannerContent>
        </Banner>
      ))}
    </div>
  ),
};

export const WithActions: Story = {
  render: () => (
    <Banner variant="destructive">
      <BannerHeader>
        <Icon icon={IconExclamationCircle} size="sm" />
        <BannerTitle>14 executions failed overnight</BannerTitle>
      </BannerHeader>
      <BannerContent>
        <BannerDescription>
          The image provider rejected every request in the Summer Lookbook
          campaign. No credits were charged.
        </BannerDescription>
        <BannerFooter>
          <Button variant="outline" size="sm">
            Retry all
          </Button>
          <Button variant="outline" size="sm">
            View executions
          </Button>
        </BannerFooter>
      </BannerContent>
    </Banner>
  ),
};

export const HeaderOnly: Story = {
  render: () => (
    <Banner variant="info">
      <BannerHeader>
        <Icon icon={IconInfoCircle} size="sm" />
        <BannerTitle>You are viewing a read-only campaign</BannerTitle>
      </BannerHeader>
    </Banner>
  ),
};
