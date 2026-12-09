// Template bawaan. Hanya data (tanpa database) supaya mudah diuji.
// Bagian `responsive` baru berpengaruh setelah model responsif dipasang; sebelum itu diabaikan.

const place = (w, h, bg, fg, label) =>
  `https://placehold.co/${w}x${h}/${bg}/${fg}?text=${encodeURIComponent(label).replace(/%20/g, '+')}`;

const rs = (tablet, mobile) => ({
  responsive: {
    ...(tablet ? { tablet: { styles: tablet } } : {}),
    ...(mobile ? { mobile: { styles: mobile } } : {}),
  },
});

function kit(font = 'Inter, system-ui, sans-serif') {
  let n = 0;
  const id = () => 'n' + ++n;
  const el = (type, extra) => ({ id: id(), type, ...extra });
  return {
    box: (name, styles, children = [], extra = {}) => el('container', { name, styles, children, ...extra }),
    head: (t, styles = {}, extra = {}) =>
      el('heading', { props: { text: t }, styles: { margin: '0', ...styles }, ...extra }),
    text: (t, styles = {}, extra = {}) =>
      el('text', { props: { text: t }, styles: { margin: '0', ...styles }, ...extra }),
    link: (t) =>
      el('text', {
        tag: 'a',
        props: { text: t, href: '#' },
        styles: { margin: '0', color: 'inherit', textDecoration: 'none', fontSize: '15px' },
      }),
    button: (t, styles = {}) =>
      el('button', {
        props: { text: t },
        styles: {
          padding: '12px 24px', borderRadius: '8px', border: 'none', fontFamily: 'inherit',
          fontWeight: '600', fontSize: '15px', cursor: 'pointer', ...styles,
        },
      }),
    image: (src, alt, styles = {}) => el('image', { props: { src, alt }, styles }),
    page: (children, bg = '#ffffff') => ({
      id: 'root',
      type: 'container',
      name: 'Halaman',
      styles: { fontFamily: font, color: '#111827', backgroundColor: bg, minHeight: '400px' },
      children,
    }),
  };
}

function landing() {
  const { box, head, text, link, button, page } = kit();
  const feature = (t, d) =>
    box('Kartu fitur', { padding: '28px', borderRadius: '16px', backgroundColor: '#ffffff', border: '1px solid #e5e7eb' }, [
      head(t, { fontSize: '20px', marginBottom: '8px' }, { tag: 'h3' }),
      text(d, { color: '#6b7280', lineHeight: '1.6' }),
    ]);

  return page([
    box('Navbar', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 48px' }, [
      text('Brand', { fontSize: '22px', fontWeight: '700', color: '#4f46e5' }, { name: 'Logo' }),
      box('Menu', { display: 'flex', gap: '28px', alignItems: 'center' }, [link('Fitur'), link('Harga'), link('Kontak')], rs(null, { display: 'none' })),
      button('Mulai gratis', { backgroundColor: '#4f46e5', color: '#ffffff' }),
    ], { tag: 'nav', ...rs(null, { padding: '16px 20px' }) }),

    box('Hero', {
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px',
      padding: '96px 48px', textAlign: 'center', backgroundColor: '#f5f3ff',
    }, [
      head('Bangun bisnis Anda dengan lebih cepat', { fontSize: '56px', lineHeight: '1.1', maxWidth: '760px' }, rs(null, { fontSize: '34px' })),
      text('Satu platform untuk mengelola pelanggan, penjualan, dan laporan tanpa ribet.', { fontSize: '19px', color: '#4b5563', maxWidth: '560px', lineHeight: '1.6' }),
      box('Tombol', { display: 'flex', gap: '12px' }, [
        button('Coba sekarang', { backgroundColor: '#4f46e5', color: '#ffffff' }),
        button('Lihat demo', { backgroundColor: '#ffffff', color: '#4f46e5', border: '1px solid #c7d2fe' }),
      ]),
    ], { tag: 'section', ...rs(null, { padding: '56px 20px' }) }),

    box('Fitur', { padding: '80px 48px' }, [
      head('Semua yang Anda butuhkan', { fontSize: '36px', textAlign: 'center', marginBottom: '40px' }, { tag: 'h2' }),
      box('Grid fitur', { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '24px' }, [
        feature('Cepat', 'Mulai dalam hitungan menit tanpa pengaturan rumit.'),
        feature('Aman', 'Data Anda tersimpan terenkripsi dan selalu tercadangkan.'),
        feature('Fleksibel', 'Sesuaikan dengan cara kerja tim Anda.'),
      ], rs({ gridTemplateColumns: 'repeat(2, 1fr)' }, { gridTemplateColumns: '1fr' })),
    ], { tag: 'section', ...rs(null, { padding: '48px 20px' }) }),

    box('Ajakan', {
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px',
      padding: '72px 48px', backgroundColor: '#4f46e5', color: '#ffffff', textAlign: 'center',
    }, [
      head('Siap memulai?', { fontSize: '36px' }, { tag: 'h2' }),
      text('Bergabung dengan ribuan tim yang sudah memakainya.', { opacity: '0.85' }),
      button('Daftar gratis', { backgroundColor: '#ffffff', color: '#4f46e5' }),
    ], { tag: 'section', ...rs(null, { padding: '48px 20px' }) }),

    box('Footer', { padding: '32px 48px', textAlign: 'center', color: '#6b7280', fontSize: '14px' }, [
      text('© 2026 Brand. Semua hak dilindungi.'),
    ], { tag: 'footer' }),
  ]);
}

