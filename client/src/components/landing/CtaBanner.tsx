import { FOCUS } from './styles';
import Reveal from './Reveal';
import { $t } from '../../i18n/index';

export default function CtaBanner({ onRegister }: { onRegister: () => void }) {
  return (
    <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
      <Reveal>
      <div className="lz-cta flex flex-col items-start justify-between gap-6 rounded-3xl px-8 py-12 sm:flex-row sm:items-center sm:px-12">
        <div aria-hidden className="lz-orb lz-drift-a -right-10 -top-16 h-56 w-56 bg-white/15 blur-[50px]" />
        <div aria-hidden className="lz-orb lz-drift-b -bottom-20 left-1/3 h-48 w-48 bg-[#3b82f6]/30 blur-[60px]" />
        <div className="relative">
          <h2 className="m-0 max-w-sm text-3xl font-semibold leading-snug">
            {$t('Siap Membangun Website Impianmu?')}
          </h2>
          <p className="m-0 mt-3 max-w-md text-sm text-white/85">
            {$t('Bergabunglah dengan ribuan kreator lainnya dan mulai membuat website profesionalmu.')}
          </p>
        </div>
        <button
          onClick={onRegister}
          className={`lz-btn relative h-12 shrink-0 rounded-full bg-[#f3efff] px-8 text-sm font-semibold text-[#5b2fd6] hover:bg-white ${FOCUS}`}
        >
          {$t('Mulai Sekarang')}
        </button>
      </div>
      </Reveal>
    </section>
  );
}