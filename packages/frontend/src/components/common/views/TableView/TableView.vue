<script setup lang="ts">
import {
  FlexRender,
  getCoreRowModel,
  useVueTable,
  type Column,
} from '@tanstack/vue-table';
import TableViewGroup from './TableViewGroup.vue';
import type { TableColumnDef } from './types';
import {
  CardTypeLayout,
  type View,
  type List,
  type ListGroup,
} from '@tillywork/shared';
import { useFieldQueryStore } from '@/stores/field.query';
import { useFields } from '@/composables/useFields';

const props = defineProps<{
  list: List;
  view: View;
  groups: ListGroup[];
}>();

const expandedState = ref<Record<string, boolean>>();

const { sortFieldsByViewColumns } = useFields({});

const { titleField, fields } = storeToRefs(useFieldQueryStore());

const viewColumnIds = computed(() =>
  props.view.options.columns?.map((columnId) => columnId)
);

// Uniform column width (px) for table view columns
const UNIFORM_COLUMN_WIDTH = 180;

const columns = computed<TableColumnDef[]>(() => {
  const defaultColumns: TableColumnDef[] = [];

  const actionsColumn: TableColumnDef = {
    id: 'actions',
    enableResizing: false,
    enableSorting: false,
    size: 60,
    minSize: 60,
    maxSize: 60,
    cellType: 'actions',
  };
  defaultColumns.push(actionsColumn);

  if (titleField.value) {
    const titleColumn: TableColumnDef = {
      id: `data.${titleField.value?.slug}`,
      accessorKey: `data.${titleField.value?.slug}`,
      header: titleField.value?.name,
      size: UNIFORM_COLUMN_WIDTH,
      enableResizing: false,
      minSize: UNIFORM_COLUMN_WIDTH,
      maxSize: UNIFORM_COLUMN_WIDTH,
      cellType: 'title',
      field: titleField.value,
    };

    defaultColumns.push(titleColumn);
  } else {
    if (props.list.defaultCardType.layout === CardTypeLayout.PERSON) {
      const nameColumn: TableColumnDef = {
        id: `data.first_name`,
        accessorKey: `data.first_name`,
        accessorFn: (row) => `${row.data.first_name} ${row.data.last_name}`,
        header: 'Name',
        size: UNIFORM_COLUMN_WIDTH,
        enableResizing: false,
        minSize: UNIFORM_COLUMN_WIDTH,
        maxSize: UNIFORM_COLUMN_WIDTH,
        cellType: 'title',
      };

      defaultColumns.push(nameColumn);
    } else if (props.list.defaultCardType.layout === CardTypeLayout.DEFAULT) {
      // For custom CRM card types with DEFAULT layout, check if they have a 'name' field
      const nameField = fields.value?.find((field) => field.slug === 'name');
      if (nameField) {
        const nameColumn: TableColumnDef = {
          id: `data.name`,
          accessorKey: `data.name`,
          header: 'Name',
          size: UNIFORM_COLUMN_WIDTH,
          enableResizing: false,
          minSize: UNIFORM_COLUMN_WIDTH,
          maxSize: UNIFORM_COLUMN_WIDTH,
          cellType: 'title',
          field: nameField,
        };

        defaultColumns.push(nameColumn);
      }
    }
  }

  const viewColumns: TableColumnDef[] = sortFieldsByViewColumns(
    fields.value.filter(
      (field) =>
        viewColumnIds.value?.includes(field.id.toString()) &&
        field.id !== titleField.value?.id // Exclude title field to prevent duplication
      // The title field is already handled as a special column above (lines 52-65)
      // so we don't want to include it again in the regular view columns
    ),
    viewColumnIds.value ?? []
  ).map((field) => ({
    id: `data.${field.slug}`,
    accessorKey: `data.${field.slug}`,
    header: field.name,
    size: UNIFORM_COLUMN_WIDTH,
    enableResizing: false,
    minSize: UNIFORM_COLUMN_WIDTH,
    maxSize: UNIFORM_COLUMN_WIDTH,
    cellType: field.type,
    field,
  }));

  return [...defaultColumns, ...viewColumns];
});

const table = useVueTable({
  get data() {
    return props.groups;
  },
  get columns() {
    return columns.value;
  },
  getCoreRowModel: getCoreRowModel(),
  getRowId: (row) => `${row.id}`,
  manualPagination: true,
  manualGrouping: true,
  manualSorting: true,
  columnResizeMode: 'onChange',
  enableSorting: false,
});

const columnSizes = computed(() => {
  const sizes = table.getAllColumns().map((column) => {
    return {
      id: column.id,
      size: column.getSize(),
    };
  });

  return sizes;
});

const noGroupBanners = computed(() => props.groups.length < 2);

