<script setup lang="ts">
import { ref } from 'vue';
import { useHttp } from '@/composables/useHttp';
import { useDialogStore } from '@/stores/dialog';
import { useSnackbarStore } from '@/stores/snackbar';
import { useThemeStore } from '@/stores/theme';
import { useAuthStore } from '@/stores/auth';
import validationUtils from '@/utils/validation';
import type { VForm } from 'vuetify/components';

const dialogStore = useDialogStore();
const { showSnackbar } = useSnackbarStore();
const themeStore = useThemeStore();
const { user } = storeToRefs(useAuthStore());

const { rules } = validationUtils;

const feedbackForm = ref<VForm>();
const feedbackType = ref('bug');
const subject = ref('');
const description = ref('');
const email = ref(user.value?.email || '');
const loading = ref(false);
const files = ref<File[]>([]);
const fileInput = ref<HTMLInputElement>();

const feedbackTypes = [
  { value: 'bug', label: 'Bug Report', icon: 'mdi-bug' },
  { value: 'feature', label: 'Feature Request', icon: 'mdi-lightbulb' },
  { value: 'improvement', label: 'Improvement', icon: 'mdi-trending-up' },
  { value: 'other', label: 'Other', icon: 'mdi-comment' },
];

function closeDialog() {
  dialogStore.closeDialog(0);
}

function resetForm() {
  feedbackType.value = 'bug';
  subject.value = '';
  description.value = '';
  email.value = '';
  files.value = [];
  feedbackForm.value?.reset();
}

function handleFileSelect(event: Event) {
  const target = event.target as HTMLInputElement;
  if (target.files) {
    const newFiles = Array.from(target.files);
    files.value = [...files.value, ...newFiles];
  }
}

