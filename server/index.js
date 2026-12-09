require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const pool = require('./db');

const app = express();
const isProd = process.env.NODE_ENV === 'production';
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);

app.use(helmet());

const corsOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
app.use(cors({ origin: corsOrigins.length ? corsOrigins : isProd ? false : true }));

const adminOnly = require('./middleware/auth').admin;
app.use('/api/admin/templates', adminOnly, express.json({ limit: '30mb' }));
app.use('/api/admin/assets', adminOnly, express.json({ limit: '4mb' }));
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Hanya untuk development: tes koneksi database
if (!isProd) {
  app.get('/api/db-test', async (req, res) => {
    try {
      const r = await pool.query('SELECT NOW()');
      res.json({ connected: true, time: r.rows[0].now });
    } catch (err) {
      res.status(500).json({ connected: false, error: err.message });
    }
  });
}

app.use('/api/auth', require('./routes/auth'));
app.use('/api/account', require('./routes/account')); 
app.use('/api/projects', require('./routes/projects'));
app.use('/api/templates', require('./routes/templates'));
app.use('/api/public/templates', require('./routes/publicTemplates'));
app.use('/api/public/settings', require('./routes/publicSettings'));
app.use('/api/components', require('./routes/components'));
app.use('/api/assets', require('./routes/assets'));
app.use('/api/my-assets', require('./routes/myAssets'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/ai', require('./routes/ai'));
app.use('/api/support', require('./routes/support'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan' }));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Data terlalu besar' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Format JSON tidak valid' });

  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    error: status < 500 ? 'Permintaan tidak valid' : isProd ? 'Terjadi kesalahan di server' : err.message,
  });
});

require('./utils/trash').startPurgeJob(require('./db'));
require('./services/backup').startBackupJob();

app.listen(process.env.PORT || 3000, () => console.log('Server jalan'));