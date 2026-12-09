// server/services/aiUsage.js
// Menghitung pemakaian fitur AI per pengguna per hari (disimpan di PostgreSQL, tidak hilang saat server restart).
// Jatah harian diatur admin di Pengaturan > Integrasi & Layanan (bawaan dari .env: AI_DAILY_PER_USER, AI_DAILY_GLOBAL).
const pool = require('../db');
const { getSettings } = require('../utils/settings');

const TZ = 'Asia/Jakarta'; // hari berganti pukul 00.00 WIB

const TODAY = `(NOW() AT TIME ZONE '${TZ}')::date`;
const NEXT_RESET = `(((NOW() AT TIME ZONE '${TZ}')::date + 1)::timestamp AT TIME ZONE '${TZ}')`;

// Sisa yang tampil ke pengguna = yang lebih kecil antara jatah pribadi dan jatah bersama yang tersisa
function shape(row, perUser, global) {
  const userLeft = Math.max(0, perUser - row.used);
  const globalLeft = Math.max(0, global - row.total);
  return {
    used: row.used,
    limit: perUser,
    remaining: Math.min(userLeft, globalLeft),
    resetAt: new Date(row.reset_at).toISOString(),
  };
}

async function getUsage(userId) {
  const s = await getSettings();
  const r = await pool.query(
    `SELECT COALESCE((SELECT count FROM ai_usage WHERE user_id = $1 AND day = ${TODAY}), 0)::int AS used,
            COALESCE((SELECT SUM(count) FROM ai_usage WHERE day = ${TODAY}), 0)::int AS total,
            ${NEXT_RESET} AS reset_at`,
    [userId]
  );
  return shape(r.rows[0], s.aiDailyPerUser, s.aiDailyGlobal);
}

// Ringkasan pemakaian hari ini untuk panel admin
async function getGlobalUsage() {
  const r = await pool.query(
    `SELECT COALESCE(SUM(count), 0)::int AS total, COUNT(*)::int AS users
       FROM ai_usage WHERE day = ${TODAY}`
  );
  return r.rows[0];
}

// Mengambil satu jatah secara atomik. ok=false bila jatah pribadi atau jatah bersama sudah habis.
async function reserveSlot(userId) {
  const s = await getSettings();
  const before = await getUsage(userId);
  if (before.remaining <= 0) return { ok: false, usage: before };

  const r = await pool.query(
    `INSERT INTO ai_usage (user_id, day, count) VALUES ($1, ${TODAY}, 1)
     ON CONFLICT (user_id, day) DO UPDATE SET count = ai_usage.count + 1
       WHERE ai_usage.count < $2
     RETURNING count`,
    [userId, s.aiDailyPerUser]
  );
  if (r.rowCount === 0) return { ok: false, usage: await getUsage(userId) };
  return { ok: true, usage: await getUsage(userId) };
}

module.exports = { getUsage, getGlobalUsage, reserveSlot };
