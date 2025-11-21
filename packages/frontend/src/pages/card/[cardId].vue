<script setup lang="ts">
import BaseCard from '@/components/common/cards/BaseCard/BaseCard.vue';

import { useCardsService } from '@/services/useCardsService';
import { useStateStore } from '@/stores/state';
import { WorkspaceTypes } from '@tillywork/shared';
import { useAuthStore } from '@/stores/auth';

const route = useRoute('/card/[cardId]');

const { navigateToLastList, setSelectedModule, setCurrentList } = useStateStore();

const cardsService = useCardsService();
const { useGetCardQuery, searchCards } = cardsService;
const useGetCardBySlugQuery = (cardsService as any).useGetCardBySlugQuery;
const { workspace } = storeToRefs(useAuthStore());

const rawParam = computed(() => String(route.params.cardId ?? ''));
const isNumeric = computed(() => /^\d+$/.test(rawParam.value));

// numeric id flow
const cardId = computed(() => (isNumeric.value ? +rawParam.value : undefined));
const {
  data: card,
  refetch,
  error,
} = useGetCardQuery({
  cardId: cardId as any,
  enabled: computed(() => isNumeric.value),
});

// slug flow (non-numeric) - prefer exact slug endpoint when cardTypeId can be inferred
const cardBySlug = ref<any | null>(null);

const cardTypeIdFromQuery = computed(() => {
  // If currentList is set, derive cardTypeId from it via state store later.
  // For now return undefined and fallback to searchCards.
  return undefined as number | undefined;
});

const {
  data: cardBySlugQueryData,
  refetch: refetchBySlug,
} = useGetCardBySlugQuery({ cardTypeId: computed(() => cardTypeIdFromQuery.value) as any, slug: computed(() => (isNumeric.value ? undefined : rawParam.value)) as any, workspaceId: computed(() => workspace.value?.id) as any, enabled: computed(() => !!workspace.value && !isNumeric.value && !!cardTypeIdFromQuery.value) });

watch(
  () => rawParam.value,
  async () => {
    if (isNumeric.value) {
      cardBySlug.value = null;
      if (refetch) refetch();
      return;
    }

    cardBySlug.value = null;

    // If slug endpoint is not enabled (missing cardTypeId), fallback to search
    if (!workspace.value || !cardTypeIdFromQuery.value) {
      try {
        const results = await searchCards({ keyword: rawParam.value, workspaceId: workspace.value!.id });
        cardBySlug.value = Array.isArray(results) && results.length ? results[0] : null;
      } catch (err) {
        console.warn('searchCards error', err);
        cardBySlug.value = null;
      }
      return;
    }

    // If slug exact lookup available, use it
    try {
      if (cardBySlugQueryData?.value) {
        cardBySlug.value = cardBySlugQueryData.value;
      } else {
        if (refetchBySlug) await refetchBySlug();
        cardBySlug.value = cardBySlugQueryData?.value ?? null;
      }
    } catch (err) {
      console.warn('getCardBySlug error', err);
      cardBySlug.value = null;
    }
  },
  { immediate: true }
);

const displayedCard = computed(() => (card?.value ? card.value : cardBySlug.value));

// Ensure card data is refetched when numeric route param changes
watch(
  () => route.params.cardId,
  () => {
    if (isNumeric.value && refetch) refetch();
  }
);

// When a card is loaded, set the app state so left panel (fields/list) matches
watch(
  () => displayedCard.value,
  (v) => {
    if (v) {
      setSelectedModule(WorkspaceTypes.CRM);
      const list = (v as any)?.cardLists?.[0]?.list;
      if (list) setCurrentList(list);
    }
  },
  { immediate: true }
);

watch(error, (v) => {
  if (v?.message?.includes('404')) {
    navigateToLastList();
  }
});
</script>

<template>
  <base-card v-if="displayedCard" :card="displayedCard" />
</template>
