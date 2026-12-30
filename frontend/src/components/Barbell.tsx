const plateHeights = [112, 88, 64];

/** Ilustração do plano: quanto maior a duração, mais anilhas na barra. */
export function Barbell({ months, className = '' }: { months: number; className?: string }) {
  const plates = months >= 6 ? 3 : months >= 3 ? 2 : 1;

  return (
    <svg viewBox="0 0 240 140" aria-hidden className={className}>
      <defs>
        <linearGradient id="plate" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#0369a1" />
        </linearGradient>
        <linearGradient id="bar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dbe7ef" />
          <stop offset="1" stopColor="#8aa3b5" />
        </linearGradient>
      </defs>
      <rect x="8" y="65" width="224" height="10" rx="5" fill="url(#bar)" />
      {plateHeights.slice(0, plates).map((height, index) => {
        const offset = 30 + index * 24;
        return (
          <g key={height} fill="url(#plate)">
            <rect x={120 - offset - 20} y={70 - height / 2} width="20" height={height} rx="8" />
            <rect x={120 + offset} y={70 - height / 2} width="20" height={height} rx="8" />
          </g>
        );
      })}
    </svg>
  );
}
