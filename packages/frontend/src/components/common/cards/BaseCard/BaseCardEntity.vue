<script setup lang="ts">
import { cloneDeep } from 'lodash';

import { useStateStore } from '@/stores/state';
import { useAuthStore } from '@/stores/auth';
import { useSnackbarStore } from '@/stores/snackbar';
import { useFieldQueryStore } from '@/stores/field.query';
import { useQueryStore } from '@/stores/query';

import { useCardsService } from '@/services/useCardsService';
import { useCrm } from '@/composables/useCrm';

import { useCard } from '@/composables/useCard';

import { type Content } from '@tiptap/vue-3';
import {
  CardTypeLayout,
  WorkspaceTypes,
  type Card,
  type ListStage,
} from '@tillywork/shared';

import BaseField from '@/components/common/fields/BaseField.vue';
import ActivityInput from '@/components/common/inputs/CrmActivityInput/ActivityInput.vue';
import ActivityTimeline from '../BaseCardActivityTimeline/ActivityTimeline.vue';
import BaseCardToolbar from './BaseCardToolbar.vue';
import BaseEditorInput from '@/components/common/inputs/BaseEditor/BaseEditorInput.vue';
import BaseBacklinks from '@/components/common/relations/BaseBacklinks.vue';

const { card } = defineProps<{
  card: Card;
}>();

const { setTitle } = useStateStore();
const { showSnackbar } = useSnackbarStore();
const { listStages, list } = storeToRefs(useQueryStore());

const cardCopy = ref(cloneDeep(card));
const descriptionInput = ref();
const cardDescription = ref<Content>();

const { updateFieldValue, getCardTitle } = useCard();

const { useUpdateCardListMutation } = useCardsService();
const { mutateAsync: updateCardStage } = useUpdateCardListMutation();
const { createCard, deleteCard } = useCardsService();
const { getListBySlug } = useCrm();
const { workspace } = storeToRefs(useAuthStore());

const {
  fields,
  photoField,
  descriptionField,
  titleField,
  cardTypeFields,
  cardTypeFieldsLoading,
} = storeToRefs(useFieldQueryStore());

const entityName = computed(() => getCardTitle(card, titleField));

function setPageTitle() {
  const title = entityName.value;
  setTitle(title);
}

function handleUpdateCardStage(stage: ListStage) {
  try {
    const cardList = cardCopy.value?.cardLists?.[0];
    if (!cardList) throw new Error('Card has no cardLists');

    updateCardStage({
      cardId: cardCopy.value.id,
      cardListId: cardList.id,
      updateCardListDto: {
        listStageId: stage.id,
      },
    }).catch(() =>
      showSnackbar({
        message: `Something went wrong while updating ${cardCopy.value.type.name} stage.`,
        color: 'error',
      })
    );
  } catch (err) {
    // If cardLists is missing something else is wrong; show feedback but don't crash
    showSnackbar({
      message: 'Unable to update stage for this card.',
      color: 'error',
    });
    console.warn('handleUpdateCardStage: missing cardLists', err);
  }
}

function initDescription() {
  if (descriptionField.value) {
    cardDescription.value = cardCopy.value.data[descriptionField.value.slug];
  }
}

function openDescriptionFileDialog() {
  descriptionInput.value.openFileDialog();
}

async function moveToContacts() {
  try {
    console.log('Starting moveToContacts...', {
      cardCopy: cardCopy.value,
      workspace: workspace.value,
    });

    // Identify contact and company lists
    const contactList =
      getListBySlug('contact') || getListBySlug('crm_contacts');
    const companyList =
      getListBySlug('company') || getListBySlug('crm_companies');
    if (!contactList || !companyList)
      throw new Error('Contact or Company list not found');

    console.log('Lists found:', { contactList, companyList });

    // Prepare data for contact and company
    const contactData: Record<string, any> = {};
    const companyData: Record<string, any> = {};
    for (const [key, value] of Object.entries(cardCopy.value.data)) {
      if (key.startsWith('contact_'))
        contactData[key.replace('contact_', '')] = value;
      if (key.startsWith('company_'))
        companyData[key.replace('company_', '')] = value;
    }

    console.log('Prepared data:', { contactData, companyData });

    // Create company first (if any data)
    let companyCard = null;
    if (Object.keys(companyData).length > 0) {
      console.log('Creating company card...', {
        data: companyData,
        listId: companyList.id,
        type: companyList.defaultCardType.id,
        workspaceId: workspace.value?.id || cardCopy.value.workspace?.id,
      });
      companyCard = await createCard({
        data: companyData,
        listId: companyList.id,
        type: companyList.defaultCardType.id,
        workspaceId: workspace.value?.id || cardCopy.value.workspace?.id,
      });
      console.log('Company card created:', companyCard);
    }

    // Create contact, link to company if created
    if (companyCard && companyCard.id) {
      contactData.company = [companyCard.id];
    }
    console.log('Creating contact card...', {
      data: contactData,
      listId: contactList.id,
      type: contactList.defaultCardType.id,
      workspaceId: workspace.value?.id || cardCopy.value.workspace?.id,
    });
    const contactCard = await createCard({
      data: contactData,
      listId: contactList.id,
      type: contactList.defaultCardType.id,
      workspaceId: workspace.value?.id || cardCopy.value.workspace?.id,
    });
    console.log('Contact card created:', contactCard);

    // Delete the lead
    await deleteCard(cardCopy.value.id);
    showSnackbar({
      message: 'Lead moved to Contacts and Company created.',
      color: 'success',
    });
    // Optionally, redirect or refresh
  } catch (err) {
    showSnackbar({
      message:
        'Failed to move lead: ' + ((err as Error)?.message || String(err)),
      color: 'error',
    });
  }
}

