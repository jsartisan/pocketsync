import type { Meta, StoryObj } from '@storybook/react-vite';

import { Card, CardContent } from './Card';
import {
  ScaffoldContainer,
  ScaffoldDescription,
  ScaffoldSection,
  ScaffoldTitle,
} from './Scaffold';

const SIZES = ['small', 'default', 'large', 'full'] as const;

const meta = {
  title: 'Components/Scaffold',
  component: ScaffoldContainer,
  parameters: { layout: 'fullscreen' },
  args: { size: 'default', bottomPadding: true },
  argTypes: {
    size: { control: 'select', options: SIZES },
  },
  decorators: [
    // The container's horizontal padding steps up through container queries,
    // so it needs a `@container` ancestor the way the app shell provides one.
    (Story) => (
      <div className="bg-background @container h-[600px] overflow-y-auto">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ScaffoldContainer>;

export default meta;
type Story = StoryObj<typeof ScaffoldContainer>;

export const Playground: Story = {
  render: (args) => (
    <ScaffoldContainer {...args}>
      <div className="flex flex-col gap-1 py-6">
        <ScaffoldTitle>Team members</ScaffoldTitle>
        <ScaffoldDescription>
          Everyone who can run skills and spend credits in this organization.
        </ScaffoldDescription>
      </div>
      <ScaffoldSection isFullWidth>
        <Card>
          <CardContent className="text-sm">
            Resize the container with the size control.
          </CardContent>
        </Card>
      </ScaffoldSection>
    </ScaffoldContainer>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-col gap-4 py-6">
      {SIZES.map((size) => (
        <ScaffoldContainer key={size} {...args} size={size}>
          <Card>
            <CardContent className="text-sm">{size}</CardContent>
          </Card>
        </ScaffoldContainer>
      ))}
    </div>
  ),
};
