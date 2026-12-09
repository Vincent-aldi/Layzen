import { $t } from '../../i18n/index';
// Seluruh isi halaman publik ada di sini. Ubah teks di berkas ini, tanpa menyentuh tampilan.
/* ---------- Dokumentasi ---------- */

export type DocBlock =
  | { t: 'p'; text: string }
  | { t: 'ul'; items: string[] }
  | { t: 'ol'; items: string[] }
  | { t: 'tip'; text: string }
  | { t: 'keys'; rows: [string, string][] };

export interface DocSection {
  id: string;
  title: string;
  blocks: DocBlock[];
}

export const DOCS: DocSection[] = [
  {
    id: 'memulai',
    title: $t('Memulai'),
    blocks: [
      { t: 'p', text: $t('Layzen berjalan di browser, jadi tidak ada yang perlu dipasang. Cukup buat akun lalu mulai merancang.') },
      {
        t: 'ol',
        items: [
          $t('Klik Register, lalu daftar dengan email atau akun Google. Jika sudah punya akun, klik Masuk.'),
          $t('Di dashboard, pilih cara memulai: kanvas kosong, template siap pakai, atau impor HTML / CSS yang sudah kamu punya.'),
          $t('Proyek terbuka di editor. Perubahanmu tersimpan otomatis.'),
        ],
      },
      { t: 'tip', text: $t('Lupa kata sandi? Pilih opsi lupa kata sandi di halaman masuk. Tautan untuk membuat kata sandi baru dikirim ke emailmu.') },
    ],
  },
  {
    id: 'dashboard',
    title: $t('Mengenal Dashboard'),
    blocks: [
      { t: 'p', text: $t('Dashboard adalah pusat semua proyekmu. Menu di sisi kiri berisi:') },
      {
        t: 'ul',
        items: [
          $t('Beranda: ringkasan dan jalan pintas untuk melanjutkan pekerjaan.'),
          $t('Semua proyek: daftar proyekmu. Buka, ganti nama, atau hapus dari sini.'),
          $t('Template: galeri template siap pakai yang bisa langsung kamu gunakan.'),
          $t('Asset: gambar dan font milikmu, serta pustaka aset bawaan Layzen.'),
          $t('Sampah: proyek yang dihapus disimpan sementara di sini dan bisa dipulihkan selama masa tenggang yang tertera pada tiap item.'),
          $t('Pengaturan: profil dan preferensi akunmu.'),
        ],
      },
    ],
  },
  {
    id: 'editor',
    title: $t('Mengenal Editor'),
    blocks: [
      { t: 'p', text: $t('Editor terbagi menjadi tiga area.') },
      {
        t: 'ul',
        items: [
          $t('Panel kiri: Elemen, Komponen, Aset, dan Template, tempat kamu mengambil bahan untuk disusun.'),
          $t('Kanvas di tengah: hasil desain yang tampil langsung. Atur zoom dan pilih ukuran layar Desktop, Tablet, atau Mobile dari bilah di atas kanvas.'),
          $t('Panel kanan: tab Properti untuk mengubah tampilan elemen yang dipilih, dan tab Kode untuk mengekspor desain menjadi kode program.'),
        ],
      },
      { t: 'p', text: $t('Di bilah atas ada nama proyek dan tombol Pratinjau, yang membuka hasil desainmu sebagai halaman web biasa di tab baru.') },
    ],
  },
  {
    id: 'elemen',
    title: $t('Menyusun Elemen'),
    blocks: [
      {
        t: 'p',
        text: $t('Seret elemen dari tab Elemen ke kanvas atau ke panel Layer. Elemen yang tersedia: Flexbox, Grid 2, 3, dan 4 kolom, Section, Navbar, Judul, Teks, Tombol, Gambar, Hero, dan Footer.'),
      },
      {
        t: 'ul',
        items: [
          $t('Panel Layer menampilkan pohon elemen. Seret untuk mengubah urutan atau memindahkan elemen ke dalam induk lain.'),
          $t('Klik elemen di kanvas, lalu ubah warna, ukuran, jarak, tipografi, dan lainnya di panel Properti.'),
          $t('Klik dua kali pada teks untuk menyuntingnya langsung di kanvas.'),
          $t('Bagian Posisi di panel Properti melepas elemen dari alur halaman dan meletakkannya bebas pada koordinat tertentu. Garis bantu dan snap membantu merapikan letaknya.'),
        ],
      },
    ],
  },
  {
    id: 'responsif',
    title: $t('Desain Responsif'),
    blocks: [
      { t: 'p', text: $t('Layzen memakai pendekatan desktop-first. Apa yang kamu atur di Desktop menjadi dasar untuk semua ukuran layar.') },
      {
        t: 'ul',
        items: [
          $t('Pindah ke Tablet atau Mobile lewat bilah di atas kanvas, lalu ubah properti. Perubahan hanya menimpa ukuran itu.'),
          $t('Tablet berlaku untuk lebar layar sampai 1024 px, Mobile sampai 640 px. Di kode hasil ekspor, ini menjadi aturan @media max-width.'),
          $t('Properti yang berbeda dari ukuran di atasnya ditandai warna aksen. Klik tanda ↺ untuk mengembalikannya.'),
          $t('Elemen juga bisa disembunyikan di ukuran layar tertentu.'),
        ],
      },
    ],
  },
  {
    id: 'aset',
    title: $t('Aset dan Font'),
    blocks: [
      { t: 'p', text: $t('Tab Aset di editor berisi pustaka gambar bawaan dan unggahan milikmu. Seret gambar ke kanvas, atau pilih elemen Gambar lalu ganti sumbernya.') },
      {
        t: 'ul',
        items: [
          $t('Unggah gambarmu sendiri lewat menu Asset di dashboard.'),
          $t('Font Google populer sudah tersedia, misalnya Inter, Poppins, Roboto, dan Montserrat.'),
          $t('Font lain bisa ditambahkan dari Google Fonts, atau unggah berkas font sendiri (.woff2, .woff, .ttf, atau .otf, maksimal 2 MB).'),
        ],
      },
    ],
  },
  {
    id: 'template',
    title: $t('Template dan Komponen'),
    blocks: [
      { t: 'p', text: $t('Template adalah halaman utuh yang bisa dijadikan titik awal. Pilih di menu Template pada dashboard lalu klik Gunakan, sebuah proyek baru akan dibuat dari template itu.') },
      { t: 'p', text: $t('Komponen adalah potongan siap pakai, misalnya bagian hero atau kartu. Ambil dari tab Komponen di editor dan sesuaikan sesuai kebutuhan.') },
    ],
  },
  {
    id: 'impor',
    title: $t('Impor HTML / CSS'),
    blocks: [
      { t: 'p', text: $t('Sudah punya halaman HTML? Pilih Impor HTML / CSS di dashboard, lalu tempelkan kode atau unggah berkasnya. Layzen menerjemahkannya menjadi elemen yang bisa kamu edit secara visual.') },
      { t: 'tip', text: $t('Efek hover, transisi, dan animasi pada CSS tidak ikut diimpor. Periksa hasilnya di kanvas dan sesuaikan seperlunya.') },
    ],
  },
  {
    id: 'ekspor',
    title: $t('Ekspor Kode'),
    blocks: [
      { t: 'p', text: $t('Buka tab Kode di panel kanan, lalu pilih format yang kamu butuhkan.') },
      {
        t: 'ul',
        items: [
          $t('Web dasar: HTML + CSS, JavaScript, dan TypeScript (Vite).'),
          $t('Framework: React, Next.js, Vue.js, Nuxt, Svelte (SvelteKit), Astro, dan Angular.'),
          $t('Opsi: TypeScript atau JavaScript, pisahkan tiap bagian menjadi komponen, dan nama kelas yang rapi mengikuti nama elemen.'),
        ],
      },
      {
        t: 'ol',
        items: [
          $t('Pilih format di dropdown. Kode tampil per berkas, lengkap dengan lokasi tujuannya.'),
          $t('Klik ikon salin untuk menyalin satu berkas, atau ikon unduh untuk mendapat ZIP lengkap beserta gambar, font, dan PANDUAN.md.'),
          $t('Klik ikon buku di panel untuk membaca langkah memasang kode itu di proyek framework pilihanmu.'),
        ],
      },
      { t: 'tip', text: $t('Gambar dan font dari pustaka aset hanya ikut jika kamu memakai Unduh ZIP. Kode yang disalin langsung masih menunjuk ke aset di dalam Layzen.') },
    ],
  },
  {
    id: 'pintasan',
    title: $t('Pintasan Keyboard'),
    blocks: [
      { t: 'p', text: $t('Gunakan Cmd di Mac sebagai pengganti Ctrl.') },
      {
        t: 'keys',
        rows: [
          ['Ctrl + S', $t('Simpan sekarang')],
          ['Ctrl + Z', $t('Urungkan')],
          [$t('Ctrl + Shift + Z atau Ctrl + Y'), $t('Ulangi')],
          ['Ctrl + D', $t('Gandakan elemen')],
          ['Ctrl + C / X / V', $t('Salin, potong, tempel elemen')],
          [$t('Delete atau Backspace'), $t('Hapus elemen terpilih')],
          ['Esc', $t('Batalkan pilihan')],
          [$t('Tombol panah'), $t('Geser elemen berposisi bebas (tambah Shift untuk 10 px)')],
          [$t('[ dan ]'), $t('Kirim ke belakang dan bawa ke depan')],
          ['Alt + ↑ / ↓', $t('Naikkan atau turunkan urutan elemen')],
        ],
      },
    ],
  },
];

