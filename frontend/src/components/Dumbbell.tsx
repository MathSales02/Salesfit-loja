import oneMonth from '../assets/dumbbell-1.webp';
import threeMonths from '../assets/dumbbell-2.webp';
import sixMonths from '../assets/dumbbell-3.webp';

/** Ilustração 3D do plano: quanto maior a duração, mais pesos no halter. */
export function Dumbbell({ months, className = '' }: { months: number; className?: string }) {
  const image = months >= 6 ? sixMonths : months >= 3 ? threeMonths : oneMonth;

  // Decorativa (alt vazio): o nome e a duração do plano já estão em texto.
  // width e height reservam o espaço, para a página não pular quando a imagem carrega.
  return <img src={image} alt="" width={768} height={512} className={className} />;
}
