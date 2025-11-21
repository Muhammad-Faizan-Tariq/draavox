<script setup lang="ts">
import { useStateStore } from '@/stores/state';
import { useFieldsService } from '@/services/useFieldsService';
import { useCardTypesService } from '@/services/useCardTypesService';
import { useAuthStore } from '@/stores/auth';
import { useSnackbarStore } from '@/stores/snackbar';

definePage({
  meta: {
    requiresAuth: true,
  },
});

const { setTitle } = useStateStore();
const { workspace } = storeToRefs(useAuthStore());
const { useFieldsQuery } = useFieldsService();
const { useFindAllQuery } = useCardTypesService();
const { showSnackbar } = useSnackbarStore();

// Set page title
setTitle('Create Form');

// Get all card types first
const { data: cardTypes } = useFindAllQuery({
  workspaceId: computed(() => workspace.value?.id || 0),
  enabled: computed(() => !!workspace.value?.id),
});

// Store for board fields
const boardFields = ref<Record<string, any[]>>({});
const allMergedFields = ref<any[]>([]);

// Form builder state
const selectedFields = ref<Set<string>>(new Set());
const fieldQuestions = ref<Record<string, string>>({});
const formName = ref('');
const formDescription = ref('');
const currentFormUrl = ref('');

// Set up field queries for each board type
const contactCardType = computed(() =>
  cardTypes.value?.find((ct) => ct.name.toLowerCase() === 'contact')
);
const companyCardType = computed(() =>
  cardTypes.value?.find((ct) => ct.name.toLowerCase() === 'company')
);

// Field queries for each board
const { data: contactFields } = useFieldsQuery({
  cardTypeId: computed(() => contactCardType.value?.id || 0),
  workspaceId: computed(() => workspace.value?.id || 0),
  enabled: computed(() => !!contactCardType.value?.id && !!workspace.value?.id),
});

const { data: companyFields } = useFieldsQuery({
  cardTypeId: computed(() => companyCardType.value?.id || 0),
  workspaceId: computed(() => workspace.value?.id || 0),
  enabled: computed(() => !!companyCardType.value?.id && !!workspace.value?.id),
});

// Function to format fields with board prefix
function formatFieldsWithPrefix(
  fields: any[],
  boardSlug: string,
  cardTypeId: number
) {
  return fields.map((field) => ({
    id: field.id,
    name: field.name,
    slug: `${boardSlug}_${field.slug}`,
    originalSlug: field.slug,
    type: field.type,
    boardSlug: boardSlug,
    boardName:
      cardTypes.value?.find((ct) => ct.id === cardTypeId)?.name || boardSlug,
    required: field.required,
    isPinned: field.isPinned,
    icon: field.icon,
  }));
}

// Function to process and merge fields when field data is available
function processBoardFields() {
  console.log('🔄 Processing board fields...');

  const allFields: any[] = [];
  const fieldsByBoard: Record<string, any[]> = {};

  // Process contact fields
  if (contactFields.value && contactCardType.value) {
    const formattedContactFields = formatFieldsWithPrefix(
      contactFields.value,
      'contact',
      contactCardType.value.id
    );
    allFields.push(...formattedContactFields);
    fieldsByBoard.contact = formattedContactFields;
    boardFields.value.contact = formattedContactFields;

    console.log(
      `✅ Contact fields (${formattedContactFields.length}):`,
      formattedContactFields
    );
  }

  // Process company fields
  if (companyFields.value && companyCardType.value) {
    const formattedCompanyFields = formatFieldsWithPrefix(
      companyFields.value,
      'company',
      companyCardType.value.id
    );
    allFields.push(...formattedCompanyFields);
    fieldsByBoard.company = formattedCompanyFields;
    boardFields.value.company = formattedCompanyFields;

    console.log(
      `✅ Company fields (${formattedCompanyFields.length}):`,
      formattedCompanyFields
    );
  }

  // Update merged fields
  allMergedFields.value = allFields;

  // Create merged object
  const mergedFields = {
    totalFields: allFields.length,
    boards: ['contact', 'company'],
    fields: allFields,
    fieldsByBoard: fieldsByBoard,
  };

  console.log('🎉 Merged fields result:', mergedFields);
  return mergedFields;
}

