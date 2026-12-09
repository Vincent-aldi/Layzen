import { useUi } from '../editor/uiStore';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { useEditor } from '../editor/store';
import PreviewModal from '../editor/PreviewModal';
import EditorDnd from '../editor/EditorDnd';
import TopBar from '../editor/TopBar';
import LeftSidebar from '../editor/LeftSidebar';
import CanvasToolbar from '../editor/CanvasToolbar';
import type { SaveControl } from '../editor/CanvasToolbar';
import Canvas from '../editor/Canvas';
import RightPanel from '../editor/RightPanel';
import { usePrefs } from '../prefsStore';
import { usePlatform } from '../platformStore';
import { arrange } from '../editor/arrange';
import { doGroup, doUngroup, doToggleLock } from '../editor/groupActions';
import { doAlign, doDistribute, ALIGN_CODES } from '../editor/alignActions';
import { $t } from '../i18n/index';

interface Props {
  projectId: number;
  onBack: () => void;
  kind?: 'project' | 'template';
  backLabel?: string;
}

// Editor yang sama dipakai untuk project pengguna dan untuk template (oleh admin).
// Bedanya hanya alamat API, nama field, dan token yang dipakai.
const KIND = {
  project: {
    path: (id: number) => '/projects/' + id,
    name: 'project_name',
    tree: 'component_tree',
    admin: false,
    label: 'project',
    backLabel: 'Project',
    badge: undefined,
  },
  template: {
    path: (id: number) => '/admin/templates/' + id,
    name: 'name',
    tree: 'structure',
    admin: true,
    label: 'template',
    backLabel: 'Template',
    badge: 'Template',
  },
} as const;