function portfolio() {
  const { box, head, text, link, button, image, page } = kit();
  const work = (n, bg, fg) =>
    box('Karya', { display: 'flex', flexDirection: 'column', gap: '12px' }, [
      image(place(600, 420, bg, fg, `Karya ${n}`), `Karya ${n}`, { width: '100%', borderRadius: '12px', display: 'block' }),
      head(`Proyek ${n}`, { fontSize: '18px' }, { tag: 'h3' }),
      text('Identitas visual dan desain situs', { color: '#6b7280', fontSize: '14px' }),
    ]);

  return page([
    box('Header', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '28px 56px' }, [
      text('Nama Anda', { fontSize: '20px', fontWeight: '700' }, { name: 'Logo' }),
      box('Menu', { display: 'flex', gap: '28px' }, [link('Karya'), link('Tentang'), link('Kontak')], rs(null, { display: 'none' })),
    ], { tag: 'header', ...rs(null, { padding: '20px' }) }),

    box('Perkenalan', { padding: '88px 56px 72px', maxWidth: '980px' }, [
      text('Desainer & pengembang web', { color: '#6366f1', fontWeight: '600', marginBottom: '16px' }),
      head('Halo, saya membuat produk digital yang enak dipakai.', { fontSize: '60px', lineHeight: '1.08', marginBottom: '24px' }, rs(null, { fontSize: '34px' })),
      text('Saya membantu merek kecil dan startup tampil jelas lewat desain dan kode yang rapi.', { fontSize: '19px', color: '#4b5563', lineHeight: '1.6', marginBottom: '32px' }),
      button('Lihat karya saya', { backgroundColor: '#111827', color: '#ffffff', borderRadius: '999px' }),
    ], { tag: 'section', ...rs(null, { padding: '48px 20px' }) }),

    box('Karya', { padding: '24px 56px 88px' }, [
      head('Karya pilihan', { fontSize: '32px', marginBottom: '32px' }, { tag: 'h2' }),
      box('Grid karya', { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '28px' }, [
        work(1, 'e0e7ff', '4f46e5'), work(2, 'fce7f3', 'be185d'), work(3, 'dcfce7', '15803d'),
      ], rs({ gridTemplateColumns: 'repeat(2, 1fr)' }, { gridTemplateColumns: '1fr' })),
    ], { tag: 'section', ...rs(null, { padding: '16px 20px 48px' }) }),

    box('Kontak', { padding: '72px 56px', backgroundColor: '#111827', color: '#ffffff', textAlign: 'center' }, [
      head('Punya proyek? Mari bicara.', { fontSize: '34px', marginBottom: '16px' }, { tag: 'h2' }),
      button('halo@namaanda.com', { backgroundColor: '#ffffff', color: '#111827' }),
    ], { tag: 'section', ...rs(null, { padding: '48px 20px' }) }),
  ]);
}

