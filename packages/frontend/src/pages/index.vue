<script setup lang="ts">
import { useStateStore } from '@/stores/state';
import { useAuthStore } from '@/stores/auth';
import { useListsService } from '@/services/useListsService';
import { WorkspaceTypes } from '@tillywork/shared';

definePage({
  meta: {
    requiresAuth: true,
  },
});

const { setCurrentList, navigateToLastList, getCurrentList } = useStateStore();
const authStore = useAuthStore();
const { workspace } = storeToRefs(authStore);

const currentList = computed(() => getCurrentList());
const workspaceId = computed(() => workspace.value?.id as number | undefined);

const { useGetListsQuery } = useListsService();

const { data: lists } = useGetListsQuery({
  workspaceId,
  throughSpace: computed(
    // () => workspace.value?.type === WorkspaceTypes.PROJECT_MANAGEMENT
    () => false // PM disabled
  ),
  enabled: computed(() => !!workspace.value?.id),
});

watch(
  lists,
  (v) => {
    if (v) {
      if (!currentList.value) {
        if (v[0]) {
          setCurrentList(v[0]);
          navigateToLastList();
        }
      } else {
        navigateToLastList();
      }
    }
  },
  { immediate: true }
);
</script>

<template>&nbsp;</template>
