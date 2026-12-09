// Pengambil halaman web yang aman untuk fitur "impor template dari link".
// Alamat tujuan diberikan admin, jadi server tidak boleh bisa dipakai untuk menjangkau
// jaringan internal (SSRF). Pemeriksaan IP dilakukan saat koneksi dibuat (lookup),
// bukan hanya sebelum permintaan, sehingga DNS rebinding tidak bisa melewatinya.

const http = require('http');
const https = require('https');
const dns = require('dns');
const net = require('net');
const zlib = require('zlib');

class FetchError extends Error {}

const MAX_REDIRECTS = 3;
const TOTAL_TIMEOUT_MS = 10000;

/* ---------- Pemeriksaan IP ---------- */

function ipv4Blocked(ip) {
  const [a, b] = ip.split('.').map(Number);
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) ||           // link-local, termasuk metadata cloud
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224                              // multicast dan cadangan
  );
}

function expandIPv6(ip) {
  let s = ip.toLowerCase().split('%')[0];
  // Bentuk dengan IPv4 di ujung (::ffff:1.2.3.4) diubah menjadi dua grup heksadesimal
  const m = s.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (m) {
    const [a, b, c, d] = m[2].split('.').map(Number);
    s = m[1] + ((a << 8) | b).toString(16) + ':' + ((c << 8) | d).toString(16);
  }
  const [head, tail] = s.split('::');
  const h = head ? head.split(':') : [];
  const t = tail !== undefined && tail ? tail.split(':') : [];
  const fill = tail === undefined ? 0 : 8 - h.length - t.length;
  const groups = [...h, ...Array(Math.max(fill, 0)).fill('0'), ...t].map((g) => parseInt(g || '0', 16));
  return groups.length === 8 ? groups : null;
}

function ipv6Blocked(ip) {
  const g = expandIPv6(ip);
  if (!g) return true;
  if (g.slice(0, 5).every((x) => x === 0) && (g[5] === 0xffff || g[5] === 0)) {
    // ::ffff:a.b.c.d (IPv4-mapped), ::a.b.c.d (IPv4-compatible), serta :: dan ::1
    const v4 = `${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`;
    return ipv4Blocked(v4);
  }
  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 (unique local)
  if ((g[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 (link-local)
  if ((g[0] & 0xff00) === 0xff00) return true; // multicast
  if (g[0] === 0x64 && g[1] === 0xff9b) return true; // NAT64
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true; // dokumentasi
  return false;
}

function isBlockedIp(ip) {
  if (net.isIPv4(ip)) return ipv4Blocked(ip);
  if (net.isIPv6(ip)) return ipv6Blocked(ip);
  return true;
}

function guardedLookup(hostname, options, cb) {
  if (typeof options === 'function') { cb = options; options = {}; }
  if (typeof options === 'number') options = { family: options };
  dns.lookup(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return cb(new FetchError('Alamat situs tidak ditemukan.'));
    if (!addrs.length || addrs.some((a) => isBlockedIp(a.address))) {
      return cb(new FetchError('Alamat tujuan tidak diizinkan.'));
    }
    if (options.all) return cb(null, addrs);
    cb(null, addrs[0].address, addrs[0].family);
  });
}

/* ---------- Validasi URL ---------- */

function parseUrl(input, base) {
  let u;
  try {
    u = new URL(String(input), base);
  } catch {
    throw new FetchError('URL tidak valid.');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new FetchError('Hanya alamat http atau https yang diizinkan.');
  if (u.username || u.password) throw new FetchError('URL tidak boleh memuat nama pengguna atau kata sandi.');
  const defaultPort = u.protocol === 'https:' ? '443' : '80';
  if (u.port && u.port !== defaultPort) throw new FetchError('Port khusus tidak diizinkan.');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new FetchError('Alamat tujuan tidak diizinkan.');
  }
  if (net.isIP(host) && isBlockedIp(host)) throw new FetchError('Alamat tujuan tidak diizinkan.');
  return u;
}

/* ---------- Satu permintaan ---------- */

function requestOnce(u, { maxBytes, accept }) {
  return new Promise((resolve, reject) => {
    const mod = u.protocol === 'https:' ? https : http;
    let settled = false;
    const done = (fn, v) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn(v);
    };

    const req = mod.request(
      {
        protocol: u.protocol,
        hostname: u.hostname.replace(/^\[|\]$/g, ''),
        port: u.port || undefined,
        path: u.pathname + u.search,
        method: 'GET',
        lookup: guardedLookup,
        headers: {
          'user-agent': 'Mozilla/5.0 (compatible; LayzenTemplateImporter/1.0)',
          accept,
          'accept-encoding': 'gzip, deflate, br',
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          return done(resolve, { status, location: res.headers.location, headers: res.headers });
        }

        let stream = res;
        const enc = String(res.headers['content-encoding'] || '').toLowerCase();
        if (enc === 'gzip' || enc === 'x-gzip') stream = res.pipe(zlib.createGunzip());
        else if (enc === 'deflate') stream = res.pipe(zlib.createInflate());
        else if (enc === 'br') stream = res.pipe(zlib.createBrotliDecompress());
        else if (enc && enc !== 'identity') {
          res.resume();
          return done(reject, new FetchError('Format kompresi situs tidak didukung.'));
        }

        const chunks = [];
        let size = 0;
        stream.on('data', (c) => {
          size += c.length;
          if (size > maxBytes) {
            req.destroy();
            return done(reject, new FetchError('Halaman terlalu besar untuk diimpor.'));
          }
          chunks.push(c);
        });
        stream.on('end', () => done(resolve, { status, headers: res.headers, body: Buffer.concat(chunks) }));
        stream.on('error', () => done(reject, new FetchError('Gagal membaca respons situs.')));
        res.on('error', () => done(reject, new FetchError('Koneksi ke situs terputus.')));
      }
    );

    const timer = setTimeout(() => {
      req.destroy();
      done(reject, new FetchError('Situs terlalu lama merespons.'));
    }, TOTAL_TIMEOUT_MS);

    req.on('error', (e) => done(reject, e instanceof FetchError ? e : new FetchError(e.cause instanceof FetchError ? e.cause.message : 'Tidak bisa terhubung ke situs.')));
    req.end();
  });
}

// Mengambil teks dari sebuah URL dengan batas ukuran, jenis konten, dan jumlah redirect.
async function fetchText(input, { maxBytes, accept, typeRe }) {
  let u = parseUrl(input);
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const r = await requestOnce(u, { maxBytes, accept });
    if (r.location) {
      if (i === MAX_REDIRECTS) throw new FetchError('Terlalu banyak pengalihan (redirect).');
      u = parseUrl(r.location, u); // diperiksa ulang: redirect tidak boleh mengarah ke alamat internal
      continue;
    }
    if (r.status < 200 || r.status >= 300) throw new FetchError(`Situs membalas dengan status ${r.status}.`);
    const type = String(r.headers['content-type'] || '').toLowerCase();
    if (typeRe && !typeRe.test(type)) throw new FetchError('Isi dari alamat itu bukan jenis yang diharapkan.');
    const charset = (type.match(/charset=["']?([\w-]+)/) || [])[1] || 'utf-8';
    let text;
    try {
      text = new TextDecoder(charset).decode(r.body);
    } catch {
      text = new TextDecoder('utf-8').decode(r.body);
    }
    return { text, finalUrl: u.toString() };
  }
  throw new FetchError('Gagal mengambil halaman.');
}

module.exports = { fetchText, parseUrl, isBlockedIp, FetchError };