// Form builder functions
function toggleFieldSelection(fieldSlug: string) {
  if (selectedFields.value.has(fieldSlug)) {
    selectedFields.value.delete(fieldSlug);
    // Remove question when field is deselected
    delete fieldQuestions.value[fieldSlug];
  } else {
    selectedFields.value.add(fieldSlug);
    // Set default question when field is selected
    if (!fieldQuestions.value[fieldSlug]) {
      const field = allMergedFields.value.find((f) => f.slug === fieldSlug);
      fieldQuestions.value[
        fieldSlug
      ] = `What is your ${field?.name.toLowerCase()}?`;
    }
  }
}

function updateFieldQuestion(fieldSlug: string, question: string) {
  fieldQuestions.value[fieldSlug] = question;
}

function isFieldSelected(fieldSlug: string) {
  return selectedFields.value.has(fieldSlug);
}

function getSelectedFieldsData() {
  return Array.from(selectedFields.value).map((slug) => {
    const field = allMergedFields.value.find((f) => f.slug === slug);
    return {
      ...field,
      question:
        fieldQuestions.value[slug] ||
        `What is your ${field?.name.toLowerCase()}?`,
    };
  });
}

function generateUniqueId() {
  return (
    Math.random().toString(36).substring(2, 15) +
    Math.random().toString(36).substring(2, 15)
  );
}

function createForm() {
  const selectedFieldsData = getSelectedFieldsData();
  const formId = generateUniqueId();
  const formUrl = `${window.location.origin}/forms/${formId}`;

  const formData = {
    id: formId,
    name: formName.value,
    description: formDescription.value,
    fields: selectedFieldsData,
    totalFields: selectedFieldsData.length,
    url: formUrl,
    createdAt: new Date().toISOString(),
  };

  // Store form in local storage (in real app, save to backend)
  const existingForms = JSON.parse(
    localStorage.getItem('createdForms') || '[]'
  );
  existingForms.push(formData);
  localStorage.setItem('createdForms', JSON.stringify(existingForms));

  // Update local state
  currentFormUrl.value = formUrl;

  console.log('🎉 Creating form with data:', formData);
  console.log('🔗 Form URL:', formUrl);

  // Show success message with URL
  showSnackbar({
    message: `Form "${formName.value}" created successfully! URL: ${formUrl}`,
    color: 'success',
    timeout: 6000,
  });
}

function copyFormUrl() {
  if (currentFormUrl.value) {
    navigator.clipboard.writeText(currentFormUrl.value);
    showSnackbar({
      message: 'Form URL copied to clipboard!',
      color: 'success',
      timeout: 3000,
    });
  }
}

function selectAllFields() {
  allMergedFields.value.forEach((field) => {
    selectedFields.value.add(field.slug);
    if (!fieldQuestions.value[field.slug]) {
      fieldQuestions.value[
        field.slug
      ] = `What is your ${field.name.toLowerCase()}?`;
    }
  });
}

function deselectAllFields() {
  selectedFields.value.clear();
  fieldQuestions.value = {};
}

function getFieldTypeColor(fieldType: string) {
  const colorMap: Record<string, string> = {
    TEXT: 'primary',
    EMAIL: 'info',
    NUMBER: 'success',
    DATE: 'warning',
    DATETIME: 'warning',
    DROPDOWN: 'secondary',
    LABEL: 'secondary',
    CHECKBOX: 'success',
    CURRENCY: 'success',
    PERCENTAGE: 'success',
    URL: 'info',
    FILE: 'primary',
    USER: 'accent',
    RICH: 'primary',
  };
  return colorMap[fieldType] || 'default';
}

function getFieldIcon(fieldType: string) {
  const iconMap: Record<string, string> = {
    TEXT: 'mdi-text',
    EMAIL: 'mdi-email',
    URL: 'mdi-web',
    NUMBER: 'mdi-numeric',
    CURRENCY: 'mdi-currency-usd',
    PERCENTAGE: 'mdi-percent',
    DATE: 'mdi-calendar',
    DATETIME: 'mdi-calendar-clock',
    RICH: 'mdi-text-box',
    CHECKBOX: 'mdi-checkbox-marked',
    DROPDOWN: 'mdi-menu-down',
    LABEL: 'mdi-tag',
    FILE: 'mdi-file',
    USER: 'mdi-account',
  };

  return iconMap[fieldType] || 'mdi-text';
}

