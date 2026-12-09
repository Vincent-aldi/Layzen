import { useUi } from './uiStore';

export default function Guides() {
  const guides = useUi((s) => s.guides);
  if (guides.length === 0) return null;

  return (
    <>
      {guides.map((g, i) => (
        <div
          key={i}
          aria-hidden
          style={{
            position: 'fixed',
            left: g.orient === 'v' ? g.pos - 0.5 : g.from,
            top: g.orient === 'v' ? g.from : g.pos - 0.5,
            width: g.orient === 'v' ? 1 : g.to - g.from,
            height: g.orient === 'v' ? g.to - g.from : 1,
            background: '#f43f5e',
            pointerEvents: 'none',
            zIndex: 40,
          }}
        />
      ))}
    </>
  );
}
