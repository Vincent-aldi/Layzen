const router = require('express').Router();
const pool = require('../db');
const { DEFAULTS, getSettings, clearSettingsCache } = require('../utils/settings');
const { getRow } = require('./adminTwoFactor');
const { logFrom } = require('../utils/activity');

const TIMEZONES = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'];
const LANGUAGES = ['id', 'en'];
const BOOLS = ['tailwindPurge', 'autoSave', 'sandboxScripts', 'require2fa', 'openRegistration', 'aiEnabled'];
const BACKUP_MODES = ['off', 'daily', 'weekly'];

// Batas bilangan bulat untuk pengaturan numerik
const INTS = {
  adminSessionHours: [1, 72, 'Durasi sesi admin harus 1 sampai 72 jam.'],
  passwordMinLength: [8, 32, 'Panjang minimal kata sandi harus 8 sampai 32 karakter.'],
  aiDailyPerUser: [1, 1000, 'Jatah AI per pengguna harus 1 sampai 1000 per hari.'],
  aiDailyGlobal: [1, 100000, 'Jatah AI total harus 1 sampai 100.000 per hari.'],
  backupKeep: [1, 60, 'Jumlah cadangan yang disimpan harus 1 sampai 60.'],
};

// Semua kunci kini dipakai server atau klien. Daftar ini tetap dikirim agar tampilan bisa menandai
// pengaturan yang belum diterapkan bila ada kunci baru di masa depan.
const ENFORCED = Object.keys(DEFAULTS);

function validate(body) {
  const out = {};
  if (body.platformName !== undefined) {
    const v = typeof body.platformName === 'string' ? body.platformName.trim() : '';
    if (!v || v.length > 80) return { error: 'Nama platform wajib diisi (maksimal 80 karakter).' };
    out.platformName = v;
  }
  if (body.workspaceUrl !== undefined) {
    const v = typeof body.workspaceUrl === 'string' ? body.workspaceUrl.trim() : null;
    if (v === null || v.length > 200) return { error: 'URL workspace tidak valid.' };
    if (v) {
      try {
        const u = new URL(v);
        if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
      } catch {
        return { error: 'URL workspace harus diawali http:// atau https://.' };
      }
    }
    out.workspaceUrl = v;
  }
  if (body.language !== undefined) {
    if (!LANGUAGES.includes(body.language)) return { error: 'Bahasa tidak valid.' };
    out.language = body.language;
  }
  if (body.timezone !== undefined) {
    if (!TIMEZONES.includes(body.timezone)) return { error: 'Zona waktu tidak valid.' };
    out.timezone = body.timezone;
  }
  for (const [k, [min, max, msg]] of Object.entries(INTS)) {
    if (body[k] !== undefined) {
      if (!Number.isInteger(body[k]) || body[k] < min || body[k] > max) return { error: msg };
      out[k] = body[k];
    }
  }
  if (body.backupAuto !== undefined) {
    if (!BACKUP_MODES.includes(body.backupAuto)) return { error: 'Jadwal pencadangan tidak valid.' };
    out.backupAuto = body.backupAuto;
  }
  for (const k of BOOLS) {
    if (body[k] !== undefined) {
      if (typeof body[k] !== 'boolean') return { error: `Nilai ${k} tidak valid.` };
      out[k] = body[k];
    }
  }
  return { values: out };
}

router.get('/', async (req, res) => {
  const [settings, db] = await Promise.all([
    getSettings(),
    pool.query('SELECT pg_database_size(current_database())::bigint AS bytes'),
  ]);
  res.json({ settings, enforced: ENFORCED, dbBytes: Number(db.rows[0].bytes), timezones: TIMEZONES });
});

router.put('/', async (req, res) => {
  const { values, error } = validate(req.body || {});
  if (error) return res.status(400).json({ error });
  const keys = Object.keys(values);
  if (keys.length === 0) return res.status(400).json({ error: 'Tidak ada perubahan yang dikirim.' });

  const before = await getSettings();

  // Mewajibkan 2FA hanya boleh bila admin yang menyalakan sudah punya 2FA aktif; kalau tidak ia terkunci
  // di langkah pendaftaran dan tidak bisa membetulkan pengaturannya sendiri.
  if (values.require2fa === true && !before.require2fa) {
    const mine = await getRow(req.user.id);
    if (!mine || !mine.enabled_at) {
      return res.status(409).json({ error: 'Aktifkan 2FA untuk akun Anda sendiri dulu di tab Keamanan & Akses, baru wajibkan untuk semua admin.' });
    }
  }
  const afterPerUser = values.aiDailyPerUser ?? before.aiDailyPerUser;
  const afterGlobal = values.aiDailyGlobal ?? before.aiDailyGlobal;
  if ((values.aiDailyPerUser !== undefined || values.aiDailyGlobal !== undefined) && afterPerUser > afterGlobal) {
    return res.status(400).json({ error: 'Jatah AI per pengguna tidak boleh melebihi jatah total harian.' });
  }

  const changed = keys.filter((k) => JSON.stringify(before[k]) !== JSON.stringify(values[k]));
  for (const k of changed) {
    await pool.query(
      `INSERT INTO system_settings (key, value) VALUES ($1, $2::jsonb)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [k, JSON.stringify(values[k])]
    );
  }
  if (changed.length) {
    clearSettingsCache();
    await logFrom(req, {
      action: 'Ubah Pengaturan Sistem', category: 'pengaturan', target: changed.join(', '),
      detail: changed.map((k) => `${k}: ${JSON.stringify(before[k])} → ${JSON.stringify(values[k])}`).join('; '),
      level: changed.some((k) => ['openRegistration', 'require2fa', 'adminSessionHours', 'passwordMinLength'].includes(k)) ? 'peringatan' : 'sukses',
    });
  }
  res.json({ settings: await getSettings(), enforced: ENFORCED });
});

module.exports = router;
module.exports.DEFAULTS = DEFAULTS;
