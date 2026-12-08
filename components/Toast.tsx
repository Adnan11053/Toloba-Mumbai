'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export function useToast() {
  const [toast, setToast] = useState<{ text: string; err?: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((text: string, err = false) => {
    setToast({ text, err });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), err ? 4500 : 2400);
  }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const node = toast ? <div className={'toast' + (toast.err ? ' err' : '')} role="status">{toast.text}</div> : null;
  return { show, node };
}
