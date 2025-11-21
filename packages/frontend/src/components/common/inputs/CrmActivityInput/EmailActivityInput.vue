<script setup lang="ts">
import { type EmailActivityContent, dayjs } from '@tillywork/shared';

import BaseEditorInput from '../../inputs/BaseEditor/BaseEditorInput.vue';
import BaseCardCommentBox from '@/components/common/cards/BaseCardCommentBox.vue';
import BaseDatePicker from '../BaseDatePicker.vue';
import BaseDropdownInput from '../BaseDropdownInput.vue';
import { useFilesService } from '@/services/useFilesService';
import { useDialogStore } from '@/stores/dialog';
import { DIALOGS } from '@/components/common/dialogs/types';
import { useQuotationsService } from '@/services/useQuotationsService';
import { useAuthStore } from '@/stores/auth';
import { useSnackbarStore } from '@/stores/snackbar';
import { useCardsService } from '@/services/useCardsService';
import type { Card } from '@tillywork/shared';

const dialog = useDialogStore();
const { uploadFiles } = useFilesService();
const { createDraft } = useQuotationsService();
const { getCard } = useCardsService();
const { workspace } = storeToRefs(useAuthStore());
const { showSnackbar } = useSnackbarStore();
const emit = defineEmits(['submit']);

const { to, card } = defineProps<{
  to: string;
  card?: Card;
}>();

const attachments = ref<any[]>([]);
const creatingQuotation = ref(false);
const navigating = ref(false);

const createEmailDto = ref<EmailActivityContent>({
  to,
  body: '',
  sentAt: dayjs().tz().toISOString(),
  attachments: [],
});

function handleSubmit() {
  if (createEmailDto.value.to !== '' && createEmailDto.value.body !== '') {
    createEmailDto.value.attachments = attachments.value;
    emit('submit', createEmailDto.value);
    resetDto();
  }
}

function resetDto() {
  attachments.value = [];
  createEmailDto.value = {
    to,
    body: '',
    sentAt: dayjs().tz().toISOString(),
    attachments: [],
  };
}

function openSelectQuotation() {
  dialog.openDialog({
    dialog: DIALOGS.SELECT_QUOTATION,
    options: {
      onConfirm: async (q: any) => {
        try {
          if (!q?.pdfFileId) return;
          const url = `${import.meta.env.TW_VITE_API_URL}/files/${q.pdfFileId}`;
          const res = await fetch(url, { method: 'GET' });
          const blob = await res.blob();

          // Upload the fetched PDF to the files API so it becomes a TWFile
          try {
            const file = new File([blob], `${q.publicId}.pdf`, {
              type: blob.type || 'application/pdf',
            });
            const uploaded = await uploadFiles([file]);
            if (uploaded && uploaded.length) {
              // attach uploaded file(s) returned from the files API
              attachments.value = uploaded;
              // Also insert a file tag into the editor HTML so it displays like normal paperclip uploads
              try {
                const f = uploaded[0];
                const createdAtAttr = f.createdAt
                  ? f.createdAt
                  : new Date().toISOString();
                const fileTag = `<file id="${f.id}" name="${f.name}" url="${f.url}" size="${f.size}" createdat="${createdAtAttr}"></file>`;
                createEmailDto.value.body = `${fileTag}${
                  createEmailDto.value.body || ''
                }`;
              } catch (e) {
                // ignore
              }
            } else {
              // fallback to url object if upload failed
              attachments.value = [
                {
                  url,
                  name: `${q.publicId}.pdf`,
                  pdfFileId: q.pdfFileId,
                  blob,
                },
              ];
            }
          } catch (e) {
            attachments.value = [
              {
                url,
                name: `${q.publicId}.pdf`,
                pdfFileId: q.pdfFileId,
                blob,
              },
            ];
          }
        } catch (err) {
          console.error('Error fetching quotation PDF', err);
        }
      },
    },
  });
}

