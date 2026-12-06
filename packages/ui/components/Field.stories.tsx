import type { Meta, StoryObj } from '@storybook/react-vite';

import { TextField } from 'react-aria-components';

import { Input } from './Input';
import { Switch } from './Switch';
import { Textarea } from './Textarea';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
  fieldVariants,
} from './Field';

const ORIENTATIONS = ['vertical', 'horizontal', 'responsive'] as const;

const meta = {
  title: 'Components/Field',
  component: Field,
  argTypes: {
    orientation: { control: 'select', options: ORIENTATIONS },
  },
  decorators: [
    (Story) => (
      <div className="w-96">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Field>;

export default meta;
type Story = StoryObj<typeof Field>;

export const Playground: Story = {
  render: (args) => (
    <Field {...args}>
      <FieldLabel htmlFor="campaign-name">Campaign name</FieldLabel>
      <Input id="campaign-name" placeholder="Spring campaign" />
      <FieldDescription>Shown to everyone in the workspace.</FieldDescription>
    </Field>
  ),
};

export const Horizontal: Story = {
  render: () => (
    <Field orientation="horizontal">
      <FieldContent>
        <FieldTitle>Upscale to 4K</FieldTitle>
        <FieldDescription>
          Adds one credit per image and roughly ten seconds per run.
        </FieldDescription>
      </FieldContent>
      <Switch aria-label="Upscale to 4K" />
    </Field>
  ),
};

export const Invalid: Story = {
  render: () => (
    <TextField
      isInvalid
      defaultValue="Spring campaign"
      className={fieldVariants()}
    >
      <FieldLabel>Campaign name</FieldLabel>
      <Input />
      <FieldError>A campaign with this name already exists.</FieldError>
    </TextField>
  ),
};

export const FormLayout: Story = {
  render: () => (
    <FieldSet>
      <FieldLegend>New campaign</FieldLegend>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="form-name">Name</FieldLabel>
          <Input id="form-name" placeholder="Spring campaign" />
        </Field>
        <Field>
          <FieldLabel htmlFor="form-brief">Brief</FieldLabel>
          <Textarea
            id="form-brief"
            placeholder="What should the images communicate?"
          />
          <FieldDescription>
            The agent reads this before every run.
          </FieldDescription>
        </Field>
        <FieldSeparator>Delivery</FieldSeparator>
        <Field orientation="horizontal">
          <FieldContent>
            <FieldTitle>Notify the team</FieldTitle>
            <FieldDescription>
              Email members when new outputs are ready.
            </FieldDescription>
          </FieldContent>
          <Switch aria-label="Notify the team" defaultSelected />
        </Field>
      </FieldGroup>
    </FieldSet>
  ),
};
