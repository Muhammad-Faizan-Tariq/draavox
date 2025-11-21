<script setup lang="ts">
import { useCardsService } from '@/services/useCardsService';
import BaseCardChip from '@/components/common/cards/BaseCardChip.vue';

const props = defineProps<{ cardId: number }>();

const { useGetCardBacklinksQuery } = useCardsService();
const { data: groups, isLoading } = useGetCardBacklinksQuery({
  cardId: computed(() => props.cardId),
  enabled: true,
});

function pluralize(word: string, count: number) {
  if (count === 1) return word;
  if (word.endsWith('y')) return word.slice(0, -1) + 'ies';
  if (word.endsWith('s')) return word; // naïve safety
  return word + 's';
}
</script>

<template>
  <div v-if="!isLoading && groups && groups.length">
    <div class="pa-4 pb-0 text-body-2 font-weight-medium">
      <div class="d-flex align-center">Linked items</div>
      <v-divider class="mt-3" />
    </div>
    <v-card-text class="pt-2">
      <div class="d-flex flex-column ga-4">
        <div v-for="g in groups" :key="g.fieldId">
          <div class="text-caption font-weight-light mb-1">
            {{ pluralize(g.fromCardTypeName ?? g.fieldName, g.cards.length) }}
          </div>
          <div class="d-flex align-center flex-wrap ga-2">
            <BaseCardChip
              v-for="c in g.cards"
              :key="c.id"
              :card="{ id: c.id }"
            />
          </div>
        </div>
      </div>
    </v-card-text>
  </div>
</template>
