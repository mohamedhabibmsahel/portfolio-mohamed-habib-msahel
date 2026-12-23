import type { Metadata } from 'next';
import Link from 'next/link';
import TerminalHome from '@/components/TerminalHome';

export const metadata: Metadata = {
  title: 'HabibOS terminal — Mohamed Habib Msahel',
  description: 'The interactive terminal version of Mohamed Habib Msahel’s portfolio.',
  alternates: { canonical: '/portfolio-mohamed-habib-msahel/terminal' },
};

export default function TerminalPage() {
  return (
    <>
      <TerminalHome />
      <noscript>
        <p style={{ padding: 24 }}>
          The terminal needs JavaScript. <Link href="/">Go to the main site</Link>
        </p>
      </noscript>
    </>
  );
}
