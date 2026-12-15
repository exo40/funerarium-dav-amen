'use client';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="card max-w-md p-8 text-center">
        <h1 className="text-3xl font-bold">Une erreur est survenue</h1>
        <p className="mt-2 text-sm text-ink-soft">Rien n’a été perdu. Réessayez, et si le problème continue, prévenez l’administration.</p>
        <button onClick={reset} className="btn-primary mt-6">Réessayer</button>
      </div>
    </main>
  );
}