export default function EditorPage({ projectId, onBack, kind = 'project', backLabel }: Props) {
  const cfg = KIND[kind];
  const loadDocument = useEditor((s) => s.loadDocument);
  const rev = useEditor((s) => s.rev); // naik setiap ada perubahan di halaman mana pun
  
  const [name, setName] = useState('');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => useUi.getState().setProjectName(name), [name]);
  const [savedRev, setSavedRev] = useState<number | null>(null);
  const [savedName, setSavedName] = useState('');
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [error, setError] = useState(false);
  const savingRef = useRef(false); // cegah dua permintaan simpan berjalan bersamaan
  const saveRef = useRef<() => void>(() => undefined);

  const dirty = loaded && rev !== savedRev;
  const nameDirty = loaded && !!name.trim() && name !== savedName;
  // Simpan otomatis jalan bila pengguna menyalakannya DAN admin tidak mematikannya untuk semua pengguna
  const platformAutoSave = usePlatform((s) => s.platform.autoSave);
  const autoSave = usePrefs((s) => s.prefs.autoSave) && platformAutoSave;

  // Panel Elemen perlu tahu token mana yang dipakai untuk memuat pustaka komponen
  useEffect(() => {
    useUi.getState().setAdminMode(cfg.admin);
  }, [cfg.admin]);

  useEffect(() => {
    if (cfg.admin) return;
    const p = usePrefs.getState().prefs;
    const ui = useUi.getState();
    ui.setDevice(p.defaultDevice);
    ui.setZoom(p.defaultZoom);
    ui.setSnap(p.snap);
  }, [cfg.admin, projectId]);

  // Muat project dari server
  useEffect(() => {
    api<Record<string, unknown>>(cfg.path(projectId), { admin: cfg.admin })
      .then((p) => {
        // Format lama (satu pohon) maupun dokumen banyak halaman diterima; yang rusak diganti halaman kosong
        loadDocument(p[cfg.tree]);
        setSavedRev(useEditor.getState().rev);
        setName(String(p[cfg.name] ?? ''));
        setSavedName(String(p[cfg.name] ?? ''));
        setLoaded(true);
      })
      .catch(() => setError(true));
  }, [projectId, loadDocument, cfg]);

  // Satu jalur simpan untuk simpan otomatis, tombol Simpan, Ctrl+S, dan saat keluar
  const persist = useCallback(
    async (): Promise<boolean> => {
      if (savingRef.current) return false;
      savingRef.current = true;
      setSaving(true);
      // Ambil dokumen dan nomor revisi pada saat yang sama; perubahan yang masuk selama menyimpan tetap terdeteksi
      const st = useEditor.getState();
      const savedAtRev = st.rev;
      try {
        await api(cfg.path(projectId), {
          method: 'PUT',
          body: { [cfg.tree]: st.getDocument() },
          admin: cfg.admin,
        });
        setSavedRev(savedAtRev);
        setSavedAt(new Date());
        setError(false);
        return true;
      } catch {
        setError(true);
        return false;
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    },
    [cfg, projectId]
  );

  // Simpan otomatis: 1 detik setelah perubahan terakhir
  useEffect(() => {
    if (!loaded || rev === savedRev) return;
    if (!cfg.admin && !autoSave) return;
    const timer = setTimeout(() => void persist(), 1000);
    return () => clearTimeout(timer);
  }, [rev, savedRev, loaded, persist, autoSave, cfg.admin]);

  // Pintasan keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveRef.current();
        return;
      }

      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const st = useEditor.getState();
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const hasTextSelection = !!window.getSelection()?.toString();

      if (mod && key === 'g') {
        // Ctrl+G = kelompokkan, Ctrl+Shift+G = pisahkan grup
        e.preventDefault();
        if (e.shiftKey) doUngroup();
        else doGroup();
      } else if (mod && e.shiftKey && key === 'l') {
        e.preventDefault();
        doToggleLock();
      } else if (mod && key === 'a') {
        // Ctrl+A: pilih semua elemen selevel (kecuali sedang mengetik di elemen teks)
        if ((e.target as HTMLElement).isContentEditable) return;
        e.preventDefault();
        st.selectAll();
      } else if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) st.redo();
        else st.undo();
      } else if (mod && key === 'y') {
        e.preventDefault();
        st.redo();
      } else if (mod && key === 'd') {
        e.preventDefault();
        if (st.selectedId) st.duplicateNode(st.selectedId);
      } else if (mod && key === 'c' && !hasTextSelection) {
        if (st.selectedId) {
          e.preventDefault();
          st.copySelected();
        }
      } else if (mod && key === 'x' && !hasTextSelection) {
        if (st.selectedId) {
          e.preventDefault();
          st.cutSelected();
        }
      } else if (mod && key === 'v') {
        if (st.clipboard) {
          e.preventDefault();
          st.pasteClipboard();
        }
      } else if (!mod && !e.altKey && e.key.startsWith('Arrow')) {
        // Tombol panah menggeser semua elemen berposisi bebas yang terpilih (Shift = 10 px)
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        if (st.nudgeSelected(dx, dy)) e.preventDefault();
      } else if (!mod && !e.altKey && (e.key === ']' || e.key === '[')) {
        // ] = bawa ke depan, [ = kirim ke belakang (sama seperti menu klik kanan)
        if (st.selectedId) {
          e.preventDefault();
          arrange(st.selectedId, e.key === ']' ? 'front' : 'back');
        }
      } else if (e.altKey && !mod && (e.code === 'KeyH' || e.code === 'KeyV') && e.shiftKey) {
        // Alt+Shift+H / Alt+Shift+V: bagi jarak merata
        e.preventDefault();
        doDistribute(e.code === 'KeyH' ? 'h' : 'v');
      } else if (e.altKey && !mod && !e.shiftKey && ALIGN_CODES[e.code]) {
        // Alt+A/H/D/W/V/S: ratakan elemen berposisi bebas
        e.preventDefault();
        doAlign(ALIGN_CODES[e.code]);
      } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        if (st.selectedId) {
          e.preventDefault();
          st.shiftNode(st.selectedId, e.key === 'ArrowUp' ? -1 : 1);
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (st.selectedId) {
          e.preventDefault();
          st.removeNode(st.selectedId);
        }
      } else if (e.key === 'Escape') {
        st.select(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const saveName = useCallback(async (): Promise<boolean> => {
    const value = name.trim();
    if (!value) return false; // nama kosong tidak dikirim
    try {
      await api(cfg.path(projectId), {
        method: 'PUT',
        body: { [cfg.name]: name },
        admin: cfg.admin,
      });
      setSavedName(name);
      return true;
    } catch {
      setError(true);
      return false;
    }
  }, [name, cfg, projectId]);

  // Tombol Simpan: simpan desain dan nama (jika berubah). Yang gagal bisa dicoba lagi dengan klik yang sama.
  const save = async () => {
    if (!loaded || savingRef.current) return;
    let ok = true;
    if (nameDirty) ok = await saveName();
    if (useEditor.getState().rev !== savedRev || error) ok = (await persist()) && ok;
    if (ok) setError(false);
  };
  // Pintasan Ctrl+S selalu memanggil versi terbaru dari save
  useEffect(() => {
    saveRef.current = () => void save();
  });

  // Simpan dulu sebelum keluar supaya perubahan terakhir tidak hilang
  const handleBack = async () => {
    if (dirty) {
      try {
        await api(cfg.path(projectId), {
          method: 'PUT',
          body: { [cfg.tree]: useEditor.getState().getDocument() },
          admin: cfg.admin,
        });
      } catch {
        if (!confirm($t('Gagal menyimpan perubahan terakhir. Tetap keluar?'))) return;
      }
    }
    onBack();
  };

  // Pratinjau: HTML/CSS hasil generator di iframe selebar perangkat (aturan @media dihitung sungguhan)
  const preview = () => setPreviewOpen(true);

  const saveControl: SaveControl = {
    state: saving ? 'saving' : error ? 'error' : dirty || nameDirty ? 'dirty' : 'saved',
    savedAt,
    onSave: () => void save(),
  };

  // Status hanya ditampilkan saat ada yang perlu diketahui
  const status = error ? $t('Gagal menyimpan') : saving ? 'Menyimpan...' : dirty ? $t('Belum tersimpan') : '';

  if (!loaded) {
    return (
      <div className="p-6 text-sm">
        <p>{error ? $t('Gagal memuat {0}', cfg.label) : $t('Memuat...')}</p>
        {error && <button onClick={onBack}>{$t('Kembali')}</button>}
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-app text-ink">
      <TopBar
        name={name}
        onNameChange={setName}
        onNameCommit={saveName}
        status={status}
        statusError={error}
        onBack={handleBack}
        onPreview={preview}
        backLabel={backLabel ?? cfg.backLabel}
        badge={cfg.badge}
      />
      <EditorDnd>
        <div className="flex min-h-0 flex-1">
          <LeftSidebar />
          <main className="flex min-w-0 flex-1 flex-col">
            <CanvasToolbar save={saveControl} />
            <Canvas />
          </main>
          <RightPanel />
        </div>
      </EditorDnd>
      {previewOpen && <PreviewModal onClose={() => setPreviewOpen(false)} />}
    </div>
  );
}