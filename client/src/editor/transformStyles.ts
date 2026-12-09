type Css = Record<string, string>;

const ROTATE_RE = /^(-?\d+(?:\.\d+)?)deg$/;
const SCALE_RE = /^(-?1) (-?1)$/;

export function rotationOf(styles: Css): number {
  const m = ROTATE_RE.exec(styles.rotate ?? '');
  return m ? parseFloat(m[1]) : 0;
}

export function flipOf(styles: Css): { x: boolean; y: boolean } {
  const m = SCALE_RE.exec(styles.scale ?? '');
  return { x: m ? m[1] === '-1' : false, y: m ? m[2] === '-1' : false };
}

export const rotateValue = (deg: number) => (deg === 0 ? '' : `${deg}deg`);
export const scaleValue = (flipX: boolean, flipY: boolean) =>
  !flipX && !flipY ? '' : `${flipX ? -1 : 1} ${flipY ? -1 : 1}`;

export function applyTransformStyles(out: Css): void {
  const rot = rotationOf(out);
  const flip = flipOf(out);
  delete out.rotate;
  delete out.scale;

  const parts = [out.transform];
  if (rot) parts.push(`rotate(${rot}deg)`);
  if (flip.x || flip.y) parts.push(`scale(${flip.x ? -1 : 1}, ${flip.y ? -1 : 1})`);
  const joined = parts.filter(Boolean).join(' ');
  if (joined) out.transform = joined;
}
