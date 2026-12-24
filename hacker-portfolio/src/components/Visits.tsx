'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { visit } from '@/lib/visits';

/** Counts each page opened, including moves between pages that do not reload the site. */
export default function Visits() {
  const path = usePathname();
  useEffect(() => {
    const t = setTimeout(() => visit(path), 300); // the new page's title is set by then
    return () => clearTimeout(t);
  }, [path]);
  return null;
}
