import { useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';
import type { Device, PairNetworkDeviceRequest } from '@/types/device';

function useInvalidateDevices() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.devices.all });
}

export function useCreateDeviceMutation() {
  const invalidate = useInvalidateDevices();
  return useMutation({
    mutationFn: (data: Omit<Device, 'id' | 'createdAt' | 'updatedAt'>) =>
      window.device.create(data),
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to add device.' },
  });
}

export function useUpdateDeviceMutation() {
  const invalidate = useInvalidateDevices();
  return useMutation({
    mutationFn: ({ id, update }: { id: string; update: Partial<Device> }) =>
      window.device.update(id, update),
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to update device.' },
  });
}

export function useRemoveDeviceMutation() {
  const invalidate = useInvalidateDevices();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await window.device.remove(id);
      if (!result.success) throw new Error(result.userMessage ?? result.error);
    },
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to remove device.' },
  });
}

export function useUploadDeviceProfileMutation() {
  const invalidate = useInvalidateDevices();
  return useMutation({
    mutationFn: async () => {
      const result = await window.device.uploadProfile();
      if (!result.success) throw new Error(result.userMessage ?? result.error);
      return result.data;
    },
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to upload device profile.' },
  });
}

export function usePairNetworkDeviceMutation() {
  const invalidate = useInvalidateDevices();
  return useMutation({
    mutationFn: async (request: PairNetworkDeviceRequest) => {
      const result = await window.device.pairNetwork(request);
      if (!result.success) throw new Error(result.userMessage ?? result.error);
      return result.data;
    },
    onSettled: invalidate,
  });
}
