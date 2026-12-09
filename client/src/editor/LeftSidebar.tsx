import { useUi } from './uiStore';
import ElementsTab from './ElementsTab';
import AssetsTab from './AssetsTab';
import ComponentsTab from './ComponentsTab';
import TemplatesTab from './TemplatesTab';
import LayerTree from './LayerTree';
import PagesPanel from './PagesPanel';
import AiTab from './AiTab';
import { $t } from '../i18n/index';

const TABS = [
  { key: 'elements', label: $t('Elemen') },
  { key: 'components', label: $t('Komponen') },
  { key: 'assets', label: $t('Aset') },
  { key: 'templates', label: $t('Template') },
  { key: 'ai', label: $t('AI') },
] as const;

export default function LeftSidebar() {
  const tab = useUi((s) => s.leftTab);
  const setTab = useUi((s) => s.setLeftTab);

  return (
    <aside className="chrome flex w-80 shrink-0 flex-col border-r border-edge bg-panel text-ink">
      <div className="flex border-b border-edge">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex-1 border-b-2 px-2 py-3 text-xs font-medium ${
              tab === t.key ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {tab === 'elements' && <ElementsTab />}
        {tab === 'components' && <ComponentsTab />}
        {tab === 'assets' && <AssetsTab />}
        {tab === 'templates' && <TemplatesTab />}
        {tab === 'ai' && <AiTab />}
      </div>

      <PagesPanel />
      <LayerTree />
    </aside>
  );
}
