<script setup lang="ts">
import { useCardsService } from '@/services/useCardsService';
import { useFields } from '@/composables/useFields';
import { useCard } from '@/composables/useCard';
import type { Field } from '@tillywork/shared';

const props = defineProps<{
  id: number | string;
  field: Field;
}>();

const cardId = computed(() => +props.id);

const { useGetCardQuery } = useCardsService();
const { data: card } = useGetCardQuery({ cardId });

const { titleField } = useFields({
  cardTypeId: computed(() => Number(props.field.dataCardType?.id)),
  enabled: computed(() => !!props.field.dataCardType),
});

const { getCardTitle } = useCard();
const cardTitle = computed(() =>
  card.value ? getCardTitle(card as any, titleField) : '...'
);
</script>

<template>
  <span class="text-primary">{{ cardTitle }}</span>
</template>
