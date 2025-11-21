<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import {
  useContactsService,
  type Contact,
} from '@/services/useContactsService';

interface Props {
  modelValue?: string;
  label?: string;
  placeholder?: string;
  required?: boolean;
  rules?: any[];
}

interface Emits {
  (e: 'update:modelValue', value: string): void;
  (e: 'contactSelected', contact: Contact): void;
}

const props = withDefaults(defineProps<Props>(), {
  label: "Client's Business Name",
  placeholder: 'Search or select contact...',
  required: false,
  rules: () => [],
});

const emit = defineEmits<Emits>();

const { listContacts } = useContactsService();
import { useThemeStore } from '@/stores/theme';

const themeStore = useThemeStore();
const isDark = computed(() => themeStore.theme === 'dark');

// Reactive state
const searchQuery = ref(props.modelValue || '');
const selectedContact = ref<Contact | null>(null);
const isLoading = ref(false);
const contacts = ref<Contact[]>([]);
const showDropdown = ref(false);
const highlightedIndex = ref(-1);
const inputRef = ref<HTMLElement | null>(null);
const dropdownPosition = ref({ top: 0, left: 0, width: 0 });

// Computed properties
const filteredContacts = computed(() => {
  if (!searchQuery.value) return contacts.value; // Show all contacts when no search

  const query = searchQuery.value.toLowerCase();
  return contacts.value.filter(
    (contact) =>
      contact.name.toLowerCase().includes(query) ||
      contact.company?.toLowerCase().includes(query) ||
      contact.email?.toLowerCase().includes(query)
  );
});

// Dynamic height based on contact count
const listHeight = computed(() => {
  const contactCount = filteredContacts.value.length;
  const itemHeight = 56; // Height of each contact item (padding + content)
  const maxHeight = 300; // Maximum height
  const minHeight = 100; // Minimum height

  const calculatedHeight = contactCount * itemHeight;

  if (calculatedHeight <= minHeight) return minHeight;
  if (calculatedHeight >= maxHeight) return maxHeight;

  return calculatedHeight;
});

const displayValue = computed(() => {
  return selectedContact.value?.name || searchQuery.value;
});

// Debounced search
let searchTimeout: NodeJS.Timeout;
watch(searchQuery, (newQuery) => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(async () => {
    await loadContacts(newQuery);
  }, 300);
});

// Load contacts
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

// Select contact
function selectContact(contact: Contact) {
  selectedContact.value = contact;
  searchQuery.value = contact.name;
  showDropdown.value = false;
  highlightedIndex.value = -1;

  emit('update:modelValue', contact.name);
  emit('contactSelected', contact);
}

// Handle keyboard navigation
function onKeydown(event: KeyboardEvent) {
  if (!showDropdown.value) return;

  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault();
      highlightedIndex.value = Math.min(
        highlightedIndex.value + 1,
        filteredContacts.value.length - 1
      );
      break;
    case 'ArrowUp':
      event.preventDefault();
      highlightedIndex.value = Math.max(highlightedIndex.value - 1, -1);
      break;
    case 'Enter':
      event.preventDefault();
      if (
        highlightedIndex.value >= 0 &&
        filteredContacts.value[highlightedIndex.value]
      ) {
        selectContact(filteredContacts.value[highlightedIndex.value]);
      }
      break;
    case 'Escape':
      showDropdown.value = false;
      highlightedIndex.value = -1;
      break;
  }
}

// Clear selection
function clearSelection() {
  selectedContact.value = null;
  searchQuery.value = '';
  showDropdown.value = false;
  highlightedIndex.value = -1;
  emit('update:modelValue', '');
}

// Calculate dropdown position
function calculateDropdownPosition() {
  if (!inputRef.value) return;

  const rect = inputRef.value.getBoundingClientRect();
  dropdownPosition.value = {
    top: rect.bottom + 4,
    left: rect.left,
    width: rect.width,
  };
}

// Handle input focus
function onFocus() {
  showDropdown.value = true;
  if (contacts.value.length === 0) {
    loadContacts();
  }
  nextTick(() => {
    calculateDropdownPosition();
  });
}

// Handle input blur
function onBlur() {
  // Delay hiding dropdown to allow click on items
  setTimeout(() => {
    showDropdown.value = false;
    highlightedIndex.value = -1;
  }, 200);
}

