import { apiClient } from './api-client';

export type TelegramSubscriptionStatus = 'active' | 'needs_config' | 'disabled';

export interface TelegramSubscription {
   id: string;
   chatTitle: string | null;
   status: TelegramSubscriptionStatus;
   eventFilter: string[];
   lastErrorCode: string | null;
   createdAt: string;
   updatedAt: string;
}

export interface ProjectTelegramIntegration {
   canManage: boolean;
   botUsername: string | null;
   eventTypes: string[];
   defaultEventFilter: string[];
   subscriptions: TelegramSubscription[];
}

export interface TelegramLinkCode {
   code: string;
   expiresAt: string;
   botUsername: string | null;
   command: string;
}

export interface UpdateTelegramSubscriptionPayload {
   eventFilter?: string[];
   status?: 'active' | 'disabled';
}

const basePath = (projectId: string) =>
   `/circle/api/projects/${encodeURIComponent(projectId)}/integrations/telegram`;

export const projectTelegramIntegrationService = {
   get(projectId: string) {
      return apiClient<ProjectTelegramIntegration>(basePath(projectId));
   },

   createLinkCode(projectId: string) {
      return apiClient<TelegramLinkCode>(`${basePath(projectId)}/link-codes`, {
         method: 'POST',
      });
   },

   update(projectId: string, subscriptionId: string, payload: UpdateTelegramSubscriptionPayload) {
      return apiClient<TelegramSubscription>(
         `${basePath(projectId)}/${encodeURIComponent(subscriptionId)}`,
         { method: 'PATCH', body: JSON.stringify(payload) }
      );
   },

   remove(projectId: string, subscriptionId: string) {
      return apiClient<{ success: boolean }>(
         `${basePath(projectId)}/${encodeURIComponent(subscriptionId)}`,
         { method: 'DELETE' }
      );
   },
};

export const projectTelegramIntegrationKey = (projectId: string) =>
   ['project-telegram-integration', projectId] as const;
