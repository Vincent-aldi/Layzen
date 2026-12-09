import { $t } from '../i18n/index';
function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <div className="p-6 text-center">
      <h3 className="mb-2 text-sm font-semibold text-ink">{title}</h3>
      <p className="text-xs leading-5 text-muted">{text}</p>
    </div>
  );
}

export function AssetsTab() {
  return (
    <ComingSoon
      title={$t('Aset & Unggahan')}
      text={$t('Unggah gambar dan ikon, lalu pakai di desain. Dikerjakan setelah galeri template.')}
    />
  );
}
