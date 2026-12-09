const RETENTION_DAYS = Math.max(1, parseInt(process.env.TRASH_RETENTION_DAYS, 10) || 30);

const TABLES = { template: 'website_templates', component: 'component_templates', asset: 'template_assets' };
const LABEL = { template: 'Template', component: 'Komponen', asset: 'Aset' };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function validId(kind, id) {
  if (kind === 'asset') return UUID_RE.test(String(id));
  return /^\d{1,9}$/.test(String(id)) && Number(id) >= 1;
}

async function assetReferences(db, id) {
  const needle = `%/api/assets/${id}%`;
  const fontNeedle = `%${id}%`;
  const [t, c, p] = await Promise.all([
    db.query('SELECT count(*)::int AS n, count(*) FILTER (WHERE deleted_at IS NOT NULL)::int AS trashed FROM website_templates WHERE structure::text LIKE $1 OR fonts::text LIKE $2', [needle, fontNeedle]),
    db.query('SELECT count(*)::int AS n, count(*) FILTER (WHERE deleted_at IS NOT NULL)::int AS trashed FROM component_templates WHERE structure::text LIKE $1', [needle]),
    db.query('SELECT count(*)::int AS n FROM projects WHERE component_tree::text LIKE $1 OR fonts::text LIKE $2', [needle, fontNeedle]),
  ]);
  return {
    templates: t.rows[0].n, templatesTrashed: t.rows[0].trashed,
    components: c.rows[0].n, componentsTrashed: c.rows[0].trashed,
    projects: p.rows[0].n,
  };
}

function referenceMessage(r) {
  const used = [];
  const part = (n, trashed, noun) => {
    if (!n) return;
    used.push(`${n} ${noun}${trashed ? ` (${trashed} di Sampah)` : ''}`);
  };
  part(r.templates, r.templatesTrashed, 'template');
  part(r.components, r.componentsTrashed, 'komponen');
  if (r.projects) used.push(`${r.projects} project pengguna`);
  if (!used.length) return null;
  const onlyTrash = r.templates === r.templatesTrashed && r.components === r.componentsTrashed && !r.projects;
  return `Aset masih dipakai di ${used.join(', ')}. ` + (onlyTrash ? 'Hapus permanen item itu di Sampah lebih dulu.' : 'Lepas rujukannya lebih dulu.');
}

async function purgeExpired(db, days = RETENTION_DAYS) {
  const out = { template: 0, component: 0, asset: 0, skipped: 0 };
  const cutoff = `deleted_at IS NOT NULL AND deleted_at < NOW() - make_interval(days => $1)`;
  out.component = (await db.query(`DELETE FROM component_templates WHERE ${cutoff}`, [days])).rowCount;
  out.template = (await db.query(`DELETE FROM website_templates WHERE ${cutoff}`, [days])).rowCount;
  const assets = await db.query(`SELECT id FROM template_assets WHERE ${cutoff}`, [days]);
  for (const a of assets.rows) {
    if (referenceMessage(await assetReferences(db, a.id))) { out.skipped++; continue; }
    out.asset += (await db.query('DELETE FROM template_assets WHERE id = $1', [a.id])).rowCount;
  }
  return out;
}

function startPurgeJob(db, log = console) {
  const run = async () => {
    try {
      const r = await purgeExpired(db);
      if (r.template + r.component + r.asset > 0) log.log(`Sampah: ${r.template} template, ${r.component} komponen, ${r.asset} aset dihapus permanen (lewat ${RETENTION_DAYS} hari)`);
    } catch (e) {
      log.error('Pembersihan Sampah gagal:', e.message);
    }
  };
  setTimeout(run, 30_000).unref();
  setInterval(run, 6 * 60 * 60 * 1000).unref();
}

module.exports = { RETENTION_DAYS, TABLES, LABEL, UUID_RE, validId, assetReferences, referenceMessage, purgeExpired, startPurgeJob };
