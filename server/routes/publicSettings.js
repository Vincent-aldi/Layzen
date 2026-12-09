const router = require('express').Router();
const { getSettings, publicView } = require('../utils/settings');

// Pengaturan platform yang perlu diketahui klien (editor, halaman login). Tanpa login, tanpa rahasia.
router.get('/', async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(publicView(await getSettings()));
  } catch (e) {
    next(e);
  }
});

module.exports = router;
