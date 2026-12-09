# Layzen

Platform visual untuk merancang website dan mengekspor kode HTML/CSS. Frontend React + TypeScript (Vite), backend Node.js (Express), database PostgreSQL.

## Persiapan

1. Pasang Node.js LTS dan PostgreSQL.
2. Buat database: `CREATE DATABASE webbuilder;`
3. Server:
   ```bash
   cd server
   cp .env.example .env      # lalu isi nilainya
   npm install
   psql -U postgres -h localhost -p 5433 -d webbuilder -f schema.sql
   npm run dev
   ```
4. Client:
   ```bash
   cd client
   cp .env.example .env.local   # isi VITE_GOOGLE_CLIENT_ID jika memakai login Google
   npm install
   npm run dev
   ```
5. Buka http://localhost:5173

## Menambah template dari link atau ZIP (admin)

Di Admin → Manajemen Template → **Tambah Template** ada tiga cara:

1. **Buat sendiri**: template kosong yang langsung dibuka di editor.
2. **Dari link**: server mengambil HTML dan stylesheet halaman (hanya http/https, tanpa port khusus, dan alamat internal/IP privat ditolak, termasuk lewat redirect dan DNS), lalu browser admin mengubahnya menjadi template.
3. **Dari ZIP**: berkas dibaca langsung di browser (tidak diunggah ke server). ZIP harus memuat `index.html`; CSS dan gambar di dalamnya ikut dibaca. Gambar besar dikompres otomatis agar muat.

Semua hasil impor disimpan sebagai **draf**. Admin melihat pratinjau dan daftar peringatan sebelum menyimpan, lalu merapikannya di editor sebelum menerbitkan.

Batasan: hanya elemen yang didukung editor (container, heading, teks, tombol, gambar, SVG) yang terbawa. Skrip, form, video, dan animasi dilewati. Gambar latar dari CSS tidak ikut terbawa. Situs yang dirender penuh oleh JavaScript sering menghasilkan impor kosong. Pastikan Anda berhak memakai desain yang diimpor.

Untuk database lama, jalankan `server/migrations/006_template_source.sql` (menambah kolom `source_type` dan `source_url`).

## Database lama

Jalankan berkas di `server/migrations/` sesuai urutan nomor yang belum pernah dijalankan:

```bash
psql -v ON_ERROR_STOP=1 -U postgres -h localhost -p 5433 -d webbuilder -f server/migrations/003_email_lowercase.sql
```

## Catatan keamanan

- Jangan commit `server/.env` atau `client/.env.local`.
- Saat produksi: `NODE_ENV=production`, isi `CORS_ORIGIN`, aktifkan HTTPS, dan isi `TRUST_PROXY` jika memakai reverse proxy.
# Layzen
