import { DOCS, FAQ, TROUBLE } from '../pages/public/content';
import type { DocBlock, DocSection } from '../pages/public/content';
import { $t } from '../i18n/index';

export type HelpHit =
  | { kind: 'doc'; id: string; title: string; snippet: string }
  | { kind: 'faq'; id: string; title: string; snippet: string; answer: string };

export const GUIDES: DocSection[] = DOCS.filter((s) => s.id !== 'pintasan');
export const SHORTCUTS: DocSection | undefined = DOCS.find((s) => s.id === 'pintasan');
export const QA: { q: string; a: string }[] = [...FAQ, ...TROUBLE];

export const ADMIN_TIPS: { q: string; a: string }[] = [
  { q: $t('Mengelola template dan komponen'), a: $t('Template dan komponen baru berstatus draf. Terbitkan agar muncul di galeri pengguna. Item yang dihapus masuk Sampah dan bisa dipulihkan selama masa simpan.') },
  { q: $t('Mengaktifkan verifikasi dua langkah (2FA)'), a: $t('Buka Pengaturan > Keamanan. Admin yang diwajibkan 2FA akan diminta memindai kunci di aplikasi autentikator saat masuk. Simpan kode pemulihannya di tempat aman.') },
  { q: $t('Mencadangkan database'), a: $t('Buka Pengaturan > Cadangan. Anda bisa mencadangkan sekarang atau menyalakan jadwal otomatis. Pemulihan dilakukan lewat terminal server, bukan lewat panel.') },
  { q: $t('Menangguhkan akun pengguna'), a: $t('Buka menu Pengguna, pilih akun, lalu tangguhkan. Akun yang ditangguhkan langsung tidak bisa masuk sampai diaktifkan kembali.') },
  { q: $t('Membalas pesan bantuan'), a: $t('Pesan dari pengguna masuk ke menu Pesan Bantuan. Balasan dikirim ke email pengguna dan juga tampil di Pusat Bantuan mereka.') },
];

const flat = (b: DocBlock): string[] =>
  b.t === 'p' || b.t === 'tip' ? [b.text] : b.t === 'keys' ? b.rows.flat() : b.items;
const textOf = (s: DocSection) => [s.title, ...s.blocks.flatMap(flat)].join(' ');
const clip = (t: string, n = 110) => (t.length > n ? t.slice(0, n).trimEnd() + '…' : t);

export function searchHelp(query: string, extra: { q: string; a: string }[] = []): HelpHit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const all = (t: string) => { const l = t.toLowerCase(); return words.every((w) => l.includes(w)); };
  const hits: HelpHit[] = [];
  for (const s of [...GUIDES, ...(SHORTCUTS ? [SHORTCUTS] : [])]) {
    const t = textOf(s);
    if (all(t)) {
      const first = s.blocks.flatMap(flat)[0] ?? '';
      hits.push({ kind: 'doc', id: s.id, title: s.title, snippet: clip(first) });
    }
  }
  [...QA, ...extra].forEach((x, i) => {
    if (all(x.q + ' ' + x.a)) hits.push({ kind: 'faq', id: `qa-${i}`, title: x.q, snippet: clip(x.a), answer: x.a });
  });
  return hits;
}
