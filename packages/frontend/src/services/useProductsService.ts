import { useHttp } from '@/composables/useHttp';
import { useAuthStore } from '@/stores/auth';

export type Product = {
  id: string;
  name: string;
  unitPrice: number;
  tax?: number;
};

export const useProductsService = () => {
  const { sendRequest } = useHttp();
  const { workspace } = storeToRefs(useAuthStore());

  async function listProducts(query?: string): Promise<Product[]> {
    if (!workspace.value?.id) {
      return [];
    }

    try {
      const cards = await sendRequest(`/cards/products/${workspace.value.id}`, {
        method: 'GET',
      });

      // Transform cards to products
      const products: Product[] = cards.map((card: any) => ({
        id: card.id.toString(),
        name: card.data?.name || 'Unnamed Product',
        unitPrice: parseFloat(card.data?.unitPrice) || 0,
        tax: parseFloat(card.data?.tax) || 0,
      }));

      // Filter by query if provided
      if (query) {
        const q = query.toLowerCase();
        return products.filter((p) => p.name.toLowerCase().includes(q));
      }

      return products;
    } catch (error) {
      console.error('Failed to fetch products:', error);
      return [];
    }
  }

  return { listProducts };
};