/* ---------- Roadmap ---------- */

export interface RoadmapItem {
  title: string;
  desc: string;
}

export const ROADMAP = {
  released: [
    { title: $t('Editor visual drag & drop'), desc: $t('Susun elemen di kanvas, lengkap dengan panel Layer, undo/redo, snap, dan garis bantu.') },
    { title: $t('Desain responsif'), desc: $t('Atur tampilan terpisah untuk Desktop, Tablet, dan Mobile.') },
    { title: $t('Pustaka komponen, aset, dan font'), desc: $t('Komponen siap pakai, pustaka gambar, Google Fonts, dan unggah font sendiri.') },
    { title: $t('Galeri template dan impor HTML / CSS'), desc: $t('Mulai dari template atau bawa halaman yang sudah ada ke editor.') },
    { title: $t('Ekspor kode ke 10 format'), desc: $t('HTML, JavaScript, TypeScript, React, Next.js, Vue, Nuxt, Svelte, Astro, dan Angular.') },
  ],
  // CATATAN: bagian di bawah adalah usulan awal. Sesuaikan dengan rencana pengembangan yang sebenarnya.
  progress: [
    { title: $t('Pusat bantuan'), desc: $t('Dokumentasi, FAQ, dan halaman dukungan untuk membantu pengguna baru.') },
  ],
  planned: [
    { title: $t('Animasi dan interaksi elemen'), desc: $t('Atur efek hover, transisi, dan animasi saat scroll langsung dari editor.') },
    { title: $t('Banyak halaman dalam satu proyek'), desc: $t('Kelola beberapa halaman dan navigasi antar-halaman di satu proyek.') },
    { title: $t('Publikasi langsung'), desc: $t('Terbitkan website ke alamat sendiri tanpa perlu mengunduh kode.') },
  ],
} satisfies Record<string, RoadmapItem[]>;

