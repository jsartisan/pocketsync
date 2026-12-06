import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from './Button';
import { MediaTile, MediaTileImage } from './MediaTile';
import { Message, MessageAvatar, MessageContent } from './Message';

const VARIANTS = ['contained', 'flat', 'vanilla'] as const;

const OUTPUTS = ['linen-beach', 'linen-dune', 'linen-pier'];

const meta = {
  title: 'Components/Message',
  component: Message,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="mx-auto w-full max-w-xl space-y-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Message>;

export default meta;
type Story = StoryObj<typeof Message>;

export const User: Story = {
  render: () => (
    <Message from="user">
      <MessageContent>
        Generate four hero shots of the linen jacket on a beach at golden hour.
      </MessageContent>
    </Message>
  ),
};

export const Assistant: Story = {
  render: () => (
    <Message from="assistant">
      <MessageContent>
        I&apos;ll run the Lifestyle Hero skill with your jacket cutout and a
        warm, low-sun lighting preset. Four images at 4:5 will take about a
        minute.
      </MessageContent>
    </Message>
  ),
};

export const ContentVariants: Story = {
  render: () => (
    <>
      {VARIANTS.map((variant) => (
        <div key={variant} className="space-y-2">
          <span className="text-muted-foreground text-xs font-medium">
            {variant}
          </span>
          <Message from="user">
            <MessageContent variant={variant}>
              Make the background a little cooler.
            </MessageContent>
          </Message>
          <Message from="assistant">
            <MessageContent variant={variant}>
              Done — I shifted the white balance toward blue and kept the skin
              tones as they were.
            </MessageContent>
          </Message>
        </div>
      ))}
    </>
  ),
};

export const WithAvatar: Story = {
  render: () => (
    <>
      <Message from="user">
        <MessageAvatar
          name="Maya Okafor"
          src="https://picsum.photos/seed/maya/64/64"
        />
        <MessageContent variant="flat">
          Can you crop the second one to 1:1 for Instagram?
        </MessageContent>
      </Message>
      <Message from="assistant">
        <MessageAvatar name="Piccaso Agent" />
        <MessageContent variant="flat">
          Cropped and saved to the campaign folder.
        </MessageContent>
      </Message>
    </>
  ),
};

export const AssistantWithImages: Story = {
  render: () => (
    <Message from="assistant">
      <MessageContent variant="flat">
        Here are three takes from the run. The pier shot has the strongest
        light.
        <div className="grid grid-cols-3 gap-2">
          {OUTPUTS.map((seed) => (
            <MediaTile key={seed} className="aspect-[4/5]">
              <MediaTileImage
                src={`https://picsum.photos/seed/${seed}/320/400`}
                alt={seed}
                className="size-full object-cover"
              />
            </MediaTile>
          ))}
        </div>
      </MessageContent>
    </Message>
  ),
};

export const VanillaCard: Story = {
  render: () => (
    <Message from="assistant">
      <MessageContent variant="vanilla">
        <div className="bg-card flex items-center justify-between gap-4 rounded-lg border p-4">
          <div className="space-y-1">
            <p className="text-sm font-medium">Run Lifestyle Hero</p>
            <p className="text-muted-foreground text-sm">
              4 images · 4:5 · Gemini 2.5 Flash Image
            </p>
          </div>
          <Button size="sm" onPress={() => {}}>
            Run skill
          </Button>
        </div>
      </MessageContent>
    </Message>
  ),
};

export const System: Story = {
  render: () => (
    <Message from="system">
      <MessageContent variant="flat" className="text-muted-foreground">
        The run was cancelled before any images were generated.
      </MessageContent>
    </Message>
  ),
};
