<script setup lang="ts">
import BaseViewChipGroupBy from './BaseViewChipGroupBy.vue';
import BaseViewChipSort from './BaseViewChipSort.vue';
import TableView from './TableView/TableView.vue';
import BoardView from './BoardView/BoardView.vue';
import ListView from './ListView/ListView.vue';
import GanttView from './GanttView/GanttView.vue';
import DashboardView from './DashboardView.vue';
import BaseViewChipFilter from './BaseViewChipFilter/BaseViewChipFilter.vue';
import BaseViewChipDisplay from './BaseViewChipDisplay.vue';

import { useFitlersService } from '@/services/useFiltersService';
import { useViewsService } from '@/services/useViewsService';
import { useListGroupsService } from '@/services/useListGroupsService';

import { useDialogStore } from '@/stores/dialog';
import { useSnackbarStore } from '@/stores/snackbar';
import { useAuthStore } from '@/stores/auth';

import { useQueryClient } from '@tanstack/vue-query';
import * as XLSX from 'xlsx';

import { cloneDeep } from 'lodash';
import { isEqual } from 'lodash';

import { DIALOGS } from '@/components/common/dialogs/types';
import {
  type QueryFilter,
  type Filter,
  FilterEntityTypes,
  type ViewFilter,
  type View,
  ViewTypes,
  type SortOption,
  type List,
  ListGroupOptions,
} from '@tillywork/shared';

const { view, list } = defineProps<{
  view: View;
  list: List;
}>();

const { workspace } = storeToRefs(useAuthStore());

const viewCopy = ref<View>(cloneDeep(view));

watch(
  () => view,
  (newView) => {
    if (!isEqual(newView, viewCopy.value)) {
      viewCopy.value = cloneDeep(newView);
    }
  },
  { deep: true }
);

const listId = computed(() => list.id);
const viewId = computed(() => view.id);

const hideCompleted = computed(() => view.options.hideCompleted ?? false);
const groupBy = computed({
  get() {
    if (view.type === ViewTypes.GANTT) {
      return {
        type: ListGroupOptions.ALL,
      };
    }
    return view.options.groupBy;
  },
  set(v) {
    viewCopy.value = {
      ...viewCopy.value,
      options: {
        ...viewCopy.value.options,
        groupBy: v,
      },
    };
  },
});

const sortBy = computed({
  get() {
    return viewCopy.value.options.sortBy;
  },
  set(v: SortOption | undefined) {
    viewCopy.value = {
      ...viewCopy.value,
      options: {
        ...viewCopy.value.options,
        sortBy: v,
      },
    };
  },
});

const { useUpdateViewMutation } = useViewsService();
const { useGetListGroupsByOptionQuery } = useListGroupsService();
const { useCreateFilterMutation, useUpdateFilterMutation } =
  useFitlersService();
const dialog = useDialogStore();
const { showSnackbar } = useSnackbarStore();
const queryClient = useQueryClient();

const { mutateAsync: updateView } = useUpdateViewMutation();

const { data: listGroups } = useGetListGroupsByOptionQuery({
  listId,
  viewId,
  hideCompleted,
  groupBy,
});

const { mutateAsync: createFilter } = useCreateFilterMutation();
const { mutateAsync: updateFilter } = useUpdateFilterMutation();

function handleGroupBySelection() {
  updateView(viewCopy.value);
}

function handleSortBySelection(option: SortOption | undefined) {
  updateView({
    ...viewCopy.value,
    options: {
      ...viewCopy.value.options,
      sortBy: option,
    },
  });
}

function openCreateCardDialog() {
  dialog.openDialog({
    dialog: DIALOGS.CREATE_CARD,
    data: {
      list,
      type: list.defaultCardType,
    },
  });
}

function openImportCardsDialog() {
  dialog.openDialog({
    dialog: DIALOGS.IMPORT_CARDS,
    data: {
      list,
      workspaceId: workspace.value?.id,
    },
  });
}

