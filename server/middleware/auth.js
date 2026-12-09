const jwt = require('jsonwebtoken');
const pool = require('../db');

// Memeriksa token dan peran. Token pengguna dan token admin tidak boleh saling dipakai,
// karena id keduanya berasal dari tabel yang berbeda (users dan admin).
function guard(role) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.replace(/^Bearer\s+/i, '');

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
      return res.status(401).json({ error: 'Tidak terautentikasi' });
    }

    if (payload.role !== role) {
      return res.status(403).json({ error: 'Tidak punya akses' });
    }
    req.user = payload; // { id, role }
    next();
  };
}

const checkToken = guard('user');

// Rute pengguna biasa (project, template). Akun yang ditangguhkan atau sudah dihapus
// langsung ditolak, walau tokennya belum kedaluwarsa.
async function auth(req, res, next) {
  checkToken(req, res, async () => {
    try {
      const r = await pool.query('SELECT status FROM users WHERE id = $1', [req.user.id]);
      const u = r.rows[0];
      if (!u) return res.status(401).json({ error: 'Tidak terautentikasi' });
      if (u.status === 'suspended') {
        return res.status(403).json({ error: 'Akun Anda ditangguhkan. Hubungi administrator.' });
      }
      next();
    } catch (e) {
      next(e);
    }
  });
}
auth.admin = guard('admin');

module.exports = auth;
