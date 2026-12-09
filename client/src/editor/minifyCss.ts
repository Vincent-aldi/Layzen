const WS = /\s/;
const TIGHT_AFTER = '{};,:>';
const TIGHT_BEFORE = '{};,>!)';

function copyString(css: string, start: number): number {
  const q = css[start];
  let j = start + 1;
  while (j < css.length && css[j] !== q) {
    if (css[j] === '\\') j++;
    j++;
  }
  return Math.min(j + 1, css.length);
}

function copyUrl(css: string, start: number): number {
  let j = start + 4; // lewati "url("
  while (j < css.length && css[j] !== ')') {
    if (css[j] === '"' || css[j] === "'") j = copyString(css, j);
    else j++;
  }
  return Math.min(j + 1, css.length);
}

export function minifyCss(css: string): string {
  let out = '';
  let i = 0;
  const n = css.length;

  while (i < n) {
    const c = css[i];

    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end < 0 ? n : end + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      const end = copyString(css, i);
      out += css.slice(i, end);
      i = end;
      continue;
    }
    if ((c === 'u' || c === 'U') && css.slice(i, i + 4).toLowerCase() === 'url(') {
      const end = copyUrl(css, i);
      out += css.slice(i, end);
      i = end;
      continue;
    }
    if (WS.test(c)) {
      let j = i;
      while (j < n && WS.test(css[j])) j++;
      const prev = out[out.length - 1];
      const next = css[j];
      const drop = !prev || next === undefined || TIGHT_AFTER.includes(prev) || TIGHT_BEFORE.includes(next);
      if (!drop) out += ' ';
      i = j;
      continue;
    }
    if (c === '}' && out.endsWith(';')) out = out.slice(0, -1); // ";}" -> "}"
    out += c;
    i++;
  }
  return out.trim() + '\n';
}