function store() {
  const { box, head, text, link, button, image, page } = kit();
  const product = (n, price, bg, fg) =>
    box('Kartu produk', { display: 'flex', flexDirection: 'column', gap: '10px' }, [
      image(place(400, 400, bg, fg, `Produk ${n}`), `Produk ${n}`, { width: '100%', borderRadius: '12px', display: 'block' }),
      head(`Produk ${n}`, { fontSize: '16px', fontWeight: '600' }, { tag: 'h3' }),
      text(price, { fontWeight: '700', color: '#4f46e5' }),
      button('Tambah ke keranjang', { backgroundColor: '#111827', color: '#ffffff', padding: '10px 16px', fontSize: '14px' }),
    ]);

  return page([
    box('Navbar', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 40px', borderBottom: '1px solid #e5e7eb' }, [
      text('TokoKu', { fontSize: '22px', fontWeight: '800' }, { name: 'Logo' }),
      box('Menu', { display: 'flex', gap: '28px' }, [link('Beranda'), link('Produk'), link('Promo')], rs(null, { display: 'none' })),
      text('Keranjang (0)', { fontWeight: '600', fontSize: '15px' }),
    ], { tag: 'nav', ...rs(null, { padding: '14px 20px' }) }),

    box('Banner', {
      display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '16px',
      padding: '88px 40px', backgroundColor: '#111827', color: '#ffffff',
    }, [
      text('Diskon hingga 40%', { color: '#a5b4fc', fontWeight: '600' }),
      head('Koleksi terbaru sudah tiba', { fontSize: '52px', lineHeight: '1.1', maxWidth: '620px' }, rs(null, { fontSize: '32px' })),
      button('Belanja sekarang', { backgroundColor: '#ffffff', color: '#111827' }),
    ], { tag: 'section', ...rs(null, { padding: '48px 20px' }) }),

    box('Produk', { padding: '64px 40px' }, [
      head('Produk terlaris', { fontSize: '30px', marginBottom: '28px' }, { tag: 'h2' }),
      box('Grid produk', { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '24px' }, [
        product(1, 'Rp149.000', 'e0e7ff', '4f46e5'), product(2, 'Rp219.000', 'fef3c7', 'b45309'),
        product(3, 'Rp99.000', 'dcfce7', '15803d'), product(4, 'Rp179.000', 'fce7f3', 'be185d'),
      ], rs({ gridTemplateColumns: 'repeat(2, 1fr)' }, { gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px' })),
    ], { tag: 'section', ...rs(null, { padding: '40px 20px' }) }),

    box('Footer', { padding: '32px 40px', backgroundColor: '#f3f4f6', textAlign: 'center', color: '#6b7280', fontSize: '14px' }, [
      text('© 2026 TokoKu. Pengiriman ke seluruh Indonesia.'),
    ], { tag: 'footer' }),
  ]);
}

function blog() {
  const { box, head, text, link, page } = kit("Georgia, 'Times New Roman', serif");
  const post = (t, meta, excerpt) =>
    box('Artikel', { display: 'flex', flexDirection: 'column', gap: '8px', paddingBottom: '28px', borderBottom: '1px solid #e5e7eb' }, [
      text(meta, { color: '#9ca3af', fontSize: '14px', fontFamily: 'Inter, system-ui, sans-serif' }),
      head(t, { fontSize: '26px', lineHeight: '1.25' }, { tag: 'h2' }),
      text(excerpt, { color: '#4b5563', lineHeight: '1.7', fontSize: '17px' }),
      link('Baca selengkapnya'),
    ], { tag: 'article' });

  return page([
    box('Header', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '28px 40px', maxWidth: '760px', margin: '0 auto' }, [
      text('Catatan Harian', { fontSize: '22px', fontWeight: '700' }, { name: 'Logo' }),
      box('Menu', { display: 'flex', gap: '20px' }, [link('Beranda'), link('Tentang')]),
    ], { tag: 'header', ...rs(null, { padding: '20px' }) }),

    box('Judul blog', { padding: '48px 40px 24px', maxWidth: '760px', margin: '0 auto' }, [
      head('Tulisan tentang desain, kode, dan hal-hal kecil.', { fontSize: '44px', lineHeight: '1.15' }, rs(null, { fontSize: '30px' })),
    ], { tag: 'section', ...rs(null, { padding: '32px 20px 16px' }) }),

    box('Daftar artikel', { display: 'flex', flexDirection: 'column', gap: '28px', padding: '24px 40px 72px', maxWidth: '760px', margin: '0 auto' }, [
      post('Belajar membuat situs pertama', '12 Mei 2026 · 5 menit baca', 'Langkah-langkah sederhana untuk memulai, dari menentukan tujuan sampai menerbitkan halaman pertama.'),
      post('Kenapa tata letak yang rapi penting', '28 April 2026 · 4 menit baca', 'Jarak, ukuran huruf, dan warna bekerja sama membuat tulisan lebih enak dibaca.'),
      post('Catatan dari proyek terakhir', '9 April 2026 · 6 menit baca', 'Apa yang berjalan lancar, apa yang tidak, dan apa yang akan saya ubah lain kali.'),
    ], { tag: 'section', ...rs(null, { padding: '16px 20px 48px' }) }),

    box('Footer', { padding: '28px 40px', textAlign: 'center', color: '#9ca3af', fontSize: '14px', borderTop: '1px solid #e5e7eb' }, [
      text('© 2026 Catatan Harian'),
    ], { tag: 'footer' }),
  ]);
}

const SEEDS = () => [
  { name: 'Landing Page Bisnis', category: 'Landing Page', description: 'Navbar, hero, tiga fitur, ajakan bertindak, dan footer.', structure: landing() },
  { name: 'Portofolio Kreatif', category: 'Portfolio', description: 'Perkenalan besar, galeri karya tiga kolom, dan kontak.', structure: portfolio() },
  { name: 'Toko Online Dasar', category: 'E-Commerce', description: 'Banner promo dan grid produk empat kolom.', structure: store() },
  { name: 'Blog Pribadi', category: 'Blog', description: 'Tata letak teks satu kolom dengan daftar artikel.', structure: blog() },
];

module.exports = { SEEDS };
