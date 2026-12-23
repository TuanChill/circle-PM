import { apiClient } from './api-client';

export interface ApiKey {
   id: string;
   name: string;
   keyPrefix: string;
   lastUsedAt: string | null;
   createdAt: string;
}

/** `key` is only returned when the key is created. */
export type CreatedApiKey = ApiKey & { key: string };

export const apiKeysService = {
   list: () => apiClient<ApiKey[]>('/circle/api/api-keys'),

   create: (name: string) =>
      apiClient<CreatedApiKey>('/circle/api/api-keys', {
         method: 'POST',
         body: JSON.stringify({ name }),
      }),

   revoke: (id: string) =>
      apiClient<{ success: boolean }>(`/circle/api/api-keys/${id}`, { method: 'DELETE' }),
};
