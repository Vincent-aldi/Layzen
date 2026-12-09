import { create } from 'zustand';
import { api } from './api';
import { applyDefaultLanguage } from './i18n/index';

// Pengaturan platform yang ditetapkan admin (Pengaturan Sistem). Berlaku untuk semua pengguna.
export interface Platform {
  platformName: string;
  language: 'id' | 'en';
  timezone: string;
  autoSave: boolean; // false = simpan otomatis dimatikan untuk semua pengguna
  sandboxScripts: boolean; // false = impor HTML yang butuh JavaScript (Tailwind CDN) ditolak
  minifyCss: boolean; // true = CSS hasil ekspor kode diminifikasi
  openRegistration: boolean;
  passwordMinLength: number;
}

// Nilai bawaan sama dengan bawaan server, dipakai selama pengaturan belum termuat atau server tidak terjangkau
export const DEFAULT_PLATFORM: Platform = {
  platformName: 'Layzen Visual HTML Builder',
  language: 'id',
  timezone: 'Asia/Jakarta',
  autoSave: true,
  sandboxScripts: true,
  minifyCss: true,
  openRegistration: true,
  passwordMinLength: 8,
};

interface State {
  platform: Platform;
  loaded: boolean;
  load: () => Promise<void>;
}

export const usePlatform = create<State>((set) => ({
  platform: DEFAULT_PLATFORM,
  loaded: false,
  load: async () => {
    try {
      const p = await api<Partial<Platform>>('/public/settings');
      set({ platform: { ...DEFAULT_PLATFORM, ...p }, loaded: true });
      // Pengunjung yang belum memilih bahasa mengikuti bahasa bawaan admin (memuat ulang satu kali bila berbeda)
      if ((p.language === 'id' || p.language === 'en') && applyDefaultLanguage(p.language)) window.location.reload();
    } catch {
      set({ loaded: true }); // tetap memakai nilai bawaan
    }
  },
}));
