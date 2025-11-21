<script setup lang="ts">
import { useCrm } from '@/composables/useCrm';
import BaseList from '@/components/common/lists/BaseList.vue';
import { useStateStore } from '@/stores/state';
import type { List } from '@tillywork/shared';

definePage({
  meta: {
    requiresAuth: true,
  },
});

const route = useRoute('/crm/[slug]');
const slug = computed(() => route.params.slug as string);

const { getListBySlug, listsLoading } = useCrm();
const { setCurrentList, setTitle } = useStateStore();

const list = computed(() => getListBySlug(slug.value));

function initCurrentList(list: List) {
  setCurrentList(list);
  setTitle(list.name);
}

watch(
  list,
  (v) => {
    if (v) {
      initCurrentList(v);
    }
  },
  { immediate: true }
);
</script>

<template>
  <template v-if="list">
    <base-list :list />
  </template>

  <!-- 404 fallback -->
  <template v-else-if="listsLoading">
    <div class="d-flex align-center justify-center h-100">
      <v-progress-circular indeterminate color="primary" size="48" />
    </div>
  </template>

  <template v-else>
    <div class="d-flex flex-column align-center justify-center h-100 pa-8">
      <v-icon
        icon="mdi-alert-circle-outline"
        size="64"
        color="error"
        class="mb-4"
      />
      <h2 class="text-h4 mb-2">Page Not Found</h2>
      <p class="text-body-1 text-medium-emphasis">
        The requested page could not be found.
      </p>
    </div>
  </template>
</template>
