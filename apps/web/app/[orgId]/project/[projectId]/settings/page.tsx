import { ProjectIntegrationsSettings } from '@/components/common/projects/settings/project-integrations-settings';
import Header from '@/components/layout/headers/project/header';
import MainLayout from '@/components/layout/main-layout';

interface ProjectSettingsPageProps {
   params: Promise<{ projectId: string }>;
}

export default async function ProjectSettingsPage({ params }: ProjectSettingsPageProps) {
   const { projectId } = await params;

   return (
      <MainLayout header={<Header projectId={projectId} />}>
         <ProjectIntegrationsSettings projectId={projectId} />
      </MainLayout>
   );
}
