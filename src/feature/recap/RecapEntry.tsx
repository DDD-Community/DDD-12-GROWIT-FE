'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { appBridge } from '@/shared/lib/appBridge';

const entryEnabled = process.env.NEXT_PUBLIC_RECAP_ENTRY_ENABLED === 'true';
const entrySessionKey = 'growit-recap-skipped-v1';

export function RecapEntry({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isHome = pathname === '/home' || pathname === '/home/';
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!entryEnabled || !isHome) return;

    if (!appBridge.isInApp()) {
      setChecked(true);
      return;
    }

    const url = new URL(window.location.href);
    const skipped = url.searchParams.get('recap') === 'skip';
    let alreadySkipped = false;

    try {
      alreadySkipped = sessionStorage.getItem(entrySessionKey) === '1';
      if (skipped) {
        sessionStorage.setItem(entrySessionKey, '1');
        url.searchParams.delete('recap');
        window.history.replaceState(window.history.state, '', url);
      }
    } catch {
      // The explicit skip URL also works with browser storage disabled.
    }

    if (skipped || alreadySkipped) {
      setChecked(true);
    } else {
      window.location.replace('/recap/index.html?intro=1');
    }
  }, [isHome]);

  // Wait for WebView detection before Home's auth provider sends READY.
  return entryEnabled && isHome && !checked ? null : children;
}
