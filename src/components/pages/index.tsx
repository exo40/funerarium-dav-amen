import { notFound } from 'next/navigation';
import type { CurrentUser } from '@/lib/session';
import { EventsList, EventDetail, MyContributions, Notifications, Profile, Dossier, EventHistory, type SP } from './common';
import { AdminEvents, AdminEventDetail, AdminAe, AdminWorkshops, AdminRoles, AdminAudit, AdminParams } from './admin';
import { AePromotion, AeCotisations, Comptabilite, Documents, TeachersList } from './roles';

export async function resolvePage(user: CurrentUser, slug: string[], sp: SP) {
  const [k, id] = slug;
  const r = user.role;
  if (k === 'notifications') return <Notifications user={user} sp={sp} />;
  if ((r === 'enseignant' || r === 'ae') && k === 'profil') return <Profile user={user} sp={sp} />;

  switch (r) {
    case 'enseignant':
      if (k === 'evenements') return id ? <EventDetail user={user} id={id} sp={sp} /> : <EventsList base="/enseignant" sp={sp} />;
      if (k === 'cotisations') return <MyContributions user={user} />;
      break;
    case 'ae':
      if (k === 'evenements') return id ? <EventDetail user={user} id={id} sp={sp} /> : <EventsList base="/ae" sp={sp} />;
      if (k === 'cotisations') return <AeCotisations user={user} sp={sp} />;
      if (k === 'promotion') return <AePromotion user={user} sp={sp} />;
      break;
    case 'admin':
      if (k === 'evenements') return id ? <AdminEventDetail id={id} sp={sp} /> : <AdminEvents sp={sp} />;
      if (k === 'affectation-ae') return <AdminAe sp={sp} />;
      if (k === 'ateliers') return <AdminWorkshops sp={sp} />;
      if (k === 'roles') return <AdminRoles sp={sp} />;
      if (k === 'audit') return <AdminAudit />;
      if (k === 'parametres') return <AdminParams />;
      break;
    case 'comptable':
      if (k === 'comptabilite') return <Comptabilite sp={sp} />;
      if (k === 'documents') return <Documents sp={sp} />;
      if (k === 'historique') return id ? <Dossier id={id} showLog={false} /> : <EventHistory base="/comptable/historique" title="Historique" statuts={['prelevements_termines', 'archive']} />;
      if (k === 'enseignants') return <TeachersList sp={sp} />;
      break;
    case 'direction':
      if (k === 'evenements') return id ? <AdminEventDetail id={id} sp={sp} base="/direction" /> : <AdminEvents sp={sp} base="/direction" />;
      if (k === 'archives') return id ? <Dossier id={id} /> : <EventHistory base="/direction/archives" title="Archives" statuts={['prelevements_termines', 'archive']} />;
      break;
  }
  notFound();
}
