import { PageHeader } from './PageHeader';

export function ComingSoon({ title, step }: { title: string; step?: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="card p-8 text-center">
        <p className="font-semibold text-brand-900">Cet écran est prévu dans la suite du développement.</p>
        {step && <p className="mt-1 text-sm text-ink-soft">{step}</p>}
      </div>
    </>
  );
}
