<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import {
  useContactsService,
  type Contact,
} from '@/services/useContactsService';
import { useDialogStore } from '@/stores/dialog';
import { DIALOGS } from './types';

// Store instances
const dialog = useDialogStore();
const { listContacts } = useContactsService();

// Reactive state
const searchQuery = ref('');
const selectedContact = ref<Contact | null>(null);
const isLoading = ref(false);
const contacts = ref<Contact[]>([]);

// Computed properties for dialog state
const currentDialogIndex = computed(() =>
  dialog.getDialogIndex(DIALOGS.SELECT_CONTACT)
);
const currentDialog = computed(() => dialog.dialogs[currentDialogIndex.value]);
const isDialogOpen = computed(() => currentDialogIndex.value >= 0);
const onConfirm = computed(() => currentDialog.value?.data?.onConfirm);

// Debounced search functionality to avoid excessive API calls
let searchTimeout: NodeJS.Timeout;
watch(searchQuery, (newQuery) => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(async () => {
    await loadContacts(newQuery);
  }, 300);
});

// Load all contacts on component mount
onMounted(() => {
  loadContacts();
});

/**
 * Load contacts from the service with optional search query
 * @param query - Optional search query to filter contacts
 */
async function loadContacts(query?: string) {
  isLoading.value = true;
  try {
    contacts.value = await listContacts(query);
  } catch (error) {
    console.error('Failed to load contacts:', error);
    contacts.value = [];
  } finally {
    isLoading.value = false;
  }
}

/**
 * Select a contact for confirmation
 * @param contact - The contact to select
 */
function selectContact(contact: Contact) {
  selectedContact.value = contact;
}

/**
 * Confirm the selected contact and close dialog
 */
function confirmSelection() {
  if (selectedContact.value && onConfirm.value) {
    onConfirm.value(selectedContact.value);
    dialog.closeDialog(currentDialogIndex.value);
  }
}

/**
 * Cancel contact selection and close dialog
 */
function cancel() {
  dialog.closeDialog(currentDialogIndex.value);
}

// Load contacts when dialog opens
watch(isDialogOpen, (isOpen) => {
  if (isOpen) {
    // Reset state when dialog opens
    selectedContact.value = null;
    searchQuery.value = '';
    contacts.value = [];
    // Load all contacts immediately when dialog opens
    loadContacts();
  }
});
</script>

<template>
  <v-card :max-width="600">
    <v-card-title class="d-flex align-center justify-space-between">
      <span>Select Contact</span>
      <v-btn icon="mdi-close" variant="text" @click="cancel" />
    </v-card-title>

    <v-card-text class="pa-4">
      <!-- Search Input -->
      <v-text-field
        v-model="searchQuery"
        label="Search contacts..."
        variant="outlined"
        prepend-inner-icon="mdi-magnify"
        clearable
        class="mb-4"
      />

      <!-- Loading State -->
      <div v-if="isLoading" class="text-center py-8">
        <v-progress-circular indeterminate color="primary" />
        <div class="mt-2">Loading contacts...</div>
      </div>

      <!-- Contacts List -->
      <div v-else-if="contacts.length > 0" class="contact-list">
        <v-card
          v-for="contact in contacts"
          :key="contact.id"
          :class="[
            'mb-2 cursor-pointer transition-all',
            selectedContact?.id === contact.id
              ? 'border-primary border-2 bg-primary-lighten-5'
              : 'border hover:bg-grey-lighten-4',
          ]"
          variant="outlined"
          @click="selectContact(contact)"
        >
          <v-card-text class="py-3">
            <div class="d-flex align-center">
              <v-avatar color="primary" class="mr-3">
                <span class="text-white font-weight-bold">
                  {{ contact.name.charAt(0).toUpperCase() }}
                </span>
              </v-avatar>
              <div class="flex-grow-1">
                <div class="text-subtitle-1 font-weight-medium">
                  {{ contact.name }}
                </div>
                <div
                  v-if="contact.company"
                  class="text-caption text-grey-darken-1"
                >
                  {{ contact.company }}
                </div>
                <div
                  v-if="contact.position"
                  class="text-caption text-grey-darken-1"
                >
                  {{ contact.position }}
                </div>
                <div
                  v-if="contact.email"
                  class="text-caption text-grey-darken-1"
                >
                  {{ contact.email }}
                </div>
                <div
                  v-if="contact.address"
                  class="text-caption text-grey-darken-1"
                >
                  {{ contact.address }}
                </div>
                <div
                  v-if="contact.companyAddress"
                  class="text-caption text-grey-darken-1"
                >
                  {{ contact.companyAddress }}
                </div>
              </div>
              <v-icon
                v-if="selectedContact?.id === contact.id"
                color="primary"
                size="24"
              >
                mdi-check-circle
              </v-icon>
            </div>
          </v-card-text>
        </v-card>
      </div>

      <!-- Empty State -->
      <div v-else class="text-center py-8 text-grey-darken-1">
        <v-icon size="48" class="mb-2">mdi-account-search</v-icon>
        <div>No contacts found</div>
        <div class="text-caption">Try adjusting your search terms</div>
      </div>
    </v-card-text>

    <v-card-actions class="pa-4">
      <v-spacer />
      <v-btn variant="text" @click="cancel"> Cancel </v-btn>
      <v-btn
        color="primary"
        :disabled="!selectedContact"
        @click="confirmSelection"
      >
        Select Contact
      </v-btn>
    </v-card-actions>
  </v-card>
</template>

<style scoped>
.contact-list {
  max-height: 400px;
  overflow-y: auto;
}

.cursor-pointer {
  cursor: pointer;
}
</style>
