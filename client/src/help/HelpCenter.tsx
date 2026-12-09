import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { BookOpen, CheckCircle2, ChevronLeft, ChevronRight, CircleHelp, ExternalLink, Inbox, Keyboard, MessageSquare, Search, SearchX, Send, ShieldCheck, X } from 'lucide-react';
import { api } from '../api';
import { timeAgo } from '../dashboard/format';
import { ROUTES } from '../components/landing/siteConfig';
import type { DocBlock } from '../pages/public/content';
import { $t } from '../i18n/index';
import { ADMIN_TIPS, GUIDES, QA, SHORTCUTS, searchHelp } from './helpData';
import { useHelp } from './helpStore';

type Tab = 'guides' | 'faq' | 'keys' | 'contact' | 'admin';
type Variant = 'user' | 'admin';

interface Msg {
  id: number; topic: string; message: string; status: 'open' | 'resolved';
  reply: string | null; replied_by: string | null; replied_at: string | null; created_at: string;
}

const TOPICS = ['Pertanyaan umum', 'Masalah teknis', 'Saran fitur', 'Lainnya'];
const NO_TIPS: { q: string; a: string }[] = [];
const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
const FIELD = `w-full rounded-lg border border-edge bg-transparent px-3 text-sm text-ink outline-none placeholder:text-muted focus:border-accent ${FOCUS}`;