async function exportCardsToCSV() {
  try {
    // Collect all cards from the query cache
    const allCards = [];

    // Get all cached card queries for this list
    const cache = queryClient.getQueriesData({ queryKey: ['cards'] });

    for (const [key, data] of cache) {
      const queryKey = key as any[];
      // Check if this query belongs to current list
      if (queryKey[1]?.listId === listId.value) {
        const queryData = data as any;
        if (queryData?.pages) {
          // Infinite query with pages
          queryData.pages.forEach((page: any) => {
            if (page?.cards) {
              allCards.push(...page.cards);
            }
          });
        } else if (queryData?.cards) {
          // Regular query
          allCards.push(...queryData.cards);
        }
      }
    }

    if (allCards.length === 0) {
      showSnackbar({
        message: 'No cards to export.',
        color: 'warning',
      });
      return;
    }

    // Extract card data for CSV
    const cardsData = allCards.map((card) => card.data);

    // Convert to CSV using xlsx
    const worksheet = XLSX.utils.json_to_sheet(cardsData);
    const csv = XLSX.utils.sheet_to_csv(worksheet);

    // Download CSV
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${list.name}_cards_${
      new Date().toISOString().split('T')[0]
    }.csv`;
    link.click();
    window.URL.revokeObjectURL(url);

    showSnackbar({
      message: `Successfully exported ${allCards.length} card${
        allCards.length > 1 ? 's' : ''
      }!`,
      color: 'success',
    });
  } catch (error: any) {
    showSnackbar({
      message: error?.message || 'Error exporting cards. Please try again.',
      color: 'error',
    });
  }
}

function handleUpdateFilters(filters: QueryFilter | null) {
  viewCopy.value = {
    ...viewCopy.value,
    filters: cloneDeep(filters) as Filter,
  };
}

function handleSaveFilters() {
  if (!view.filters) {
    createFilter({
      entityId: viewCopy.value.id,
      entityType: FilterEntityTypes.VIEW,
      name: 'Custom Filters',
      where: viewCopy.value.filters?.where ?? {},
    })
      .then(() => {
        queryClient.invalidateQueries({
          queryKey: [
            'views',
            {
              listId: listId.value,
            },
          ],
        });
      })
      .catch(() => {
        showSnackbar({
          message: 'Something went wrong, please try again.',
          color: 'error',
        });
      });
  } else {
    updateFilter({
      id: view.filters.id,
      updateFilterDto: {
        where: viewCopy.value.filters?.where,
      },
    })
      .then(() => {
        queryClient.invalidateQueries({
          queryKey: [
            'views',
            {
              listId: listId.value,
            },
          ],
        });
      })
      .catch(() => {
        showSnackbar({
          message: 'Something went wrong, please try again.',
          color: 'error',
        });
      });
  }
}
</script>

<template>
  <div class="view-container" v-if="viewCopy">
    <div class="view-actions d-flex ga-2 py-4 px-6 overflow-auto">
      <v-btn
        class="text-none text-caption"
        variant="tonal"
        size="small"
        color="primary"
        @click="openCreateCardDialog"
      >
        <template #prepend>
          <v-icon icon="mdi-plus" />
        </template>
        Add {{ list.defaultCardType.name.toLocaleLowerCase() }}
      </v-btn>
      <div class="mx-1">
        <v-divider vertical />
      </div>
      <div class="d-flex align-center ga-2">
        <base-view-chip-group-by
          v-model="groupBy"
          :list
          @update:model-value="handleGroupBySelection"
        />
        <base-view-chip-filter
          :filters="(viewCopy.filters as ViewFilter)"
          :view-id="viewCopy.id"
          :list
          @update="handleUpdateFilters"
          @save="handleSaveFilters"
        />
        <base-view-chip-sort
          v-model="sortBy"
          :list
          @update:model-value="handleSortBySelection"
        />
        <base-view-chip-display v-model="viewCopy" :list />
        <v-spacer />
        <v-chip color="info" @click="openImportCardsDialog">
          <template #prepend>
            <v-icon icon="mdi-file-import" start />
          </template>
          <span class="text-caption">Import data</span>
        </v-chip>
        <v-chip color="success" @click="exportCardsToCSV">
          <template #prepend>
            <v-icon icon="mdi-file-export" start />
          </template>
          <span class="text-caption">Export data</span>
        </v-chip>
        <v-chip color="primary" :to="`/automations?listId=${listId}`">
          <template #prepend>
            <v-icon icon="mdi-robot-excited-outline" start />
          </template>
          <span class="text-caption">Automate</span>
        </v-chip>
      </div>
    </div>

    <div class="view">
      <template v-if="viewCopy.type === ViewTypes.TABLE">
        <table-view :list :view="viewCopy" :groups="listGroups ?? []">
        </table-view>
      </template>
      <template v-else-if="viewCopy.type === ViewTypes.BOARD">
        <board-view :view="viewCopy" :list :list-groups="listGroups ?? []" />
      </template>
      <template v-else-if="viewCopy.type === ViewTypes.LIST">
        <list-view :list :view="viewCopy" :groups="listGroups ?? []" no-headers>
        </list-view>
      </template>
      <template v-else-if="viewCopy.type === ViewTypes.GANTT">
        <gantt-view :view="viewCopy" :list="list" :groups="listGroups ?? []" />
      </template>
      <template v-else-if="viewCopy.type === ViewTypes.DASHBOARD">
        <dashboard-view
          :view="viewCopy"
          :list="list"
          :groups="listGroups ?? []"
        />
      </template>
      <template v-else>
        <span class="text-body-3 text-error">Error: Unknown view type</span>
      </template>
    </div>
  </div>
</template>
