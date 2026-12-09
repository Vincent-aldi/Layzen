const cleanName = (v) => {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length >= 1 && t.length <= 100 ? t : null;
};

const cleanDescription = (v) => {
  if (v === null || v === undefined || v === '') return { ok: true, value: null };
  if (typeof v !== 'string') return { ok: false };
  const t = v.trim();
  return t.length <= 300 ? { ok: true, value: t || null } : { ok: false };
};

const likePattern = (q) => `%${q.replace(/[\\%_]/g, '\\$&')}%`;

const intParam = (v, def, min, max) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};

module.exports = { cleanName, cleanDescription, likePattern, intParam };
