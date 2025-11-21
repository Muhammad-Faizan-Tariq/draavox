<!-- <script setup lang="ts">
import { useCardsService } from '@/services/useCardsService';
import { useAuthStore } from '@/stores/auth';
import BaseCardChip from '@/components/common/cards/BaseCardChip.vue';
import type { Card, Field } from '@tillywork/shared';
import { useFields } from '@/composables/useFields';
import { useCard } from '@/composables/useCard';

const model = defineModel<(string | number)[] | null>({
  default: [],
});
const props = defineProps<{
  field: Field;
  multiple?: boolean;
  fill?: boolean;
  type?: 'field' | 'dropdown';
  rounded?: string;
}>();

const search = ref<string>('');
const debouncedSearch = useDebounce(search, 500);
const attrs = useAttrs();

const { workspace } = storeToRefs(useAuthStore());

const searchEnabled = computed(() => search.value.length > 2);

const { getCardTitle } = useCard();

const { useSearchCards } = useCardsService();
// Use safe accessors: workspace or dataCardType may be null when dialog opens.
const safeWorkspaceId = computed(() => workspace.value?.id ?? null);
const safeCardTypeId = computed(() => props.field.dataCardType?.id ?? null);

// Provide safe defaults for items/refetch so component won't crash when dataCardType/workspace are missing.
let items = ref<any[]>([]);
let refetch = async () => {};

// Only initialise the query when both workspace and dataCardType are available.
watch(
  () => ({ ws: safeWorkspaceId.value, ct: safeCardTypeId.value }),
  (val) => {
    if (val.ws && val.ct) {
      const q = useSearchCards({ keyword: search, workspaceId: safeWorkspaceId, cardTypeId: safeCardTypeId });
      items = q.data as typeof items;
      refetch = q.refetch as typeof refetch;
    }
  },
  { immediate: true }
);

const { titleField } = useFields({
  cardTypeId: computed(() => Number(props.field.dataCardType?.id ?? 0)),
  enabled: computed(() => !!props.field.dataCardType && !!safeWorkspaceId.value),
});

const isMultiple = computed(() => props.multiple ?? props.field.multiple);

// Bridge for single-select: expose a scalar to v-autocomplete while keeping array in model
const selectedValue = computed<any>({
  get() {
    return isMultiple.value
      ? model.value
      : Array.isArray(model.value)
      ? model.value[0] ?? null
      : null;
  },
  set(v: any) {
    if (isMultiple.value) {
      model.value = Array.isArray(v)
        ? v.map((id: any) => id?.toString?.() ?? id)
        : v != null
        ? [v?.toString?.() ?? v]
        : [];
    } else {
      model.value = v != null ? [v?.toString?.() ?? v] : [];
    }
  },
});

function isItemSelected(item: Card): boolean {
  const ids = Array.isArray(model.value) ? model.value : [];
  return ids.map((i) => i.toString()).includes(item.id.toString());
}

function toggleItemSelection(item: Card): void {
  const stringId = item.id.toString();
  let newSelected: string[];
  if (isMultiple.value) {
    newSelected = isItemSelected(item)
      ? (model.value as (string | number)[]).filter(
          (id) => id.toString() !== stringId
        )
      : [...(model.value as (string | number)[]), stringId];
  } else {
    newSelected = isItemSelected(item) ? [] : [stringId];
  }

  model.value = newSelected;
}

function clearSelection() {
  model.value = [];
}

watch(debouncedSearch, () => {
  if (searchEnabled.value) {
    refetch();
  }
});
</script>

