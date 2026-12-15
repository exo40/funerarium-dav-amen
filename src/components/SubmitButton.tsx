'use client';
import { useFormStatus } from 'react-dom';

export function SubmitButton({ children, className = 'btn-primary w-full', pending: p }: { children: React.ReactNode; className?: string; pending?: boolean }) {
  const { pending } = useFormStatus();
  const busy = p ?? pending;
  return (
    <button type="submit" disabled={busy} className={className}>
      {busy ? 'Veuillez patienter…' : children}
    </button>
  );
}
