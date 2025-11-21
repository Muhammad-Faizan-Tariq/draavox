import { useHttp } from '@/composables/useHttp';

export type QuotationItem = {
  id?: number;
  name: string;
  qty: string | number;
  unitPrice: string | number;
  discount?: string | number;
  tax?: string | number;
  taxType?: 'fixed' | 'percentage';
  order?: number;
};

export type Quotation = {
  id: number;
  number: number;
  publicId: string;
  version: number;
  status: 'draft' | 'saved' | 'sent' | 'accepted' | 'rejected';
  title?: string;
  notes?: string;
  terms?: string;
  validUntil?: string;
  customerCardId?: number;
  customerName?: string;
  customerAddress?: string;
  companyName?: string;
  companyAddress?: string;
  companyLogoFileId?: string;
  subtotal: string;
  taxTotal: string;
  discountTotal: string;
  grandTotal: string;
  pdfFileId?: string;
  items: QuotationItem[];
  createdAt?: string;
  updatedAt?: string;
};

export const useQuotationsService = () => {
  const { sendRequest } = useHttp();

  function list({
    workspaceId,
    q,
    limit,
    offset,
  }: {
    workspaceId: number;
    q?: string;
    limit?: number;
    offset?: number;
  }): Promise<Quotation[]> {
    return sendRequest('/quotations', {
      params: { workspaceId, q, limit, offset },
    });
  }

  function get(id: number): Promise<Quotation> {
    return sendRequest(`/quotations/${id}`);
  }

  function createDraft({
    workspaceId,
    data,
  }: {
    workspaceId: number;
    data?: Partial<Quotation> & { items?: QuotationItem[] };
  }): Promise<Quotation> {
    // Ensure dates are sent in yyyy-MM-dd format
    const payload = {
      workspaceId,
      data: {
        ...data,
        validUntil: (data as any)?.validUntil
          ? (data as any).validUntil.slice(0, 10)
          : undefined,
      },
    };
    return sendRequest('/quotations', {
      method: 'POST',
      data: payload,
    });
  }

  function updateDraft(
    id: number,
    data: Partial<Quotation> & { items?: QuotationItem[] }
  ): Promise<Quotation> {
    return sendRequest(`/quotations/${id}`, {
      method: 'PATCH',
      data: { data },
    });
  }

  function preview(id: number): Promise<Quotation> {
    return sendRequest(`/quotations/${id}/preview`, { method: 'POST' });
  }

  function revise(id: number): Promise<Quotation> {
    return sendRequest(`/quotations/${id}/revise`, { method: 'POST' });
  }

  function deleteMany(ids: number[]): Promise<{ count: number }> {
    return sendRequest(`/quotations`, {
      method: 'DELETE',
      data: { ids },
    });
  }

  function sendEmail(id: number, customerEmail: string): Promise<Quotation> {
    return sendRequest(`/quotations/${id}/send-email`, {
      method: 'POST',
      data: { customerEmail },
    });
  }

  function previewProforma(id: number): Promise<any> {
    return sendRequest(`/quotations/${id}/preview-proforma`, {
      method: 'POST',
    });
  }

  function sendProforma(id: number, customerEmail: string): Promise<any> {
    return sendRequest(`/quotations/${id}/send-proforma`, {
      method: 'POST',
      data: { customerEmail },
    });
  }

  function listProformasForQuotation(id: number): Promise<any[]> {
    return sendRequest(`/quotations/${id}/proformas`);
  }

  function generateProforma(id: number): Promise<any> {
    return sendRequest(`/quotations/${id}/generate-proforma`, {
      method: 'POST',
    });
  }

  return {
    list,
    get,
    createDraft,
    updateDraft,
    preview,
    revise,
    deleteMany,
    sendEmail,
    generateProforma,
    previewProforma,
    sendProforma,
    listProformasForQuotation,
  };
};
