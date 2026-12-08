import { redirect } from 'next/navigation';

export default async function OldMohallaLink({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/admin?m=${(await params).id}`);
}