<template>
  <template v-if="type === 'field'">
    <v-autocomplete
      v-model="selectedValue"
      v-model:search="search"
      :items="items ?? []"
      no-filter
      item-value="id"
      :item-title="`data.${titleField?.slug}`"
      hide-details
      :placeholder="field.name"
      :prepend-inner-icon="field.icon"
      :multiple="isMultiple"
      autocomplete="off"
      chips
      :no-data-text="!searchEnabled ? 'Type to search..' : 'No results'"
      :rounded
    >
      <template #chip="{ item }">
        <base-card-chip :card="{ id: item.value }" hide-stage />
      </template>
    </v-autocomplete>
  </template>
  <template v-else>
    <v-menu :close-on-content-click="false">
      <template #activator="{ props }">
        <v-card
          v-bind="{
            ...attrs,
            ...props,
          }"
          color="transparent"
          class="d-flex align-center px-1"
          :class="{
            'flex-fill': fill,
          }"
          :rounded
          @click.prevent
        >
          <template v-if="model && model.length">
            <div class="d-flex align-center flex-wrap ga-1 me-1">
              <template v-for="cardId in model" :key="cardId">
                <base-card-chip
                  :card="{ id: +cardId }"
                  disable-link
                  hide-stage
                />
              </template>
            </div>
            <base-icon-btn
              icon="mdi-close"
              @click="clearSelection()"
              density="comfortable"
            />
          </template>
          <template v-else>
            <v-chip density="comfortable" class="text-caption">
              {{ field.name }}
            </v-chip>
          </template>
        </v-card>
      </template>
      <v-card v-if="titleField">
        <v-text-field
          v-model="search"
          placeholder="Search.."
          autofocus
          hide-details
          clearable
          autocomplete="off"
          variant="filled"
          rounded="0"
        />
        <v-list>
          <template v-if="!items || !items.length">
            <v-list-item>
              <v-list-item-title>Type to search..</v-list-item-title>
            </v-list-item>
          </template>
          <template v-for="item in items" :key="item.item">
            <v-list-item
              :active="isItemSelected(item)"
              @click="toggleItemSelection(item)"
            >
              <v-list-item-title>
                {{ getCardTitle(item.data, titleField) }}
              </v-list-item-title>
              <template #append>
                <v-icon
                  icon="mdi-check"
                  size="12"
                  v-if="isItemSelected(item)"
                />
              </template>
            </v-list-item>
          </template>
        </v-list>
      </v-card>
    </v-menu>
  </template>
</template> -->

<script setup lang="ts">
import { useCardsService } from '@/services/useCardsService';
import { useAuthStore } from '@/stores/auth';
import BaseCardChip from '@/components/common/cards/BaseCardChip.vue';
import type { Card, Field } from '@tillywork/shared';
import { useFields } from '@/composables/useFields';
import { useCard } from '@/composables/useCard';

const model = defineModel<(string | number)[] | null>({
  default: [],
});
const props = defineProps<{
  field: Field;
  multiple?: boolean;
  fill?: boolean;
  type?: 'field' | 'dropdown';
  rounded?: string;
}>();

const search = ref<string>('');
const debouncedSearch = useDebounce(search, 500);
// New: track whether the dropdown/menu is open so we can fetch items when it opens
const menuOpen = ref(false);
const attrs = useAttrs();

const { workspace } = storeToRefs(useAuthStore());

const searchEnabled = computed(() => search.value.length > 2);

const { getCardTitle } = useCard();

const { useSearchCards } = useCardsService();
// Safe accessors for workspace and dataCardType to avoid reading .id on null
const safeWorkspaceId = computed(() => workspace.value?.id ?? null);
const safeCardTypeId = computed(() => props.field.dataCardType?.id ?? null);

// Defaults so component mounts safely before query is created
let items = ref<any[]>([]);
let refetch = async () => {};

// Initialise the search query only when both workspace and dataCardType are available
watch(
  () => ({ ws: safeWorkspaceId.value, ct: safeCardTypeId.value }),
  (val) => {
    if (val.ws && val.ct) {
      const q = useSearchCards({ keyword: search, workspaceId: safeWorkspaceId, cardTypeId: safeCardTypeId });
      items = q.data as typeof items;
      refetch = q.refetch as typeof refetch;
    }
  },
  { immediate: true }
);

const { titleField } = useFields({
  cardTypeId: computed(() => Number(props.field.dataCardType?.id ?? 0)),
  enabled: computed(() => !!props.field.dataCardType && !!safeWorkspaceId.value),
});

const isMultiple = computed(() => props.multiple ?? props.field.multiple);

// Bridge for single-select: expose a scalar to v-autocomplete while keeping array in model
const selectedValue = computed<any>({
  get() {
    return isMultiple.value
      ? model.value
      : Array.isArray(model.value)
      ? model.value[0] ?? null
      : null;
  },
  set(v: any) {
    if (isMultiple.value) {
      model.value = Array.isArray(v)
        ? v.map((id: any) => id?.toString?.() ?? id)
        : v != null
        ? [v?.toString?.() ?? v]
        : [];
    } else {
      model.value = v != null ? [v?.toString?.() ?? v] : [];
    }
  },
});

