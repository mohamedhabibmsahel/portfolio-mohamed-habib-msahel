import type { Metadata } from 'next';
import Link from 'next/link';
import { share } from '@/data/share';

const TOWN = '/portfolio-mohamed-habib-msahel/town';
const title = 'The 3D town — Mohamed Habib Msahel';

/** The town took the terminal's place; links to the old address still arrive. */
export const metadata: Metadata = {
  title,
  robots: { index: false },
  alternates: { canonical: TOWN },
  ...share('/town', title, 'Explore Mohamed Habib Msahel’s apps as a small 3D town: one building per project.'),
};

export default function TerminalMoved() {
  return (
    <>
      <meta httpEquiv="refresh" content={`0;url=${TOWN}`} />
      <p style={{ padding: 24 }}><Link href="/town">Open the 3D town</Link></p>
    </>
  );
}
