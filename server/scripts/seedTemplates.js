// Mengisi galeri dengan template bawaan (sudah berstatus terbit).
// Jalankan dari folder server:  node scripts/seedTemplates.js
// Aman dijalankan berulang: template dengan nama yang sama dilewati.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const pool = require('../db');
const { SEEDS } = require('./templateSeeds');
const { validateTree } = require('../utils/treeValidation');

async function main() {
  for (const t of SEEDS()) {
    const err = validateTree(t.structure);
    if (err) throw new Error(`Template "${t.name}" tidak valid: ${err}`);

    const exists = await pool.query('SELECT 1 FROM website_templates WHERE name = $1', [t.name]);
    if (exists.rows[0]) {
      console.log(`Dilewati (sudah ada): ${t.name}`);
      continue;
    }
    await pool.query(
      `INSERT INTO website_templates (name, category, description, structure, is_published)
       VALUES ($1, $2, $3, $4::jsonb, true)`,
      [t.name, t.category, t.description, JSON.stringify(t.structure)]
    );
    console.log(`Ditambahkan: ${t.name}`);
  }
}

main()
  .catch((e) => {
    console.error('Gagal: ' + e.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
