<script setup lang="ts">
import { useDialogStore } from '@/stores/dialog';
import { useSnackbarStore } from '@/stores/snackbar';
import { DIALOGS } from './types';
import { useCardsService } from '@/services/useCardsService';
import { useFields } from '@/composables/useFields';
import type { CreateCardDto } from '@tillywork/shared';
import { ref, computed, nextTick } from 'vue';
import FileUploadStep from './ImportCardsDialog/FileUploadStep.vue';
import DataPreviewStep from './ImportCardsDialog/DataPreviewStep.vue';
import FieldMappingStep from './ImportCardsDialog/FieldMappingStep.vue';

const dialog = useDialogStore();
const { showSnackbar } = useSnackbarStore();
const { useCreateBulkCardsMutation } = useCardsService();

const currentDialogIndex = computed(() =>
  dialog.getDialogIndex(DIALOGS.IMPORT_CARDS)
);
const currentDialog = computed(() => dialog.dialogs[currentDialogIndex.value]);

const list = computed(() => currentDialog.value?.data?.list);
const workspaceId = computed(() => currentDialog.value?.data?.workspaceId);

// Get fields for the current list's card type
const { fields } = useFields({
  cardTypeId: computed(() => list.value?.defaultCardType?.id),
  enabled: computed(() => !!list.value?.defaultCardType?.id),
});

const isLoading = ref(false);
const jsonData = ref<any[]>([]);
const csvHeaders = ref<string[]>([]);
const fieldMappings = ref<Record<string, string>>({});
const uploadedFileName = ref('');
const fileType = ref<'csv' | 'excel'>('excel');
const currentStep = ref<'upload' | 'preview' | 'mapping'>('upload');

const { mutateAsync: createBulkCards } = useCreateBulkCardsMutation();

function handleFileProcessed(data: {
  jsonData: any[];
  headers: string[];
  fileName: string;
  fileType: 'csv' | 'excel';
}) {
  jsonData.value = data.jsonData;
  csvHeaders.value = data.headers;
  uploadedFileName.value = data.fileName;
  fileType.value = data.fileType;
  currentStep.value = 'preview';
}

function handleError(message: string) {
  showSnackbar({
    message,
    color: 'error',
  });
}

function handleNextToMapping() {
  currentStep.value = 'mapping';
}

function handleBackToPreview() {
  currentStep.value = 'preview';
}

function handleBackToUpload() {
  currentStep.value = 'upload';
  jsonData.value = [];
  csvHeaders.value = [];
  fieldMappings.value = {};
  uploadedFileName.value = '';
}

function handleClose() {
  dialog.closeDialog(currentDialogIndex.value);
  // Reset state on close
  currentStep.value = 'upload';
  jsonData.value = [];
  csvHeaders.value = [];
  fieldMappings.value = {};
  uploadedFileName.value = '';
}

async function handleImport() {
  try {
    isLoading.value = true;

    if (jsonData.value.length === 0) {
      showSnackbar({
        message: 'No data to import.',
        color: 'warning',
      });
      return;
    }

    // Transform to CreateCardDto format using field mappings
    const cards: CreateCardDto[] = jsonData.value.map((rowData) => {
      const mappedData: Record<string, any> = {};

      // Map each CSV/Excel column to the corresponding field slug
      Object.entries(fieldMappings.value).forEach(([csvHeader, fieldSlug]) => {
        if (
          fieldSlug &&
          rowData[csvHeader] !== undefined &&
          rowData[csvHeader] !== ''
        ) {
          mappedData[fieldSlug] = rowData[csvHeader];
        }
      });

      return {
        data: mappedData,
        listId: list.value?.id,
        type: list.value?.defaultCardType?.id,
        workspaceId: workspaceId.value,
      };
    });

    // Import cards
    await createBulkCards(cards);
    await nextTick(); // ✅ Let Vue Query finish updating before unmounting

    showSnackbar({
      message: `Successfully imported ${cards.length} card${
        cards.length > 1 ? 's' : ''
      }!`,
      color: 'success',
    });

    handleClose();
  } catch (error: any) {
    showSnackbar({
      message:
        error?.message ||
        'Error importing cards. Please check your file format.',
      color: 'error',
    });
  } finally {
    isLoading.value = false;
  }
}
</script>

