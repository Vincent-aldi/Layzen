// Membuat akun admin. Jalankan dari folder server:  node scripts/createAdmin.js
// Kata sandi diketik tanpa tampil di layar. Untuk otomasi, isi ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const readline = require('readline');
const bcrypt = require('bcrypt');
const pool = require('../db');

const isEmail = (v) => v.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const isStrong = (v) => v.length >= 8 && Buffer.byteLength(v) <= 72 && /[A-Za-z]/.test(v) && /\d/.test(v);

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: !!process.stdin.isTTY,
    });
    rl.stdoutMuted = false;
    rl._writeToOutput = (s) => {
      // Saat disembunyikan, hanya baris baru yang ditampilkan
      rl.output.write(rl.stdoutMuted && s !== '\r\n' && s !== '\n' ? '' : s);
    };
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
    rl.stdoutMuted = hidden;
  });
}

async function main() {
  const username = (process.env.ADMIN_USERNAME || (await ask('Nama admin: '))).trim();
  const email = (process.env.ADMIN_EMAIL || (await ask('Email admin: '))).trim().toLowerCase();
  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    password = await ask('Kata sandi (min 8 karakter, huruf dan angka): ', true);
    const again = await ask('Ulangi kata sandi: ', true);
    if (password !== again) throw new Error('Kata sandi tidak sama.');
  }

  if (!username || username.length > 50) throw new Error('Nama wajib diisi (maksimal 50 karakter).');
  if (!isEmail(email)) throw new Error('Format email tidak valid.');
  if (!isStrong(password)) throw new Error('Kata sandi minimal 8 karakter, dengan huruf dan angka (maksimal 72 byte).');

  const hash = await bcrypt.hash(password, 10);
  try {
    const r = await pool.query(
      'INSERT INTO admin (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, email',
      [username, email, hash]
    );
    console.log(`Admin dibuat: ${r.rows[0].email} (id ${r.rows[0].id})`);
  } catch (e) {
    if (e.code === '23505') throw new Error('Nama atau email admin itu sudah dipakai.');
    throw e;
  }
}

main()
  .catch((e) => {
    console.error('Gagal: ' + e.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
