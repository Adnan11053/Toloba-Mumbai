import { iconImage } from '@/lib/iconArt';

const SIZES: Record<string, [number, boolean]> = {
  '192': [192, false],
  '512': [512, false],
  'maskable-512': [512, true],
};

export function generateStaticParams() {
  return Object.keys(SIZES).map((size) => ({ size }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const cfg = SIZES[(await params).size];
  if (!cfg) return new Response('Not found', { status: 404 });
  return iconImage(cfg[0], cfg[1]);
}
