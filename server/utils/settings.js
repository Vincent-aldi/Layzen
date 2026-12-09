const pool = require('../db');

const DEFAULTS = {
  // Umum
  platformName: 'Layzen Visual HTML Builder',
  workspaceUrl: '',
  language: 'id',
  timezone: 'Asia/Jakarta',
  // Visual builder
  tailwindPurge: true, // minifikasi CSS saat ekspor kode
  autoSave: true, // false = simpan otomatis dimatikan untuk semua pengguna
  sandboxScripts: true, // false = impor HTML yang butuh JavaScript (Tailwind CDN) ditolak
  // Keamanan & akses
  require2fa: false,
  openRegistration: true,
  adminSessionHours: 8,
  passwordMinLength: 8,
  // Layanan AI (nilai bawaan jatah diambil dari .env bila ada)
  aiEnabled: true,
  aiDailyPerUser: Number(process.env.AI_DAILY_PER_USER) || 10,
  aiDailyGlobal: Number(process.env.AI_DAILY_GLOBAL) || 300,
  // Pencadangan
  backupAuto: 'off', // 'off' | 'daily' | 'weekly'
  backupKeep: 7,
};

// Cache singkat agar jalur panas (login, registrasi, AI, pengaturan publik) tidak membuka query tiap kali.
// Dibersihkan setiap kali admin menyimpan pengaturan.
const TTL_MS = 10_000;
let cache = null;

function clearSettingsCache() {
  cache = null;
}

async function getSettings() {
  if (cache && Date.now() - cache.at < TTL_MS) return { ...cache.value };
  const r = await pool.query('SELECT key, value FROM system_settings');
  const out = { ...DEFAULTS };
  for (const row of r.rows) if (row.key in DEFAULTS) out[row.key] = row.value;
  cache = { at: Date.now(), value: out };
  return { ...out };
}

async function registrationOpen() {
  return (await getSettings()).openRegistration !== false;
}

// Subset aman untuk klien mana pun (tanpa login). Tidak berisi rahasia.
function publicView(s) {
  return {
    platformName: s.platformName,
    language: s.language,
    timezone: s.timezone,
    autoSave: s.autoSave,
    sandboxScripts: s.sandboxScripts,
    minifyCss: s.tailwindPurge,
    openRegistration: s.openRegistration,
    passwordMinLength: s.passwordMinLength,
  };
}

module.exports = { DEFAULTS, getSettings, registrationOpen, publicView, clearSettingsCache };
