'use client';
import { useFormStatus } from 'react-dom';

/** <button> de formulaire : se désactive et affiche un état d'attente pendant l'envoi. */
export function Pending({ children, className = '', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} disabled={pending || rest.disabled} aria-busy={pending} className={`${className} ${pending ? 'opacity-70' : ''}`}>
      {pending && <span className="spin" aria-hidden />}
      {children}
    </button>
  );
}