<template>
  <v-card
    color="dialog"
    elevation="12"
    border="thin"
    max-width="800"
    class="import-cards-dialog"
  >
    <div class="dialog-header">
      <v-card-title class="text-h6 pa-4 d-flex align-center">
        <v-icon icon="mdi-file-import" start />
        Import Cards
        <v-spacer />
        <!-- Step indicator -->
        <v-chip size="small" variant="tonal" color="primary">
          Step
          {{ currentStep === 'upload' ? 1 : currentStep === 'preview' ? 2 : 3 }}
          of 3
        </v-chip>
      </v-card-title>
      <v-divider />
    </div>

    <div class="dialog-content">
      <v-card-text class="pa-4">
        <!-- Step 1: File Upload -->
        <file-upload-step
          v-if="currentStep === 'upload'"
          :is-loading="isLoading"
          @file-processed="handleFileProcessed"
          @error="handleError"
        />

        <!-- Step 2: Data Preview -->
        <data-preview-step
          v-else-if="currentStep === 'preview'"
          :json-data="jsonData"
          :file-name="uploadedFileName"
          :file-type="fileType"
        />

        <!-- Step 3: Field Mapping -->
        <field-mapping-step
          v-else-if="currentStep === 'mapping'"
          :headers="csvHeaders"
          :fields="fields || []"
          v-model="fieldMappings"
        />
      </v-card-text>
    </div>

    <div class="dialog-footer">
      <v-divider />
      <v-card-actions class="pa-4">
        <!-- Back button (except on upload step) -->
        <v-btn
          v-if="currentStep !== 'upload'"
          variant="text"
          @click="
            currentStep === 'preview'
              ? handleBackToUpload()
              : handleBackToPreview()
          "
          :disabled="isLoading"
          class="text-none"
        >
          <v-icon icon="mdi-arrow-left" start />
          Back
        </v-btn>

        <v-spacer />

        <!-- Cancel button -->
        <v-btn
          variant="text"
          @click="handleClose"
          :disabled="isLoading"
          class="text-none"
        >
          Cancel
        </v-btn>

        <!-- Next/Import button -->
        <v-btn
          v-if="currentStep === 'preview'"
          color="primary"
          @click="handleNextToMapping"
          :disabled="isLoading || jsonData.length === 0"
          class="text-none"
        >
          Next: Map Fields
          <v-icon icon="mdi-arrow-right" end />
        </v-btn>

        <v-btn
          v-else-if="currentStep === 'mapping'"
          color="primary"
          @click="handleImport"
          :loading="isLoading"
          :disabled="Object.keys(fieldMappings).length === 0"
          class="text-none"
        >
          <v-icon icon="mdi-import" start />
          Import {{ jsonData.length }} Card{{
            jsonData.length !== 1 ? 's' : ''
          }}
        </v-btn>
      </v-card-actions>
    </div>
  </v-card>
</template>

<style scoped>
.import-cards-dialog {
  display: flex;
  flex-direction: column;
  max-height: 90vh;
  overflow: hidden;
}

.dialog-header {
  position: sticky;
  top: 0;
  z-index: 10;
  background: rgb(var(--v-theme-dialog));
  flex-shrink: 0;
}

.dialog-content {
  overflow-x: auto;
  overflow-y: auto;
  flex: 1 1 auto;
  min-height: 0;
  /* Always show scrollbar when content overflows */
  scrollbar-width: thin; /* Firefox */
  scrollbar-color: rgba(var(--v-theme-outline), 0.4)
    rgba(var(--v-theme-surface-variant), 0.2); /* Firefox */
  scrollbar-gutter: stable; /* Reserve space for scrollbar */
}

.dialog-footer {
  position: sticky;
  bottom: 0;
  z-index: 10;
  background: rgb(var(--v-theme-dialog));
  flex-shrink: 0;
}

/* WebKit browsers (Chrome, Safari, Edge) scrollbar styling */
.dialog-content::-webkit-scrollbar {
  width: 12px;
  height: 12px;
}

.dialog-content::-webkit-scrollbar-track {
  background: rgba(var(--v-theme-surface-variant), 0.2);
  border-radius: 6px;
}

.dialog-content::-webkit-scrollbar-thumb {
  background: rgba(var(--v-theme-outline), 0.5);
  border-radius: 6px;
  border: 2px solid rgba(var(--v-theme-surface-variant), 0.2);
}

.dialog-content::-webkit-scrollbar-thumb:hover {
  background: rgba(var(--v-theme-outline), 0.7);
}

/* Horizontal scrollbar specific styling */
.dialog-content::-webkit-scrollbar:horizontal {
  height: 12px;
}

.dialog-content::-webkit-scrollbar-thumb:horizontal {
  background: rgba(var(--v-theme-outline), 0.5);
  min-width: 50px;
}
</style>
