import { Link, Outlet, ScrollRestoration } from 'react-router';

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <p className="bg-mist px-5 py-2 text-center text-sm">
        Projeto de demonstração. Pagamentos em ambiente de testes: nenhum valor é cobrado.
      </p>
      <header className="mx-auto w-full max-w-5xl px-5 py-5">
        <Link to="/" className="inline-flex items-center gap-3 text-xl font-bold tracking-tight">
          <img src="/icon.svg" alt="" className="size-10" />
          SalesFit
        </Link>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-20">
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}
