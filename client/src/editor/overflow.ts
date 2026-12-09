// Deteksi elemen yang keluar dari lebar kertas (Tablet/Mobile) di canvas.

const TOLERANCE = 1.5; // px layar; mengabaikan selisih pembulatan

export function measureOverflow(paper: HTMLElement): string[] {
  const pr = paper.getBoundingClientRect();
  const out: string[] = [];
  paper.querySelectorAll<HTMLElement>('[data-node-id]').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    if (r.right <= pr.right + TOLERANCE && r.left >= pr.left - TOLERANCE) return;
    for (let p = el.parentElement; p && p !== paper; p = p.parentElement) {
      const ox = getComputedStyle(p).overflowX;
      if (ox !== 'visible') return;
    }
    const id = el.getAttribute('data-node-id');
    if (id) out.push(id);
  });
  return out;
}
