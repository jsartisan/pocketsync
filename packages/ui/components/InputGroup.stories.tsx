import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  IconArrowUp,
  IconCopy,
  IconPhoto,
  IconSearch,
} from '@tabler/icons-react';

import { Icon } from './Icon';
import { Button } from './Button';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from './InputGroup';

const VARIANTS = ['default', 'outline', 'subtle'] as const;
const SIZES = ['sm', 'default', 'lg'] as const;

const meta = {
  title: 'Components/InputGroup',
  component: InputGroup,
  args: {
    children: (
      <>
        <InputGroupAddon>
          <Icon icon={IconSearch} size="sm" />
        </InputGroupAddon>
        <InputGroupInput
          aria-label="Search campaigns"
          placeholder="Search campaigns"
        />
      </>
    ),
  },
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
    size: { control: 'select', options: SIZES },
    children: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof InputGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  render: (args) => (
    <div className="flex flex-col gap-3">
      {VARIANTS.map((variant) => (
        <InputGroup key={variant} {...args} variant={variant}>
          <InputGroupAddon>
            <Icon icon={IconSearch} size="sm" />
          </InputGroupAddon>
          <InputGroupInput aria-label={variant} placeholder={variant} />
        </InputGroup>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-col gap-3">
      {SIZES.map((size) => (
        <InputGroup key={size} {...args} size={size}>
          <InputGroupAddon>
            <Icon icon={IconSearch} size="sm" />
          </InputGroupAddon>
          <InputGroupInput aria-label={size} placeholder={size} />
          <InputGroupAddon align="inline-end">
            <Button variant="ghost" size="icon-xs" aria-label="Copy">
              <Icon icon={IconCopy} size="sm" />
            </Button>
          </InputGroupAddon>
        </InputGroup>
      ))}
    </div>
  ),
};

export const PrefixAndSuffixText: Story = {
  render: (args) => (
    <InputGroup {...args}>
      <InputGroupAddon>
        <InputGroupText>example.com/</InputGroupText>
      </InputGroupAddon>
      <InputGroupInput aria-label="Workspace URL" placeholder="acme-studio" />
      <InputGroupAddon align="inline-end">
        <InputGroupText>12 / 32</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  ),
};

export const TrailingButton: Story = {
  render: (args) => (
    <InputGroup {...args}>
      <InputGroupInput
        aria-label="Share link"
        readOnly
        defaultValue="https://example.com/share/spring-campaign"
      />
      <InputGroupAddon align="inline-end">
        <Button variant="secondary" size="xs">
          <Icon icon={IconCopy} size="sm" />
          Copy
        </Button>
      </InputGroupAddon>
    </InputGroup>
  ),
};

export const WithTextarea: Story = {
  render: (args) => (
    <InputGroup {...args}>
      <InputGroupTextarea
        aria-label="Prompt"
        placeholder="Describe the image you want…"
      />
      <InputGroupAddon align="block-end">
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Attach reference image"
        >
          <Icon icon={IconPhoto} size="sm" />
        </Button>
        <InputGroupText className="ml-auto">4 credits</InputGroupText>
        <Button size="icon-xs" aria-label="Generate">
          <Icon icon={IconArrowUp} size="sm" />
        </Button>
      </InputGroupAddon>
    </InputGroup>
  ),
};

export const Invalid: Story = {
  render: (args) => (
    <InputGroup {...args}>
      <InputGroupAddon>
        <InputGroupText>example.com/</InputGroupText>
      </InputGroupAddon>
      <InputGroupInput
        aria-label="Workspace URL"
        aria-invalid
        defaultValue="acme studio"
      />
    </InputGroup>
  ),
};

export const Disabled: Story = {
  args: { isDisabled: true },
  render: (args) => (
    <InputGroup {...args}>
      <InputGroupAddon>
        <Icon icon={IconSearch} size="sm" />
      </InputGroupAddon>
      <InputGroupInput
        aria-label="Search campaigns"
        placeholder="Search campaigns"
        disabled
      />
    </InputGroup>
  ),
};