async function createNewQuotation() {
  if (!workspace.value) return;

  creatingQuotation.value = true;
  try {
    // Extract contact details from card data
    const cardData = card?.data || {};
    const firstName = cardData.first_name || '';
    const lastName = cardData.last_name || '';
    const fullName = `${firstName} ${lastName}`.trim() || to;
    const email = cardData.email || to;
    const address = cardData.address || '';

    // Initialize company details
    let companyName = '';
    let companyAddress = '';

    // Fetch company details if company ID exists
    if (
      cardData.company &&
      Array.isArray(cardData.company) &&
      cardData.company.length > 0
    ) {
      try {
        const companyId = cardData.company[0];
        const companyCard = await getCard(companyId);
        const companyData = companyCard.data || {};

        // Extract company name and address
        companyName = companyData.name || companyData.company_name || '';
        companyAddress = companyData.address || '';

        console.log('Company details:', { companyName, companyAddress });
      } catch (orgError) {
        console.error('Error fetching company details:', orgError);
        // Continue without company details
      }
    }

    // Create new quotation with pre-filled customer details
    const quotation = await createDraft({
      workspaceId: workspace.value.id,
      data: {
        customerName: fullName,
        customerAddress: address,
        companyName: companyName,
        companyAddress: companyAddress,
        title: `Quotation for ${fullName}`,
        validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
          .toISOString()
          .split('T')[0], // 30 days from now
      },
    });

    // Show loading state
    navigating.value = true;

    // Navigate to quotation editor with the new quotation ID and customer email
    const targetUrl = `/crm/quotation-editor?id=${
      quotation.id
    }&customerEmail=${encodeURIComponent(email)}`;
    console.log('Navigating to:', targetUrl);

    // Add a small delay to show the loading message
    setTimeout(() => {
      window.location.href = targetUrl;
    }, 800);
  } catch (error) {
    console.error('Quotation creation error:', error);
    showSnackbar({
      message: 'Failed to create quotation. Please try again.',
      color: 'error',
    });
  } finally {
    creatingQuotation.value = false;
    // Don't reset navigating here as we're about to navigate away
  }
}
</script>

<template>
  <v-card>
    <!-- Loading Overlay -->
    <v-overlay
      v-model="navigating"
      class="align-center justify-center"
      persistent
      :opacity="0.3"
    >
      <v-card class="pa-6 text-center" color="surface" elevation="8">
        <v-progress-circular
          indeterminate
          color="primary"
          size="64"
          class="mb-4"
        />
        <div class="text-h6 mb-2">Creating Quotation...</div>
        <div class="text-body-2 text-medium-emphasis">
          Please wait while we redirect you to the quotation editor
        </div>
      </v-card>
    </v-overlay>
    <div class="d-flex align-center mb-1">
      <span class="text-body-2 me-2 font-weight-bold">To:</span>
      <base-dropdown-input
        :model-value="[createEmailDto.to]"
        @update:model-value="(v) => (createEmailDto.to = v[0])"
        label="To"
        width="250"
        color="accent"
        border="thin"
        mandatory
        :items="[{ item: to }]"
      />
    </div>
    <div class="d-flex align-center">
      <span class="text-body-2 me-2 font-weight-bold">Subject:</span>
      <base-editor-input
        v-model:text="createEmailDto.subject"
        single-line
        placeholder="Start typing.."
        editable
        disable-commands
        class="flex-1-1"
      />
    </div>
    <v-divider thickness="3" class="my-2" />
    <base-card-comment-box
      v-model:html="createEmailDto.body"
      border="none"
      class="pt-0 px-0"
      placeholder="Email Body"
      @submit="handleSubmit"
    >
      <template #appendActions>
        <v-btn
          size="small"
          variant="text"
          prepend-icon="mdi-file-document-plus"
          @click.stop="createNewQuotation"
          :loading="creatingQuotation || navigating"
          :disabled="creatingQuotation || navigating"
          class="mr-2"
          >Create New Quotation</v-btn
        >
        <v-btn
          size="small"
          variant="text"
          prepend-icon="mdi-file-document"
          @click.stop="openSelectQuotation"
          >Attach quotation</v-btn
        >
      </template>
      <template #append>
        <div v-if="attachments.length" class="mt-3">
          <base-file-viewer v-model="attachments" :allow-remove="true" />
        </div>
      </template>
    </base-card-comment-box>
  </v-card>
</template>
