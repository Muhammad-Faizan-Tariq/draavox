<script setup lang="ts">
import { useStateStore } from '@/stores/state';
import { useSnackbarStore } from '@/stores/snackbar';

definePage({
  meta: {
    requiresAuth: false, // Public form submission
    hideNavigationDrawer: true, // Hide sidebar like login page
  },
});

const { setTitle } = useStateStore();
const { showSnackbar } = useSnackbarStore();
const route = useRoute('/forms/[id]');
const formId = computed(() => route.params.id as string);

// Form data
const formData = ref<any>(null);
const formResponses = ref<Record<string, any>>({});
const isSubmitting = ref(false);
const isSubmitted = ref(false);

// Load form data from localStorage
onMounted(() => {
  const savedForms = JSON.parse(localStorage.getItem('createdForms') || '[]');
  const form = savedForms.find((f: any) => f.id === formId.value);

  if (form) {
    formData.value = form;
    setTitle(form.name);

    // Initialize form responses
    form.fields.forEach((field: any) => {
      formResponses.value[field.slug] = '';
    });
  } else {
    // Form not found
    setTitle('Form Not Found');
  }
});

function submitForm() {
  if (!formData.value) return;

  isSubmitting.value = true;

  // Simulate form submission
  setTimeout(() => {
    console.log('Form submitted:', {
      formId: formId.value,
      formName: formData.value.name,
      responses: formResponses.value,
      submittedAt: new Date().toISOString(),
    });

    // Store submission in localStorage (in real app, send to backend)
    const submissions = JSON.parse(
      localStorage.getItem('formSubmissions') || '[]'
    );
    submissions.push({
      formId: formId.value,
      formName: formData.value.name,
      responses: formResponses.value,
      submittedAt: new Date().toISOString(),
    });
    localStorage.setItem('formSubmissions', JSON.stringify(submissions));

    isSubmitting.value = false;
    isSubmitted.value = true;

    // Show success toast
    showSnackbar({
      message: 'Form submitted successfully!',
      color: 'success',
      timeout: 4000,
    });
  }, 1000);
}

function resetForm() {
  formResponses.value = {};
  isSubmitted.value = false;
}

function getFieldTypeInput(field: any) {
  switch (field.type) {
    case 'EMAIL':
      return 'email';
    case 'NUMBER':
    case 'CURRENCY':
    case 'PERCENTAGE':
      return 'number';
    case 'DATE':
      return 'date';
    case 'DATETIME':
      return 'datetime-local';
    case 'URL':
      return 'url';
    case 'TEXT':
    default:
      return 'text';
  }
}

function isFieldRequired(field: any) {
  return field.required || false;
}