watch(
  () => card,
  (v) => {
    if (v) {
      cardCopy.value = cloneDeep(v);
      setPageTitle();
      initDescription();
    }
  },
  { immediate: true }
);

watch(entityName, () => setPageTitle());

watch(
  () => cardCopy.value?.cardLists?.[0]?.listStage,
  (v) => {
    const originalListStage = card.cardLists?.[0]?.listStage;
    if (!v || !originalListStage) return;
    if (v.id !== originalListStage?.id) {
      handleUpdateCardStage(v);
    }
  }
);
</script>

<template>
  <template v-if="cardCopy">
    <base-card-toolbar
      v-if="list"
      v-model="cardCopy"
      :list
      :list-stages="listStages"
    />
    <v-card
      class="d-flex flex-sm-row flex-column"
      min-height="calc(100vh - 49px)"
    >
      <v-card
        width="350"
        min-width="350"
        color="surface"
        :key="cardCopy.id"
        class="border-e-thin"
        rounded="0"
      >
        <div class="pa-4 d-flex align-center">
          <base-avatar
            :photo="photoField ? cardCopy.data[photoField.slug] : undefined"
            :text="entityName"
            size="64"
            class="text-body-2 me-4"
          />
          <div>
            <p class="text-body-1">
              {{ entityName }}
            </p>
            <p class="text-caption">
              <template
                v-if="
                  cardCopy.type.layout === CardTypeLayout.PERSON &&
                  cardCopy.data.email
                "
              >
                {{ cardCopy.data.email }}
              </template>
              <template
                v-else-if="
                  cardCopy.type.layout === CardTypeLayout.COMPANY &&
                  cardCopy.data.website
                "
              >
                {{ cardCopy.data.website }}
              </template>
            </p>
          </div>
        </div>

        <!-- Move to Contacts button for leads only -->
        <div
          v-if="
            cardCopy.type.name && cardCopy.type.name.toLowerCase() === 'lead'
          "
          class="pa-4"
        >
          <v-btn
            color="primary"
            variant="outlined"
            block
            @click="moveToContacts"
          >
            <v-icon start>mdi-account-plus</v-icon>
            Move to Contacts
          </v-btn>
        </div>

        <div class="pa-4 pb-0 text-body-2 font-weight-medium">
          <div class="d-flex align-center">
            About this {{ cardCopy.type.name.toLowerCase() }}
            <v-spacer />
            <template v-if="listStages?.length">
              <list-stage-selector
                v-model="cardCopy.cardLists[0].listStage"
                :listStages
              />
            </template>
          </div>
          <v-divider class="mt-3" />
        </div>
        <v-card-text>
          <template v-if="fields">
            <template v-for="field in fields" :key="field.id">
              <div class="my-4">
                <p class="field-label text-caption font-weight-light mb-1">
                  {{ field.name }}
                </p>
                <base-field
                  :field="field"
                  v-model="cardCopy.data[field.slug]"
                  @update:model-value="
                    (v: any) => {
                      // Update local state immediately for smooth typing
                      cardCopy.data[field.slug] = v;
                      // Debounced API call
                      updateFieldValue({ card, field, v });
                    }
                  "
                  flex-fill
                  text-field
                  type="field"
                />
              </div>
            </template>
          </template>
        </v-card-text>

        <!-- Mirrored relations / backlinks -->
        <BaseBacklinks :card-id="cardCopy.id" />
      </v-card>
      <div class="base-card-content-wrapper pa-4 flex-fill align-start">
        <div class="base-card-content mx-auto">
          <div class="my-8">
            <template v-if="descriptionField">
              <base-editor-input
                :model-value="cardDescription"
                ref="descriptionInput"
                placeholder="Enter description.. (/ for commands)"
                min-height="100"
                enable-collaboration
                doc-type="card"
                :doc-id="cardCopy.id"
              />

              <base-icon-btn
                icon="mdi-paperclip"
                rounded="circle"
                @click="openDescriptionFileDialog"
              />
            </template>
            <template v-else-if="cardTypeFieldsLoading">
              <v-skeleton-loader
                type="article"
                width="100%"
                height="150"
              ></v-skeleton-loader>
            </template>
            <template v-else>
              <div class="text-body-2 text-medium-emphasis pa-4 border rounded">
                No description field configured for this card type.
              </div>
            </template>
          </div>
          <v-divider class="my-16" />
          <div>
            <template v-if="workspace?.type === WorkspaceTypes.CRM">
              <activity-input class="mb-4" :card />
            </template>
            <activity-timeline
              :card
              :hide-comment-input="workspace?.type === WorkspaceTypes.CRM"
            />
          </div>
        </div>
      </div>
    </v-card>
  </template>
</template>

<style lang="scss" scoped>
.base-card-content {
  width: 700px;
  max-width: 100%;
}
</style>
