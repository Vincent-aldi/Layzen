const router = require('express').Router();
const fs = require('fs');
const backup = require('../services/backup');
const { getSettings } = require('../utils/settings');
const { logFrom } = require('../utils/activity');

const fail = (res, e) => {
  if (e.status && e.status < 500) return res.status(e.status).json({ error: e.message });
  if (e.expose) return res.status(500).json({ error: e.message });
  console.error(e);
  return res.status(500).json({ error: 'Gagal memproses pencadangan.' });
};

router.get('/', async (req, res) => {
  try {
    const s = await getSettings();
    res.json({ items: await backup.listBackups(), auto: s.backupAuto, keep: s.backupKeep });
  } catch (e) {
    fail(res, e);
  }
});

router.post('/', async (req, res) => {
  try {
    const item = await backup.createBackup('manual');
    await logFrom(req, { action: 'Buat Cadangan Database', category: 'pengaturan', target: item.name, detail: `${item.size} byte`, level: 'info' });
    res.status(201).json(item);
  } catch (e) {
    fail(res, e);
  }
});

router.get('/:name/download', async (req, res) => {
  const { name } = req.params;
  if (!backup.isValidName(name)) return res.status(400).json({ error: 'Nama berkas tidak valid.' });
  const file = backup.filePath(name);
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'Cadangan tidak ditemukan.' });
  await logFrom(req, { action: 'Unduh Cadangan Database', category: 'pengaturan', target: name, level: 'peringatan' });
  res.download(file, name);
});

router.delete('/:name', async (req, res) => {
  try {
    const { name } = req.params;
    if (!backup.isValidName(name)) return res.status(400).json({ error: 'Nama berkas tidak valid.' });
    if (!(await backup.deleteBackup(name))) return res.status(404).json({ error: 'Cadangan tidak ditemukan.' });
    await logFrom(req, { action: 'Hapus Cadangan Database', category: 'pengaturan', target: name, level: 'peringatan' });
    res.json({ ok: true });
  } catch (e) {
    fail(res, e);
  }
});

module.exports = router;
