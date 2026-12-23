import type { Metadata } from 'next';
import HomePage from '@/components/home/HomePage';

export const metadata: Metadata = {
  alternates: {
    canonical: '/portfolio-mohamed-habib-msahel/',
    languages: {
      en: '/portfolio-mohamed-habib-msahel/',
      fr: '/portfolio-mohamed-habib-msahel/fr',
    },
  },
};

export default function Home() {
  return <HomePage lang="en" />;
}
