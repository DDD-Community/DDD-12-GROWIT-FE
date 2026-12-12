'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { appBridge } from '@/shared/lib/appBridge';

const enabled = process.env.NEXT_PUBLIC_RECAP_ENTRY_ENABLED === 'true';
const homePreference = 'growit-opened-home-v1';

export function RecapEntry({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isEntry = enabled && (pathname === '/home' || pathname === '/home/');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isEntry) return;
    if (!appBridge.isInApp()) {
      setReady(true);
      return;
    }

    const url = new URL(window.location.href);
    let showGrowit = url.searchParams.get('view') === 'growit';
    try {
      if (showGrowit) sessionStorage.setItem(homePreference, '1');
      showGrowit ||= sessionStorage.getItem(homePreference) === '1';
    } catch {
      // A direct request for the Growit home also works without session storage.
    }

    if (showGrowit) setReady(true);
    else window.location.replace('/recap/index.html?intro=1');
  }, [isEntry]);

  // Decide what to show before the Growit home starts its authentication flow.
  return isEntry && !ready ? null : children;
}
