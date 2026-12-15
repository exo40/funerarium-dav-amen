'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { Lock } from 'lucide-react';
import { signIn } from '@/app/(auth)/actions';
import { keepForm } from '@/lib/formSubmit';
import { SubmitButton } from './SubmitButton';
import { FormMessage } from './FormMessage';
import { PasswordInput } from './PasswordInput';

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, null);
  return (
    <form onSubmit={keepForm(action)} className="space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="label">Adresse email</label>
        <input id="email" name="email" type="email" required autoComplete="email" placeholder="exemple@email.com" className="input" />
      </div>
      <div>
        <label htmlFor="password" className="label">Mot de passe</label>
        <PasswordInput />
      </div>
      <div className="text-right">
        <Link href="/mot-de-passe-oublie" className="text-sm font-semibold text-brand-900 hover:underline">Mot de passe oublié ?</Link>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending}><Lock className="h-4 w-4" aria-hidden /> Se connecter</SubmitButton>
    </form>
  );
}
