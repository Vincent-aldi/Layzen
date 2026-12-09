const SRC_RE = /^(https?:\/\/|\/(?!\/)|data:image\/(png|jpe?g|gif|webp);base64,)/i;

export const isSafeSrc = (src: string) => SRC_RE.test(src.trim());

export function safeCssValue(v: unknown): v is string {
  if (typeof v !== 'string' || v.length > 2000) return false;
  const stripped = v.replace(/url\(\s*(?:"[^"]*"|'[^']*'|[^)]*)\s*\)/gi, 'url()');
  if (/[{};<>\\]/.test(stripped) || /\/\*|\*\//.test(stripped)) return false;
  if (/expression\s*\(|javascript:|@import|behavior\s*:|-moz-binding/i.test(v)) return false;
  for (const m of v.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)) {
    if (!/^(https?:\/\/|\/(?!\/)|#|data:image\/(png|jpe?g|gif|webp);base64,)/i.test(m[2].trim())) return false;
  }
  return true;
}

export function cleanStyles(
  styles: Record<string, string>,
  onDrop: (key: string, value: string) => void
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(styles)) {
    if (/^[a-zA-Z]{1,40}$/.test(k) && safeCssValue(v)) out[k] = v;
    else onDrop(k, v);
  }
  return out;
}
