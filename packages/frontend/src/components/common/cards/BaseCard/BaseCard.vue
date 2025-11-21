<script setup lang="ts">
import { type Card } from '@tillywork/shared';

import { useStateStore } from '@/stores/state';

import BaseCardEntity from './BaseCardEntity.vue';

const { card } = defineProps<{
  card: Card;
}>();

const { setCurrentCard } = useStateStore();

watch(
  () => card,
  (v) => setCurrentCard(v),
  { immediate: true }
);

onBeforeUnmount(() => {
  setCurrentCard(null);
});
</script>

<template>
  <base-card-entity :card />
</template>
