<script setup lang="ts">
import { useStateStore } from '@/stores/state';
import {
  useQuotationsService,
  type Quotation,
  type QuotationItem,
} from '@/services/useQuotationsService';
import { useDialogStore } from '@/stores/dialog';
import { useSnackbarStore } from '@/stores/snackbar';
import { useAuthStore } from '@/stores/auth';
import BaseEditorInput from '@/components/common/inputs/BaseEditor/BaseEditorInput.vue';
import BaseFileInput from '@/components/common/inputs/BaseFileInput.vue';
import BaseContactSearchInput from '@/components/common/inputs/BaseContactSearchInput.vue';
import type { TWFile } from '@/services/useFilesService';
import { useFilesService } from '@/services/useFilesService';
import { DIALOGS } from '@/components/common/dialogs/types';
import type { Contact } from '@/services/useContactsService';

definePage({ meta: { requiresAuth: true } });

const route = useRoute('/crm/quotation-editor');
const id = computed(() => Number(route.query.id));
const customerEmailFromUrl = computed(
  () => route.query.customerEmail as string
);

const { setTitle } = useStateStore();
const { workspace } = storeToRefs(useAuthStore());
const svc = useQuotationsService();
const dialog = useDialogStore();
const { showSnackbar } = useSnackbarStore();
const apiUrl = import.meta.env.TW_VITE_API_URL as string;

// Use the project asset for SecureShip logo. The file exists at:
// `packages/frontend/src/assets/logos/secureship.png` — import it so Vite
// serves it correctly regardless of base path.
import secureshipAsset from '@/assets/logos/secureship.png';
const SECURESHIP_LOGO_URL = secureshipAsset as string;

const { uploadFiles } = useFilesService();
const logoUploader = ref<any>(null as any);

// Default terms and conditions text that can be inserted into the editor
const defaultTerms = `1. Acceptance of Terms\nBy accepting this quotation you agree to the following terms and conditions.\n\n2. Payment\nPayment is due as per the invoice terms. Late payments may incur fees.\n\n3. Delivery\nDeliverables will be provided according to the schedule agreed in the quotation.\n\n4. Liability\nOur liability is limited to the amount paid for the services in the prior 6 months.\n\n5. Changes\nAny changes to scope or pricing must be agreed in writing.`;

// Generic fallback message used when no terms are provided or saved
const genericTermsMessage = `No specific terms were provided for this quotation. By accepting this quotation you agree to the Company's standard Terms & Conditions.`;

const showFullTerms = ref(false);
// saved default terms (can be updated from modal Save)
const savedDefaultTerms = ref(defaultTerms);