watchEffect(() => {
  const { groups } = props;
  if (groups) {
    const state: Record<string, boolean> = {};
    groups.forEach((listGroup) => {
      state[listGroup.id] = listGroup.isExpanded ?? false;
    });
    expandedState.value = state;
    table.setExpanded(expandedState.value);
  }
});

function getColumnSortIcon(column: Column<ListGroup, unknown>) {
  switch (column.getIsSorted()) {
    case 'desc':
      return 'mdi-arrow-down';
    case 'asc':
    default:
      return 'mdi-arrow-up';
  }
}
</script>

<template>
  <div class="table-view mx-6 position-relative overflow-auto">
    <div
      class="table d-flex flex-column my-2"
      :style="`max-height: calc(100vh - 180px${
        $vuetify.display.mdAndDown ? ' - 56px' : ''
      })`"
    >
      <div class="table-header">
        <template
          v-for="headerGroup in table.getHeaderGroups()"
          :key="headerGroup.id"
        >
          <div
            class="table-header-group d-flex border-b-thin border-collapse bg-accent"
          >
            <template v-for="header in headerGroup.headers" :key="header.id">
              <v-hover #="{ isHovering: isHeaderHovering, props: headerProps }">
                <v-card
                  v-bind="headerProps"
                  class="table-header-cell py-1 px-4 text-caption user-select-none d-flex align-center text-truncate"
                  rounded="0"
                  color="accent"
                  height="33"
                  :width="header.getSize()"
                >
                  <!-- Header Content -->
                  <FlexRender
                    v-if="!header.isPlaceholder"
                    :render="header.column.columnDef.header"
                    :props="header.getContext()"
                  />
                  <!-- Sorting Indicator -->
                  <template
                    v-if="!header.isPlaceholder && header.column.getCanSort()"
                  >
                    <v-icon
                      v-show="isHeaderHovering || header.column.getIsSorted()"
                      class="ms-1"
                      :color="
                        header.column.getIsSorted() === false
                          ? 'grey'
                          : undefined
                      "
                    >
                      {{ getColumnSortIcon(header.column) }}
                    </v-icon>
                  </template>
                  <!-- Column Resizer -->
                  <template
                    v-if="isHeaderHovering && header.column.getCanResize()"
                  >
                    <div class="column-resizer">
                      <div
                        @mousedown="header.getResizeHandler()?.($event)"
                        @touchstart="header.getResizeHandler()?.($event)"
                        v-show="
                          isHeaderHovering || header.column.getIsResizing()
                        "
                        @click.stop
                      >
                        &nbsp;
                      </div>
                      &nbsp;
                    </div>
                  </template>
                </v-card>
              </v-hover>
            </template>
          </div>
        </template>
      </div>
      <v-card class="table-groups overflow-scroll" rounded="0">
        <template
          v-for="listGroup in table.getCoreRowModel().rows"
          :key="
            'table-group-' +
            listGroup.original.id +
            '-' +
            listGroup.subRows.length
          "
        >
          <table-view-group
            :list-group="listGroup"
            :list
            :view
            :table
            :column-sizes="columnSizes"
            :no-group-banners="noGroupBanners"
          />
        </template>
      </v-card>
    </div>
  </div>
</template>

<style lang="scss">
$table-border-color: var(--v-border-color);
$table-border-opacity: var(--v-border-opacity);

.table-view {
  .table {
    max-height: calc(100vh - 180px);
    min-width: 100%;
    width: fit-content;
    border: 0.25px solid rgba($table-border-color, $table-border-opacity);
    border-radius: 4px;
    overflow: hidden;

    .table-header {
      border-bottom: 0.25px solid
        rgba($table-border-color, $table-border-opacity);
    }

    .table-header-cell,
    .table-cell {
      border-inline-end: 0.25px solid
        rgba(var(--v-border-color), var(--v-border-opacity));
      flex: 0 0 auto; /* prevent stretching */
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .table-row {
      border-bottom: 0.25px solid
        rgba(var(--v-border-color), var(--v-border-opacity));
    }
  }

  .column-resizer {
    position: absolute;
    top: 0;
    right: 0;
    width: 5px;
    height: 100%;
    cursor: ew-resize;
    z-index: 1;

    > div {
      border-right: 3px solid #2196f3;
      height: 100%;
    }
  }
}

/* Hide vertical scrollbar for table groups while keeping horizontal scrollbar */
.table-groups,
.table-view .table-groups {
  overflow-y: hidden !important; /* hide vertical scrollbar */
  overflow-x: auto !important; /* keep horizontal scrollbar */
  -ms-overflow-style: none; /* IE and Edge */
  scrollbar-width: none; /* Firefox */
}
.table-groups::-webkit-scrollbar {
  width: 0px; /* hide vertical scrollbar */
  height: 8px; /* keep horizontal scrollbar visible */
}
.table-groups::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.25);
  border-radius: 4px;
}
</style>
