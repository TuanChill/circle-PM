import { apiClient } from './client';

/** Personal workflow automations persisted by project-service (`/preferences`). */
export interface MemberPreferences {
   autoAssignOnCreate: boolean;
   autoAssignOnStart: boolean;
}

export function getMemberPreferences(): Promise<MemberPreferences> {
   return apiClient<MemberPreferences>('/circle/api/preferences');
}

export function updateMemberPreferences(
   patch: Partial<MemberPreferences>
): Promise<MemberPreferences> {
   return apiClient<MemberPreferences>('/circle/api/preferences', {
      method: 'PATCH',
      body: JSON.stringify(patch),
   });
}