// Handle input change
function onInput(value: string) {
  searchQuery.value = value;
  selectedContact.value = null;
  showDropdown.value = true;
  highlightedIndex.value = -1;

  emit('update:modelValue', value);

  nextTick(() => {
    calculateDropdownPosition();
  });
}

// Handle scroll events
function handleScroll() {
  if (showDropdown.value) {
    calculateDropdownPosition();
  }
}

// Handle click outside to close dropdown
function handleClickOutside(event: Event) {
  if (showDropdown.value && !inputRef.value?.contains(event.target as Node)) {
    showDropdown.value = false;
    highlightedIndex.value = -1;
  }
}

// Load contacts on mount
onMounted(() => {
  loadContacts();

  // Add window resize and scroll listeners
  window.addEventListener('resize', calculateDropdownPosition);
  window.addEventListener('scroll', handleScroll, true);
  document.addEventListener('scroll', handleScroll, true);
  document.addEventListener('click', handleClickOutside);
});

// Cleanup on unmount
onUnmounted(() => {
  window.removeEventListener('resize', calculateDropdownPosition);
  window.removeEventListener('scroll', handleScroll, true);
  document.removeEventListener('scroll', handleScroll, true);
  document.removeEventListener('click', handleClickOutside);
});
</script>

<template>
  <div class="relative">
    <v-text-field
      ref="inputRef"
      :model-value="displayValue"
      :label="label"
      :placeholder="placeholder"
      :required="required"
      :rules="rules"
      variant="outlined"
      density="comfortable"
      prepend-inner-icon="mdi-account"
      append-inner-icon="mdi-magnify"
      clearable
      @update:model-value="onInput"
      @focus="onFocus"
      @blur="onBlur"
      @keydown="onKeydown"
      @click:clear="clearSelection"
      hide-details="auto"
    />
  </div>

  <!-- Dropdown Portal -->
  <Teleport to="body">
    <div
      v-if="showDropdown && (filteredContacts.length > 0 || isLoading)"
      class="dropdown-portal"
      :class="{ 'dark-dropdown': isDark }"
      :style="{
        position: 'fixed',
        top: dropdownPosition.top + 'px',
        left: dropdownPosition.left + 'px',
        width: dropdownPosition.width + 'px',
        zIndex: 9999,
      }"
    >
      <v-card
        class="shadow-lg border"
        elevation="8"
        style="max-height: 400px; overflow: hidden"
      >
        <!-- Loading State -->
        <div v-if="isLoading" class="pa-4 text-center">
          <v-progress-circular indeterminate color="primary" size="20" />
          <span class="ml-2">Searching contacts...</span>
        </div>

        <!-- Contacts List -->
        <div
          v-else-if="filteredContacts.length > 0"
          class="contact-list-wrapper"
          style="max-height: 400px; overflow-y: auto"
        >
          <div
            v-for="(contact, index) in filteredContacts"
            :key="contact.id"
            :class="[
              'contact-item',
              highlightedIndex === index ? 'contact-item-selected' : '',
            ]"
            @mousedown.prevent="selectContact(contact)"
            @click.prevent
            @mouseenter="highlightedIndex = index"
          >
            <div class="contact-avatar">
              <span class="avatar-text">
                {{ contact.name.charAt(0).toUpperCase() }}
              </span>
            </div>
            <div class="contact-name">
              {{ contact.name }}
            </div>
          </div>
        </div>

        <!-- No Results -->
        <div v-else class="pa-4 text-center text-grey">
          <v-icon color="grey-lighten-1" size="24">mdi-account-search</v-icon>
          <div class="text-caption mt-1">No contacts found</div>
        </div>
      </v-card>
    </div>
  </Teleport>
</template>

<style scoped>
.relative {
  position: relative;
}

.shadow-lg {
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1),
    0 4px 6px -2px rgba(0, 0, 0, 0.05);
}

.border {
  border: 1px solid #e5e7eb;
}

.contact-list-wrapper {
  background: white;
  border-radius: 4px;
}

.contact-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  cursor: pointer;
  transition: background-color 0.2s;
  border-bottom: 1px solid #e5e7eb;
}

.contact-item:hover {
  background-color: #f5f5f5;
}

.contact-item-selected {
  background-color: #e3f2fd;
}

.contact-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background-color: #1976d2;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12px;
  flex-shrink: 0;
}

.avatar-text {
  color: white;
  font-size: 12px;
  font-weight: bold;
}

.contact-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  flex: 1;
}
</style>
