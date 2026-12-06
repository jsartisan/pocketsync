import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';

import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from './InputOTP';

const meta = {
  title: 'Components/InputOTP',
  component: InputOTP,
} satisfies Meta<typeof InputOTP>;

export default meta;
type Story = StoryObj<typeof InputOTP>;

export const SixDigits: Story = {
  render: () => (
    <InputOTP maxLength={6} aria-label="Verification code">
      <InputOTPGroup>
        <InputOTPSlot index={0} />
        <InputOTPSlot index={1} />
        <InputOTPSlot index={2} />
      </InputOTPGroup>
      <InputOTPSeparator />
      <InputOTPGroup>
        <InputOTPSlot index={3} />
        <InputOTPSlot index={4} />
        <InputOTPSlot index={5} />
      </InputOTPGroup>
    </InputOTP>
  ),
};

const SLOTS = [0, 1, 2, 3, 4, 5] as const;

export const SeparateSlots: Story = {
  render: () => (
    <InputOTP maxLength={6} aria-label="Verification code">
      {SLOTS.map((index) => (
        <InputOTPGroup key={index}>
          <InputOTPSlot index={index} />
        </InputOTPGroup>
      ))}
    </InputOTP>
  ),
};

function ControlledOTP() {
  const [code, setCode] = useState('');
  const [completed, setCompleted] = useState(false);

  return (
    <div className="flex flex-col items-center gap-3">
      <InputOTP
        maxLength={6}
        value={code}
        onChange={(value) => {
          setCode(value);
          setCompleted(false);
        }}
        onComplete={() => setCompleted(true)}
        aria-label="Verification code"
      >
        <InputOTPGroup>
          {SLOTS.map((index) => (
            <InputOTPSlot key={index} index={index} />
          ))}
        </InputOTPGroup>
      </InputOTP>
      <div className="text-muted-foreground text-sm">
        {completed
          ? `Verifying ${code}…`
          : 'Enter the 6-digit code sent to your email.'}
      </div>
    </div>
  );
}

export const Controlled: Story = { render: () => <ControlledOTP /> };

export const Disabled: Story = {
  render: () => (
    <InputOTP maxLength={6} value="482" disabled aria-label="Verification code">
      <InputOTPGroup>
        {SLOTS.map((index) => (
          <InputOTPSlot key={index} index={index} />
        ))}
      </InputOTPGroup>
    </InputOTP>
  ),
};
