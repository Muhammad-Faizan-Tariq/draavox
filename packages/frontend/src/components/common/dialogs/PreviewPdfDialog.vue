<script setup lang="ts">
import { useDialogStore } from '@/stores/dialog';
import { DIALOGS } from './types';

const dialog = useDialogStore();
const currentDialogIndex = computed(() =>
  dialog.getDialogIndex(DIALOGS.PREVIEW_PDF)
);
const currentDialog = computed(() => dialog.dialogs[currentDialogIndex.value]);
const url = computed(() => currentDialog.value?.data?.url as string);
</script>

<template>
  <v-card :max-width="900" class="pa-0">
    <v-toolbar density="comfortable" flat>
      <v-toolbar-title>Preview PDF</v-toolbar-title>
      <v-spacer />
      <v-btn
        v-if="url"
        :href="url"
        target="_blank"
        variant="text"
        prepend-icon="mdi-open-in-new"
        >Open</v-btn
      >
      <v-btn
        v-if="url"
        :href="url"
        download
        variant="text"
        prepend-icon="mdi-download"
        >Download</v-btn
      >
      <v-btn
        icon="mdi-close"
        variant="text"
        @click="dialog.closeDialog(currentDialogIndex)"
      />
    </v-toolbar>
    <div style="height: 80vh">
      <iframe
        v-if="url"
        :src="url"
        style="width: 100%; height: 100%; border: 0"
      />
      <div
        v-else
        class="d-flex align-center justify-center text-medium-emphasis"
        style="height: 100%"
      >
        No PDF to show
      </div>
    </div>
  </v-card>
</template>
