import { ChevronLeft, Play } from "lucide-react";
import { $t } from '../i18n/index';

interface Props {
  name: string;
  onNameChange: (v: string) => void;
  onNameCommit: () => void;
  status: string;
  statusError: boolean;
  onBack: () => void;
  onPreview: () => void;
  backLabel?: string;
  badge?: string;
}

export default function TopBar(p: Props) {
  return (
    <header className="chrome flex h-14 shrink-0 items-center gap-3 border-b border-edge bg-panel px-3 text-ink">
      <button
        onClick={p.onBack}
        className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-muted hover:bg-raised hover:text-ink"
      >
        <ChevronLeft size={16} /> {p.backLabel ?? $t('Project')}
      </button>
      <div className="h-5 w-px bg-edge" />
      <input
        value={p.name}
        onChange={(e) => p.onNameChange(e.target.value)}
        onBlur={p.onNameCommit}
        className="h-8 w-56 rounded-md border border-transparent bg-transparent px-2 text-sm font-semibold outline-none hover:border-edge focus:border-accent"
      />
      {p.badge && (
        <span className="rounded bg-accent/20 px-2 py-0.5 text-[11px] font-medium text-accent">
          {p.badge}
        </span>
      )}
      {p.status !== "Tersimpan" && (
        <span
          className={`text-xs ${p.statusError ? "text-red-400" : "text-muted"}`}
        >
          {$t(p.status)}
        </span>
      )}
      <div className="flex-1" />
      <button
        onClick={p.onPreview}
        className="flex h-9 items-center gap-2 rounded-md border border-edge px-3 text-sm hover:bg-raised"
      >
        <Play size={14} /> {$t('Pratinjau')}
      </button>       
    </header>
  );
}
