<script setup lang="ts">
import { computed, watch } from 'vue';
import { useAuthStore } from '@/stores/auth';
import type { View } from '@tillywork/shared';

const props = withDefaults(
  defineProps<{
    view?: Partial<View>;
    list?: { slug?: string };
  }>(),
  {
    view: () => ({}),
    list: () => ({ slug: '' }),
  }
);

const normalizedSlug = computed(() =>
  props?.list?.slug?.toString().trim().toLowerCase()
);

const isDealList = computed(() => normalizedSlug.value === 'deal');

// Minimal: fetch list groups and log for dashboard
import { useListGroupsService } from '@/services/useListGroupsService';
import { ListGroupOptions } from '@tillywork/shared';
const { useGetListGroupsByOptionQuery } = useListGroupsService();
const { data: dashboardGroups } = useGetListGroupsByOptionQuery({
  listId: computed(() => (props.list as any)?.id ?? null),
  hideCompleted: computed(() => false),
  groupBy: computed(() => ({ type: ListGroupOptions.ALL } as any)),
  viewId: computed(() => (props.view as any)?.id ?? null),
  enabled: computed(() => !!(props.list as any)?.id),
});

watch(dashboardGroups, () => {}, { immediate: true });

// Also fetch raw cards for dashboard (same as other views) and log
import { useCardsService } from '@/services/useCardsService';
const cardsService = useCardsService();

watch(
  () => (props.list as any)?.id,
  async (id) => {
    if (!id) return;
    try {
      const res = await cardsService.getCards({
        listId: id,
        hideCompleted: false,
        page: 1,
        limit: 100,
      });

      function computeStats(cards: any[]) {
        const stats = {
          expectedSale: 0,
          close: { today: 0, tomorrow: 0, week: 0 },
          stages: {} as Record<string, number>,
          total: (cards && cards.length) || 0,
        };

        const now = new Date();
        const startOfToday = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate()
        ).getTime();
        const tomorrowStart = startOfToday + 24 * 60 * 60 * 1000;
        const weekEnd = startOfToday + 7 * 24 * 60 * 60 * 1000;

        (cards || []).forEach((card: any) => {
          const rawVal = card.data?.value ?? card.data?.Value ?? null;
          if (rawVal != null) {
            const num = parseFloat(String(rawVal).replace(/[^0-9.-]+/g, ''));
            if (!Number.isNaN(num)) stats.expectedSale += num;
          }

          const dateStr =
            card.data?.expected_close_date ??
            card.data?.['expected_close_date'] ??
            null;
          if (dateStr) {
            const d = new Date(dateStr).getTime();
            if (!Number.isNaN(d)) {
              if (d >= startOfToday && d < tomorrowStart) stats.close.today++;
              if (d >= tomorrowStart && d < tomorrowStart + 24 * 60 * 60 * 1000)
                stats.close.tomorrow++;
              if (d >= startOfToday && d < weekEnd) stats.close.week++;
            }
          }

          const stages = card.data?.stages ?? card.data?.Stages ?? null;
          const arr = Array.isArray(stages) ? stages : stages ? [stages] : [];
          // If no stages provided, count this card under 'Other'
          if (arr.length === 0) {
            stats.stages['Other'] = (stats.stages['Other'] || 0) + 1;
          } else {
            arr.forEach((s) => {
              // Treat empty, null or whitespace-only stages as 'Other'
              const raw = s == null ? '' : String(s);
              const key = raw.trim() === '' ? 'Other' : raw;
              stats.stages[key] = (stats.stages[key] || 0) + 1;
            });
          }
        });

        return stats;
      }

      const statsComputed = computeStats(res?.cards ?? []);
      stats.value = statsComputed;
    } catch (e) {}
  },
  { immediate: true }
);

const stats = ref({
  expectedSale: 0,
  close: { today: 0, tomorrow: 0, week: 0 },
  stages: {} as Record<string, number>,
  total: 0,
});

const { workspace } = storeToRefs(useAuthStore());

function formatCurrency(n: number) {
  const cur = workspace.value?.currency ?? 'AED';
  return n ? `${cur} ${Number(n).toLocaleString()}` : `${cur} 0`;
}

