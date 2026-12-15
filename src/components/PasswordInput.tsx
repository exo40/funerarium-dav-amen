'use client';
import { useState } from 'react';

export function PasswordInput({ name = 'password', autoComplete = 'current-password', id = name }: { name?: string; autoComplete?: string; id?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} name={name} type={show ? 'text' : 'password'} required minLength={8}
             autoComplete={autoComplete} className="input pr-24" />
      <button type="button" aria-pressed={show} onClick={() => setShow((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium text-brand-900">
        {show ? 'Masquer' : 'Afficher'}
      </button>
    </div>
  );
}
