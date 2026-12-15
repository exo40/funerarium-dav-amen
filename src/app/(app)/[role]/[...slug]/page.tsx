import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/session';
import { isRole, ROLE_HOME } from '@/lib/roles';
import { resolvePage } from '@/components/pages';

export default async function RolePage({ params, searchParams }: {
  params: Promise<{ role: string; slug: string[] }>; searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { role, slug } = await params;
  const user = await requireUser();
  if (!isRole(role) || role !== user.role) redirect(ROLE_HOME[user.role]);
  return resolvePage(user, slug, await searchParams);
}
