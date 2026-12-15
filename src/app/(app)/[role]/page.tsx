import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/session';
import { isRole, ROLE_HOME } from '@/lib/roles';
import { TeacherDashboard } from '@/components/dashboards/TeacherDashboard';
import { AdminDashboard } from '@/components/dashboards/AdminDashboard';
import { AeDashboard } from '@/components/dashboards/AeDashboard';
import { ComptableDashboard } from '@/components/dashboards/ComptableDashboard';
import { DirectionDashboard } from '@/components/dashboards/DirectionDashboard';

export default async function RoleHome({ params }: { params: Promise<{ role: string }> }) {
  const { role } = await params;
  const user = await requireUser();
  // Un utilisateur n'accède qu'à l'espace de son rôle (la RLS protège aussi les données)
  if (!isRole(role) || role !== user.role) redirect(ROLE_HOME[user.role]);

  switch (role) {
    case 'enseignant': return <TeacherDashboard user={user} />;
    case 'admin': return <AdminDashboard user={user} />;
    case 'ae': return <AeDashboard user={user} />;
    case 'comptable': return <ComptableDashboard user={user} />;
    case 'direction': return <DirectionDashboard user={user} />;
  }
}