const SLICE_COLORS = [
  '#f6a623',
  '#6ad6c9',
  '#7c93f9',
  '#f77b8a',
  '#ffd66b',
  '#8bd3ff',
];

const stagesArray = computed(() => {
  const entries = Object.entries(stats.value.stages || {});
  const total = stats.value.total || 0;
  let cumulative = 0;
  return entries.map(([label, count], idx) => {
    const pct = total ? (count / total) * 100 : 0;
    const start = cumulative;
    cumulative += pct;
    const end = cumulative;
    return {
      label,
      count,
      pct,
      color: SLICE_COLORS[idx % SLICE_COLORS.length],
      start,
      end,
    };
  });
});

const pieStyle = computed(() => {
  const parts = stagesArray.value.map(
    (s) => `${s.color} ${s.start}% ${s.end}%`
  );
  const gradient = parts.length
    ? `conic-gradient(${parts.join(', ')})`
    : 'conic-gradient(#eee 0 100%)';
  return {
    background: gradient,
    width: '160px',
    height: '160px',
    borderRadius: '50%',
    boxShadow: 'var(--v-shadow-1)',
  } as Record<string, string>;
});
</script>
<template>
  <div class="dashboard-view">
    <template v-if="isDealList">
      <!-- Top KPIs -->
      <div class="kpi-grid">
        <v-card class="pa-4" elevation="1">
          <div class="d-flex align-center">
            <v-icon size="20" color="primary" class="me-2"
              >mdi-cash-multiple</v-icon
            >
            <div class="text-caption">Expected Sale</div>
          </div>
          <div class="text-h6 mt-2">
            {{ formatCurrency(stats.expectedSale) }}
          </div>
        </v-card>

        <v-card class="pa-4" elevation="1">
          <div class="d-flex align-center">
            <v-icon size="20" color="success" class="me-2"
              >mdi-calendar-today</v-icon
            >
            <div class="text-caption">Closing (Today)</div>
          </div>
          <div class="text-h6 mt-2">{{ stats.close.today }}</div>
        </v-card>

        <v-card class="pa-4" elevation="1">
          <div class="d-flex align-center">
            <v-icon size="20" color="info" class="me-2">mdi-calendar</v-icon>
            <div class="text-caption">Closing (Tomorrow)</div>
          </div>
          <div class="text-h6 mt-2">{{ stats.close.tomorrow }}</div>
        </v-card>

        <v-card class="pa-4" elevation="1">
          <div class="d-flex align-center">
            <v-icon size="20" color="warning" class="me-2"
              >mdi-calendar-week</v-icon
            >
            <div class="text-caption">Closing (This Week)</div>
          </div>
          <div class="text-h6 mt-2">{{ stats.close.week }}</div>
        </v-card>
      </div>

      <!-- Stages Pie -->
      <div class="mt-6">
        <v-card class="pa-4" elevation="1">
          <div class="text-caption mb-3 d-flex align-center">
            <v-icon size="20" color="primary" class="me-2"
              >mdi-chart-pie</v-icon
            >
            Stages
          </div>

          <div class="d-flex flex-column flex-sm-row align-center ga-4">
            <div :style="pieStyle" class="me-4 mx-auto mx-sm-0" />
            <div class="legend">
              <div
                v-for="s in stagesArray"
                :key="s.label"
                class="d-flex align-center mb-2"
              >
                <div
                  :style="{
                    width: '12px',
                    height: '12px',
                    background: s.color,
                    borderRadius: '2px',
                  }"
                  class="me-2"
                />
                <div class="text-body-2 me-2">{{ s.label }}</div>
                <div class="text-caption text-color-subtitle">
                  {{ s.count }} ({{ s.pct.toFixed(0) }}%)
                </div>
              </div>
            </div>
          </div>
        </v-card>
      </div>
    </template>

    <template v-else>
      <h2 class="text-h5"><slot>Dashboard coming soon</slot></h2>
    </template>
  </div>
</template>

<style scoped>
.dashboard-view {
  max-height: calc(100vh - 180px);
  overflow: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* Responsive KPI grid */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

/* Pie chart responsive */
.legend {
  flex: 1;
  min-width: 200px;
}
</style>
