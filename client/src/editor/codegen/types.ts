import { $t } from '../../i18n/index';
export type TargetId =
  | 'html'
  | 'javascript'
  | 'typescript'
  | 'react'
  | 'next'
  | 'vue'
  | 'nuxt'
  | 'svelte'
  | 'astro'
  | 'angular';

export type HtmlMode = 'pages' | 'single' | 'fragment';

export interface CodeOptions {
  typescript: boolean; // berlaku untuk React, Next.js, Vue, Nuxt, SvelteKit
  split: boolean; // pisahkan tiap bagian utama menjadi komponen sendiri
  readableClasses: boolean; // nama kelas dari nama elemen (hero, judul-utama), bukan el-1a2b3c4d
  htmlMode: HtmlMode;
  title: string;
}

export const DEFAULT_OPTIONS: CodeOptions = {
  typescript: true,
  split: false,
  readableClasses: true,
  htmlMode: 'pages',
  title: $t('Website'),
};

export type FileLang = 'html' | 'css' | 'js' | 'ts' | 'tsx' | 'jsx' | 'vue' | 'svelte' | 'astro' | 'md';

export interface CodeFile {
  path: string;
  content: string;
  lang: FileLang;
}

export interface Emitted {
  files: CodeFile[];
  // Lokasi folder aset di dalam proyek dan awalan URL-nya di kode.
  // Contoh Vite/React: assetRoot 'public/', assetUrl '/' -> gambar di public/assets/images/x.png, dipanggil '/assets/images/x.png'.
  assetRoot: string;
  assetUrl: string;
}

export interface TargetInfo {
  id: TargetId;
  label: string;
  group: 'Web dasar' | 'Framework';
  hint: string;
  tsToggle: boolean;
  splitToggle: boolean;
}

export const TARGETS: TargetInfo[] = [
  { id: 'html', label: $t('HTML + CSS'), group: 'Web dasar', hint: $t('Halaman statis, tanpa build'), tsToggle: false, splitToggle: false },
  { id: 'javascript', label: $t('JavaScript'), group: 'Web dasar', hint: $t('HTML + main.js yang membangun DOM'), tsToggle: false, splitToggle: false },
  { id: 'typescript', label: $t('TypeScript (Vite)'), group: 'Web dasar', hint: $t('main.ts bertipe, dijalankan lewat Vite'), tsToggle: false, splitToggle: false },
  { id: 'react', label: $t('React'), group: 'Framework', hint: $t('Komponen JSX/TSX untuk Vite'), tsToggle: true, splitToggle: true },
  { id: 'next', label: $t('Next.js'), group: 'Framework', hint: $t('App Router (app/page)'), tsToggle: true, splitToggle: true },
  { id: 'vue', label: $t('Vue.js'), group: 'Framework', hint: $t('Single File Component (Vue 3)'), tsToggle: true, splitToggle: true },
  { id: 'nuxt', label: $t('Nuxt'), group: 'Framework', hint: $t('app.vue + components'), tsToggle: true, splitToggle: true },
  { id: 'svelte', label: $t('Svelte (SvelteKit)'), group: 'Framework', hint: $t('+page.svelte'), tsToggle: true, splitToggle: true },
  { id: 'astro', label: $t('Astro'), group: 'Framework', hint: 'index.astro', tsToggle: false, splitToggle: true },
  { id: 'angular', label: $t('Angular'), group: 'Framework', hint: $t('Komponen standalone (v20+)'), tsToggle: false, splitToggle: false },
];
