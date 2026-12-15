import type { FormState } from '@/app/(auth)/actions';

export function FormMessage({ state }: { state: FormState }) {
  if (!state) return null;
  if (state.error) return <p role="alert" className="notice-error">{state.error}</p>;
  if (state.success) return <p role="status" className="notice-ok">{state.success}</p>;
  return null;
}
