const pool = require('../db');

async function logActivity(admin, { action, category, target = null, detail = null, level = 'sukses' }) {
  try {
    await pool.query(
      `INSERT INTO admin_activity (admin_id, admin_name, action, category, target, detail, level)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [admin.id ?? null, admin.name || 'Admin', action, category, target && String(target).slice(0, 200), detail, level]
    );
  } catch (e) {
    console.error('Gagal mencatat aktivitas:', e.message);
  }
}

const logFrom = (req, entry) => logActivity({ id: req.user.id, name: req.adminName }, entry);

module.exports = { logActivity, logFrom };
