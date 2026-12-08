import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import TopBar from '@/components/TopBar';
import { requireUser } from '@/lib/auth';

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const path = (await headers()).get('x-pathname') ?? '';
  if (user.must_change_password && !path.startsWith('/account')) redirect('/account?first=1');
  return (
    <>
      <TopBar user={user} />
      <main className="page">{children}</main>
    </>
  );
}
