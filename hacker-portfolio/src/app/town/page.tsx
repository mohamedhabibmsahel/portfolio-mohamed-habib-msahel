import type { Metadata } from 'next';
import Link from 'next/link';
import World from '@/components/world/World';
import { share } from '@/data/share';

const title = 'The 3D town — Mohamed Habib Msahel';
const description = 'Explore Mohamed Habib Msahel’s apps as a small 3D town: one building per project.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/portfolio-mohamed-habib-msahel/town' },
  ...share('/town', title, description),
};

export default function Town() {
  return (
    <>
      <World base="/portfolio-mohamed-habib-msahel" />
      <noscript>
        <p style={{ position: 'fixed', inset: 'auto 0 0', padding: 24, background: '#fbf7ef', color: '#1d2440' }}>
          The 3D town needs JavaScript. <Link href="/">Go to the main site</Link>
        </p>
      </noscript>
    </>
  );
}
