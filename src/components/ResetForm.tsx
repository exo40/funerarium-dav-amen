'use client';
import { useActionState } from 'react';
import { updatePassword } from '@/app/(auth)/actions';
import { keepForm } from '@/lib/formSubmit';
import { SubmitButton } from './SubmitButton';
import { FormMessage } from './FormMessage';
import { PasswordInput } from './PasswordInput';

export function ResetForm() {
  const [state, action, pending] = useActionState(updatePassword, null);
  return (
    <form onSubmit={keepForm(action)} className="space-y-4" noValidate>
      <div>
        <label htmlFor="password" className="label">Nouveau mot de passe</label>
        <PasswordInput autoComplete="new-password" />
      </div>
      <div>
        <label htmlFor="confirm" className="label">Confirmer</label>
        <PasswordInput name="confirm" autoComplete="new-password" />
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Enregistrer</SubmitButton>
    </form>
  );
}
