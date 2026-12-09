export const SITE = {
  name: 'Layzen',
  // TODO: ganti dengan alamat email dukungan yang sebenarnya
  supportEmail: 'support@layzen.app',
};

// Alamat halaman publik. Memakai hash (#/...) seperti #admin dan #reset=, jadi tidak perlu router
// atau pengaturan server tambahan.
export const ROUTES = {
  docs: '#/dokumentasi',
  roadmap: '#/roadmap',
  support: '#/support',
} as const;
