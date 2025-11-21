<script setup lang="ts">
import { useDialogStore } from '@/stores/dialog';
import { useAuthStore } from '@/stores/auth';
import { useSnackbarStore } from '@/stores/snackbar';

import { useCardsService } from '@/services/useCardsService';

import type { VForm } from 'vuetify/lib/components/index.mjs';
import { DIALOGS } from '../types';
import {
  type CardType,
  type CreateCardDto,
  type List,
} from '@tillywork/shared';

import { cloneDeep } from 'lodash';
import { leaderKey } from '@/utils/keys';

import { useCard } from '@/composables/useCard';
import { useFields } from '@/composables/useFields';

import BaseField from '../../fields/BaseField.vue';
import BaseCardChip from '@/components/common/cards/BaseCardChip.vue';
import BaseListSelector from '../../inputs/BaseListSelector.vue';
import ListStageSelector from '../../inputs/ListStageSelector.vue';

const dialog = useDialogStore();
const { workspace } = storeToRefs(useAuthStore());
const { showSnackbar } = useSnackbarStore();

const { normalizeFieldValue } = useCard();
const { meta, ctrl, enter } = useMagicKeys();

const createForm = ref<VForm>();
const isCreatingMore = ref(false);

const cardsService = useCardsService();

const currentDialogIndex = computed(() =>
  dialog.getDialogIndex(DIALOGS.CREATE_CARD)
);
const currentDialog = computed(() => dialog.dialogs[currentDialogIndex.value]);

const list = computed(() => currentDialog.value?.data?.list);

const cardType = computed<CardType>(() => {
  if (currentDialog.value?.data && currentDialog.value.data?.type) {
    return currentDialog.value.data.type;
  } else if (list.value) {
    return list.value?.defaultCardType;
  } else {
    return workspace.value?.defaultCardType;
  }
});

const { fields, titleField } = useFields({
  listId: computed(() => list.value?.id),
  cardTypeId: computed(() => cardType.value?.id),
});

// Debug logging for fields
watch(
  [fields, titleField, cardType],
  ([fieldsVal, titleFieldVal, cardTypeVal]) => {
    console.log('Fields debug:', {
      fields: fieldsVal,
      titleField: titleFieldVal,
      cardType: cardTypeVal,
      listId: list.value?.id,
      cardTypeId: cardType.value?.id,
    });
  },
  { immediate: true }
);

const createCardMutation = cardsService.useCreateCardMutation();
const createCardDto = ref<CreateCardDto>({
  data: {
    ...(currentDialog.value.data.data ?? {}),
  },
  listId: currentDialog.value?.data?.listId ?? list.value?.id,
  listStage: currentDialog.value?.data?.listStage ?? list.value?.listStages[0],
  type: cardType.value?.id,
  parent: currentDialog.value?.data?.parent,
  workspaceId: workspace.value!.id,
});

const selectedList = ref<List>(cloneDeep(list.value || {}));
watch(selectedList, (v) => {
  if (v) {
    createCardDto.value.listStage = v.listStages[0];
    createCardDto.value.listId = v.id;
    currentDialog.value.data.list = v;
  }
});

function closeDialog() {
  dialog.closeDialog(currentDialogIndex.value);
}

async function createCard() {
  console.log('Create button clicked', {
    titleField: titleField.value,
    createCardDto: createCardDto.value,
    cardType: cardType.value,
  });

  // If no title field exists, create a default title
  if (!titleField.value?.slug) {
    console.warn('No title field found, using default title');
    createCardDto.value.data.title = `New ${cardType.value?.name || 'Card'}`;
  }

  // Check if we have a title field and valid data, or if we can proceed without one
  const canProceed = titleField.value?.slug
    ? createCardDto.value.data[titleField.value.slug] &&
      createCardDto.value.data[titleField.value.slug].trim() !== ''
    : true; // Allow creation without title field

  if (canProceed && createCardDto.value.listId) {
    createCardDto.value.listStageId = createCardDto.value.listStage?.id;
    createCardMutation
      .mutateAsync(createCardDto.value)
      .then(() => {
        handlePostCreate();
      })
      .catch(() => {
        showSnackbar({
          message: 'Something went wrong, please try again.',
          color: 'error',
          timeout: 5000,
        });
      });
  }
}

