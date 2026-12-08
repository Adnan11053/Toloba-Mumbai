import { ImageResponse } from 'next/og';

export function iconImage(size: number, maskable = false) {
  const pad = maskable ? size * 0.2 : 0;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#141413' }}>
        <div style={{ display: 'flex', fontSize: (size - pad * 2) * 0.56, fontWeight: 700, color: '#ffffff', letterSpacing: '-0.04em' }}>T</div>
      </div>
    ),
    { width: size, height: size },
  );
}
