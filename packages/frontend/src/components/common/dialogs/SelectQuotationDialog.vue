<script setup lang="ts">
import { DIALOGS } from './types';
import { useDialogStore } from '@/stores/dialog';
import {
  useQuotationsService,
  type Quotation,
} from '@/services/useQuotationsService';
import { useAuthStore } from '@/stores/auth';

const dialog = useDialogStore();
const { workspace } = storeToRefs(useAuthStore());
const svc = useQuotationsService();

const currentDialogIndex = computed(() =>
  dialog.getDialogIndex(DIALOGS.SELECT_QUOTATION)
);
const currentDialog = computed(() => dialog.dialogs[currentDialogIndex.value]);

const tab = ref<'select' | 'browse'>('select');
const search = ref('');
const isLoading = ref(false);
const items = ref<Quotation[]>([]);

async function load() {
  if (!workspace.value) return;
  isLoading.value = true;
  try {
    items.value = await svc.list({
      workspaceId: workspace.value.id,
      q: search.value,
    });
  } finally {
    isLoading.value = false;
  }
}

function handlePick(q: Quotation) {
  const idx = dialog.getDialogIndex(DIALOGS.SELECT_QUOTATION);
  const d = dialog.dialogs[idx];
  dialog.closeDialog(idx);
  d?.options?.onConfirm?.(q);
}

onMounted(load);
watch(search, () => load());
</script>

<template>
  <v-card :max-width="700">
    <v-card-title class="d-flex align-center justify-space-between">
      <span>Select document</span>
      <v-btn
        icon="mdi-close"
        variant="text"
        @click="dialog.closeDialog(currentDialogIndex)"
      />
    </v-card-title>
    <v-tabs v-model="tab" density="compact" class="px-4">
      <v-tab value="select">Select Quotation</v-tab>
      <v-tab value="browse">Browse File</v-tab>
    </v-tabs>
    <v-window v-model="tab">
      <v-window-item value="select">
        <div class="pa-4">
          <v-text-field
            v-model="search"
            placeholder="Search quotations"
            density="comfortable"
            variant="outlined"
            hide-details
            class="mb-3"
          />
          <v-skeleton-loader v-if="isLoading" type="table" />
          <v-list v-else>
            <v-list-item
              v-for="q in items"
              :key="q.id"
              @click="handlePick(q)"
              rounded="md"
            >
              <v-list-item-title
                >{{ q.publicId }} —
                {{ q.title || q.customerName }}</v-list-item-title
              >
              <template #append>
                <v-chip size="x-small" class="text-capitalize">{{
                  q.status
                }}</v-chip>
              </template>
            </v-list-item>
          </v-list>
        </div>
      </v-window-item>
      <v-window-item value="browse">
        <div
          class="pa-4 d-flex align-center justify-center"
          style="min-height: 200px"
        >
          <span class="text-disabled">Browse local file (coming soon)</span>
        </div>
      </v-window-item>
    </v-window>
  </v-card>
</template>