/**
 * Reset title field and other data.
 * If create more is on, don't close the dialog.
 */
function handlePostCreate() {
  if (titleField.value?.slug) {
    createCardDto.value.data[titleField.value.slug] = '';
  }

  // Reset all field values
  fields.value?.forEach((field) => {
    createCardDto.value.data[field.slug] = undefined;
  });

  showSnackbar({
    message: `${cardType.value?.name} created`,
    color: 'success',
    timeout: 2000,
  });

  if (!isCreatingMore.value) {
    closeDialog();
  }
}

watch([meta, ctrl, enter], ([isMetaPressed, isCtrlPressed, isEnterPressed]) => {
  if (isEnterPressed && (isMetaPressed || isCtrlPressed)) {
    createCard();
  }
});
</script>

<template>
  <v-card
    color="dialog"
    elevation="12"
    border="thin"
    :loading="createCardMutation.isPending.value"
  >
    <div class="d-flex align-center ps-0 pa-4">
      <v-card-subtitle class="d-flex align-center">
        <base-list-selector v-model="selectedList" />
        <template v-if="createCardDto.parent">
          <v-icon icon="mdi-arrow-right-thin" class="mx-1" />
          <base-card-chip :card="createCardDto.parent" />
        </template>
        <v-icon icon="mdi-arrow-right-thin" class="mx-1" />
        Create {{ cardType.name }}
      </v-card-subtitle>
      <v-spacer />
      <base-icon-btn icon="mdi-close" color="default" @click="closeDialog()" />
    </div>
    <v-form ref="createForm" @submit.prevent="createCard()">
      <div class="pa-4 pt-0 d-flex flex-column ga-4">
        <template v-if="titleField && titleField.slug">
          <base-field
            :field="titleField"
            v-model="createCardDto.data[titleField.slug]"
            flex-fill
          />
        </template>
        <template v-else>
          <!-- Fallback title input when no title field is configured -->
          <v-text-field
            v-model="createCardDto.data.title"
            :label="`${cardType?.name || 'Card'} Title`"
            variant="outlined"
            density="comfortable"
            hide-details
            required
          />
        </template>
        <template v-for="field in fields" :key="field.id">
          <!-- Skip title field as it's rendered separately above -->
          <base-field
            v-if="!field.isTitle"
            :field
            v-model="createCardDto.data[field.slug]"
            flex-fill
            text-field
            type="field"
            @update:model-value="
              (v) =>
                (createCardDto.data[field.slug] = normalizeFieldValue({
                  v,
                  field,
                }))
            "
          />
        </template>
      </div>
      <v-card-actions
        class="d-flex justify-start align-center py-0 px-4 border-t-thin"
      >
        <list-stage-selector
          v-if="list?.listStages.length"
          v-model="createCardDto.listStage"
          :listStages="list?.listStages ?? []"
        />
        <v-spacer />
        <v-switch v-model="isCreatingMore" hide-details inset>
          <template #label>
            <span class="text-caption">Create more</span>
          </template>
        </v-switch>

        <v-btn
          density="comfortable"
          variant="flat"
          class="text-caption px-4 ms-4"
          type="submit"
          :loading="createCardMutation.isPending.value"
        >
          Create {{ cardType.name }}
          <template #append>
            <div class="d-flex align-center ga-1">
              <v-icon
                v-if="leaderKey === 'Cmd'"
                icon="mdi-apple-keyboard-command"
              />
              <span v-else class="text-xs">Ctrl</span>
              <v-icon icon="mdi-keyboard-return" />
            </div>
          </template>
        </v-btn>
      </v-card-actions>
    </v-form>
  </v-card>
</template>
