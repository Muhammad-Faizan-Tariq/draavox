<script setup lang="ts">
import { useSnackbarStore } from '@/stores/snackbar';
import { useIntegrationsService } from '@/services/useIntegrationsService';
import { IntegrationType } from '@tillywork/shared';
import { useDialogStore } from '@/stores/dialog';
import { DIALOGS } from '@/components/common/dialogs/types';

const { title = 'Outlook' } = defineProps<{ title?: string }>();

const { showSnackbar } = useSnackbarStore();
const dialog = useDialogStore();
const { useGetIntegration, useDeleteIntegration, getAuthUrl } =
  useIntegrationsService();

const { data: integration, isFetching } = useGetIntegration({
  type: IntegrationType.NYLAS,
});

const { mutateAsync: deleteIntegration, isPending: isDeleting } =
  useDeleteIntegration();

const confirmDialogIndex = computed(() =>
  dialog.getDialogIndex(DIALOGS.CONFIRM)
);

async function connectNylas() {
  const { url } = await getAuthUrl({ integration: IntegrationType.NYLAS });
  window.open(url);
}

function disconnect() {
  dialog.openDialog({
    dialog: DIALOGS.CONFIRM,
    data: {
      title: 'Disconnect mailbox',
      message: 'Are you sure you want to disconnect Outlook?',
      onCancel: () => dialog.closeDialog(confirmDialogIndex.value),
      onConfirm: async () => {
        try {
          await deleteIntegration({ type: IntegrationType.NYLAS });
        } catch {
          showSnackbar({
            color: 'error',
            message: 'Something went wrong, please try again.',
          });
        } finally {
          dialog.closeDialog(confirmDialogIndex.value);
        }
      },
    },
  });
}
</script>

<template>
  <v-list-item
    class="bg-accent-lighten mb-4 px-6"
    border="thin"
    rounded="md"
    height="64"
  >
    <v-list-item-title class="text-body-1 d-flex align-center">
      <v-icon class="me-2" icon="mdi-microsoft-outlook" size="30" />
      {{ title }}
    </v-list-item-title>
    <template #append>
      <template v-if="!integration">
        <v-btn
          class="text-body-2"
          variant="tonal"
          :loading="isFetching"
          @click="connectNylas"
        >
          Connect
        </v-btn>
      </template>
      <template v-else>
        <v-btn
          class="text-body-2"
          color="error"
          variant="outlined"
          :loading="isDeleting"
          @click="disconnect"
        >
          Disconnect
        </v-btn>
      </template>
    </template>
  </v-list-item>
</template>
