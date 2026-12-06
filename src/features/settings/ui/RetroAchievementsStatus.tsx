import { Avatar } from 'ui/components/Avatar';
import { IconCheck, IconLoader2, IconX } from '@tabler/icons-react';
import { Alert, AlertDescription, AlertIcon } from 'ui/components/Alert';

import { useRetroAchievementsProfileQuery } from '@/entities/settings/hooks/useRetroAchievementsProfileQuery';

const RA_MEDIA_URL = 'https://media.retroachievements.org';

export function RetroAchievementsStatus() {
  const profile = useRetroAchievementsProfileQuery();

  if (profile.isFetching) {
    return (
      <Alert variant="neutral" appearance="tinted">
        <AlertIcon icon={IconLoader2} className="animate-spin" />
        <AlertDescription>Checking authentication...</AlertDescription>
      </Alert>
    );
  }

  if (profile.isError || !profile.data) {
    return (
      <Alert variant="destructive" appearance="tinted">
        <AlertIcon icon={IconX} />
        <AlertDescription>
          {profile.isError ? 'Connection error' : 'Invalid credentials'}
        </AlertDescription>
      </Alert>
    );
  }

  const { user, userPic } = profile.data;
  return (
    <Alert variant="success" appearance="tinted">
      {userPic ? (
        <Avatar src={`${RA_MEDIA_URL}${userPic}`} alt={user} size="xs" className="rounded-full" />
      ) : (
        <AlertIcon icon={IconCheck} />
      )}
      <AlertDescription>Connected as {user}</AlertDescription>
    </Alert>
  );
}