function isItemSelected(item: Card): boolean {
  const ids = Array.isArray(model.value) ? model.value : [];
  return ids.map((i) => i.toString()).includes(item.id.toString());
}

function toggleItemSelection(item: Card): void {
  const stringId = item.id.toString();
  let newSelected: (string | number)[];
  if (isMultiple.value) {
    newSelected = isItemSelected(item)
      ? (model.value as (string | number)[]).filter(
          (id) => id.toString() !== stringId
        )
      : [...(model.value as (string | number)[]), stringId];
  } else {
    newSelected = isItemSelected(item) ? [] : [stringId];
  }

  model.value = newSelected;
}

function clearSelection() {
  model.value = [];
}

/*
Previously we refetched search results only when the user typed (3+ chars):

watch(debouncedSearch, () => {
  if (searchEnabled.value) {
    refetch();
  }
});

That behaviour is commented out so we can fetch when the dropdown is opened instead.
*/

// Keep search-on-type: when user types (debounced) and length > 2, refetch
watch(debouncedSearch, () => {
  if (searchEnabled.value) {
    refetch();
  }
});

// When the menu opens, fetch related cards so the user sees options immediately
// Use the explicit search API with a wildcard so backend q requirement is satisfied
watch(menuOpen, async (open) => {
  if (open) {
    if (
      !items?.value ||
      (Array.isArray(items.value) && items.value.length === 0)
    ) {
      // Backend requires q; temporarily set search to wildcard then refetch
      const prev = search.value;
      let replaced = false;
      if (!prev || prev.toString().trim().length === 0) {
        search.value = '%';
        replaced = true;
      }

      try {
        await refetch();
      } catch (e) {
        // ignore
      } finally {
        if (replaced) search.value = prev;
      }
    }
  }
});
</script>

<template>
  <template v-if="type === 'field'">
    <v-autocomplete
      v-model="selectedValue"
      v-model:search="search"
      v-model:menu="menuOpen"
      :items="items ?? []"
      no-filter
      item-value="id"
      :item-title="`data.${titleField?.slug}`"
      hide-details
      :placeholder="field.name"
      :prepend-inner-icon="field.icon"
      :multiple="isMultiple"
      autocomplete="off"
      chips
      :no-data-text="searchEnabled ? 'No results' : 'Type to search..'"
      rounded
    >
      <template #chip="{ item }">
        <base-card-chip :card="{ id: item.value }" hide-stage />
      </template>
    </v-autocomplete>
  </template>
  <template v-else>
    <v-menu v-model="menuOpen" :close-on-content-click="false">
      <template #activator="{ props }">
        <v-card
          v-bind="{
            ...attrs,
            ...props,
          }"
          color="transparent"
          class="d-flex align-center px-1"
          :class="{
            'flex-fill': fill,
          }"
          :rounded
          @click.prevent
        >
          <template v-if="model && model.length">
            <div class="d-flex align-center flex-wrap ga-1 me-1">
              <template v-for="cardId in model" :key="cardId">
                <base-card-chip
                  :card="{ id: +cardId }"
                  disable-link
                  hide-stage
                />
              </template>
            </div>
            <base-icon-btn
              icon="mdi-close"
              @click="clearSelection()"
              density="comfortable"
            />
          </template>
          <template v-else>
            <v-chip density="comfortable" class="text-caption">
              {{ field.name }}
            </v-chip>
          </template>
        </v-card>
      </template>
      <v-card v-if="titleField">
        <v-text-field
          v-model="search"
          placeholder="Search.."
          autofocus
          hide-details
          clearable
          autocomplete="off"
          variant="filled"
          rounded="0"
        />
        <v-list>
          <template v-if="!items || !items.length">
            <v-list-item>
              <v-list-item-title>Type to search..</v-list-item-title>
            </v-list-item>
          </template>
          <template v-for="item in items" :key="item.item">
            <v-list-item
              :active="isItemSelected(item)"
              @click="toggleItemSelection(item)"
            >
              <v-list-item-title>
                {{ getCardTitle(item.data, titleField) }}
              </v-list-item-title>
              <template #append>
                <v-icon
                  icon="mdi-check"
                  size="12"
                  v-if="isItemSelected(item)"
                />
              </template>
            </v-list-item>
          </template>
        </v-list>
      </v-card>
    </v-menu>
  </template>
</template>
