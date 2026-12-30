/** Uma barra por semana do plano: mostra a duração e a progressão de relance. */
export function WeekBars({ months }: { months: number }) {
  const weeks = months * 4;
  return (
    <div aria-hidden className="flex h-16 items-end gap-1">
      {Array.from({ length: weeks }, (_, week) => (
        <span
          key={week}
          className="w-1.5 bg-ember-soft"
          // Sobe por três semanas e alivia na quarta, como num ciclo de treino.
          style={{ height: `${25 + (week / 24) * 50 + (week % 4 === 3 ? -10 : (week % 4) * 8)}%` }}
        />
      ))}
    </div>
  );
}
