import { useHttp } from '@/composables/useHttp';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import type { Notification } from '@tillywork/shared';
import type { MaybeRef } from 'vue';

export const useNotificationService = () => {
  const { sendRequest } = useHttp();
  const queryClient = useQueryClient();

  function getNotifications({
    workspaceId,
  }: {
    workspaceId: MaybeRef<number | undefined>;
  }): Promise<Notification[]> {
    const id = toValue(workspaceId);
    if (id == null) {
      return Promise.resolve([]);
    }
    return sendRequest('/notifications', {
      params: {
        workspaceId: id,
      },
    });
  }

  function useGetNotifications({
    workspaceId,
    enabled,
  }: {
    workspaceId: MaybeRef<number | undefined>;
    enabled?: Ref<boolean>;
  }) {
    return useQuery({
      queryKey: ['notifications', { workspaceId }],
      queryFn: () => getNotifications({ workspaceId }),
      enabled,
    });
  }

  function updateNotification(
    data: Partial<Notification>
  ): Promise<Notification> {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return sendRequest(`/notifications/${data.id!}`, {
      method: 'PUT',
      data,
    });
  }

  function useUpdateNotification() {
    return useMutation({
      mutationFn: updateNotification,
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
      },
    });
  }

  return {
    useGetNotifications,
    useUpdateNotification,
  };
};