/* ---------- FAQ (halaman utama) ---------- */

export const FAQ: { q: string; a: string }[] = [
  {
    q: $t('Apakah saya perlu bisa coding?'),
    a: $t('Tidak. Kamu menyusun halaman dengan drag & drop dan mengatur tampilannya lewat panel properti. Kalau nanti butuh kodenya, kamu tinggal mengekspornya.'),
  },
  {
    q: $t('Kode apa saja yang bisa diekspor?'),
    a: $t('HTML + CSS, JavaScript, TypeScript, React, Next.js, Vue.js, Nuxt, Svelte (SvelteKit), Astro, dan Angular. Setiap format dilengkapi panduan memasangnya di proyekmu.'),
  },
  {
    q: $t('Apakah desainnya otomatis responsif?'),
    a: $t('Kamu mengaturnya per ukuran layar. Desain dimulai dari Desktop, lalu kamu bisa menyesuaikan Tablet dan Mobile sendiri-sendiri. Hasilnya menjadi aturan @media di kode.'),
  },
  {
    q: $t('Bisakah saya memakai halaman yang sudah ada?'),
    a: $t('Bisa. Fitur Impor HTML / CSS di dashboard mengubah kodemu menjadi elemen yang bisa diedit secara visual. Efek hover, transisi, dan animasi belum ikut diimpor.'),
  },
  {
    q: $t('Apakah perubahan tersimpan otomatis?'),
    a: $t('Ya. Perubahan tersimpan sekitar satu detik setelah kamu berhenti mengedit. Kamu juga bisa menekan Ctrl + S kapan saja untuk menyimpan sekarang.'),
  },
  {
    q: $t('Bisakah saya memakai font dan gambar sendiri?'),
    a: $t('Bisa. Unggah gambarmu di menu Asset. Untuk font, pilih dari Google Fonts atau unggah berkas .woff2, .woff, .ttf, atau .otf dengan ukuran maksimal 2 MB.'),
  },
  {
    q: $t('Kenapa gambar tidak muncul di kode yang saya salin?'),
    a: $t('Kode yang disalin menunjuk ke aset di dalam Layzen, jadi hanya tampil di sana. Gunakan Unduh ZIP agar gambar dan font ikut dimasukkan ke dalam proyek.'),
  },
];

/* ---------- Masalah umum (halaman Support) ---------- */

export const TROUBLE: { q: string; a: string }[] = [
  {
    q: $t('Saya tidak bisa masuk'),
    a: $t('Pastikan email dan kata sandi benar. Jika lupa, gunakan opsi lupa kata sandi di halaman masuk. Kalau dulu mendaftar dengan Google, masuklah dengan tombol Google.'),
  },
  {
    q: $t('Perubahan saya belum tersimpan'),
    a: $t('Lihat status di bilah atas editor. Jika tertulis Menyimpan atau Belum tersimpan, tunggu sampai selesai dan pastikan koneksi internetmu stabil. Tekan Ctrl + S untuk menyimpan manual, dan jangan menutup tab sebelum status kembali normal.'),
  },
  {
    q: $t('Proyek saya hilang'),
    a: $t('Buka menu Sampah di dashboard. Proyek yang terhapus bisa dipulihkan dari sana selama masa tenggangnya belum habis.'),
  },
  {
    q: $t('Gambar tidak muncul pada hasil ekspor'),
    a: $t('Gunakan Unduh ZIP di tab Kode. Hanya ZIP yang menyertakan berkas gambar dan font dari pustaka aset.'),
  },
  {
    q: $t('Tampilan di tablet atau mobile berantakan'),
    a: $t('Pindah ke ukuran layar itu di bilah atas kanvas lalu sesuaikan propertinya. Properti yang sudah kamu ubah khusus untuk ukuran itu ditandai warna aksen.'),
  },
];