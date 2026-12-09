import PublicLayout from './PublicLayout';
import DocsPage from './DocsPage';
import RoadmapPage from './RoadmapPage';
import SupportPage from './SupportPage';
import type { PublicRoute } from './usePublicRoute';
import type { AccountUser } from '../../components/landing/AccountMenu';

const TITLES: Record<PublicRoute, string> = {
  dokumentasi: 'Dokumentasi',
  roadmap: 'Roadmap',
  support: 'Support',
};

interface Props {
  route: PublicRoute;
  user?: AccountUser | null;
  onLogin: () => void;
  onRegister: () => void;
  onDashboard: () => void;
  onSettings?: () => void;
  onLogout?: () => void;
}

export default function PublicPages({ route, ...rest }: Props) {
  return (
    <PublicLayout title={TITLES[route]} {...rest}>
      {route === 'dokumentasi' && <DocsPage />}
      {route === 'roadmap' && <RoadmapPage />}
      {route === 'support' && <SupportPage />}
    </PublicLayout>
  );
}