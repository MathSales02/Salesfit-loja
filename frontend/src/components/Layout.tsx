import { Link, Outlet, ScrollRestoration } from 'react-router';

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <p className="bg-raised px-5 py-1.5 text-center text-sm">Demonstração: nenhum valor é cobrado.</p>
      <header className="mx-auto flex w-full max-w-5xl justify-center px-5 py-4 md:justify-start md:py-5">
        <Link to="/" className="flex items-center gap-2 text-xl md:gap-3 font-bold tracking-tight">
          <img src="/icon.svg" alt="" className="size-9 md:size-10" />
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
