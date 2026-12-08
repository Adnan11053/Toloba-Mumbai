import { currentUser } from '@/lib/auth';
import { templateWorkbook } from '@/lib/importer';

export async function GET() {
  const user = await currentUser();
  if (!user || user.role !== 'superadmin') return new Response('Not allowed', { status: 403 });
  return new Response(new Uint8Array(templateWorkbook()), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="member-list-template.xlsx"',
    },
  });
}
