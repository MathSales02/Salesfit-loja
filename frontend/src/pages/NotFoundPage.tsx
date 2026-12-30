import { Link } from 'react-router';
import { buttonStyles } from '../components/Button';

export function NotFoundPage() {
  return (
    <div className="py-16">
      <title>Página não encontrada | SalesFit</title>
      <h1 className="mb-6 text-4xl">Página não encontrada</h1>
      <Link to="/" className={buttonStyles.primary}>
        Ver os planos
      </Link>
    </div>
  );
}
