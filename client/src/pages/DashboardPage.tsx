import { useEffect } from 'react';
import { useDash } from '../dashboard/dashStore';
import { useProjects } from '../dashboard/projectsStore';
import DashboardLayout from '../dashboard/DashboardLayout';
import HomeView from '../dashboard/HomeView';
import ProjectsView from '../dashboard/ProjectsView';
import TemplatesView from '../dashboard/TemplatesView';
import AssetsView from '../dashboard/AssetsView';
import TrashView from '../dashboard/TrashView';
import SettingsView from '../dashboard/SettingsView';
import '../dashboard/dashboard.css';

export default function DashboardPage({ onOpen, onHome }: { onOpen: (id: number) => void; onHome: () => void }) {
  const view = useDash((s) => s.view);
  const load = useProjects((s) => s.load);

  useEffect(() => { load(); }, [load, view]);

  return (
    <DashboardLayout onHome={onHome}>
      {view === 'home' && <HomeView onOpen={onOpen} />}
      {view === 'projects' && <ProjectsView onOpen={onOpen} />}
      {view === 'templates' && <TemplatesView onOpen={onOpen} />}
      {view === 'assets' && <AssetsView />}
      {view === 'trash' && <TrashView />}
      {view === 'settings' && <SettingsView />}
    </DashboardLayout>
  );
}