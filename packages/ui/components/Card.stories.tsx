import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconDots } from '@tabler/icons-react';

import { Badge } from './Badge';
import { Button } from './Button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from './Card';

const SURFACE_VARIANTS = [
  'default',
  'outline',
  'dashed',
  'subtle',
  'secondary',
] as const;

const LINK_VARIANTS = ['ghost-link', 'subtle-link'] as const;

const meta = {
  title: 'Components/Card',
  component: Card,
  args: { variant: 'default' },
  argTypes: {
    variant: {
      control: 'select',
      options: [...SURFACE_VARIANTS, ...LINK_VARIANTS],
    },
    scrollable: { control: 'boolean' },
  },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <Card {...args} className="w-96">
      <CardHeader>
        <CardTitle>Product on white</CardTitle>
        <CardDescription>
          Cuts the product out and places it on a studio backdrop.
        </CardDescription>
      </CardHeader>
      <CardContent className="text-sm">
        142 executions this month, 4 credits per image.
      </CardContent>
      <CardFooter className="gap-2">
        <Button size="sm">Run skill</Button>
        <Button size="sm" variant="ghost">
          View executions
        </Button>
      </CardFooter>
    </Card>
  ),
};

export const Variants: Story = {
  render: (args) => (
    <div className="grid w-[640px] grid-cols-2 gap-6">
      {SURFACE_VARIANTS.map((variant) => (
        <Card key={variant} {...args} variant={variant}>
          <CardHeader>
            <CardTitle>{variant}</CardTitle>
            <CardDescription>1,200 credits remaining</CardDescription>
          </CardHeader>
        </Card>
      ))}
    </div>
  ),
};

export const WithAction: Story = {
  render: (args) => (
    <Card {...args} className="w-96">
      <CardHeader>
        <CardTitle>Lifestyle backgrounds</CardTitle>
        <CardDescription>Updated 2 hours ago by Maya Chen</CardDescription>
        <CardAction>
          <Button variant="ghost" size="icon-sm" aria-label="Skill options">
            <IconDots />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex gap-2">
        <Badge variant="success">Published</Badge>
        <Badge variant="outline">Team: Studio</Badge>
      </CardContent>
    </Card>
  ),
};

export const RevealedOnHover: Story = {
  render: (args) => (
    <div className="grid w-[480px] grid-cols-2 gap-8">
      {LINK_VARIANTS.map((variant) => (
        <Card key={variant} {...args} variant={variant} tabIndex={0}>
          <img
            src={`https://picsum.photos/seed/${variant}/320/200`}
            alt=""
            className="relative aspect-[8/5] w-full rounded-lg object-cover"
          />
          <div className="relative flex flex-col gap-1 py-2">
            <div className="text-sm font-medium">{variant}</div>
            <div className="text-muted-foreground text-xs">
              Hover or focus to reveal the surface
            </div>
          </div>
        </Card>
      ))}
    </div>
  ),
};

export const Scrollable: Story = {
  render: (args) => (
    <div className="h-64 w-80">
      <Card {...args} scrollable className="gap-2">
        {Array.from({ length: 16 }, (_, index) => (
          <div key={index} className="flex justify-between text-sm">
            <span>Execution #{1042 - index}</span>
            <span className="text-muted-foreground">4 credits</span>
          </div>
        ))}
      </Card>
    </div>
  ),
};
