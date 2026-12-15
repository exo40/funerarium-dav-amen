'use client';
import { useRef } from 'react';
import { setDeduction } from '@/app/(app)/actions';

export function DeductCheck({ id, checked, status, label, path }: { id: string; checked: boolean; status: string; label: string; path: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const st = useRef<HTMLInputElement>(null);
  return (
    <form ref={ref} action={setDeduction} className="flex items-center gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="path" value={path} />
      <input type="hidden" name="statut" ref={st} defaultValue="preleve" />
      <input type="checkbox" checked={checked} disabled={checked} aria-label={`Prélèvement effectué : ${label}`} className="h-5 w-5 accent-brand-900"
        onChange={() => { if (confirm(`Confirmer que la retenue a réellement été effectuée sur le salaire ?\n${label}`)) { st.current!.value = 'preleve'; ref.current?.requestSubmit(); } }} />
      {status === 'en_attente' && (
        <button type="button" className="text-xs font-semibold text-red-800 underline"
          onClick={() => { if (confirm(`Marquer comme NON prélevé ?\n${label}`)) { st.current!.value = 'non_preleve'; ref.current?.requestSubmit(); } }}>
          Non prélevé
        </button>
      )}
    </form>
  );
}
