<script setup lang="ts">
import { useFilesService, type TWFile } from '@/services/useFilesService';

const modelValue = defineModel<any>();

const {
  label,
  icon,
  multiple = false,
  rounded = 'pill',
} = defineProps<{
  label?: string;
  icon?: string;
  multiple?: boolean;
  rounded?: string;
}>();

const { uploadFiles, formatBytes } = useFilesService();

const {
  open: openFileDialog,
  reset: resetFileDialog,
  onChange: onFilesChange,
} = useFileDialog({
  accept:
    '.pdf,.doc,.docx,.csv,.xls,.xlsx,image/jpeg,image/png,image/gif,application/zip,application/json',
  multiple,
});

async function handleUpload(files: File[]) {
  const uploads = await uploadFiles(files);
  if (multiple) {
    const current: TWFile[] = Array.isArray(modelValue.value)
      ? (modelValue.value as TWFile[])
      : modelValue.value
      ? [modelValue.value]
      : [];
    modelValue.value = [...current, ...uploads];
  } else {
    modelValue.value = uploads[0] ?? null;
  }
}

onFilesChange(async (files) => {
  if (!files) return;
  await handleUpload(Array.from(files));
  resetFileDialog();
});

function triggerSelect() {
  openFileDialog();
}

function removeAt(index: number) {
  if (!Array.isArray(modelValue.value)) {
    modelValue.value = null;
    return;
  }

  modelValue.value = (modelValue.value as TWFile[]).filter(
    (_, i) => i !== index
  );
}

defineExpose({ triggerSelect });
</script>

<template>
  <div class="d-flex flex-column ga-2">
    <v-btn
      :rounded
      variant="outlined"
      color="primary"
      prepend-icon="mdi-paperclip"
      :text="label || 'Upload file'"
      @click="triggerSelect"
    />

    <template
      v-if="Array.isArray(modelValue) ? modelValue.length : !!modelValue"
    >
      <div class="d-flex flex-column ga-2">
        <template v-if="Array.isArray(modelValue)">
          <v-chip
            v-for="(file, i) in modelValue"
            :key="file.id ?? i"
            class="justify-space-between"
            label
            size="small"
          >
            <v-icon start>mdi-file</v-icon>
            <span class="me-2">{{ file.name }}</span>
            <span class="text-caption text-medium-emphasis">{{
              formatBytes(Number(file.size || 0))
            }}</span>
            <v-spacer />
            <v-btn
              density="comfortable"
              icon="mdi-close"
              size="x-small"
              variant="text"
              @click="removeAt(i)"
            />
          </v-chip>
        </template>
        <template v-else>
          <v-chip label size="small">
            <v-icon start>mdi-file</v-icon>
            <span class="me-2">{{ modelValue.name }}</span>
            <span class="text-caption text-medium-emphasis">{{
              formatBytes(Number(modelValue.size || 0))
            }}</span>
          </v-chip>
        </template>
      </div>
    </template>
  </div>
</template>