function getFieldIcon(field: any) {
  // Use the icon from the field data if available
  if (field.icon) {
    return field.icon;
  }

  // Fallback icons based on field type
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

  return iconMap[field.type] || 'mdi-text';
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
</script>

<template>
  <v-container class="fill-height">
    <v-row class="justify-center">
      <v-col cols="12" md="10" lg="8" xl="6">
        <div v-if="!formData" class="text-center py-12">
          <v-icon
            icon="mdi-alert-circle"
            size="80"
            color="error"
            class="mb-4"
          />
          <h2 class="text-h4 mb-2">Form Not Found</h2>
          <p class="text-body-1 text-medium-emphasis">
            The form you're looking for doesn't exist or has been removed.
          </p>
        </div>

        <div v-else-if="isSubmitted" class="text-center py-12">
          <v-icon
            icon="mdi-check-circle"
            size="80"
            color="success"
            class="mb-4"
          />
          <h2 class="text-h4 mb-2">Form Submitted Successfully!</h2>
          <p class="text-body-1 text-medium-emphasis mb-6">
            Thank you for your submission. Your responses have been recorded.
          </p>
          <v-btn
            color="primary"
            prepend-icon="mdi-refresh"
            @click="resetForm"
            rounded="lg"
          >
            Submit Another Response
          </v-btn>
        </div>

        <div v-else>
          <!-- Form Header -->
          <div class="text-center mb-8">
            <div class="mb-4">
              <v-icon icon="mdi-form-select" size="48" color="primary" />
            </div>
            <h1 class="text-h3 font-weight-bold mb-2">{{ formData.name }}</h1>
            <p
              class="text-body-1 text-medium-emphasis"
              v-if="formData.description"
            >
              {{ formData.description }}
            </p>
            <v-divider class="mt-6" />
          </div>

          <!-- Form Fields -->
          <v-form @submit.prevent="submitForm">
            <v-card class="mb-6" rounded="lg">
              <v-card-text class="pa-6">
                <div class="form-fields">
                  <div
                    v-for="field in formData.fields"
                    :key="field.slug"
                    class="form-field mb-6"
                  >
                    <div class="d-flex align-center mb-2">
                      <v-icon
                        :icon="getFieldIcon(field)"
                        size="20"
                        class="me-2"
                      />
                      <label class="text-subtitle-1 font-weight-medium">
                        {{ field.question }}
                        <span v-if="isFieldRequired(field)" class="text-error"
                          >*</span
                        >
                      </label>
                      <v-chip
                        :color="getFieldTypeColor(field.type)"
                        size="x-small"
                        class="ms-2"
                      >
                        {{ field.type.toLowerCase() }}
                      </v-chip>
                    </div>

                    <!-- Text Inputs -->
                    <v-text-field
                      v-if="['TEXT', 'EMAIL', 'URL'].includes(field.type)"
                      v-model="formResponses[field.slug]"
                      :type="getFieldTypeInput(field)"
                      :placeholder="`Enter ${field.name.toLowerCase()}`"
                      variant="outlined"
                      density="comfortable"
                      :required="isFieldRequired(field)"
                    />

                    <!-- Number Inputs -->
                    <v-text-field
                      v-else-if="
                        ['NUMBER', 'CURRENCY', 'PERCENTAGE'].includes(
                          field.type
                        )
                      "
                      v-model="formResponses[field.slug]"
                      type="number"
                      :placeholder="`Enter ${field.name.toLowerCase()}`"
                      variant="outlined"
                      density="comfortable"
                      :required="isFieldRequired(field)"
                    />

                    <!-- Date Inputs -->
                    <v-text-field
                      v-else-if="['DATE', 'DATETIME'].includes(field.type)"
                      v-model="formResponses[field.slug]"
                      :type="getFieldTypeInput(field)"
                      :placeholder="`Select ${field.name.toLowerCase()}`"
                      variant="outlined"
                      density="comfortable"
                      :required="isFieldRequired(field)"
                    />

                    <!-- Textarea for Rich Text -->
                    <v-textarea
                      v-else-if="field.type === 'RICH'"
                      v-model="formResponses[field.slug]"
                      :placeholder="`Enter ${field.name.toLowerCase()}`"
                      variant="outlined"
                      density="comfortable"
                      rows="4"
                      :required="isFieldRequired(field)"
                    />

                    <!-- Checkbox -->
                    <v-checkbox
                      v-else-if="field.type === 'CHECKBOX'"
                      v-model="formResponses[field.slug]"
                      :label="field.name"
                      :required="isFieldRequired(field)"
                    />

                    <!-- Select/Dropdown -->
                    <v-select
                      v-else-if="['DROPDOWN', 'LABEL'].includes(field.type)"
                      v-model="formResponses[field.slug]"
                      :items="
                     field.items?.map((item: any) =>
                       typeof item === 'string' ? item : item.item
                     ) || []
                   "
                      :placeholder="`Select ${field.name.toLowerCase()}`"
                      variant="outlined"
                      density="comfortable"
                      :required="isFieldRequired(field)"
                    />

                    <!-- File Upload -->
                    <v-file-input
                      v-else-if="field.type === 'FILE'"
                      v-model="formResponses[field.slug]"
                      :placeholder="`Upload ${field.name.toLowerCase()}`"
                      variant="outlined"
                      density="comfortable"
                      :required="isFieldRequired(field)"
                    />

                    <!-- Default Text Input -->
                    <v-text-field
                      v-else
                      v-model="formResponses[field.slug]"
                      :placeholder="`Enter ${field.name.toLowerCase()}`"
                      variant="outlined"
                      density="comfortable"
                      :required="isFieldRequired(field)"
                    />
                  </div>
                </div>
              </v-card-text>
            </v-card>

            <!-- Submit Button -->
            <div class="text-center">
              <v-btn
                type="submit"
                color="primary"
                size="large"
                :loading="isSubmitting"
                :disabled="isSubmitting"
                prepend-icon="mdi-send"
                rounded="lg"
              >
                {{ isSubmitting ? 'Submitting...' : 'Submit Form' }}
              </v-btn>
            </div>
          </v-form>
        </div>
      </v-col>
    </v-row>
  </v-container>
</template>

<style scoped>
.form-field {
  margin-bottom: 24px;
}

.form-field:last-child {
  margin-bottom: 0;
}
</style>
