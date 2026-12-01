import type { ProjectTemplate } from '../services/project-templates.service';

export function findDefaultTeamProjectTemplate(
   templates: readonly ProjectTemplate[],
   teamId?: string
): ProjectTemplate | undefined {
   if (!teamId) return undefined;

   return templates.find(
      (template) => template.isDefault && template.scope === 'team' && template.teamId === teamId
   );
}
