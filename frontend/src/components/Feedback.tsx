import { Button } from './Button';

export function Loading({ label }: { label: string }) {
  return (
    <p role="status" className="flex items-center gap-3 py-16 text-muted">
      <span aria-hidden className="size-5 animate-spin rounded-full border-2 border-line border-t-ember" />
      {label}
    </p>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="py-16">
      <p className="mb-5 text-lg">{message}</p>
      <Button variant="secondary" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  );
}

export function Alert({ children }: { children: string }) {
  return (
    <p role="alert" className="border-l-4 border-bad bg-bad/5 px-4 py-3 text-bad">
      {children}
    </p>
  );
}
