<script setup lang="ts">
import { useStateStore } from '@/stores/state';
import { useNylasEmailService } from '@/services/useNylasEmailService';

import NotificationsList from '@/components/common/notifications/NotificationsList.vue';

definePage({
  meta: {
    requiresAuth: true,
  },
});

const { setTitle } = useStateStore();
const { listEmails } = useNylasEmailService();

onMounted(() => {
  setTitle('Inbox');
  // Temporary: log Nylas emails to validate integration
  listEmails({ limit: 10 })
    .then((res) => {
      console.log('[Nylas] messages:', res);
    })
    .catch((err) => {
      console.error('[Nylas] failed to fetch messages', err);
    });
});
</script>

<template>
  <NotificationsList />
</template>
