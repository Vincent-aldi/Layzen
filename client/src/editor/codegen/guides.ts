import type { CodeOptions, TargetId } from './types';
import { $t } from '../../i18n/index';

export interface GuideStep {
  title: string;
  body?: string;
  code?: string;
}

export interface Guide {
  intro: string;
  steps: GuideStep[];
  notes: string[];
}

const ASSET_NOTE =
  $t('Gambar dan font dari pustaka aset hanya bisa dipakai di luar Layzen jika kamu memakai tombol Unduh ZIP: berkas aslinya ikut dimasukkan ke folder aset.');
const STATIC_NOTE =
  $t('Hasil ekspor adalah tampilan statis. Interaksi seperti klik tombol, formulir, atau data dari API ditambahkan sendiri di kode.');
const FREE_NOTE =
  $t('Elemen berposisi bebas memakai position: absolute. Induknya otomatis diberi position: relative.');

export function guideFor(target: TargetId, o: CodeOptions, files: string[]): Guide {
  const list = files.join('\n');
  const ts = o.typescript;
  const common = [ASSET_NOTE, STATIC_NOTE, FREE_NOTE];

  switch (target) {
    case 'html':
      return {
        intro: $t('Halaman statis murni. Tidak perlu Node.js atau proses build.'),
        steps: [
          { title: $t('Unduh ZIP'), body: $t('Klik tombol Unduh, lalu ekstrak. Folder berisi index.html, style.css, dan folder assets.') },
          { title: $t('Buka di browser'), body: $t('Klik dua kali index.html. Untuk hasil terbaik gunakan ekstensi Live Server di VS Code.') },
          { title: $t('Publikasikan'), body: $t('Unggah seluruh folder ke hosting statis seperti Netlify, Vercel, Cloudflare Pages, atau GitHub Pages.') },
        ],
        notes: [
          $t('Mode "Fragmen body" cocok jika kamu hanya ingin menempelkan bagian <body> dan CSS ke halaman yang sudah ada.'),
          ...common,
        ],
      };

    case 'javascript':
      return {
        intro: $t('HTML kosong dengan <div id="app">, lalu main.js membangun elemen lewat DOM API.'),
        steps: [
          { title: $t('Unduh ZIP dan ekstrak'), body: $t('Berisi index.html, main.js, style.css, dan folder assets.') },
          { title: $t('Buka index.html'), body: $t('Tidak perlu build. Ubah isi main.js untuk menambah perilaku, misalnya addEventListener pada tombol.') },
          { title: $t('Contoh menambah klik'), code: "const tombol = document.querySelector('.cta-utama');\ntombol?.addEventListener('click', () => alert('Halo!'));" },
        ],
        notes: [$t('Nama kelas mengikuti nama elemen di Layzen, jadi mudah dicari lewat querySelector.'), ...common],
      };

    case 'typescript':
      return {
        intro: $t('Proyek Vite (vanilla-ts). main.ts membangun elemen dengan fungsi h() yang bertipe.'),
        steps: [
          { title: $t('Buat proyek Vite'), code: 'npm create vite@latest nama-proyek -- --template vanilla-ts\ncd nama-proyek\nnpm install' },
          { title: $t('Salin berkas hasil ekspor'), body: $t('Timpa file berikut (Unduh ZIP sudah memakai susunan folder yang sama):'), code: list },
          { title: $t('Bersihkan bawaan template'), body: $t('Hapus src/counter.ts dan src/typescript.svg yang tidak terpakai.') },
          { title: $t('Jalankan'), code: 'npm run dev      # pengembangan\nnpm run build    # hasil produksi ke folder dist' },
        ],
        notes: common,
      };

    case 'react':
      return {
        intro: $t('Komponen {0} untuk proyek Vite + React.{1}', ts ? 'TSX' : 'JSX', o.split ? ' Tiap bagian utama dipisah menjadi komponen di src/components.' : ''),
        steps: [
          { title: $t('Buat proyek'), code: `npm create vite@latest nama-proyek -- --template ${ts ? 'react-ts' : 'react'}\ncd nama-proyek\nnpm install` },
          { title: $t('Salin berkas hasil ekspor'), body: 'Timpa/tambahkan file berikut:', code: list },
          { title: $t('Hapus CSS bawaan'), body: $t('Buka src/main.{0} lalu hapus baris import \'./index.css\'. Hapus juga src/App.css. CSS bawaan template ikut menata body dan bisa merusak tampilan.', ts ? 'tsx' : 'jsx') },
          { title: $t('Jalankan'), code: 'npm run dev' },
        ],
        notes: [$t('Komponen ini statis. Ubah teks menjadi props atau state sesuai kebutuhan.'), ...common],
      };

    case 'next':
      return {
        intro: $t('Next.js App Router ({0}). Halaman ada di app/page.{1}.', ts ? 'TypeScript' : 'JavaScript', ts ? 'tsx' : 'jsx'),
        steps: [
          { title: $t('Buat proyek'), code: `npx create-next-app@latest nama-proyek\n# pilih App Router: Yes, TypeScript: ${ts ? 'Yes' : 'No'}\ncd nama-proyek` },
          { title: $t('Salin berkas hasil ekspor'), body: 'Timpa/tambahkan file berikut:', code: list },
          { title: $t('Perhatikan globals.css'), body: $t('app/globals.css ditimpa. Jika proyekmu memakai Tailwind, tambahkan kembali baris @import "tailwindcss"; di paling atas.') },
          { title: $t('Jalankan'), code: 'npm run dev      # pengembangan\nnpm run build    # produksi' },
        ],
        notes: [
          $t('Gambar memakai <img> biasa agar hasilnya sama dengan desain. Ganti ke next/image jika ingin optimasi otomatis.'),
          ...common,
        ],
      };

    case 'vue':
      return {
        intro: `Single File Component Vue 3 (<template> + <style>).${o.split ? $t(' Tiap bagian utama dipisah di src/components.') : ''}`,
        steps: [
          { title: $t('Buat proyek'), code: `npm create vue@latest nama-proyek\n# TypeScript: ${ts ? 'Yes' : 'No'}\ncd nama-proyek\nnpm install` },
          { title: $t('Salin berkas hasil ekspor'), body: 'Timpa/tambahkan file berikut:', code: list },
          { title: $t('Hapus CSS bawaan'), body: $t('Di src/main.{0} hapus import CSS template (import \'./assets/main.css\'). Style desain sudah ada di dalam App.vue.', ts ? 'ts' : 'js') },
          { title: $t('Jalankan'), code: 'npm run dev' },
        ],
        notes: common,
      };

    case 'nuxt':
      return {
        intro: $t('Nuxt 4: app/app.vue memuat seluruh halaman. Komponen di app/components otomatis dikenali tanpa import.'),
        steps: [
          { title: $t('Buat proyek'), code: 'npm create nuxt@latest nama-proyek\ncd nama-proyek\nnpm install' },
          { title: $t('Salin berkas hasil ekspor'), body: 'Timpa/tambahkan file berikut:', code: list },
          { title: $t('Jalankan'), code: 'npm run dev' },
        ],
        notes: [
          $t('Nuxt 3 tidak memakai folder app/. Letakkan app.vue dan components/ langsung di akar proyek.'),
          $t('Jika proyek memakai <NuxtPage />, pindahkan isi template ke pages/index.vue.'),
          ...common,
        ],
      };

    case 'svelte':
      return {
        intro: $t('SvelteKit{0}. Halaman ada di src/routes/+page.svelte.', ts ? ' (TypeScript)' : ''),
        steps: [
          { title: $t('Buat proyek'), code: 'npx sv create nama-proyek\ncd nama-proyek\nnpm install' },
          { title: $t('Salin berkas hasil ekspor'), body: $t('Timpa/tambahkan file berikut. Gambar dan font ada di folder static/assets:'), code: list },
          { title: $t('Jalankan'), code: 'npm run dev' },
        ],
        notes: [$t('CSS dimuat global lewat src/lib/layzen.css agar aturan responsif dan reset tetap berlaku.'), ...common],
      };

    case 'astro':
      return {
        intro: $t('Halaman Astro lengkap (src/pages/index.astro). Tidak mengirim JavaScript ke browser kecuali kamu menambahkannya.'),
        steps: [
          { title: $t('Buat proyek'), code: 'npm create astro@latest nama-proyek\ncd nama-proyek' },
          { title: $t('Salin berkas hasil ekspor'), body: 'Timpa/tambahkan file berikut:', code: list },
          { title: $t('Jalankan'), code: 'npm run dev' },
        ],
        notes: common,
      };

    case 'angular':
      return {
        intro: $t('Komponen standalone Angular 20 atau lebih baru: app.ts, app.html, dan styles.css global.'),
        steps: [
          { title: $t('Buat proyek'), code: 'npm install -g @angular/cli\nng new nama-proyek --style=css\ncd nama-proyek' },
          { title: $t('Salin berkas hasil ekspor'), body: 'Timpa file berikut:', code: list },
          { title: $t('Jalankan'), code: 'ng serve' },
        ],
        notes: [
          $t('Angular 19 ke bawah memakai nama berkas app.component.ts/.html dan kelas AppComponent. Ganti nama sesuai versi, dan tambahkan standalone: true bila perlu.'),
          $t('Jika ada src/app/app.spec.ts bawaan yang gagal, perbarui atau hapus.'),
          ...common,
        ],
      };
  }
}

// Tag HTML di teks biasa harus dibungkus kode agar tidak hilang saat Markdown dirender
const tagsToCode = (t: string) => t.replace(/<[^>]+>/g, (m) => `\`${m}\``);

export function guideMarkdown(g: Guide, label: string): string {
  const steps = g.steps
    .map((s, i) => {
      const body = s.body ? `\n${tagsToCode(s.body)}\n` : '';
      const code = s.code ? `\n\`\`\`\n${s.code}\n\`\`\`\n` : '';
      return `### ${i + 1}. ${s.title}\n${body}${code}`;
    })
    .join('\n');
  return `# Panduan ${label}\n\n${tagsToCode(g.intro)}\n\n${steps}\n## Catatan\n\n${g.notes.map((n) => `- ${tagsToCode(n)}`).join('\n')}\n`;
}
