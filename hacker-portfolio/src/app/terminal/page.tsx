import type { Metadata } from 'next';
import Link from 'next/link';

const TOWN = '/portfolio-mohamed-habib-msahel/town';

/** The town took the terminal's place; links to the old address still arrive. */
export const metadata: Metadata = {
  title: 'The 3D town — Mohamed Habib Msahel',
  robots: { index: false },
  alternates: { canonical: TOWN },
};

export default function TerminalMoved() {
  return (
    <>
      <meta httpEquiv="refresh" content={`0;url=${TOWN}`} />
      <p style={{ padding: 24 }}><Link href="/town">Open the 3D town</Link></p>
    </>
  );
}
