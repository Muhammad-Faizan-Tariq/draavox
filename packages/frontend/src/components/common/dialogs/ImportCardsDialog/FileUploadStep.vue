<script setup lang="ts">
import { ref } from 'vue';
import * as XLSX from 'xlsx';

interface Props {
  isLoading?: boolean;
}

interface Emits {
  (
    e: 'file-processed',
    data: {
      jsonData: any[];
      headers: string[];
      fileName: string;
      fileType: 'csv' | 'excel';
    }
  ): void;
  (e: 'error', message: string): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

const fileInput = ref<HTMLInputElement | null>(null);
const uploadedFileName = ref('');
const fileType = ref<'csv' | 'excel'>('excel');

function handleFileUpload(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  uploadedFileName.value = file.name;

  // Determine file type
  const extension = file.name.split('.').pop()?.toLowerCase();

  if (extension === 'csv') {
    fileType.value = 'csv';
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const csvText = e.target?.result as string;
        // Parse CSV using xlsx library
        const workbook = XLSX.read(csvText, { type: 'string' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];

        // Convert to JSON
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        // Extract headers from the first row
        const headers =
          jsonData.length > 0
            ? Object.keys(jsonData[0] as Record<string, any>)
            : [];

        emit('file-processed', {
          jsonData,
          headers,
          fileName: uploadedFileName.value,
          fileType: fileType.value,
        });
      } catch (error) {
        emit('error', 'Error reading CSV file. Please try again.');
      }
    };
    reader.readAsText(file);
  } else if (extension === 'xlsx' || extension === 'xls') {
    fileType.value = 'excel';
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });

        // Get first sheet
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];

        // Convert to JSON
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        // Extract headers from the first row
        const headers =
          jsonData.length > 0
            ? Object.keys(jsonData[0] as Record<string, any>)
            : [];

        emit('file-processed', {
          jsonData,
          headers,
          fileName: uploadedFileName.value,
          fileType: fileType.value,
        });
      } catch (error) {
        emit('error', 'Error reading Excel file. Please try again.');
      }
    };
    reader.readAsArrayBuffer(file);
  } else {
    emit(
      'error',
      'Unsupported file type. Please upload .csv, .xlsx, or .xls files.'
    );
  }
}
</script>

<template>
  <div class="file-upload-step">
    <v-file-input
      ref="fileInput"
      label="Select CSV or Excel file"
      accept=".csv,.xlsx,.xls"
      prepend-icon="mdi-paperclip"
      variant="outlined"
      @change="handleFileUpload"
      :disabled="isLoading"
    >
      <template #append-inner v-if="uploadedFileName">
        <v-chip
          size="x-small"
          :color="fileType === 'excel' ? 'success' : 'info'"
        >
          {{ fileType === 'excel' ? 'Excel' : 'CSV' }}
        </v-chip>
      </template>
    </v-file-input>

    <v-alert
      type="info"
      variant="tonal"
      class="mt-4 text-caption"
      density="compact"
    >
      <strong>Upload CSV or Excel files.</strong> Column headers should match
      your card type's field names (e.g., <code>name</code>, <code>email</code>,
      <code>phone</code>).
    </v-alert>
  </div>
</template>

<style scoped>
code {
  background: rgba(var(--v-theme-surface-variant), 0.3);
  padding: 2px 4px;
  border-radius: 2px;
  font-size: 0.85em;
}
</style>
