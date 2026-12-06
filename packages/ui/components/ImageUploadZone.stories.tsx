import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';

import { toast } from './Toast';
import { Field, FieldDescription, FieldLabel } from './Field';
import { ImageUploadZone, type UploadedAsset } from './ImageUploadZone';

const REFERENCE_SHOTS: UploadedAsset[] = [
  {
    name: 'linen-dress-front.jpg',
    url: 'https://picsum.photos/seed/linen-dress-front/400/400',
  },
  {
    name: 'linen-dress-back.jpg',
    url: 'https://picsum.photos/seed/linen-dress-back/400/400',
  },
];

const UPLOAD_DELAY_MS = 1500;

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fakeUpload(file: File): Promise<UploadedAsset> {
  await wait(UPLOAD_DELAY_MS);
  return { name: file.name, url: URL.createObjectURL(file) };
}

async function failingUpload(file: File): Promise<UploadedAsset> {
  await wait(UPLOAD_DELAY_MS);
  toast.error(`Could not upload ${file.name}`);
  throw new Error('Upload failed');
}

interface UploadDemoProps {
  allowsMultiple?: boolean;
  initialAssets?: UploadedAsset[];
  onUpload?: (file: File) => Promise<UploadedAsset>;
}

function UploadDemo({
  allowsMultiple,
  initialAssets = [],
  onUpload = fakeUpload,
}: UploadDemoProps) {
  const [assets, setAssets] = useState(initialAssets);

  return (
    <ImageUploadZone
      assets={assets}
      onAssetsChange={setAssets}
      onUpload={onUpload}
      allowsMultiple={allowsMultiple}
    />
  );
}

const meta = {
  title: 'Components/ImageUploadZone',
  component: ImageUploadZone,
  decorators: [
    (Story) => (
      <div className="w-96">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ImageUploadZone>;

export default meta;
type Story = StoryObj<typeof ImageUploadZone>;

export const Empty: Story = { render: () => <UploadDemo /> };

export const WithUploadedImages: Story = {
  render: () => <UploadDemo initialAssets={REFERENCE_SHOTS} />,
};

export const SingleImage: Story = {
  render: () => (
    <UploadDemo
      allowsMultiple={false}
      initialAssets={REFERENCE_SHOTS.slice(0, 1)}
    />
  ),
};

export const UploadFails: Story = {
  render: () => <UploadDemo onUpload={failingUpload} />,
};

function ReferenceImagesField() {
  const [assets, setAssets] = useState<UploadedAsset[]>([]);

  return (
    <Field>
      <FieldLabel>Reference images</FieldLabel>
      <ImageUploadZone
        assets={assets}
        onAssetsChange={setAssets}
        onUpload={fakeUpload}
      />
      <FieldDescription>
        Product shots the model should stay faithful to.
      </FieldDescription>
    </Field>
  );
}

export const InsideField: Story = { render: () => <ReferenceImagesField /> };