// Watch for field data changes and process them
watch(
  [contactFields, companyFields],
  () => {
    if (contactFields.value || companyFields.value) {
      console.log('🚀 Field data available, processing...');
      processBoardFields();
    }
  },
  { immediate: true }
);

// Also watch card types for initial setup
watch(
  cardTypes,
  (newCardTypes) => {
    if (newCardTypes && newCardTypes.length > 0) {
      console.log('🚀 Card types loaded, setting up field queries...');
      console.log(
        'Available card types:',
        newCardTypes.map((ct) => ({ id: ct.id, name: ct.name }))
      );
    }
  },
  { immediate: true }
);
</script>

<template>
  <div class="create-form-page">
    <!-- Header Section -->
    <div class="px-6 pt-2 pb-0">
      <div class="d-flex align-center justify-space-between mb-2 px-2 pt-1">
        <div class="d-flex align-center">
          <v-icon icon="mdi-form-select" size="small" class="me-2" />
          <span class="text-h6 font-weight-regular">Create New Form</span>
        </div>
        <div class="d-flex gap-2">
          <v-btn
            color="info"
            variant="outlined"
            prepend-icon="mdi-eye"
            to="/crm/forms"
          >
            View Forms
          </v-btn>
          <v-btn
            color="primary"
            variant="outlined"
            prepend-icon="mdi-check-all"
            @click="selectAllFields"
          >
            Select All
          </v-btn>
          <v-btn
            color="error"
            variant="outlined"
            prepend-icon="mdi-close"
            @click="deselectAllFields"
          >
            Deselect All
          </v-btn>
        </div>
      </div>
    </div>
    <v-divider class="mb-4" />

    <!-- Form Details Section -->
    <v-card class="mb-6" rounded="lg">
      <v-card-title class="text-h6">Form Details</v-card-title>
      <v-card-text>
        <v-row>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="formName"
              label="Form Name"
              placeholder="Enter form name"
              variant="outlined"
              density="compact"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="formDescription"
              label="Form Description"
              placeholder="Enter form description"
              variant="outlined"
              density="compact"
            />
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>

    <!-- Fields Selection Section -->
    <v-card class="mb-6" rounded="lg">
      <v-card-title class="d-flex align-center justify-space-between">
        <span class="text-h6">Available Fields</span>
        <v-chip color="primary" size="small">
          {{ selectedFields.size }} of {{ allMergedFields.length }} selected
        </v-chip>
      </v-card-title>
      <v-card-text>
        <div v-if="allMergedFields.length === 0" class="text-center py-8">
          <v-progress-circular indeterminate color="primary" class="mb-4" />
          <p class="text-body-2 text-medium-emphasis">Loading fields...</p>
        </div>

        <div v-else class="fields-grid">
          <v-card
            v-for="field in allMergedFields"
            :key="field.slug"
            class="field-card"
            :class="{ selected: isFieldSelected(field.slug) }"
            rounded="lg"
            hover
            @click="toggleFieldSelection(field.slug)"
          >
            <v-card-text class="pa-4">
              <div class="d-flex align-start">
                <v-checkbox
                  :model-value="isFieldSelected(field.slug)"
                  @click.stop
                  @update:model-value="toggleFieldSelection(field.slug)"
                  class="me-3"
                />

                <div class="flex-grow-1">
                  <div class="d-flex align-center mb-2">
                    <v-icon
                      :icon="field.icon || getFieldIcon(field.type)"
                      size="20"
                      class="me-2"
                    />
                    <span class="text-subtitle-1 font-weight-medium">{{
                      field.name
                    }}</span>
                    <v-chip
                      :color="getFieldTypeColor(field.type)"
                      size="x-small"
                      class="ms-2"
                    >
                      {{ field.type }}
                    </v-chip>
                  </div>

                  <div class="text-caption text-medium-emphasis mb-2">
                    Slug: <code>{{ field.slug }}</code>
                  </div>

                  <div class="text-caption text-medium-emphasis mb-3">
                    Board: {{ field.boardName }}
                  </div>

                  <!-- Custom Question Input -->
                  <v-text-field
                    v-if="isFieldSelected(field.slug)"
                    :model-value="fieldQuestions[field.slug] || ''"
                    @update:model-value="
                      updateFieldQuestion(field.slug, $event)
                    "
                    @click.stop
                    label="Custom Question"
                    placeholder="Enter your question for this field"
                    variant="outlined"
                    density="compact"
                    class="mt-2"
                  />
                </div>
              </div>
            </v-card-text>
          </v-card>
        </div>
      </v-card-text>
    </v-card>

    <!-- Selected Fields Preview -->
    <v-card v-if="selectedFields.size > 0" class="mb-6" rounded="lg">
      <v-card-title class="text-h6">Form Preview</v-card-title>
      <v-card-text>
        <div class="preview-fields">
          <div
            v-for="fieldData in getSelectedFieldsData()"
            :key="fieldData.slug"
            class="preview-field mb-4"
          >
            <div class="d-flex align-center mb-2">
              <v-icon
                :icon="fieldData.icon || getFieldIcon(fieldData.type)"
                size="16"
                class="me-2"
              />
              <span class="text-subtitle-2">{{ fieldData.question }}</span>
              <v-chip
                :color="getFieldTypeColor(fieldData.type)"
                size="x-small"
                class="ms-2"
              >
                {{ fieldData.type }}
              </v-chip>
            </div>
            <v-text-field
              :placeholder="`Enter ${fieldData.name.toLowerCase()}`"
              variant="outlined"
              density="compact"
              readonly
            />
          </div>
        </div>
      </v-card-text>
    </v-card>

    <!-- Form URL Display -->
    <v-card v-if="currentFormUrl" class="mb-6" rounded="lg">
      <v-card-title class="text-h6 d-flex align-center">
        <v-icon icon="mdi-link" class="me-2" />
        Form Created Successfully!
      </v-card-title>
      <v-card-text>
        <div class="d-flex align-center gap-2 mb-3">
          <v-text-field
            :model-value="currentFormUrl"
            label="Form URL"
            readonly
            variant="outlined"
            density="compact"
            class="flex-grow-1"
          />
          <v-btn
            color="primary"
            variant="outlined"
            prepend-icon="mdi-content-copy"
            @click="copyFormUrl"
          >
            Copy
          </v-btn>
        </div>
        <p class="text-body-2 text-medium-emphasis mb-0">
          Share this URL with users to allow them to submit responses to your
          form.
        </p>
      </v-card-text>
    </v-card>

    <!-- Create Form Button -->
    <div class="mx-6">
      <v-card class="text-center py-8" rounded="lg">
        <v-btn
          color="primary"
          prepend-icon="mdi-plus"
          :disabled="selectedFields.size === 0 || !formName"
          @click="createForm"
          rounded="lg"
          class="px-8"
        >
          Create Form ({{ selectedFields.size }} fields)
        </v-btn>
      </v-card>
    </div>
  </div>
</template>

<style scoped>
.create-form-page {
  min-height: calc(100vh - 180px);
  overflow-y: auto;
}

.fields-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
  gap: 16px;
}

.field-card {
  transition: all 0.2s ease;
  border: 1px solid rgba(0, 0, 0, 0.08);
  cursor: pointer;
}

.field-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.field-card.selected {
  border-color: rgb(var(--v-theme-primary));
  background-color: rgba(var(--v-theme-primary), 0.05);
}

.preview-fields {
  max-height: 400px;
  overflow-y: auto;
}

.preview-field {
  padding: 12px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 8px;
  background-color: rgba(0, 0, 0, 0.02);
}

code {
  background-color: rgba(0, 0, 0, 0.1);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 0.8em;
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .fields-grid {
    grid-template-columns: 1fr;
  }

  .d-flex.gap-2 {
    flex-wrap: wrap;
  }
}
</style>
