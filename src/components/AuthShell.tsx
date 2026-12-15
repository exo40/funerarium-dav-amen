import { Logo } from './Logo';

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1fr_1fr]">
      <section className="flex flex-col items-center justify-center gap-5 border-b-4 border-gold bg-brand-900 px-8 py-10 text-center text-white lg:border-b-0 lg:border-r-4">
        <Logo size={132} />
        <h1 className="font-serif text-3xl font-bold tracking-wide !text-white sm:text-4xl">FUNÉRARIUM DAV-AMEN</h1>
        <p className="max-w-sm text-sm text-white/85">
          Plateforme de solidarité et de gestion des cotisations funéraires des enseignants.
        </p>
      </section>
      <section className="flex items-center justify-center px-4 py-10">
        <div className="card w-full max-w-md p-7">{children}</div>
      </section>
    </main>
  );
}
