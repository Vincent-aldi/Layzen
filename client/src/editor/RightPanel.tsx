import { useUi } from './uiStore';
import PropertiesPanel from './PropertiesPanel';
import CodePanel from './CodePanel';
import { $t } from '../i18n/index';

export default function RightPanel() {
  const tab = useUi((s) => s.rightTab);
  const setTab = useUi((s) => s.setRightTab);

  return (
    <aside
      className={`chrome flex shrink-0 flex-col border-l border-edge bg-panel text-ink ${
        tab === 'code' ? 'w-104' : 'w-80'
      }`}
    >
      <div className="flex border-b border-edge">
        {(
          [
            { key: 'properties', label: $t('Properti') },
            { key: 'code', label: $t('Kode') },
          ] as const
        ).map((t) => (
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
        {tab === 'properties' ? <PropertiesPanel /> : <CodePanel />}
      </div>
    </aside>
  );
}