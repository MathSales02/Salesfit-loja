import { useId } from 'react';

const plateHeights = [112, 88, 64];

/** Ilustração do plano: quanto maior a duração, mais anilhas na barra. */
export function Barbell({ months, className = '' }: { months: number; className?: string }) {
  // Um id por desenho: com ids repetidos, esconder o primeiro apagaria a cor de todos.
  const id = useId();
  const plates = months >= 6 ? 3 : months >= 3 ? 2 : 1;

  return (
    <svg viewBox="0 0 240 140" aria-hidden className={className}>
      <defs>
        <linearGradient id={`${id}-plate`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dcff70" />
          <stop offset="1" stopColor="#7f9f24" />
        </linearGradient>
        <linearGradient id={`${id}-bar`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d4d4d4" />
          <stop offset="1" stopColor="#6b6b6b" />
        </linearGradient>
      </defs>
      <rect x="8" y="65" width="224" height="10" rx="5" fill={`url(#${id}-bar)`} />
      {plateHeights.slice(0, plates).map((height, index) => {
        const offset = 30 + index * 24;
        return (
          <g key={height} fill={`url(#${id}-plate)`}>
            <rect x={120 - offset - 20} y={70 - height / 2} width="20" height={height} rx="8" />
            <rect x={120 + offset} y={70 - height / 2} width="20" height={height} rx="8" />
          </g>
        );
      })}
    </svg>
  );
}
