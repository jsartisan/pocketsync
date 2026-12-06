import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { cloneProfile } from '@romie/device-profiles';
import { Alert, AlertDescription } from 'ui/components/Alert';
import { IconDownload, IconUpload } from '@tabler/icons-react';

import { downloadJson } from '@/utils/file.utils';
import { useUploadDeviceProfileMutation } from '@/entities/device/hooks/useDeviceMutations';

export type CustomProfileUploadProps = {
  onUploaded: (profileId: string) => void;
};

const handleTemplateDownload = () =>
  downloadJson(cloneProfile('knulli', 'Custom Profile'), 'custom-device-profile.json');

export function CustomProfileUpload({ onUploaded }: CustomProfileUploadProps) {
  const upload = useUploadDeviceProfileMutation();

  const handleUpload = () =>
    upload.mutate(undefined, {
      onSuccess: (profile) => {
        // No profile means the user closed the file dialog without picking one.
        if (profile) onUploaded(profile.id);
      },
    });

  const renderMessage = () => {
    if (upload.isError) {
      return (
        <Alert variant="destructive" appearance="tinted" className="mb-4">
          <AlertDescription>{upload.error.message || 'Failed to upload profile.'}</AlertDescription>
        </Alert>
      );
    }
    if (upload.data) {
      return (
        <Alert variant="success" appearance="tinted" className="mb-4">
          <AlertDescription>Profile "{upload.data.name}" uploaded successfully!</AlertDescription>
        </Alert>
      );
    }
    return null;
  };

  return (
    <div className="bg-muted/30 mt-2 rounded-lg border p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-semibold">Custom Profile</span>
        <Button size="sm" variant="ghost" onPress={handleTemplateDownload}>
          <Icon icon={IconDownload} size="sm" />
          Download Template
        </Button>
      </div>
      <p className="text-muted-foreground mb-4 text-sm leading-snug">
        Don't see your device OS? Create a custom profile by downloading our template, modifying it
        for your device, and uploading it back.
      </p>
      {renderMessage()}
      <Button variant="outline" isPending={upload.isPending} onPress={handleUpload}>
        <Icon icon={IconUpload} size="sm" />
        Upload Custom Profile
      </Button>
    </div>
  );
}
