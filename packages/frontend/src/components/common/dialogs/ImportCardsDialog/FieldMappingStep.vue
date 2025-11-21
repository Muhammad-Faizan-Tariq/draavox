<script setup lang="ts">
import { computed, watch } from 'vue';
import type { Field } from '@tillywork/shared';

interface Props {
  headers: string[];
  fields: Field[];
  modelValue: Record<string, string>;
}

interface Emits {
  (e: 'update:modelValue', value: Record<string, string>): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

const fieldMappings = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
});

const fieldOptions = computed(() => {
  if (!props.fields) return [];

  return props.fields.map((field) => ({
    name: field.name,
    slug: field.slug,
    type: field.type,
    icon: field.icon,
  }));
});

// Auto-map fields if header names match field names or slugs
watch(
  () => props.headers,
  (newHeaders) => {
    if (
      newHeaders.length > 0 &&
      Object.keys(fieldMappings.value).length === 0
    ) {
      const autoMappings: Record<string, string> = {};

      newHeaders.forEach((header) => {
        // Try to find exact match with field name or slug
        const matchedField = props.fields.find(
          (field) =>
            field.name.toLowerCase() === header.toLowerCase() ||
            field.slug.toLowerCase() === header.toLowerCase()
        );

        if (matchedField) {
          autoMappings[header] = matchedField.slug;
        }
      });

      if (Object.keys(autoMappings).length > 0) {
        emit('update:modelValue', autoMappings);
      }
    }
  },
  { immediate: true }
);

function updateMapping(header: string, fieldSlug: string | null) {
  const newMappings = { ...fieldMappings.value };

  if (fieldSlug === null || fieldSlug === undefined) {
    delete newMappings[header];
  } else {
    newMappings[header] = fieldSlug;
  }

  emit('update:modelValue', newMappings);
}
</script>

<template>
  <div class="field-mapping-step">
    <div class="mb-4">
      <h3 class="text-h6 mb-2">Map Fields</h3>
      <p class="text-body-2 text-medium-emphasis">
        Map your CSV/Excel columns to the card fields. Leave unmapped if you
        don't want to import that column.
      </p>
    </div>

    <v-alert
      v-if="Object.keys(fieldMappings).length > 0"
      type="success"
      variant="tonal"
      density="compact"
      class="mb-4 text-caption"
    >
      {{ Object.keys(fieldMappings).length }} field{{
        Object.keys(fieldMappings).length !== 1 ? 's' : ''
      }}
      mapped
    </v-alert>

    <div class="field-mapping-list">
      <div
        v-for="header in headers"
        :key="header"
        class="field-mapping-row mb-3"
      >
        <v-row align="center" no-gutters>
          <v-col cols="5">
            <div class="d-flex align-center">
              <v-chip color="primary" variant="outlined" size="small">
                {{ header }}
              </v-chip>
            </div>
          </v-col>
          <v-col cols="2" class="text-center">
            <v-icon icon="mdi-arrow-right" size="small" />
          </v-col>
          <v-col cols="5">
            <v-select
              :model-value="fieldMappings[header]"
              @update:model-value="(value) => updateMapping(header, value)"
              :items="fieldOptions"
              item-title="name"
              item-value="slug"
              placeholder="Select field..."
              variant="outlined"
              density="compact"
              clearable
              hide-details
            >
              <template #selection="{ item }">
                <div class="d-flex align-center">
                  <v-icon
                    v-if="item.raw.icon"
                    :icon="item.raw.icon"
                    size="small"
                    class="mr-2"
                  />
                  <span>{{ item.raw.name }}</span>
                </div>
              </template>
              <template #item="{ item, props: itemProps }">
                <v-list-item v-bind="itemProps">
                  <template #prepend>
                    <v-icon
                      v-if="item.raw.icon"
                      :icon="item.raw.icon"
                      size="small"
                    />
                  </template>
                </v-list-item>
              </template>
            </v-select>
          </v-col>
        </v-row>
      </div>
    </div>
  </div>
</template>

<style scoped>
.field-mapping-row {
  border: 1px solid rgba(var(--v-theme-outline), 0.2);
  border-radius: 8px;
  padding: 12px;
  background: rgba(var(--v-theme-surface), 0.5);
  transition: all 0.2s ease;
}

.field-mapping-row:hover {
  background: rgba(var(--v-theme-surface), 0.8);
  border-color: rgba(var(--v-theme-primary), 0.3);
}
</style>
