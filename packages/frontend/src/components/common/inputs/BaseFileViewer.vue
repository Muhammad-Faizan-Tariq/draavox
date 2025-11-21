<script setup lang="ts">
import { type TWFile } from '@/services/useFilesService';

const modelValue = defineModel<TWFile | TWFile[] | null | undefined>();

const {
  label,
  multiple = false,
  rounded = 'pill',
  allowRemove = true,
} = defineProps<{
  label?: string;
  multiple?: boolean;
  rounded?: string;
  allowRemove?: boolean;
}>();

const files = computed<TWFile[]>(() => {
  if (!modelValue.value) return [];
  return Array.isArray(modelValue.value)
    ? (modelValue.value as TWFile[])
    : [modelValue.value as TWFile];
});

function isImage(file: TWFile) {
  return (
    file.type === 'image' || /\.(png|jpe?g|gif|webp|svg)$/i.test(file.name)
  );
}

function removeAt(index: number) {
  if (!Array.isArray(modelValue.value)) {
    modelValue.value = null as any;
    return;
  }

  modelValue.value = (modelValue.value as TWFile[]).filter((_, i) => i !== index);
}
</script>

<template>
  <v-menu open-on-hover location="bottom" :close-on-content-click="false">
    <template #activator="{ props }">
      <v-chip
        v-bind="props"
        :rounded
        size="small"
        border="thin"
        :prepend-icon="'mdi-paperclip'"
        color="surface-variant"
        variant="text"
        class="text-truncate"
      >
        <template v-if="files.length === 0">
          {{ label || 'File' }}
        </template>
        <template v-else-if="files.length === 1">
          {{ files[0].name }}
        </template>
        <template v-else> {{ files.length }} files </template>
      </v-chip>
    </template>

    <v-card
      min-width="260"
      max-width="360"
      elevation="8"
      class="overflow-hidden"
    >
      <v-list density="compact" v-if="files.length">
        <template v-for="file in files" :key="file.id">
          <v-list-item :title="file.name" lines="one">
            <template #prepend>
              <v-icon :icon="isImage(file) ? 'mdi-image' : 'mdi-file'" />
            </template>
            <template #append>
              <v-btn
                icon="mdi-open-in-new"
                variant="text"
                size="small"
                :href="file.url"
                target="_blank"
              />
              <v-btn
                v-if="allowRemove"
                icon="mdi-close"
                variant="text"
                size="small"
                @click="removeAt(files.indexOf(file))"
              />
            </template>
          </v-list-item>
          <v-divider />
          <v-img
            v-if="isImage(file)"
            :src="file.url"
            width="100%"
            max-height="200"
            cover
            class="pa-2 rounded"
          />
        </template>
      </v-list>
      <v-card-text v-else class="text-medium-emphasis text-caption">
        No file attached
      </v-card-text>
    </v-card>
  </v-menu>
</template>
