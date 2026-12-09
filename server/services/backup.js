// Pencadangan database PostgreSQL memakai pg_dump (harus terpasang di mesin server).
// Hasil disimpan sebagai berkas .sql.gz di folder BACKUP_DIR (bawaan: server/backups).
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');
const { pipeline } = require('stream/promises');
const { getSettings } = require('../utils/settings');

const DIR = process.env.BACKUP_DIR
  ? path.resolve(process.env.BACKUP_DIR)
  : path.join(__dirname, '..', 'backups');
const PG_DUMP = process.env.PG_DUMP_PATH || 'pg_dump';
const NAME_RE = /^layzen-\d{8}-\d{6}-(manual|auto)\.sql\.gz$/;
const HOUR = 3_600_000;

let running = false;

const pad = (n) => String(n).padStart(2, '0');
function stamp(d = new Date()) {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

// Kata sandi tidak dikirim lewat argumen (terlihat di daftar proses), tetapi lewat variabel lingkungan.
function connectionEnv() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL belum diatur.');
  const u = new URL(raw);
  return {
    ...process.env,
    PGHOST: decodeURIComponent(u.hostname),
    PGPORT: u.port || '5432',
    PGUSER: decodeURIComponent(u.username),
    PGPASSWORD: decodeURIComponent(u.password),
    PGDATABASE: decodeURIComponent(u.pathname.replace(/^\//, '')),
  };
}

const isValidName = (name) => typeof name === 'string' && NAME_RE.test(name);
const filePath = (name) => path.join(DIR, name);

async function listBackups() {
  await fs.promises.mkdir(DIR, { recursive: true });
  const names = (await fs.promises.readdir(DIR)).filter(isValidName);
  const items = await Promise.all(
    names.map(async (name) => {
      const st = await fs.promises.stat(filePath(name));
      return { name, size: st.size, createdAt: st.mtime.toISOString(), kind: name.endsWith('-auto.sql.gz') ? 'auto' : 'manual' };
    })
  );
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function createBackup(kind = 'manual') {
  if (running) throw Object.assign(new Error('Pencadangan lain sedang berjalan.'), { status: 409 });
  running = true;
  await fs.promises.mkdir(DIR, { recursive: true });
  const name = `layzen-${stamp()}-${kind}.sql.gz`;
  const target = filePath(name);
  const tmp = target + '.part';
  try {
    const child = spawn(PG_DUMP, ['--no-owner', '--no-privileges', '--format=plain'], {
      env: connectionEnv(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderr = '';
    child.stderr.on('data', (d) => { if (stderr.length < 2000) stderr += d; });
    const exited = new Promise((resolve, reject) => {
      child.on('error', (e) =>
        reject(
          e.code === 'ENOENT'
            ? Object.assign(new Error('pg_dump tidak ditemukan di server. Pasang PostgreSQL client atau isi PG_DUMP_PATH di .env.'), { status: 500, expose: true })
            : e
        )
      );
      child.on('close', (code) =>
        code === 0 ? resolve() : reject(Object.assign(new Error(`pg_dump gagal (kode ${code}). ${stderr.trim().slice(0, 300)}`), { status: 500, expose: true }))
      );
    });
    await Promise.all([pipeline(child.stdout, zlib.createGzip({ level: 6 }), fs.createWriteStream(tmp)), exited]);
    await fs.promises.rename(tmp, target);
    const st = await fs.promises.stat(target);
    return { name, size: st.size, createdAt: st.mtime.toISOString(), kind };
  } catch (e) {
    await fs.promises.rm(tmp, { force: true });
    throw e;
  } finally {
    running = false;
  }
}

async function deleteBackup(name) {
  if (!isValidName(name)) return false;
  try {
    await fs.promises.unlink(filePath(name));
    return true;
  } catch (e) {
    if (e.code === 'ENOENT') return false;
    throw e;
  }
}

// Hapus cadangan otomatis tertua; cadangan manual tidak pernah dihapus sendiri.
async function prune(keep) {
  const autos = (await listBackups()).filter((b) => b.kind === 'auto');
  for (const b of autos.slice(Math.max(1, keep))) await deleteBackup(b.name);
}

async function tick() {
  try {
    const s = await getSettings();
    if (s.backupAuto === 'off' || running) return;
    const everyH = s.backupAuto === 'weekly' ? 24 * 7 : 24;
    const last = (await listBackups()).find((b) => b.kind === 'auto');
    // Selisih 1 jam supaya jadwal tidak bergeser lebih lambat tiap putaran
    if (last && Date.now() - new Date(last.createdAt).getTime() < (everyH - 1) * HOUR) return;
    await createBackup('auto');
    await prune(s.backupKeep);
    console.log('[backup] cadangan otomatis selesai');
  } catch (e) {
    console.error('[backup] cadangan otomatis gagal:', e.message);
  }
}

function startBackupJob() {
  setTimeout(tick, 60_000).unref(); // beri waktu server selesai start
  setInterval(tick, HOUR).unref();
}

module.exports = { listBackups, createBackup, deleteBackup, prune, isValidName, filePath, startBackupJob, DIR };
