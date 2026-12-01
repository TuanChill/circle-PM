import { ProjectIntegrationsSettings } from '@/components/common/projects/settings/project-integrations-settings';
import { notFound } from 'next/navigation';

export default function ProjectTelegramE2EPage() {
   if (process.env.NODE_ENV === 'production' || process.env.CIRCLE_E2E_HARNESS !== '1') {
      notFound();
   }

   return <ProjectIntegrationsSettings projectId="project-test" />;
}
