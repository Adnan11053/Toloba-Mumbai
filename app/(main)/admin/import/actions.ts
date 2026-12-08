'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { parseWorkbook, importRows, ImportSummary } from '@/lib/importer';

export type ImportState = { error?: string; summary?: ImportSummary };

export async function runImport(_p: ImportState, form: FormData): Promise<ImportState> {
  await requireAdmin();
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose an Excel file first.' };
  try {
    const { rows, errors } = parseWorkbook(await file.arrayBuffer());
    if (!rows.length) return { error: errors.join(' ') || 'No rows found in the file.' };
    const summary = await importRows(rows, errors);
    revalidatePath('/admin', 'layout');
    return { summary };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
