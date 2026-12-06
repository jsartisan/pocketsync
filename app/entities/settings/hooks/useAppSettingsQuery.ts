import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

export const useAppSettingsQuery = () =>
  useQuery({ queryKey: queryKeys.settings.app(), queryFn: () => window.settings.get() });
