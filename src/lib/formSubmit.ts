import { startTransition, type FormEvent } from 'react';

/** Envoie le formulaire à l'action serveur SANS que React ne le réinitialise (les champs restent remplis en cas d'erreur). */
export function keepForm(action: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
}
