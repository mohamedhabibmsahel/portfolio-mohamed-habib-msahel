import type { Metadata } from 'next';
import HomePage from '@/components/home/HomePage';

const title = 'Mohamed Habib Msahel — Développeur Flutter & Node.js freelance';
const description =
  'Développeur mobile freelance à Tunis : applications Flutter pour iOS et Android, API Node.js. Quatre applications publiées sur l’App Store.';

export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: '/portfolio-mohamed-habib-msahel/fr',
    languages: {
      en: '/portfolio-mohamed-habib-msahel/',
      fr: '/portfolio-mohamed-habib-msahel/fr',
    },
  },
  openGraph: {
    title,
    description,
    url: '/portfolio-mohamed-habib-msahel/fr',
    images: [{ url: '/portfolio-mohamed-habib-msahel/assets/og-card.png', width: 1200, height: 627 }],
    locale: 'fr_FR',
    type: 'website',
  },
};

export default function HomeFr() {
  return <HomePage lang="fr" />;
}