function removeFile(index: number) {
  files.value.splice(index, 1);
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

async function submitFeedback() {
  const isValid = await feedbackForm.value?.validate();
  console.log('Feedback submit clicked, validation result:', isValid);
  // Vuetify VForm.validate() may return boolean or an object { valid }
  const valid = typeof isValid === 'boolean' ? isValid : isValid?.valid;
  if (!valid) {
    showSnackbar({ message: 'Please fill required fields.', color: 'error' });
    return;
  }

  // proceed when valid
  console.log('Submitting feedback with', { feedbackType: feedbackType.value, subject: subject.value, description: description.value, email: email.value, filesCount: files.value.length });
    loading.value = true;

    try {
      const { sendRequest } = useHttp();

      // debug: list form data entries
      const debugForm = new FormData();
      debugForm.append('type', feedbackType.value === 'bug' ? 'Bug Report' : feedbackType.value === 'feature' ? 'Feature Request' : feedbackType.value === 'improvement' ? 'Improvement' : 'Other');
      debugForm.append('subject', subject.value);
      debugForm.append('description', description.value);
      debugForm.append('email', email.value);
      for (const f of files.value) debugForm.append('attachments', f);
      // FormData.entries() typing may not be available; iterate with for..of
      for (const pairRaw of Array.from(debugForm as any)) {
        const pair = pairRaw as [string, any];
        console.log('formdata', pair[0], pair[1]);
      }

      const form = new FormData();
      form.append('type', feedbackType.value === 'bug' ? 'Bug Report' : feedbackType.value === 'feature' ? 'Feature Request' : feedbackType.value === 'improvement' ? 'Improvement' : 'Other');
      form.append('subject', subject.value);
      form.append('description', description.value);
      form.append('email', email.value);

      for (const f of files.value) {
        form.append('attachments', f);
      }

      await sendRequest('/feedback', {
        method: 'POST',
        data: form,
      });

      showSnackbar({ message: "Thank you for your feedback! We'll review it soon.", color: 'success' });
      resetForm();
      closeDialog();
    } catch (error: any) {
      console.error('Feedback submit error:', error);
      // Map server-side validation errors to form hints
      const serverMessage = error?.response?.data?.message || error?.message;
      if (serverMessage) {
        showSnackbar({ message: serverMessage, color: 'error' });
      } else {
        showSnackbar({ message: 'Failed to submit feedback. Please try again.', color: 'error' });
      }
    } finally {
      loading.value = false;
    }
  }
</script>

<template>
  <v-card>
    <v-card-title class="d-flex align-center">
      <v-icon icon="mdi-bug" class="me-2" />
      Feedback & Bug Reports
    </v-card-title>

    <v-card-text>
      <v-form ref="feedbackForm" @submit.prevent="submitFeedback">
        <v-row>
          <v-col cols="12">
            <v-select
              v-model="feedbackType"
              :items="feedbackTypes"
              label="Feedback Type"
              :rules="[rules.required]"
              item-title="label"
              item-value="value"
              variant="outlined"
              density="comfortable"
            >
              <template #item="{ props, item }">
                <v-list-item v-bind="props">
                  <template #prepend>
                    <v-icon :icon="item.raw.icon" class="me-2" />
                  </template>
                </v-list-item>
              </template>
              <template #selection="{ item }">
                <div class="d-flex align-center">
                  <v-icon :icon="item.raw.icon" class="me-2" size="small" />
                  {{ item.raw.label }}
                </div>
              </template>
            </v-select>
          </v-col>

          <v-col cols="12">
            <v-text-field
              v-model="subject"
              label="Subject"
              :rules="[rules.required]"
              variant="outlined"
              density="comfortable"
              placeholder="Brief description of the issue or suggestion"
            />
          </v-col>

          <v-col cols="12">
            <v-textarea
              v-model="description"
              label="Description"
              :rules="[rules.required]"
              variant="outlined"
              density="comfortable"
              rows="2"
              placeholder="Please provide detailed information about the issue, steps to reproduce, or your suggestion..."
              auto-grow
            />
          </v-col>

          <v-col cols="12">
            <v-text-field
              v-model="email"
              label="Email (Optional)"
              :rules="[rules.email]"
              variant="outlined"
              density="comfortable"
              placeholder="Your email address for follow-up"
              hint="We'll only use this to follow up on your feedback"
              persistent-hint
            />
          </v-col>

          <v-col cols="12">
            <v-text-field
              label="Attachments (Optional)"
              variant="outlined"
              density="comfortable"
              readonly
              :model-value="
                files.length > 0
                  ? `${files.length} file(s) selected`
                  : 'No files selected'
              "
              @click="fileInput?.click()"
              :disabled="loading"
              class="file-upload-field"
            >
              <template #prepend-inner>
                <v-icon icon="mdi-paperclip" />
              </template>
              <template #append-inner>
                <v-btn
                  icon="mdi-plus"
                  size="small"
                  variant="text"
                  @click.stop="fileInput?.click()"
                  :disabled="loading"
                />
              </template>
            </v-text-field>

            <input
              ref="fileInput"
              type="file"
              multiple
              accept="image/*,.pdf,.doc,.docx,.txt,.log"
              @change="handleFileSelect"
              style="display: none"
            />

            <div v-if="files.length > 0" class="file-list mt-2">
              <v-card
                v-for="(file, index) in files"
                :key="index"
                variant="outlined"
                class="file-item mb-2"
              >
                <v-card-text class="py-2">
                  <div class="d-flex align-center">
                    <v-icon icon="mdi-file" class="me-2" color="primary" />
                    <div class="flex-grow-1">
                      <div class="text-body-2 font-weight-medium">
                        {{ file.name }}
                      </div>
                      <div class="text-caption text-medium-emphasis">
                        {{ formatFileSize(file.size) }}
                      </div>
                    </div>
                    <v-btn
                      icon="mdi-close"
                      size="small"
                      variant="text"
                      @click="removeFile(index)"
                      color="error"
                    />
                  </div>
                </v-card-text>
              </v-card>
            </div>

            <div class="text-caption text-medium-emphasis mt-1">
              Supported formats: Images, PDF, Word docs, text files, logs (Max
              10MB per file)
            </div>
          </v-col>
        </v-row>
      </v-form>
    </v-card-text>

    <v-card-actions class="px-6 pb-4">
      <v-spacer />
      <v-btn variant="text" @click="closeDialog" :disabled="loading">
        Cancel
      </v-btn>
      <v-btn
        color="primary"
        variant="flat"
        @click="submitFeedback"
        :loading="loading"
        class="text-none"
      >
        Submit Feedback
      </v-btn>
    </v-card-actions>
  </v-card>
</template>

<style scoped>
.v-card {
  border-radius: 12px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.v-card-title {
  font-weight: 600;
  font-size: 1.25rem;
  padding: 20px 20px 12px 20px;
}

.v-card-text {
  padding: 0 20px;
  max-height: 75vh;
  overflow-y: auto;
}

.v-card-actions {
  padding: 16px 20px 20px 20px;
}

.file-upload-field {
  cursor: pointer;
}

.file-upload-field :deep(.v-field__input) {
  cursor: pointer;
}

.file-item {
  border-radius: 8px;
  transition: all 0.2s ease;
}

.file-item:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}
</style>
