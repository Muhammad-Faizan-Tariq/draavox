import { useHttp } from '@/composables/useHttp';
import { useAuthStore } from '@/stores/auth';

export type Contact = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  address?: string;
  companyAddress?: string; // Company address
  position?: string;
  // Add other contact fields as needed
};

/**
 * Service for managing contacts from CRM cards
 * Fetches Contact and Person type cards and maps them to Contact objects
 */
export const useContactsService = () => {
  const { sendRequest } = useHttp();
  const { workspace } = storeToRefs(useAuthStore());

  /**
   * Fetch and list contacts from the workspace
   * @param query - Optional search query to filter contacts
   * @returns Promise<Contact[]> - Array of contact objects
   */
  async function listContacts(query?: string): Promise<Contact[]> {
    if (!workspace.value?.id) {
      return [];
    }

    try {
      // Fetch contact cards from backend API
      const cards = await sendRequest(`/cards/contacts/${workspace.value.id}`, {
        method: 'GET',
      });

      // Transform card data to Contact objects
      const contacts: Contact[] = cards.map((card: any) => {
        // Combine first_name and last_name for full name
        const firstName = card.data?.first_name || '';
        const lastName = card.data?.last_name || '';
        const fullName = `${firstName} ${lastName}`.trim() || 'Unnamed Contact';

        return {
          id: card.id.toString(),
          name: fullName,
          email: card.data?.email || '',
          phone: card.data?.phone || card.data?.phoneNumber || '',
          company: card.data?.companyName || '', // Company name from backend
          address: card.data?.address || '', // Contact's personal address
          companyAddress: card.data?.companyAddress || '', // Company address
          position: card.data?.job_title || card.data?.position || '',
        };
      });

      // Filter contacts by search query if provided
      if (query) {
        const q = query.toLowerCase();
        return contacts.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.email?.toLowerCase().includes(q) ||
            c.company?.toLowerCase().includes(q) ||
            c.position?.toLowerCase().includes(q) ||
            c.address?.toLowerCase().includes(q) ||
            c.companyAddress?.toLowerCase().includes(q)
        );
      }

      return contacts;
    } catch (error) {
      console.error('Failed to fetch contacts:', error);
      return [];
    }
  }

  return { listContacts };
};
