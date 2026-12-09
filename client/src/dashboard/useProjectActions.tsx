import { useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowUpRight, Pencil, Trash2 } from 'lucide-react';
import { useProjects } from './projectsStore';
import type { ProjectItem } from './projectsStore';
import { useDash } from './dashStore';
import { ConfirmDialog, PromptDialog } from './ui';
import type { MenuItem } from './ui';
import { $t } from '../i18n/index';

export function useProjectActions(onOpen: (id: number) => void) {
  const rename = useProjects((s) => s.rename);
  const trash = useProjects((s) => s.trash);
  const notify = useDash((s) => s.notify);
  const [renaming, setRenaming] = useState<ProjectItem | null>(null);
  const [deleting, setDeleting] = useState<ProjectItem | null>(null);

  const menu = (p: ProjectItem): MenuItem[] => [
    { label: $t('Buka editor'), icon: ArrowUpRight, onClick: () => onOpen(p.id) },
    { label: $t('Ubah nama'), icon: Pencil, onClick: () => setRenaming(p) },
    { label: $t('Pindahkan ke sampah'), icon: Trash2, danger: true, onClick: () => setDeleting(p) },
  ];

  const dialogs: ReactNode = (
    <>
      {renaming && (
        <PromptDialog
          title={$t('Ubah nama proyek')}
          label={$t('Nama proyek')}
          initial={renaming.project_name}
          onSubmit={(v) => rename(renaming.id, v)}
          onClose={() => setRenaming(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={$t('Pindahkan ke sampah?')}
          message={$t('“{0}” akan dipindahkan ke Sampah dan dihapus permanen setelah 30 hari. Anda masih bisa memulihkannya.', deleting.project_name)}
          confirmLabel={$t('Pindahkan')}
          danger
          onConfirm={async () => {
            try {
              await trash(deleting.id);
              notify($t('Proyek dipindahkan ke sampah'));
            } catch (e) {
              notify(e instanceof Error ? e.message : $t('Gagal menghapus'));
            }
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );

  return { menu, dialogs };
}

