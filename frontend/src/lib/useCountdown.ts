import { useEffect, useState } from 'react';
import type { WindowInfo } from './types';

/**
 * Live countdown to the window opening/closing, driven by the SERVER clock
 * (the offset between server and device time is measured once per fetch).
 */
export function useCountdown(win: WindowInfo | undefined | null) {
  const [now, setNow] = useState(() => Date.now());
  const [offset, setOffset] = useState(0);
  const [base, setBase] = useState<string | null>(null);

  if (win && win.server_time !== base) {
    // adjust state during render when new server info arrives (React-recommended pattern)
    setBase(win.server_time);
    setOffset(new Date(win.server_time).getTime() - now);
  }

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!win) return { isOpen: false, secondsToOpen: 0, secondsToClose: 0 };
  const serverNow = now + offset;
  const open = new Date(win.next_open).getTime();
  const close = new Date(win.next_close).getTime();
  return {
    isOpen: serverNow >= open && serverNow < close,
    secondsToOpen: (open - serverNow) / 1000,
    secondsToClose: (close - serverNow) / 1000,
  };
}
