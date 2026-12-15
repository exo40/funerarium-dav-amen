'use client';
import { useActionState } from 'react';
import { requestPasswordReset } from '@/app/(auth)/actions';
import { keepForm } from '@/lib/formSubmit';
import { SubmitButton } from './SubmitButton';
import { FormMessage } from './FormMessage';

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  return (
    <form onSubmit={keepForm(action)} className="space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="label">Adresse email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="input" />
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Envoyer le lien</SubmitButton>
    </form>
  );
}
