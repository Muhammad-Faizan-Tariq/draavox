import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useContactsService } from '../useContactsService';
import { useHttp } from '@/composables/useHttp';
import { useAuthStore } from '@/stores/auth';

// Mock the dependencies
vi.mock('@/composables/useHttp');
vi.mock('@/stores/auth');

// Mock storeToRefs
vi.mock('vue', async () => {
  const actual = await vi.importActual('vue');
  return {
    ...actual,
    storeToRefs: (store: any) => ({
      workspace: { value: store.workspace },
    }),
  };
});

describe('useContactsService', () => {
  const mockSendRequest = vi.fn();
  const mockWorkspace = { id: 1, name: 'Test Workspace' };

  beforeEach(() => {
    vi.clearAllMocks();

    // Mock useHttp
    (useHttp as any).mockReturnValue({
      sendRequest: mockSendRequest,
    });

    // Mock useAuthStore
    (useAuthStore as any).mockReturnValue({
      workspace: mockWorkspace,
    });
  });

  it('should return empty array when no workspace', async () => {
    // Mock no workspace
    (useAuthStore as any).mockReturnValue({
      workspace: null,
    });

    const { listContacts } = useContactsService();
    const result = await listContacts();

    expect(result).toEqual([]);
    expect(mockSendRequest).not.toHaveBeenCalled();
  });

  it('should fetch and transform contacts successfully', async () => {
    const mockCards = [
      {
        id: 1,
        data: {
          name: 'John Doe',
          email: 'john@example.com',
          phone: '+1234567890',
          company: 'Acme Corp',
        },
      },
      {
        id: 2,
        data: {
          name: 'Jane Smith',
          email: 'jane@example.com',
          phone: '+0987654321',
          company: 'Tech Inc',
        },
      },
    ];

    mockSendRequest.mockResolvedValue(mockCards);

    const { listContacts } = useContactsService();
    const result = await listContacts();

    expect(mockSendRequest).toHaveBeenCalledWith('/cards/contacts/1', {
      method: 'GET',
    });

    expect(result).toEqual([
      {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+1234567890',
        company: 'Acme Corp',
      },
      {
        id: '2',
        name: 'Jane Smith',
        email: 'jane@example.com',
        phone: '+0987654321',
        company: 'Tech Inc',
      },
    ]);
  });

  it('should filter contacts by query', async () => {
    const mockCards = [
      {
        id: 1,
        data: {
          name: 'John Doe',
          email: 'john@example.com',
          company: 'Acme Corp',
        },
      },
      {
        id: 2,
        data: {
          name: 'Jane Smith',
          email: 'jane@example.com',
          company: 'Tech Inc',
        },
      },
    ];

    mockSendRequest.mockResolvedValue(mockCards);

    const { listContacts } = useContactsService();
    const result = await listContacts('john');

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('John Doe');
  });

  it('should handle missing data gracefully', async () => {
    const mockCards = [
      {
        id: 1,
        data: null,
      },
      {
        id: 2,
        data: {
          name: 'Jane Smith',
          // Missing email, phone, company
        },
      },
    ];

    mockSendRequest.mockResolvedValue(mockCards);

    const { listContacts } = useContactsService();
    const result = await listContacts();

    expect(result).toEqual([
      {
        id: '1',
        name: 'Unnamed Contact',
        email: '',
        phone: '',
        company: '',
      },
      {
        id: '2',
        name: 'Jane Smith',
        email: '',
        phone: '',
        company: '',
      },
    ]);
  });

  it('should handle errors gracefully', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockSendRequest.mockRejectedValue(new Error('API Error'));

    const { listContacts } = useContactsService();
    const result = await listContacts();

    expect(result).toEqual([]);
    expect(consoleSpy).toHaveBeenCalledWith(
      'Failed to fetch contacts:',
      expect.any(Error)
    );

    consoleSpy.mockRestore();
  });
});