const isTermsLong = computed(() => {
  const raw = (quotation.value?.terms || '').replace(/<[^>]*>/g, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  return lines.length > 5 || raw.length > 400;
});

const previewText = computed(() => {
  const raw = (quotation.value?.terms || '').replace(/<[^>]*>/g, '');
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return raw.slice(0, 400);
  if (lines.length <= 5) return lines.join('\n');
  return lines.slice(0, 5).join('\n');
});

function insertDefaultTerms() {
  if (!quotation.value) return;
  // Insert default text but allow editing afterwards
  // prefer a saved custom default, fall back to the original default, then a small generic message
  quotation.value.terms =
    savedDefaultTerms.value || defaultTerms || genericTermsMessage;
  showSnackbar({
    message: 'Default terms inserted. You can edit them.',
    color: 'success',
  });
}

/**
 * Fetches the SecureShip logo from a public URL, uploads it using the
 * existing files service, and sets it as the quotation logo.
 */
async function addSecureShipLogo() {
  if (!quotation.value) return;
  try {
    const resp = await fetch(SECURESHIP_LOGO_URL);
    if (!resp.ok) throw new Error('Failed to fetch logo');
    const blob = await resp.blob();
    const filename = (
      SECURESHIP_LOGO_URL.split('/').pop() || 'secureship.png'
    ).split('?')[0];
    const file = new File([blob], filename, { type: blob.type || 'image/png' });
    const uploads = await uploadFiles([file]);
    if (uploads.length > 0) {
      quotation.value.companyLogoFileId = uploads[0].id as any;
      showSnackbar({ message: 'SecureShip logo added.', color: 'success' });
      return;
    }
    showSnackbar({
      message: 'Failed to upload SecureShip logo.',
      color: 'error',
    });
  } catch (e) {
    showSnackbar({
      message: 'Could not fetch remote logo — please upload it manually.',
      color: 'warning',
    });
    try {
      if (
        logoUploader.value &&
        typeof logoUploader.value.triggerSelect === 'function'
      ) {
        logoUploader.value.triggerSelect();
      }
    } catch (_) {
      // ignore
    }
  }
}

function openFullTerms() {
  if (!quotation.value) return (showFullTerms.value = true);
  // If terms empty, insert default into modal so user can edit
  if (!quotation.value.terms || !quotation.value.terms.trim()) {
    // use saved default if available, otherwise the generic message
    quotation.value.terms =
      savedDefaultTerms.value || defaultTerms || genericTermsMessage;
  }
  showFullTerms.value = true;
}

function saveFullTerms() {
  // Prevent saving an empty value as the default
  const raw = quotation.value?.terms || '';
  const plain = raw.replace(/<[^>]*>/g, '').trim();
  if (!plain) {
    showSnackbar({
      message: 'Default not updated — terms are empty',
      color: 'error',
    });
    // keep modal open so user can edit
    return;
  }

  // update saved default so Insert button uses the latest saved modal content
  savedDefaultTerms.value = quotation.value?.terms || savedDefaultTerms.value;
  showSnackbar({ message: 'Terms updated', color: 'success' });
  showFullTerms.value = false;
}

/**
 * Ensure date is sent as yyyy-MM-dd to match backend expectation.
 * Accepts either an ISO datetime or a plain date string and returns YYYY-MM-DD.
 */
function formatDateForApi(v?: string | null) {
  if (!v) return v;
  // If already in yyyy-mm-dd form, return as-is
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  try {
    const d = new Date(v);
    if (isNaN(d.getTime())) return v;
    return d.toISOString().slice(0, 10);
  } catch (_) {
    return v;
  }
}

const quotation = ref<Quotation>({
  id: 0,
  publicId: '',
  title: '',
  notes: '',
  terms: '',
  validUntil: '',
  customerCardId: null as any,
  customerName: '',
  customerAddress: '' as any,
  companyName: '' as any,
  companyAddress: '' as any,
  companyLogoFileId: null as any,
  subtotal: '0.00',
  discountTotal: '0.00',
  taxTotal: '0.00',
  grandTotal: '0.00',
  items: [],
  createdAt: '',
  updatedAt: '',
  pdfFileId: null as any,
} as unknown as Quotation);
const loading = ref(true);
const saving = ref(false);
const statusLabel = computed(() => {
  // If a PDF exists but backend still reports 'draft', show 'saved' immediately
  if (quotation.value?.pdfFileId && quotation.value?.status === 'draft')
    return 'saved';
  // Use backend status if available
  if (quotation.value?.status) return quotation.value.status;
  return quotation.value?.pdfFileId ? 'saved' : 'draft';
});

function statusColor(label: string) {
  switch (label) {
    case 'draft':
      return 'grey';
    case 'saved':
      return 'primary';
    case 'sent':
      return 'success';
    case 'accepted':
      return 'green';
    case 'rejected':
      return 'error';
    default:
      return 'primary';
  }
}

const statusColorComputed = computed(() => statusColor(statusLabel.value));
const previewing = ref(false);
const customerEmail = ref('');
const sendingEmail = ref(false);
const latestProforma = ref<any>(null);
const hasProforma = computed(() =>
  Boolean(latestProforma.value && latestProforma.value.id)
);

// Manual customer entry only

function recalcTotals(items: QuotationItem[]) {
  const totals = items.reduce(
    (acc, i) => {
      const qty = Number(i.qty || 0);
      const price = Number(i.unitPrice || 0);
      const discount = Number(i.discount || 0);
      const taxValue = Number(i.tax || 0);
      const taxType = i.taxType || 'fixed';
      const subtotal = qty * price;

      // Calculate tax based on type
      let tax = 0;
      if (taxType === 'percentage') {
        tax = (subtotal - discount) * (taxValue / 100);
      } else {
        tax = taxValue;
      }

      const lineTotal = subtotal - discount + tax;
      acc.subtotal += subtotal;
      acc.discount += discount;
      acc.tax += tax;
      acc.total += lineTotal;
      return acc;
    },
    { subtotal: 0, discount: 0, tax: 0, total: 0 }
  );
  if (!quotation.value) return;
  quotation.value.subtotal = totals.subtotal.toFixed(2);
  quotation.value.discountTotal = totals.discount.toFixed(2);
  quotation.value.taxTotal = totals.tax.toFixed(2);
  quotation.value.grandTotal = totals.total.toFixed(2);
}

function calculateRowTotal(row: QuotationItem): number {
  const qty = Number(row.qty || 0);
  const price = Number(row.unitPrice || 0);
  const discount = Number(row.discount || 0);
  const taxValue = Number(row.tax || 0);
  const taxType = row.taxType || 'fixed';
  const subtotal = qty * price;

  // Calculate tax based on type
  let tax = 0;
  if (taxType === 'percentage') {
    tax = (subtotal - discount) * (taxValue / 100);
  } else {
    tax = taxValue;
  }

  return subtotal - discount + tax;
}

function addRow() {
  if (!quotation.value) return;
  quotation.value.items.push({
    name: 'Item',
    qty: 1,
    unitPrice: 0,
    discount: 0,
    tax: 0,
    taxType: 'fixed',
    order: quotation.value.items.length,
  });
  recalcTotals(quotation.value.items);
}

function removeRow(index: number) {
  if (!quotation.value) return;
  if (index < 0 || index >= quotation.value.items.length) return;
  quotation.value.items.splice(index, 1);
  // Recompute order fields (if used elsewhere) and totals
  quotation.value.items.forEach((it, i) => (it.order = i));
  recalcTotals(quotation.value.items);
}

function openProductPicker() {
  dialog.openDialog({
    // mapped in BaseDialog with custom key
    dialog: 'SelectProductDialog' as any,
    data: {
      onConfirm: (p: any) => {
        if (!quotation.value) return;
        quotation.value.items.push({
          name: p.name,
          qty: 1,
          unitPrice: p.unitPrice,
          discount: 0,
          tax: p.tax || 0,
          taxType: p.taxType || 'fixed',
          order: quotation.value.items.length,
        });
        recalcTotals(quotation.value.items);
      },
    },
  });
}

/**
 * Handle contact selection from the search input
 * Auto-fills quotation form with selected contact's information
 */
function handleContactSelected(contact: Contact) {
  if (!quotation.value) return;

  // Auto-fill customer information
  quotation.value.customerName = contact.name;

  // Auto-fill customer email if available
  if (contact.email) {
    customerEmail.value = contact.email;
  }

  // Auto-fill company information if available
  if (contact.company) {
    quotation.value.companyName = contact.company;
  }

  // Auto-fill customer's personal address if available
  if (contact.address) {
    quotation.value.customerAddress = contact.address;
  }

  // Auto-fill company address if available
  if (contact.companyAddress) {
    quotation.value.companyAddress = contact.companyAddress;
  }

  // Show success notification
  showSnackbar({
    message: `Contact "${contact.name}" selected successfully`,
    color: 'success',
  });
}

// Logo upload temporarily disabled per requirement

function load() {
  setTitle('Quotation');
  loading.value = true;

  // If an id is present in the URL, load that quotation. Otherwise create a draft
  // on the server so we get a proper number/publicId/title and a valid id.
  if (id.value) {
    svc
      .get(id.value)
      .then((res) => {
        // normalize date for date input (yyyy-MM-dd)
        if (res && res.validUntil)
          res.validUntil = formatDateForApi(res.validUntil as any) as any;
        quotation.value = res;
        if (
          workspace.value &&
          quotation.value &&
          !quotation.value.companyName
        ) {
          quotation.value.companyName = workspace.value.name as any;
        }
        // load latest proforma for this quotation
        refreshLatestProforma();
      })
      .finally(() => {
        if (customerEmailFromUrl.value)
          customerEmail.value = customerEmailFromUrl.value;
        loading.value = false;
      });
    return;
  }

  // No id -> create a draft so title/number/publicId are assigned server-side
  const workspaceId = workspace.value?.id as number | undefined;
  const createPromise = workspaceId
    ? svc.createDraft({ workspaceId, data: {} })
    : Promise.resolve(null);

  createPromise
    .then((res) => {
      if (res) {
        if (res.validUntil)
          res.validUntil = formatDateForApi(res.validUntil as any) as any;
        quotation.value = res;
        // initial proforma list for new draft
        refreshLatestProforma();
      }
    })
    .finally(() => {
      if (customerEmailFromUrl.value)
        customerEmail.value = customerEmailFromUrl.value;
      loading.value = false;
    });
}

function save() {
  if (!quotation.value) return Promise.resolve();
  saving.value = true;
  recalcTotals(quotation.value.items);

  return svc
    .updateDraft(quotation.value.id, {
      title: quotation.value.title,
      notes: quotation.value.notes,
      terms: quotation.value.terms,
      validUntil: quotation.value.validUntil,
      customerCardId: quotation.value.customerCardId,
      customerName: quotation.value.customerName,
      customerAddress: quotation.value.customerAddress as any,
      companyName: quotation.value.companyName as any,
      companyAddress: quotation.value.companyAddress as any,
      companyLogoFileId: quotation.value.companyLogoFileId as any,
      subtotal: quotation.value.subtotal,
      discountTotal: quotation.value.discountTotal,
      taxTotal: quotation.value.taxTotal,
      grandTotal: quotation.value.grandTotal,
      items: quotation.value.items,
    })
    .then((updated) => svc.preview(updated.id))
    .then((previewed) => {
      quotation.value = previewed;
      showSnackbar({
        message: 'Quotation saved and PDF updated',
        color: 'success',
      });
      return previewed;
    })
    .finally(() => {
      saving.value = false;
    });
}

function openPreviewDialog(fileId: string) {
  dialog.openDialog({
    dialog: 'PreviewPdfDialog' as any,
    data: { url: apiUrl + '/files/' + fileId },
  });
}

function previewSmart() {
  if (!quotation.value) return;
  // If a PDF already exists, show it. Otherwise save (which regenerates) then open.
  if (quotation.value.pdfFileId)
    return openPreviewDialog(quotation.value.pdfFileId);
  previewing.value = true;
  return save()
    .then(() => {
      if (quotation.value?.pdfFileId)
        return openPreviewDialog(quotation.value.pdfFileId);
    })
    .finally(() => {
      previewing.value = false;
    });
}

function sendEmail() {
  if (!quotation.value || !customerEmail.value) return Promise.resolve();

  sendingEmail.value = true;
  return svc
    .sendEmail(quotation.value.id, customerEmail.value)
    .then(() => {
      showSnackbar({
        message: `Quotation sent to ${customerEmail.value}`,
        color: 'success',
      });
      // Reload quotation to get updated status
      return svc.get(quotation.value.id).then((q) => (quotation.value = q));
    })
    .catch(() => {
      showSnackbar({
        message: 'Failed to send email. Please try again.',
        color: 'error',
      });
    })
    .finally(() => {
      sendingEmail.value = false;
    });
}

async function generateProforma(): Promise<void> {
  if (!quotation.value) return;
  try {
    const res = await svc.generateProforma(quotation.value.id);
    showSnackbar({
      message: `Proforma Invoice ${res.publicId} created`,
      color: 'success',
    });
    const q = await svc.get(quotation.value.id);
    quotation.value = q;
    latestProforma.value = res;
  } catch (e) {
    showSnackbar({
      message: 'Failed to generate Proforma Invoice',
      color: 'error',
    });
  }
}

async function refreshLatestProforma() {
  if (!quotation.value) return;
  const p = await svc.listProformasForQuotation(quotation.value.id);
  latestProforma.value = p && p.length ? p[0] : null;
}

async function getLatestProformaForQuotation(): Promise<any> {
  if (!quotation.value) return null as any;
  const arr = await svc.listProformasForQuotation(quotation.value.id);
  return arr && arr.length ? arr[0] : null;
}

async function previewLatestProforma(): Promise<void> {
  const p = await getLatestProformaForQuotation();
  if (!p) {
    showSnackbar({ message: 'No Proforma found', color: 'error' });
    return;
  }
  if (p.pdfFileId) {
    return openPreviewDialog(p.pdfFileId);
  }
  const res = await svc.previewProforma(p.id);
  if (res && res.pdfFileId) return openPreviewDialog(res.pdfFileId);
}

async function downloadLatestProforma(): Promise<void> {
  const p = await getLatestProformaForQuotation();
  if (!p) {
    showSnackbar({ message: 'No Proforma found', color: 'error' });
    return;
  }
  if (p.pdfFileId) {
    const a = document.createElement('a');
    a.href = apiUrl + '/files/' + p.pdfFileId;
    a.download = `proforma-${p.publicId}.pdf`;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }
  const res = await svc.previewProforma(p.id);
  if (res && res.pdfFileId) {
    const a = document.createElement('a');
    a.href = apiUrl + '/files/' + res.pdfFileId;
    a.download = `proforma-${res.publicId}.pdf`;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

async function sendLatestProforma(): Promise<void> {
  if (!customerEmail.value) {
    showSnackbar({ message: 'Customer email required', color: 'error' });
    return;
  }
  const p = await getLatestProformaForQuotation();
  if (!p) {
    showSnackbar({ message: 'No Proforma found', color: 'error' });
    return;
  }
  await svc.sendProforma(p.id, customerEmail.value);
  showSnackbar({ message: `Proforma ${p.publicId} emailed`, color: 'success' });
}

onMounted(() => {
  load();
});

// Expose functions to template
defineExpose({
  calculateRowTotal,
  generateProforma,
  previewLatestProforma,
  downloadLatestProforma,
  sendLatestProforma,
});
</script>

<template>
  <!-- Loading Overlay -->
  <v-overlay
    v-model="loading"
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
      <div class="text-h6 mb-2">Loading Quotation...</div>
      <div class="text-body-2 text-medium-emphasis">
        Please wait while we load the quotation details
      </div>
    </v-card>
  </v-overlay>

  <v-container fluid v-if="quotation" class="pa-6" style="overflow: visible">
    <!-- Header Section -->
    <div class="text-center mb-6">
      <div class="d-flex align-center justify-center mb-2">
        <h1 class="text-h4 font-weight-bold">Quotation</h1>
      </div>
    </div>

    <!-- Action Buttons -->
    <div class="d-flex flex-column align-center mb-6" style="gap: 12px">
      <div class="d-flex justify-center" style="gap: 12px">
        <v-btn
          variant="outlined"
          color="primary"
          @click="save"
          :loading="saving"
          prepend-icon="mdi-file-document-outline"
          size="large"
          class="px-8 mr-4"
          style="
            border: 1px solid rgb(var(--v-theme-primary));
            border-radius: 28px;
          "
        >
          Generate Quotation
        </v-btn>
        <v-btn
          variant="outlined"
          color="primary"
          :loading="previewing"
          prepend-icon="mdi-eye"
          @click="previewSmart"
          size="large"
          class="px-8 mr-4"
          style="
            border: 1px solid rgb(var(--v-theme-primary));
            border-radius: 28px;
          "
        >
          Preview PDF
        </v-btn>
        <!-- <v-btn
          variant="outlined"
          color="success"
          :loading="sendingEmail"
          :disabled="!customerEmail || !quotation?.pdfFileId"
          prepend-icon="mdi-email"
          @click="sendEmail"
          size="large"
          class="px-8 mr-4"
          style="border: 1px solid rgb(var(--v-theme-success)); border-radius: 28px;"
        >
          Send Email
        </v-btn> -->
      </div>

      <div class="d-flex justify-center" style="gap: 12px">
        <v-btn
          variant="outlined"
          color="primary"
          prepend-icon="mdi-file-document-outline"
          @click="generateProforma"
          :disabled="!quotation?.id"
          :class="{ 'soft-disabled': !quotation?.id }"
          size="large"
          class="px-8 mr-4"
          style="
            border: 1px solid rgb(var(--v-theme-primary));
            border-radius: 28px;
          "
        >
          Generate Invoice
        </v-btn>
        <v-btn
          variant="outlined"
          color="primary"
          prepend-icon="mdi-eye"
          @click="previewLatestProforma"
          :disabled="!hasProforma"
          size="large"
          class="px-8 mr-4"
        >
          Preview PI
        </v-btn>
        <!-- Download PI button removed per request -->
        <!-- <v-btn
          variant="outlined"
          color="success"
          prepend-icon="mdi-email"
          @click="sendLatestProforma"
          :disabled="!hasProforma || !customerEmail"
          size="large"
          class="px-8 mr-4"
        >
          Send Email
        </v-btn> -->
        <v-menu location="bottom end">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              icon="mdi-dots-vertical"
              variant="text"
              size="large"
            />
          </template>
          <v-list density="compact">
            <v-list-item
              v-if="quotation.pdfFileId"
              :href="apiUrl + '/files/' + quotation.pdfFileId"
              target="_blank"
              prepend-icon="mdi-open-in-new"
            >
              <v-list-item-title>Open in new tab</v-list-item-title>
            </v-list-item>
            <v-list-item
              v-if="quotation.pdfFileId"
              :href="apiUrl + '/files/' + quotation.pdfFileId"
              target="_blank"
              download
              prepend-icon="mdi-download"
            >
              <v-list-item-title>Download PDF</v-list-item-title>
            </v-list-item>
            <v-list-item
              v-if="!quotation.pdfFileId"
              @click="previewSmart"
              prepend-icon="mdi-file-pdf-box"
            >
              <v-list-item-title>Generate PDF first</v-list-item-title>
            </v-list-item>
          </v-list>
        </v-menu>
      </div>
    </div>

    <!-- Quotation Information Card -->
    <v-row style="overflow: visible">
      <v-col cols="12">
        <v-card variant="elevated" class="pa-6 mb-4">
          <div class="text-h6 mb-4 d-flex align-center">
            <v-icon class="mr-2" color="primary">mdi-file-document</v-icon>
            Quotation Information
          </div>

          <v-row>
            <v-col cols="12" md="6">
              <v-text-field
                v-model="quotation.title"
                label="Quotation Title"
                variant="outlined"
                density="comfortable"
                prepend-inner-icon="mdi-format-title"
                hide-details="auto"
                :rules="[(v) => !!v || 'Quotation title is required']"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field
                :model-value="quotation.publicId"
                label="Quotation Number"
                variant="outlined"
                density="comfortable"
                readonly
                prepend-inner-icon="mdi-hash"
                hide-details="auto"
              />
            </v-col>
            <v-col cols="12">
              <v-text-field
                v-model="quotation.validUntil"
                label="Valid Until"
                type="date"
                variant="outlined"
                density="comfortable"
                prepend-inner-icon="mdi-calendar"
                hide-details="auto"
                :rules="[(v) => !!v || 'Valid until date is required']"
              />
            </v-col>
          </v-row>
        </v-card>
      </v-col>
    </v-row>

    <!-- Customer Information Card -->
    <v-row style="overflow: visible">
      <v-col cols="12">
        <v-card
          variant="elevated"
          class="pa-6 mb-4"
          style="height: auto; overflow: visible"
        >
          <div class="text-h6 mb-4 d-flex align-center">
            <v-icon class="mr-2" color="primary">mdi-account</v-icon>
            Quotation For (Customer Details)
          </div>

          <div class="mb-4">
            <base-contact-search-input
              v-model="quotation.customerName"
              label="Customer Name"
              placeholder="Search or select contact..."
              :required="true"
              :rules="[(v: any) => !!v || 'Customer name is required']"
              @contact-selected="handleContactSelected"
            />
          </div>

          <v-textarea
            v-model="quotation.customerAddress"
            label="Customer Address"
            variant="outlined"
            rows="2"
            prepend-inner-icon="mdi-map-marker"
            hide-details="auto"
            :rules="[(v) => !!v || 'Customer address is required']"
          />

          <v-text-field
            v-model="customerEmail"
            label="Customer Email"
            variant="outlined"
            density="comfortable"
            prepend-inner-icon="mdi-email"
            hide-details="auto"
            type="email"
            class="mt-4"
            :rules="[
              (v) => !!v || 'Customer email is required',
              (v) =>
                /.+@.+\..+/.test(v) || 'Please enter a valid email address',
            ]"
          />
        </v-card>
      </v-col>
    </v-row>

    <!-- Company Information Card -->
    <v-row style="overflow: visible">
      <v-col cols="12">
        <v-card variant="elevated" class="pa-6 mb-4" style="height: auto">
          <div class="text-h6 mb-4 d-flex align-center">
            <v-icon class="mr-2" color="primary">mdi-domain</v-icon>
            Quotation From (Company Details)
          </div>

          <div class="mb-4">
            <v-text-field
              v-model="quotation.companyName"
              label="Your Company Name"
              variant="outlined"
              density="comfortable"
              prepend-inner-icon="mdi-domain"
              hide-details="auto"
              :rules="[(v) => !!v || 'Company name is required']"
            />
          </div>

          <v-textarea
            v-model="quotation.companyAddress"
            label="Company Address"
            variant="outlined"
            rows="2"
            prepend-inner-icon="mdi-map-marker"
            hide-details="auto"
            :rules="[(v) => !!v || 'Company address is required']"
          />
        </v-card>
      </v-col>
    </v-row>

    <!-- Items Section - Full Width -->
    <v-row style="overflow: visible">
      <v-col cols="12">
        <!-- Items Card -->
        <v-card variant="elevated" class="pa-6">
          <div class="d-flex align-center justify-space-between mb-4">
            <div class="text-h6 d-flex align-center">
              <v-icon class="mr-2" color="primary"
                >mdi-format-list-bulleted</v-icon
              >
              Items
            </div>
            <div class="d-flex">
              <v-btn
                size="small"
                color="primary"
                @click="addRow"
                prepend-icon="mdi-plus"
                class="mr-3"
              >
                Add Row
              </v-btn>
              <v-btn
                size="small"
                variant="outlined"
                @click="openProductPicker"
                prepend-icon="mdi-database-search"
              >
                Add Products
              </v-btn>
            </div>
          </div>

          <v-table density="comfortable" class="border rounded-md">
            <thead>
              <tr>
                <th class="text-left pa-3">Item</th>
                <th class="text-right pa-3" style="width: 100px">Quantity</th>
                <th class="text-right pa-3" style="width: 120px">Rate</th>
                <th class="text-right pa-3" style="width: 120px">Discount</th>
                <th class="text-right pa-3" style="width: 200px">Tax</th>
                <th class="text-right pa-3" style="width: 120px">Amount</th>
                <th class="text-right pa-3" style="width: 60px"></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(row, idx) in quotation.items"
                :key="idx"
                class="hover:bg-grey-lighten-5"
              >
                <td class="pa-2">
                  <v-text-field
                    v-model="row.name"
                    hide-details
                    variant="outlined"
                    density="compact"
                    placeholder="Item name"
                  />
                </td>
                <td class="pa-2">
                  <v-text-field
                    v-model.number="row.qty"
                    type="number"
                    hide-details
                    variant="outlined"
                    density="compact"
                    min="0"
                    step="1"
                    @update:model-value="
                      () => quotation && recalcTotals(quotation.items)
                    "
                  />
                </td>
                <td class="pa-2">
                  <v-text-field
                    v-model.number="row.unitPrice"
                    type="number"
                    hide-details
                    variant="outlined"
                    density="compact"
                    min="0"
                    step="0.01"
                    @update:model-value="
                      () => quotation && recalcTotals(quotation.items)
                    "
                  />
                </td>
                <td class="pa-2">
                  <v-text-field
                    v-model.number="row.discount"
                    type="number"
                    hide-details
                    variant="outlined"
                    density="compact"
                    min="0"
                    step="0.01"
                    @update:model-value="
                      () => quotation && recalcTotals(quotation.items)
                    "
                  />
                </td>
                <td class="pa-2">
                  <div class="d-flex align-center gap-2">
                    <v-text-field
                      v-model.number="row.tax"
                      type="number"
                      hide-details
                      variant="outlined"
                      density="compact"
                      min="0"
                      step="0.01"
                      :suffix="row.taxType === 'percentage' ? '%' : ''"
                      style="min-width: 100px; flex: 1"
                      @update:model-value="
                        () => quotation && recalcTotals(quotation.items)
                      "
                    />
                    <v-select
                      v-model="row.taxType"
                      :items="[
                        { title: 'Fixed', value: 'fixed' },
                        { title: '%', value: 'percentage' },
                      ]"
                      hide-details
                      variant="outlined"
                      density="compact"
                      style="min-width: 80px; max-width: 100px"
                      @update:model-value="
                        () => quotation && recalcTotals(quotation.items)
                      "
                    />
                  </div>
                </td>
                <td class="pa-2 text-right">
                  <span class="text-body-2 font-weight-medium">
                    AED {{ calculateRowTotal(row).toFixed(2) }}
                  </span>
                </td>
                <td class="pa-2 text-right">
                  <v-btn
                    icon
                    size="small"
                    color="error"
                    title="Remove item"
                    @click.prevent="removeRow(idx)"
                  >
                    <v-icon>mdi-delete</v-icon>
                  </v-btn>
                </td>
              </tr>
            </tbody>
          </v-table>
        </v-card>
      </v-col>
    </v-row>

    <!-- Right Sidebar -->
    <v-row style="overflow: visible">
      <v-col cols="12">
        <!-- Add Business Logo Card -->
        <v-card variant="elevated" class="pa-6 mb-4">
          <div class="text-h6 mb-4 d-flex align-center">
            <v-icon class="mr-2" color="primary">mdi-image</v-icon>
            Add Logo
          </div>

          <div class="text-center">
            <template v-if="quotation.companyLogoFileId">
              <v-img
                :src="apiUrl + '/files/' + quotation.companyLogoFileId"
                width="120"
                height="120"
                cover
                class="rounded mx-auto mb-3"
              />
            </template>
            <template v-else>
              <v-icon size="48" color="grey-lighten-1" class="mb-3"
                >mdi-image-plus</v-icon
              >
            </template>
            <div class="text-caption text-grey-darken-1 mb-3">
              Resolution up to 1080x1080px. PNG or JPEG file.
            </div>
            <base-file-input
              ref="logoUploader"
              label="Upload Logo"
              @update:model-value="(f: TWFile | null) => { if (quotation && f) quotation.companyLogoFileId = f.id as any; }"
            />
            <div class="mt-3">
              <v-btn
                size="small"
                variant="text"
                @click.prevent="addSecureShipLogo"
              >
                <v-icon left size="18">mdi-image-area</v-icon>
                Add SecureShip logo
              </v-btn>
            </div>
          </div>
        </v-card>

        <!-- Preview Card -->
        <!-- <v-card
          variant="elevated"
          class="pa-6"
          style="background: #1a1a1a; color: white"
        >
          <div class="text-h6 mb-4 d-flex align-center">
            <v-icon class="mr-2" color="primary">mdi-eye</v-icon>
            Live Preview
          </div>

          <div class="text-center mb-4">
            <div class="text-h6 text-primary mb-2">
              {{ quotation.companyName || 'Your Company' }}
            </div>
            <div
              class="text-body-2 text-grey-lighten-1 mb-4"
              style="white-space: pre-line"
            >
              {{ quotation.companyAddress }}
            </div>

            <v-divider class="mb-4" style="border-color: #333" />

            <div class="text-left">
              <div class="text-subtitle-2 mb-2 text-white">Bill To</div>
              <div class="text-body-1 font-weight-bold mb-1 text-white">
                {{ quotation.customerName || 'Customer Name' }}
              </div>
              <div
                class="text-body-2 text-grey-lighten-1 mb-3"
                style="white-space: pre-line"
              >
                {{ quotation.customerAddress || 'Customer Address' }}
              </div>

              <div class="d-flex justify-space-between mb-3">
                <div>
                  <div class="text-caption text-grey-lighten-1">Quote #</div>
                  <div class="text-subtitle-2 font-weight-bold text-white">
                    {{ quotation.publicId }}
                  </div>
                </div>
                <div class="text-right">
                  <div class="text-caption text-grey-lighten-1">Quote Date</div>
                  <div class="text-subtitle-2 font-weight-bold text-white">
                    {{
                      new Date(
                        quotation.createdAt || Date.now()
                      ).toLocaleDateString()
                    }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </v-card> -->
        <!-- Additional Information Card -->
        <v-card variant="elevated" class="pa-6 mb-4">
          <div class="text-h6 mb-4 d-flex align-center">
            <v-icon class="mr-2" color="primary">mdi-information</v-icon>
            Additional Information
          </div>

          <div
            class="mb-4"
            :style="{
              border:
                '1px solid rgba(var(--v-border-color), var(--v-border-opacity))',
              'border-radius': '28px',
              padding: '10px',
            }"
          >
            <div class="d-flex align-center mb-3">
              <v-icon class="mr-3" color="grey-darken-1">mdi-note-text</v-icon>
              <div class="text-subtitle-2">Notes</div>
            </div>
            <base-editor-input
              v-model:html="quotation.notes"
              :placeholder="'Write notes...'"
              editable
              :min-height="50"
            />
          </div>

          <div
            class="mb-4"
            :style="{
              border:
                '1px solid rgba(var(--v-border-color), var(--v-border-opacity))',
              'border-radius': '28px',
              padding: '10px',
              position: 'relative',
            }"
          >
            <div class="d-flex align-center mb-3">
              <v-icon class="mr-3" color="grey-darken-1"
                >mdi-file-document-edit</v-icon
              >
              <div class="text-subtitle-2">Terms and Conditions</div>
            </div>
            <div style="position: relative">
              <div
                class="terms-preview"
                :style="{
                  maxHeight: '120px',
                  overflow: 'hidden',
                  position: 'relative',
                  paddingBottom: '8px',
                }"
              >
                <div
                  style="white-space: pre-line; color: var(--v-text-primary)"
                >
                  {{ previewText }}
                </div>
                <div
                  v-if="isTermsLong"
                  style="
                    position: absolute;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    height: 36px;
                    pointer-events: none;
                    border-bottom-left-radius: 16px;
                    border-bottom-right-radius: 16px;
                  "
                ></div>
              </div>

              <!-- Buttons (below preview, right-aligned) -->
              <div class="d-flex justify-end" style="margin-top: 8px; gap: 8px">
                <v-btn
                  size="small"
                  variant="outlined"
                  @click.prevent="insertDefaultTerms"
                >
                  Insert default T&C
                </v-btn>
                <v-btn
                  v-if="isTermsLong"
                  size="small"
                  color="primary"
                  variant="flat"
                  class="px-4"
                  @click.prevent="openFullTerms"
                >
                  <v-icon left size="18">mdi-eye</v-icon>
                  View full
                </v-btn>
              </div>
            </div>

            <v-dialog v-model="showFullTerms" width="900">
              <v-card color="dialog" elevation="6">
                <v-card-title>Terms & Conditions</v-card-title>
                <v-card-text style="max-height: 70vh; overflow-y: auto">
                  <base-editor-input
                    v-model:html="quotation.terms"
                    editable
                    :min-height="300"
                  />
                </v-card-text>
                <v-card-actions class="px-6 pb-4">
                  <v-spacer />
                  <v-btn color="primary" @click="saveFullTerms"
                    >Save & Close</v-btn
                  >
                  <v-btn variant="text" @click="showFullTerms = false"
                    >Cancel</v-btn
                  >
                </v-card-actions>
              </v-card>
            </v-dialog>
          </div>
        </v-card>
      </v-col>
    </v-row>

    <!-- Summary Section - At the End -->
    <v-row style="overflow: visible">
      <v-col cols="12">
        <v-card variant="elevated" class="pa-6 mb-4">
          <div class="text-h6 mb-4 d-flex align-center">
            <v-icon class="mr-2" color="primary">mdi-calculator</v-icon>
            Summary
          </div>

          <div class="d-flex justify-space-between mb-2">
            <span class="text-body-2">Subtotal</span>
            <span class="text-body-2 font-weight-medium"
              >AED {{ quotation.subtotal }}</span
            >
          </div>
          <div class="d-flex justify-space-between mb-2">
            <span class="text-body-2">Discount</span>
            <span class="text-body-2 font-weight-medium text-red"
              >- AED {{ quotation.discountTotal }}</span
            >
          </div>
          <div class="d-flex justify-space-between mb-2">
            <span class="text-body-2">Tax</span>
            <span class="text-body-2 font-weight-medium text-green"
              >+ AED {{ quotation.taxTotal }}</span
            >
          </div>

          <v-divider class="my-3" />

          <div class="d-flex justify-space-between">
            <span class="text-h6 font-weight-bold">Total (AED)</span>
            <span class="text-h6 font-weight-bold text-primary"
              >AED {{ quotation.grandTotal }}</span
            >
          </div>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>

<style scoped>
.soft-disabled {
  opacity: 0.9; /* keep it almost normal but slightly dimmed */
  pointer-events: none; /* disable clicks */
  filter: saturate(0.98) brightness(0.98);
}
</style>