function Blocks({ blocks }: { blocks: DocBlock[] }) {
  return (
    <div className="grid gap-3 text-[13px] leading-relaxed text-ink/85">
      {blocks.map((b, i) => {
        switch (b.t) {
          case 'p': return <p key={i} className="m-0">{b.text}</p>;
          case 'ul': return <ul key={i} className="m-0 list-disc space-y-1.5 pl-5 marker:text-accent">{b.items.map((x) => <li key={x}>{x}</li>)}</ul>;
          case 'ol': return <ol key={i} className="m-0 list-decimal space-y-1.5 pl-5 marker:font-semibold marker:text-accent">{b.items.map((x) => <li key={x}>{x}</li>)}</ol>;
          case 'tip': return <p key={i} className="m-0 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2"><b className="mr-1.5 text-accent">{$t('Catatan')}</b>{b.text}</p>;
          case 'keys': return (
            <table key={i} className="w-full border-collapse overflow-hidden rounded-lg border border-edge text-left">
              <tbody>
                {b.rows.map(([k, d]) => (
                  <tr key={k} className="border-b border-edge last:border-0">
                    <td className="w-[44%] px-3 py-2 align-top"><kbd className="rounded border border-edge bg-raised px-1.5 py-0.5 font-mono text-[11px]">{k}</kbd></td>
                    <td className="px-3 py-2 text-muted">{d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          );
        }
      })}
    </div>
  );
}

function Accordion({ items, open, onToggle }: { items: { id: string; q: string; a: string }[]; open: string | null; onToggle: (id: string) => void }) {
  return (
    <div className="grid gap-2">
      {items.map((it) => {
        const isOpen = open === it.id;
        return (
          <div key={it.id} className="rounded-lg border border-edge bg-raised">
            <button type="button" aria-expanded={isOpen} onClick={() => onToggle(it.id)}
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-ink ${FOCUS}`}>
              {it.q}
              <ChevronRight size={15} className={`shrink-0 text-muted transition-transform ${isOpen ? 'rotate-90' : ''}`} />
            </button>
            {isOpen && <p className="m-0 border-t border-edge px-3 py-2.5 text-[13px] leading-relaxed text-muted">{it.a}</p>}
          </div>
        );
      })}
    </div>
  );
}

function Contact({ onSent }: { onSent: () => void }) {
  const [topic, setTopic] = useState(TOPICS[0]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [items, setItems] = useState<Msg[] | null>(null);
  const setUnread = useHelp((s) => s.setUnread);

  const load = () => api<{ items: Msg[]; unread: number }>('/support/mine')
    .then((r) => {
      setItems(r.items);
      if (r.unread) void api('/support/mine/read', { method: 'POST' }).then(() => setUnread(0)).catch(() => undefined);
    })
    .catch(() => setItems([]));
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 10) { setError($t('Pesan minimal 10 karakter.')); return; }
    setBusy(true); setError('');
    try {
      await api('/support', { method: 'POST', body: { topic, message } });
      setMessage(''); setDone(true); onSent();
      void load();
    } catch (err) {
      setError(err instanceof Error ? err.message : $t('Terjadi kesalahan'));
    } finally { setBusy(false); }
  };

  return (
    <div className="grid gap-5">
      <form onSubmit={submit} noValidate className="grid gap-3 rounded-xl border border-edge bg-raised p-4">
        <h3 className="m-0 text-sm font-semibold text-ink">{$t('Kirim pesan ke tim Layzen')}</h3>
        <label className="grid gap-1 text-xs text-muted">{$t('Topik')}
          <select value={topic} onChange={(e) => setTopic(e.target.value)} style={{ colorScheme: 'dark' }} className={`${FIELD} h-10 bg-raised`}>
            {TOPICS.map((t) => <option key={t} value={t} className="bg-raised text-ink">{$t(t)}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs text-muted">{$t('Pesan')}
          <textarea value={message} onChange={(e) => { setMessage(e.target.value); setDone(false); }} rows={4} maxLength={3000}
            placeholder={$t('Ceritakan kendalamu. Sertakan langkah yang kamu lakukan agar lebih mudah ditelusuri.')} className={`${FIELD} resize-y py-2`} />
        </label>
        {error && <p role="alert" className="m-0 text-xs text-red-400">{error}</p>}
        {done && <p role="status" className="m-0 flex items-center gap-1.5 text-xs text-emerald-400"><CheckCircle2 size={14} /> {$t('Pesan terkirim. Balasan akan muncul di sini dan dikirim ke emailmu.')}</p>}
        <button type="submit" disabled={busy} className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:brightness-110 disabled:opacity-60 ${FOCUS}`}>
          <Send size={15} /> {busy ? $t('Mengirim...') : $t('Kirim pesan')}
        </button>
      </form>

      <div>
        <h3 className="m-0 mb-2 text-sm font-semibold text-ink">{$t('Pesan saya')}</h3>
        {items === null ? <p className="m-0 text-xs text-muted">{$t('Memuat...')}</p>
          : items.length === 0 ? <p className="m-0 text-xs text-muted">{$t('Belum ada pesan.')}</p>
          : (
            <ul className="m-0 grid list-none gap-2 p-0">
              {items.map((m) => (
                <li key={m.id} className="rounded-lg border border-edge bg-raised p-3 text-[13px]">
                  <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-muted">
                    <span>{$t(m.topic)} · {timeAgo(m.created_at)}</span>
                    <span className={m.reply ? 'font-medium text-emerald-400' : 'text-amber-400'}>{m.reply ? $t('Dibalas') : $t('Menunggu balasan')}</span>
                  </div>
                  <p className="m-0 whitespace-pre-wrap wrap-break-words text-ink/90">{m.message}</p>
                  {m.reply && (
                    <div className="mt-2 rounded-md border-l-2 border-accent bg-accent/10 px-3 py-2">
                      <p className="m-0 mb-0.5 text-[11px] font-semibold text-accent">{$t('Balasan tim')}{m.replied_at ? ` · ${timeAgo(m.replied_at)}` : ''}</p>
                      <p className="m-0 whitespace-pre-wrap wrbreak-words text-ink/90">{m.reply}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
      </div>
    </div>
  );
}

export default function HelpCenter({ variant, onOpenInbox }: { variant: Variant; onOpenInbox?: () => void }) {
  const { open, closeHelp, loadUnread } = useHelp();
  const [tab, setTab] = useState<Tab>('guides');
  const [query, setQuery] = useState('');
  const [article, setArticle] = useState<string | null>(null);
  const [openQa, setOpenQa] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const lastFocus = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    lastFocus.current = document.activeElement;
    searchRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeHelp(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      (lastFocus.current as HTMLElement | null)?.focus?.();
    };
  }, [open, closeHelp]);

  const tabs = useMemo(() => {
    const t: { id: Tab; label: string; icon: typeof BookOpen }[] = [
      { id: 'guides', label: $t('Panduan'), icon: BookOpen },
      { id: 'faq', label: $t('FAQ'), icon: CircleHelp },
      { id: 'keys', label: $t('Pintasan'), icon: Keyboard },
    ];
    t.push(variant === 'admin' ? { id: 'admin', label: $t('Tips admin'), icon: ShieldCheck } : { id: 'contact', label: $t('Kontak'), icon: MessageSquare });
    return t;
  }, [variant]);

  const adminQa = variant === 'admin' ? ADMIN_TIPS : NO_TIPS;
  const hits = useMemo(() => searchHelp(query, adminQa), [query, adminQa]);
  const searching = query.trim().length > 0;
  const current = GUIDES.find((g) => g.id === article) ?? (article === 'pintasan' ? SHORTCUTS : undefined);

  if (!open) return null;

  const go = (t: Tab) => { setTab(t); setArticle(null); setQuery(''); };
  const openHit = (h: ReturnType<typeof searchHelp>[number]) => {
    if (h.kind === 'doc') { setQuery(''); setTab(h.id === 'pintasan' ? 'keys' : 'guides'); setArticle(h.id === 'pintasan' ? null : h.id); }
    else {
      setQuery(''); setArticle(null); setOpenQa(h.id);
      setTab(variant === 'admin' && Number(h.id.slice(3)) >= QA.length ? 'admin' : 'faq');
    }
  };
  const qaItems = QA.map((x, i) => ({ id: `qa-${i}`, ...x }));
  const tipItems = adminQa.map((x, i) => ({ id: `qa-${QA.length + i}`, ...x }));

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      <div className="absolute inset-0 bg-black/55" onClick={closeHelp} aria-hidden="true" />
      <aside role="dialog" aria-modal="true" aria-label={$t('Pusat Bantuan')}
        className="dash-pop relative flex h-full w-full max-w-md flex-col border-l border-edge bg-panel text-ink shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-edge px-5 py-4">
          <div>
            <h2 className="m-0 text-base font-semibold">{$t('Pusat Bantuan')}</h2>
            <p className="m-0 text-xs text-muted">{$t('Panduan, FAQ, dan kontak tim Layzen.')}</p>
          </div>
          <button type="button" onClick={closeHelp} aria-label={$t('Tutup')} className={`flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-white/5 hover:text-ink ${FOCUS}`}><X size={18} /></button>
        </div>

        <div className="px-5 pt-4">
          <label className="relative block">
            <span className="sr-only">{$t('Cari bantuan')}</span>
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input ref={searchRef} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={$t('Cari bantuan...')} className={`${FIELD} h-10 pl-9`} />
          </label>
          {!searching && (
            <div role="tablist" aria-label={$t('Kategori bantuan')} className="mt-3 flex gap-1 overflow-x-auto border-b border-edge scrollbar-none] [&::-webkit-scrollbar]:hidden">
              {tabs.map((t) => (
                <button key={t.id} role="tab" aria-selected={tab === t.id} type="button" onClick={() => go(t.id)}
                  className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-[13px] ${tab === t.id ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'} ${FOCUS}`}>
                  <t.icon size={14} /> {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {searching ? (
            hits.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-12 text-center">
                <SearchX size={26} className="text-accent" />
                <p className="m-0 text-sm text-muted">{$t('Tidak ada hasil untuk')} “{query.trim()}”.</p>
                {variant === 'user' && <button type="button" onClick={() => go('contact')} className={`text-sm font-medium text-accent hover:underline ${FOCUS}`}>{$t('Tanya tim kami')}</button>}
              </div>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0" aria-label={$t('Hasil pencarian')}>
                {hits.map((h) => (
                  <li key={h.id}>
                    <button type="button" onClick={() => openHit(h)} className={`w-full rounded-lg border border-edge bg-raised px-3 py-2.5 text-left hover:border-accent/50 ${FOCUS}`}>
                      <span className="block text-[13px] font-medium text-ink">{h.title}</span>
                      <span className="mt-0.5 block text-xs text-muted">{h.snippet}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : tab === 'guides' ? (
            current ? (
              <div>
                <button type="button" onClick={() => setArticle(null)} className={`mb-3 inline-flex items-center gap-1 text-xs text-muted hover:text-ink ${FOCUS}`}><ChevronLeft size={14} /> {$t('Semua panduan')}</button>
                <h3 className="m-0 mb-3 text-base font-semibold">{current.title}</h3>
                <Blocks blocks={current.blocks} />
              </div>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {GUIDES.map((g) => (
                  <li key={g.id}>
                    <button type="button" onClick={() => setArticle(g.id)} className={`flex w-full items-center justify-between gap-3 rounded-lg border border-edge bg-raised px-3 py-2.5 text-left text-[13px] font-medium hover:border-accent/50 ${FOCUS}`}>
                      {g.title}<ChevronRight size={15} className="shrink-0 text-muted" />
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : tab === 'faq' ? (
            <Accordion items={qaItems} open={openQa} onToggle={(id) => setOpenQa(openQa === id ? null : id)} />
          ) : tab === 'keys' ? (
            SHORTCUTS && <Blocks blocks={SHORTCUTS.blocks} />
          ) : tab === 'admin' ? (
            <div className="grid gap-4">
              <Accordion items={tipItems} open={openQa} onToggle={(id) => setOpenQa(openQa === id ? null : id)} />
              {onOpenInbox && (
                <button type="button" onClick={() => { closeHelp(); onOpenInbox(); }} className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-edge bg-raised px-4 text-sm hover:border-accent/50 ${FOCUS}`}>
                  <Inbox size={15} /> {$t('Buka Pesan Bantuan')}
                </button>
              )}
            </div>
          ) : (
            <Contact onSent={() => void loadUnread()} />
          )}
        </div>

        <div className="border-t border-edge px-5 py-3">
          <a href={ROUTES.docs} target="_blank" rel="noreferrer" className={`inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink ${FOCUS}`}>
            <ExternalLink size={13} /> {$t('Buka dokumentasi lengkap')}
          </a>
        </div>
      </aside>
    </div>
  );
}