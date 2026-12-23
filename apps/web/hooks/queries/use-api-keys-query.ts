import { apiKeysService } from '@/services/api-keys.service';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiKeyKeys } from './keys';

export function useApiKeys() {
   return useQuery({ queryKey: apiKeyKeys.all, queryFn: apiKeysService.list });
}

export function useCreateApiKey() {
   const queryClient = useQueryClient();

   return useMutation({
      mutationFn: apiKeysService.create,
      // The response holds the full key; do not keep it in the mutation cache.
      gcTime: 0,
      onSuccess: () => {
         void queryClient.invalidateQueries({ queryKey: apiKeyKeys.all });
      },
      onError: (error: Error) => {
         toast.error(error.message || 'Failed to create API key');
      },
   });
}

export function useRevokeApiKey() {
   const queryClient = useQueryClient();

   return useMutation({
      mutationFn: apiKeysService.revoke,
      onSuccess: () => {
         toast.success('API key revoked');
         return queryClient.invalidateQueries({ queryKey: apiKeyKeys.all });
      },
      onError: (error: Error) => {
         toast.error(error.message || 'Failed to revoke API key');
      },
   });
}
