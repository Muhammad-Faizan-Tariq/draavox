<script setup lang="ts">
import {
  useProductsService,
  type Product,
} from '@/services/useProductsService';
import { useDialogStore } from '@/stores/dialog';

const svc = useProductsService();
const dialog = useDialogStore();

const search = ref('');
const isLoading = ref(false);
const items = ref<Product[]>([]);

async function load() {
  isLoading.value = true;
  try {
    items.value = await svc.listProducts(search.value);
  } finally {
    isLoading.value = false;
  }
}

function pick(p: Product) {
  const idx = dialog.getDialogIndex('SelectProductDialog' as any);
  const d = dialog.dialogs[idx];
  dialog.closeDialog(idx);
  d?.data?.onConfirm?.(p);
}

function close() {
  const idx = dialog.getDialogIndex('SelectProductDialog' as any);
  dialog.closeDialog(idx);
}

onMounted(load);
watch(search, () => load());
</script>

<template>
  <v-card :max-width="800">
    <v-card-title class="d-flex align-center justify-space-between">
      <span>Select Product</span>
      <v-btn icon="mdi-close" variant="text" @click="close" />
    </v-card-title>
    <div class="pa-4">
      <v-text-field
        v-model="search"
        placeholder="Search products..."
        variant="outlined"
        hide-details
        prepend-inner-icon="mdi-magnify"
        class="mb-3"
      />
      <v-skeleton-loader v-if="isLoading" type="table" />
      <div v-else-if="items.length === 0" class="text-center py-8">
        <v-icon size="48" color="grey-lighten-1" class="mb-2"
          >mdi-package-variant</v-icon
        >
        <div class="text-h6 text-grey">No products found</div>
        <div class="text-body-2 text-grey-lighten-1">
          {{
            search
              ? 'Try adjusting your search terms'
              : 'Create some products in your CRM workspace first'
          }}
        </div>
      </div>
      <v-list v-else>
        <v-list-item
          v-for="p in items"
          :key="p.id"
          @click="pick(p)"
          rounded="md"
          class="mb-2"
          :class="{ 'bg-grey-lighten-5': false }"
        >
          <template #prepend>
            <v-avatar color="primary" variant="tonal" size="40">
              <v-icon>mdi-package-variant</v-icon>
            </v-avatar>
          </template>
          <v-list-item-title class="text-h6">{{ p.name }}</v-list-item-title>
          <v-list-item-subtitle v-if="p.tax && p.tax > 0" class="text-caption">
            Tax: {{ p.tax }}%
          </v-list-item-subtitle>
          <template #append>
            <div class="text-right">
              <div class="text-h6 text-primary font-weight-bold">
                ${{ p.unitPrice.toFixed(2) }}
              </div>
              <div class="text-caption text-grey">per unit</div>
            </div>
          </template>
        </v-list-item>
      </v-list>
    </div>
  </v-card>
</template>
