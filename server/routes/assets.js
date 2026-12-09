const router = require("express").Router();
const pool = require("../db");
const auth = require("../middleware/auth");
const { UUID_RE } = require("../utils/assets");

function libraryList(visibleOnly) {
  return async (req, res) => {
    const per = Math.min(Math.max(parseInt(req.query.per, 10) || 36, 1), 60);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const q = String(req.query.q ?? "")
      .trim()
      .slice(0, 100);
    const group =
      { image: ["image"], font: ["font"], file: ["script", "style", "file"] }[
        req.query.kind
      ] ?? null;

    const vals = [];
    const own = visibleOnly && Number.isInteger(req.user?.id);
    if (own) vals.push(req.user.id); // $1

    const source = `(
      SELECT a.id, a.name, a.kind, a.mime, a.size, a.width, a.height, a.credit, a.created_at
      FROM template_assets a LEFT JOIN website_templates t ON t.id = a.template_id
      WHERE a.deleted_at IS NULL AND ${visibleOnly ? "COALESCE(a.is_public, t.is_published, false)" : "TRUE"}
      ${
        own
          ? `UNION ALL
      SELECT u.id, u.name, 'image', u.mime, u.size, u.width, u.height, NULL, u.created_at
      FROM user_assets u WHERE u.user_id = $1 AND u.deleted_at IS NULL`
          : ""
      }
    ) a`;

    const base = [];
    if (q) {
      vals.push(`%${q.replace(/[\\%_]/g, "\\$&")}%`);
      base.push(`a.name ILIKE $${vals.length}`);
    }
    const baseWhere = base.length ? "WHERE " + base.join(" AND ") : "";

    const listVals = group ? [...vals, group] : vals;
    const listWhere = [
      ...base,
      ...(group ? [`a.kind = ANY($${vals.length + 1}::text[])`] : []),
    ];
    const where = listWhere.length ? "WHERE " + listWhere.join(" AND ") : "";

    const [items, total, counts] = await Promise.all([
      pool.query(
        `SELECT a.id, a.name, a.kind, a.mime, a.size, a.width, a.height, a.credit FROM ${source} ${where}
         ORDER BY a.created_at DESC, a.name LIMIT ${per} OFFSET ${(page - 1) * per}`,
        listVals,
      ),
      pool.query(`SELECT count(*)::int AS n FROM ${source} ${where}`, listVals),
      pool.query(
        `SELECT a.kind, count(*)::int AS n FROM ${source} ${baseWhere} GROUP BY a.kind`,
        vals,
      ),
    ]);

    const c = { all: 0, image: 0, font: 0, file: 0 };
    for (const row of counts.rows) {
      c.all += row.n;
      c[row.kind === "image" || row.kind === "font" ? row.kind : "file"] +=
        row.n;
    }
    res.json({
      items: items.rows,
      total: total.rows[0].n,
      page,
      per,
      counts: c,
    });
  };
}

router.get("/", auth, libraryList(true));
router.get("/:id", async (req, res) => {
  const id = req.params.id;
  if (!UUID_RE.test(id))
    return res.status(404).json({ error: "Aset tidak ditemukan" });

  let table = "template_assets";
  let meta = await pool.query(
    "SELECT name, kind, mime, sha256 FROM template_assets WHERE id = $1 AND deleted_at IS NULL",
    [id],
  );
  if (!meta.rows[0]) {
    table = "user_assets";
    meta = await pool.query(
      "SELECT name, 'image' AS kind, mime, sha256 FROM user_assets WHERE id = $1 AND deleted_at IS NULL",
      [id],
    );
  }
  if (!meta.rows[0]) {
    table = "user_fonts";
    meta = await pool.query(
      "SELECT name, 'font' AS kind, mime, sha256 FROM user_fonts WHERE id = $1 AND deleted_at IS NULL",
      [id],
    );
  }
  const a = meta.rows[0];
  if (!a) return res.status(404).json({ error: "Aset tidak ditemukan" });

  const etag = `"${a.sha256}"`;
  const inline = a.kind === "image" || a.kind === "font";
  res.set({
    ETag: etag,
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "cross-origin",
    "Content-Security-Policy":
      "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    "Content-Type": inline ? a.mime : "application/octet-stream",
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(a.name)}`,
    "Access-Control-Allow-Origin": "*",
  });
  if (req.headers["if-none-match"] === etag) return res.status(304).end();

  const r = await pool.query(
    `SELECT data FROM ${table} WHERE id = $1 AND deleted_at IS NULL`,
    [id],
  );
  if (!r.rows[0])
    return res.status(404).json({ error: "Aset tidak ditemukan" });
  res.send(r.rows[0].data);
});

module.exports = router;
module.exports.libraryList = libraryList;
