import type { MetadataRoute } from 'next';
import { CASE_STUDIES } from '@/data/case-studies';

const SITE = 'https://mohamedhabibmsahel.github.io/portfolio-mohamed-habib-msahel';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: `${SITE}/`, lastModified: now, changeFrequency: 'monthly', priority: 1 },
    { url: `${SITE}/town`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE}/fr`, lastModified: now, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE}/projects/`, lastModified: now, changeFrequency: 'monthly', priority: 0.9 },
    ...CASE_STUDIES.map((c) => ({
      url: `${SITE}/projects/${c.slug}/`,
      lastModified: now,
      changeFrequency: 'yearly' as const,
      priority: 0.8,
    })),
  ];
}
