<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  jsonData: any[];
  fileName: string;
  fileType: 'csv' | 'excel';
}

const props = defineProps<Props>();

const previewData = computed(() => {
  // Show first 5 rows for preview
  return props.jsonData.slice(0, 5);
});

const totalRows = computed(() => props.jsonData.length);

const columns = computed(() => {
  if (props.jsonData.length === 0) return [];
  return Object.keys(props.jsonData[0]);
});
</script>

<template>
  <div class="data-preview-step">
    <div class="d-flex align-center justify-space-between mb-4">
      <h3 class="text-h6">Data Preview</h3>
      <v-chip color="primary" variant="tonal" size="small">
        {{ totalRows }} row{{ totalRows !== 1 ? 's' : '' }} found
      </v-chip>
    </div>

    <v-alert
      type="info"
      variant="tonal"
      density="compact"
      class="mb-4 text-caption"
    >
      Showing first {{ Math.min(5, totalRows) }} row(s) from
      <strong>{{ fileName }}</strong>
    </v-alert>

    <div class="preview-table-wrapper">
      <v-table density="compact" class="preview-table">
        <thead>
          <tr>
            <th
              class="text-left preview-table-header"
              v-for="col in columns"
              :key="col"
            >
              {{ col }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, index) in previewData" :key="index">
            <td v-for="col in columns" :key="col" class="preview-table-cell">
              {{ row[col] }}
            </td>
          </tr>
        </tbody>
      </v-table>
    </div>
  </div>
</template>

<style scoped>
.preview-table-wrapper {
  border: 1px solid rgba(var(--v-theme-outline), 0.2);
  border-radius: 8px;
  background: rgba(var(--v-theme-surface), 0.5);
  /* Remove overflow-x here - let parent handle scrolling */
}

.preview-table {
  background: transparent;
  width: 100%;
  min-width: 100%;
  table-layout: auto;
}

.preview-table-header {
  background: rgba(var(--v-theme-primary), 0.1);
  font-weight: 600;
  white-space: nowrap;
  padding: 12px 16px;
  min-width: 150px;
}

.preview-table-cell {
  padding: 12px 16px;
  white-space: nowrap;
  min-width: 150px;
}
</style>
