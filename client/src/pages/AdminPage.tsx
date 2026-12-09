import { useState } from 'react';
import { getAdminToken, setAdminToken } from '../api';
import EditorPage from './EditorPage';
import AdminLogin from './admin/AdminLogin';
import AdminShell from '../admin/AdminShell';

// Area admin, dibuka lewat alamat /#admin. Sesi admin terpisah dari sesi pengguna biasa.
export default function AdminPage() {
  const [authed, setAuthed] = useState(() => !!getAdminToken());
  const [editId, setEditId] = useState<number | null>(null);

  if (!authed) return <AdminLogin onSuccess={() => setAuthed(true)} />;

  if (editId !== null) {
    return (
      <EditorPage
        key={editId}
        kind="template"
        projectId={editId}
        backLabel="Template"
        onBack={() => setEditId(null)}
      />
    );
  }

  return (
    <AdminShell
      onEdit={setEditId}
      onLogout={() => {
        setAdminToken(null);
        localStorage.removeItem('admin_user');
        setAuthed(false);
      }}
    />
  );
}
