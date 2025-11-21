<script setup lang="ts">
import { useStateStore } from '@/stores/state';
import {
  useQuotationsService,
  type Quotation,
} from '@/services/useQuotationsService';
import { useAuthStore } from '@/stores/auth';
import { useSnackbarStore } from '@/stores/snackbar';
import { useDialogStore } from '@/stores/dialog';

definePage({
  meta: { requiresAuth: true },
});

const { setTitle } = useStateStore();
const { workspace } = storeToRefs(useAuthStore());
const { list, createDraft, deleteMany } = useQuotationsService();
const { showSnackbar } = useSnackbarStore();
const apiUrl = import.meta.env.TW_VITE_API_URL as string;
const dialog = useDialogStore();

const isLoading = ref(true);
const items = ref<Quotation[]>([]);
const selected = ref<Quotation[]>([]);

async function load() {
  if (!workspace.value) return;
  isLoading.value = true;
  try {
    items.value = await list({ workspaceId: workspace.value.id });
  } finally {
    isLoading.value = false;
  }
}

async function handleNew() {
  if (!workspace.value) return;
  const draft = await createDraft({ workspaceId: workspace.value.id });
  items.value.unshift(draft);
}

function statusLabel(q: Quotation): string {
  // If a PDF exists but backend still reports 'draft', show 'saved' immediately
  if (q.pdfFileId && q.status === 'draft') return 'saved';
  // Use backend status if available
  if (q.status) return q.status;
  return q.pdfFileId ? 'saved' : 'draft';
}

function statusColor(label: string) {
  switch (label) {
    case 'draft':
      return 'grey';
    case 'saved':
      return 'primary';
    case 'sent':
      return 'success';
    case 'accepted':
      return 'green';
    case 'rejected':
      return 'error';
    default:
      return 'primary';
  }
}

onMounted(() => {
  setTitle('Quotations');
  load();
});
</script>

<template>
  <v-container fluid>
    <div class="d-flex align-center justify-space-between mb-4">
      <div class="text-h6">Quotations</div>
      <div>
        <v-btn
          v-if="selected.length"
          color="error"
          class="mr-2"
          prepend-icon="mdi-delete"
          @click="
            () => dialog.openDialog({
              dialog: 'ConfirmDialog' as any,
              data: {
                title: 'Delete quotations',
                message: `Are you sure you want to delete ${selected.length} quotation(s)?`,
                onConfirm: async () => {
                  const ids = selected.map((s: any) => s.id);
                  const { count } = await deleteMany(ids);
                  showSnackbar({ message: `Deleted ${count} quotation(s)`, color: 'success' });
                  await load();
                  selected.splice(0);
                },
              },
            })
          "
          >Delete</v-btn
        >
        <v-btn color="primary" @click="handleNew" prepend-icon="mdi-plus"
          >New</v-btn
        >
      </div>
    </div>

    <div v-if="isLoading" class="text-center py-8">
      <v-progress-circular indeterminate color="primary" size="48" />
    </div>
    <v-data-table
      v-else
      :items="items"
      show-select
      v-model:selected="selected"
      :headers="[
        { title: 'ID', key: 'publicId' },
        { title: 'Customer', key: 'customerName' },
        { title: 'Total', key: 'grandTotal' },
        { title: 'Status', key: 'status' },
        { title: 'Updated', key: 'updatedAt' },
        { title: '', key: 'actions', sortable: false },
      ]"
    >
      <template #item.status="{ item }">
        <v-chip
          :color="statusColor(statusLabel(item))"
          size="small"
          class="text-capitalize"
          >{{ statusLabel(item) }}</v-chip
        >
      </template>
      <template #item.actions="{ item }">
        <RouterLink
          :to="{ path: '/crm/quotation-editor', query: { id: item.id } }"
          custom
          v-slot="{ navigate }"
        >
          <v-btn size="small" variant="text" @click="navigate">Edit</v-btn>
        </RouterLink>
        <v-btn
          size="small"
          variant="text"
          v-if="item.pdfFileId"
          :href="apiUrl + '/files/' + item.pdfFileId"
          target="_blank"
          >Preview</v-btn
        >
        <v-btn
          size="small"
          variant="text"
          color="error"
          @click="
            () => dialog.openDialog({
              dialog: 'ConfirmDialog' as any,
              data: {
                title: 'Delete quotation',
                message: `Are you sure you want to delete quotation ${item.publicId}?`,
                onConfirm: async () => {
                  const { count } = await deleteMany([item.id]);
                  showSnackbar({ message: `Deleted ${count} quotation(s)`, color: 'success' });
                  await load();
                },
              },
            })
          "
          >Delete</v-btn
        >
        <!-- No send action in UI; emails will attach PDFs only -->
      </template>
    </v-data-table>
  </v-container>
</template>
