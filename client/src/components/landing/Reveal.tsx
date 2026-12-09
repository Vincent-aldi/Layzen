import { useRef } from 'react';
import type { CSSProperties, ElementType, ReactNode } from 'react';
import { useReveal } from './useLandingFx';

interface Props {
  as?: ElementType;
  delay?: number; 
  className?: string;
  children: ReactNode;
}

export default function Reveal({ as: Tag = 'div', delay = 0, className = '', children }: Props) {
  const ref = useRef<HTMLElement>(null);
  useReveal(ref);
  return (
    <Tag ref={ref} className={`lz-reveal ${className}`} style={{ '--d': `${delay}ms` } as CSSProperties}>
      {children}
    </Tag>
  );
}