import { useRef } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { ACCENT, FOCUS } from './styles';
import { useTilt } from './useLandingFx';
import { $t } from '../../i18n/index';

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

function HeroIllustration({ tiltRef }: { tiltRef: RefObject<HTMLDivElement | null> }) {
  return (
    <div className="lz-zoom relative mx-auto w-full max-w-xl" style={delay(250)}>
      <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="lz-glow h-[75%] w-[85%] rounded-full bg-[#7b5cf5]/40 blur-[90px]" />
      </div>

      <div aria-hidden className="lz-orb lz-drift-b -bottom-6 -right-6 h-40 w-40 bg-[#3b82f6]/25 blur-[70px]" />
      <div aria-hidden className="lz-orb lz-drift-a -left-8 top-4 h-32 w-32 bg-[#a855f7]/25 blur-[60px]" />
      <div ref={tiltRef} className="lz-tilt relative">
        <img
          src="/hero-illustration.png"
          alt={$t('Tampilan editor Layzen')}
          className="lz-float relative w-full object-contain drop-shadow-[0_0_40px_rgba(123,92,245,0.45)]"
        />
      </div>
    </div>
  );
}

export default function Hero({ onRegister }: { onRegister: () => void }) {
  const area = useRef<HTMLElement>(null);
  const tilt = useRef<HTMLDivElement>(null);
  useTilt(area, tilt);

  return (
    <section
      ref={area}
      id="beranda"
      className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-12 sm:px-8 lg:grid-cols-2"
    >
      <div aria-hidden className="lz-orb lz-drift-a -left-24 top-10 h-72 w-72 bg-[#7b5cf5]/15 blur-[100px]" />
      <div className="relative">
        <h1 className="lz-rise m-0 text-4xl font-bold leading-tight sm:text-5xl" style={delay(100)}>
          {$t('Rancang Website Impianmu Dengan')}{' '}
          <span className="lz-shimmer">{$t('Lebih Mudah.')}</span>
        </h1>
        <p className="lz-rise mt-6 max-w-xl text-lg leading-relaxed text-white/85" style={delay(260)}>
          {$t('Layzen adalah platform visual untuk membangun website modern dengan cara yang mudah dan cepat. Seret, atur, lihat hasilnya secara langsung dan ekspor kode program siap pakai.')}
        </p>
        <div className="lz-rise" style={delay(420)}>
          <button
            onClick={onRegister}
            className={`lz-btn lz-ring mt-8 h-12 rounded-full px-8 text-sm font-medium ${ACCENT} ${FOCUS}`}
          >
            {$t('Mulai Sekarang')}
          </button>
        </div>
      </div>
      <HeroIllustration tiltRef={tilt} />
    </section>
  );
}