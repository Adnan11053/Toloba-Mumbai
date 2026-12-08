'use client';

import { useEffect } from 'react';
import { X, ExternalLink } from 'lucide-react';

export default function ImageViewer({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="viewer" onClick={onClose}>
      <div className="viewer-top" onClick={(e) => e.stopPropagation()}>
        <div className="who"><b>{title}</b><span>Payment screenshot</span></div>
        <a className="btn btn-ghost-dark icon-btn" href={url} target="_blank" rel="noreferrer" title="Open original"><ExternalLink /></a>
        <button className="btn btn-ghost-dark icon-btn" onClick={onClose} aria-label="Close"><X /></button>
      </div>
      <div className="viewer-img"><img src={url} alt="Payment screenshot" onClick={(e) => e.stopPropagation()} /></div>
    </div>
  );
}
