import { create } from 'zustand';
import { api } from '../api';

interface HelpState {
  open: boolean;
  unread: number;
  openHelp: () => void;
  closeHelp: () => void;
  loadUnread: () => Promise<void>;
  setUnread: (n: number) => void;
}

export const useHelp = create<HelpState>((set) => ({
  open: false,
  unread: 0,
  openHelp: () => set({ open: true }),
  closeHelp: () => set({ open: false }),
  setUnread: (unread) => set({ unread }),
  loadUnread: async () => {
    try {
      const r = await api<{ unread: number }>('/support/mine');
      set({ unread: r.unread });
    } catch {
      /* lencana hanya pemanis; abaikan galat jaringan */
    }
  },
}));
