<script setup lang="ts">
import { useStateStore } from '@/stores/state';
import { useSnackbarStore } from '@/stores/snackbar';

definePage({
  meta: {
    requiresAuth: true,
  },
});

const { setTitle } = useStateStore();
const { showSnackbar } = useSnackbarStore();

// Set page title
setTitle('Forms');

// Form management state
const createdForms = ref<any[]>([]);

// Load existing forms on mount
onMounted(() => {
  const savedForms = JSON.parse(localStorage.getItem('createdForms') || '[]');
  createdForms.value = savedForms;
});

// Form management functions
function copyFormUrlById(formId: string) {
  const form = createdForms.value.find((f) => f.id === formId);
  if (form) {
    navigator.clipboard.writeText(form.url);
    showSnackbar({
      message: 'Form URL copied to clipboard!',
      color: 'success',
      timeout: 3000,
    });
  }
}

function deleteForm(formId: string) {
  const updatedForms = createdForms.value.filter((f) => f.id !== formId);
  createdForms.value = updatedForms;
  localStorage.setItem('createdForms', JSON.stringify(updatedForms));

  showSnackbar({
    message: 'Form deleted successfully!',
    color: 'success',
    timeout: 3000,
  });
}

function viewForm(formId: string) {
  const form = createdForms.value.find((f) => f.id === formId);
  if (form) {
    window.open(form.url, '_blank');
  }
}

function getFormStatus(form: any) {
  const daysSinceCreated = Math.floor(
    (Date.now() - new Date(form.createdAt).getTime()) / (1000 * 60 * 60 * 24)
  );
  if (daysSinceCreated === 0) return 'Today';
  if (daysSinceCreated === 1) return 'Yesterday';
  return `${daysSinceCreated} days ago`;
}
</script>

<template>
  <div class="forms-page">
    <!-- Header Section -->
    <div class="px-6 pt-2 pb-0">
      <div class="d-flex align-center justify-space-between mb-2 px-2 pt-1">
        <div class="d-flex align-center">
          <v-icon icon="mdi-form-select" size="small" class="me-2" />
          <span class="text-h6 font-weight-regular">My Forms</span>
        </div>
        <v-btn color="primary" prepend-icon="mdi-plus" to="/forms/create">
          Create New Form
        </v-btn>
      </div>
    </div>
    <v-divider class="mb-4" />

    <!-- My Forms Section -->
    <v-card v-if="createdForms.length > 0" class="mx-6 mb-6" rounded="lg">
      <v-card-title class="d-flex align-center justify-space-between">
        <span class="text-h6">My Forms ({{ createdForms.length }})</span>
        <v-chip color="primary" size="small">
          {{ createdForms.length }} forms created
        </v-chip>
      </v-card-title>
      <v-card-text class="px-6">
        <div class="forms-grid">
          <v-card
            v-for="form in createdForms"
            :key="form.id"
            class="form-item-card"
            rounded="lg"
            hover
            elevation="1"
          >
            <v-card-text class="pa-6">
              <div class="d-flex align-start justify-space-between mb-4">
                <div class="flex-grow-1">
                  <div class="d-flex align-center mb-3">
                    <v-icon icon="mdi-form-select" size="20" class="me-3" />
                    <h3 class="text-h6 font-weight-medium">
                      {{ form.name }}
                    </h3>
                  </div>
                  <p
                    class="text-body-2 text-medium-emphasis mb-3"
                    v-if="form.description"
                  >
                    {{ form.description }}
                  </p>
                  <div class="d-flex align-center gap-2">
                    <v-chip size="small" color="info" variant="outlined">
                      {{ form.totalFields }} fields
                    </v-chip>
                    <v-chip size="small" color="secondary" variant="outlined">
                      {{ getFormStatus(form) }}
                    </v-chip>
                  </div>
                </div>
                <v-menu>
                  <template #activator="{ props }">
                    <v-btn
                      icon="mdi-dots-vertical"
                      variant="text"
                      size="small"
                      v-bind="props"
                    />
                  </template>
                  <v-list>
                    <v-list-item @click="viewForm(form.id)">
                      <template #prepend>
                        <v-icon icon="mdi-eye" />
                      </template>
                      <v-list-item-title>View Form</v-list-item-title>
                    </v-list-item>
                    <v-list-item @click="copyFormUrlById(form.id)">
                      <template #prepend>
                        <v-icon icon="mdi-content-copy" />
                      </template>
                      <v-list-item-title>Copy URL</v-list-item-title>
                    </v-list-item>
                    <v-divider />
                    <v-list-item
                      @click="deleteForm(form.id)"
                      class="text-error"
                    >
                      <template #prepend>
                        <v-icon icon="mdi-delete" />
                      </template>
                      <v-list-item-title>Delete</v-list-item-title>
                    </v-list-item>
                  </v-list>
                </v-menu>
              </div>

              <v-divider class="my-4" />

              <div class="d-flex align-center gap-3">
                <v-text-field
                  :model-value="form.url"
                  label="Form URL"
                  readonly
                  variant="outlined"
                  density="compact"
                  class="flex-grow-1"
                  hide-details
                />
                <v-btn
                  color="primary"
                  variant="outlined"
                  prepend-icon="mdi-content-copy"
                  @click="copyFormUrlById(form.id)"
                  size="small"
                >
                  Copy
                </v-btn>
                <v-btn
                  color="info"
                  variant="outlined"
                  prepend-icon="mdi-eye"
                  @click="viewForm(form.id)"
                  size="small"
                >
                  View
                </v-btn>
              </div>
            </v-card-text>
          </v-card>
        </div>
      </v-card-text>
    </v-card>

    <!-- Empty State -->
    <v-card v-else class="mx-6 text-center py-12" rounded="lg">
      <v-icon icon="mdi-form-select" size="80" color="primary" class="mb-4" />
      <h2 class="text-h5 mb-2">No Forms Created Yet</h2>
      <p class="text-body-1 text-medium-emphasis mb-6">
        Create your first form to start collecting data from users
      </p>
      <v-btn
        color="primary"
        prepend-icon="mdi-plus"
        to="/forms/create"
        size="large"
        rounded="lg"
      >
        Create Your First Form
      </v-btn>
    </v-card>
  </div>
</template>

<style scoped>
.forms-page {
  min-height: calc(100vh - 180px);
  overflow-y: auto;
  padding-bottom: 24px;
}

.forms-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(600px, 1fr));
  gap: 24px;
}

.form-item-card {
  transition: all 0.2s ease;
  border-color: rgba(var(--v-theme-primary), 0.3);
}

.form-item-card:hover {
  transform: translateY(-4px);
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .forms-grid {
    grid-template-columns: 1fr;
  }

  .d-flex.gap-2 {
    flex-wrap: wrap;
  }
}
</style>
