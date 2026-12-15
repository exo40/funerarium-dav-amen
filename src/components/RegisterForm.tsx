'use client';
import { useActionState, useMemo, useState } from 'react';
import { signUp } from '@/app/(auth)/actions';
import { keepForm } from '@/lib/formSubmit';
import { SubmitButton } from './SubmitButton';
import { FormMessage } from './FormMessage';
import { PasswordInput } from './PasswordInput';
import { NIVEAU_LABEL } from '@/lib/format';

export type WorkshopOption = {
  id: number; nom: string; category_id: number;
  promotions: { id: number; niveau: string }[];
};

const ORDER = ['seconde', 'premiere', 'terminale'];

export function RegisterForm({ workshops }: { workshops: WorkshopOption[] }) {
  const [state, action, pending] = useActionState(signUp, null);
  const [category, setCategory] = useState<number | ''>('');
  const [workshopId, setWorkshopId] = useState<number | ''>('');

  const filtered = useMemo(() => workshops.filter((w) => w.category_id === category), [workshops, category]);
  const promos = useMemo(
    () => (workshops.find((w) => w.id === workshopId)?.promotions ?? [])
      .slice().sort((a, b) => ORDER.indexOf(a.niveau) - ORDER.indexOf(b.niveau)),
    [workshops, workshopId],
  );

  return (
    <form onSubmit={keepForm(action)} className="space-y-4" noValidate>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="nom" className="label">Nom</label>
          <input id="nom" name="nom" required autoComplete="family-name" className="input" />
        </div>
        <div>
          <label htmlFor="prenom" className="label">Prénom</label>
          <input id="prenom" name="prenom" required autoComplete="given-name" className="input" />
        </div>
      </div>

      <div>
        <label htmlFor="email" className="label">Adresse email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="input" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="telephone" className="label">Téléphone</label>
          <input id="telephone" name="telephone" type="tel" required autoComplete="tel" placeholder="+229 …" className="input" />
        </div>
        <div>
          <label htmlFor="whatsapp" className="label">Numéro WhatsApp</label>
          <input id="whatsapp" name="whatsapp" type="tel" placeholder="Identique si vide" className="input" />
        </div>
      </div>

      <div>
        <label htmlFor="categorie" className="label">Catégorie d’enseignement</label>
        <select id="categorie" required className="input" value={category}
                onChange={(e) => { setCategory(e.target.value ? Number(e.target.value) : ''); setWorkshopId(''); }}>
          <option value="">Choisir…</option>
          <option value="1">Enseignement général</option>
          <option value="2">Enseignement technique</option>
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="atelier" className="label">Atelier ou filière</label>
          <select id="atelier" required className="input" value={workshopId} disabled={!category}
                  onChange={(e) => setWorkshopId(e.target.value ? Number(e.target.value) : '')}>
            <option value="">Choisir…</option>
            {filtered.map((w) => <option key={w.id} value={w.id}>{w.nom}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="promotion_id" className="label">Promotion</label>
          <select key={String(workshopId)} id="promotion_id" name="promotion_id" required className="input" disabled={!workshopId} defaultValue="">
            <option value="">Choisir…</option>
            {promos.map((p) => <option key={p.id} value={p.id}>{NIVEAU_LABEL[p.niveau]}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="password" className="label">Mot de passe</label>
        <PasswordInput autoComplete="new-password" />
        <p className="hint">8 caractères minimum.</p>
      </div>
      <div>
        <label htmlFor="confirm" className="label">Confirmer le mot de passe</label>
        <PasswordInput name="confirm" autoComplete="new-password" />
      </div>

      <p className="notice">Votre compte sera activé après vérification de vos informations par l’administration.</p>
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Créer mon compte</SubmitButton>
    </form>
  );
}
