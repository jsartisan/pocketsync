import type { Meta, StoryObj } from '@storybook/react-vite';

import { useRef } from 'react';
import { IconWand } from '@tabler/icons-react';

import { Icon } from '../Icon';
import { Button } from '../Button';
import { toast } from '../Toast';
import { useMountEffect } from '../../hooks/useMountEffect';
import {
  PromptInput,
  PromptInputBody,
  usePromptInputAttachments,
  type PromptInputMessage,
} from './PromptInput';
import {
  PromptInputAttachButton,
  PromptInputAttachments,
} from './PromptInputAttachments';
import {
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTools,
} from './PromptInputFooter';
import { PromptInputTextarea } from './PromptInputTextarea';

const STATUSES = ['submitted', 'streaming', 'error'] as const;

const MOODBOARD_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 112"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f97316"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs><rect width="112" height="112" fill="url(#g)"/></svg>`;

const handleSubmit = (message: PromptInputMessage) => {
  const fileCount = message.files?.length ?? 0;
  toast.success(message.text || 'Sent without a prompt', {
    description: fileCount ? `${fileCount} attachment(s)` : undefined,
  });
};

const meta = {
  title: 'Components/PromptInput',
  component: PromptInput,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="mx-auto w-full max-w-2xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PromptInput>;

export default meta;
type Story = StoryObj<typeof PromptInput>;

export const Basic: Story = {
  render: () => (
    <PromptInput onSubmit={handleSubmit}>
      <PromptInputBody>
        <PromptInputTextarea placeholder="Describe the campaign image you need…" />
      </PromptInputBody>
      <PromptInputFooter>
        <PromptInputTools />
        <PromptInputSubmit />
      </PromptInputFooter>
    </PromptInput>
  ),
};

export const InlineFooter: Story = {
  render: () => (
    <PromptInput onSubmit={handleSubmit}>
      <PromptInputBody>
        <PromptInputTextarea placeholder="Message this skill…" />
      </PromptInputBody>
      <PromptInputFooter align="inline-end">
        <PromptInputSubmit />
      </PromptInputFooter>
    </PromptInput>
  ),
};

function SeedAttachments() {
  const attachments = usePromptInputAttachments();
  const seeded = useRef(false);

  // The ref keeps StrictMode's second mount from seeding twice.
  useMountEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    attachments.add([
      new File([MOODBOARD_SVG], 'summer-moodboard.svg', {
        type: 'image/svg+xml',
      }),
      new File(['Campaign brief'], 'campaign-brief.pdf', {
        type: 'application/pdf',
      }),
    ]);
  });

  return null;
}

export const WithAttachments: Story = {
  render: () => (
    <PromptInput
      multiple
      maxFiles={6}
      onSubmit={handleSubmit}
      onError={(error) => toast.error(error.message)}
    >
      <PromptInputBody>
        <SeedAttachments />
        <PromptInputAttachments />
        <PromptInputTextarea placeholder="Add reference images, then describe the shot…" />
      </PromptInputBody>
      <PromptInputFooter>
        <PromptInputTools>
          <PromptInputAttachButton />
        </PromptInputTools>
        <PromptInputSubmit />
      </PromptInputFooter>
    </PromptInput>
  ),
};

export const WithTools: Story = {
  render: () => (
    <PromptInput accept="image/*" multiple onSubmit={handleSubmit}>
      <PromptInputBody>
        <PromptInputAttachments />
        <PromptInputTextarea placeholder="Generate four hero shots of the linen jacket on a beach at golden hour…" />
      </PromptInputBody>
      <PromptInputFooter>
        <PromptInputTools>
          <PromptInputAttachButton />
          <Button
            variant="ghost"
            size="sm"
            onPress={() => toast('Prompt enhanced')}
          >
            <Icon icon={IconWand} size="sm" />
            <span>Enhance</span>
          </Button>
        </PromptInputTools>
        <PromptInputSubmit />
      </PromptInputFooter>
    </PromptInput>
  ),
};

export const SubmitStatuses: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      {STATUSES.map((status) => (
        <div key={status} className="flex flex-col gap-2">
          <span className="text-muted-foreground text-xs font-medium">
            {status}
          </span>
          <PromptInput onSubmit={handleSubmit}>
            <PromptInputBody>
              <PromptInputTextarea placeholder="Message this skill…" />
            </PromptInputBody>
            <PromptInputFooter>
              <PromptInputTools>
                <PromptInputAttachButton />
              </PromptInputTools>
              <PromptInputSubmit
                status={status}
                isDisabled={status === 'submitted'}
              />
            </PromptInputFooter>
          </PromptInput>
        </div>
      ))}
    </div>
  ),
};

export const Subtle: Story = {
  render: () => (
    <PromptInput variant="subtle" onSubmit={handleSubmit}>
      <PromptInputBody>
        <PromptInputTextarea placeholder="Message this skill…" />
      </PromptInputBody>
      <PromptInputFooter>
        <PromptInputTools>
          <PromptInputAttachButton />
        </PromptInputTools>
        <PromptInputSubmit />
      </PromptInputFooter>
    </PromptInput>
  ),
};

export const Disabled: Story = {
  render: () => (
    <PromptInput variant="subtle" onSubmit={handleSubmit}>
      <PromptInputBody>
        <PromptInputTextarea placeholder="Generating 4 images…" disabled />
      </PromptInputBody>
      <PromptInputFooter>
        <PromptInputTools>
          <PromptInputAttachButton isDisabled />
        </PromptInputTools>
        <PromptInputSubmit isDisabled />
      </PromptInputFooter>
    </PromptInput>
  ),
};
