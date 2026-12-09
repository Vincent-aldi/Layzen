import { useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { BORDER, FOCUS } from './styles';

export interface AccordionEntry {
  q: string;
  a: ReactNode;
}

export default function Accordion({ items }: { items: AccordionEntry[] }) {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="grid gap-3">
      {items.map((it, i) => {
        const isOpen = open === i;
        return (
          <div key={it.q} className={`lz-card rounded-2xl ${BORDER} ${isOpen ? 'bg-[#7b5cf5]/5' : ''}`}>
            <h3 className="m-0">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`acc-${i}`}
                id={`acc-btn-${i}`}
                onClick={() => setOpen(isOpen ? null : i)}
                className={`flex w-full items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left text-sm font-semibold ${FOCUS}`}
              >
                {it.q}
                <ChevronDown
                  size={18}
                  className={`shrink-0 text-[#a591ff] transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </h3>
            <div
              id={`acc-${i}`}
              role="region"
              aria-labelledby={`acc-btn-${i}`}
              inert={!isOpen}
              className={`grid transition-[grid-template-rows] duration-300 ease-out ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
            >
              <div className="overflow-hidden">
                <div className="px-5 pb-4 text-sm leading-relaxed text-white/75">{it.a}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
