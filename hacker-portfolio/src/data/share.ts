import type { Metadata } from 'next';

const BASE = 'https://mohamedhabibmsahel.github.io/portfolio-mohamed-habib-msahel';

/**
 * The link preview of one page. A page's `openGraph` replaces the layout's
 * whole block, image included, and a page without one inherits the home page's
 * address, which is where LinkedIn then sends people. So every page that can
 * be shared spells out its own.
 *
 * `path` has no trailing slash: GitHub Pages serves /projects from
 * projects.html, and has nothing at /projects/.
 */
export function share(
  path: string,
  title: string,
  description: string,
  { locale = 'en_US', type = 'website' }: { locale?: string; type?: 'website' | 'article' } = {},
): Pick<Metadata, 'openGraph' | 'twitter'> {
  const image = {
    url: `${BASE}/assets/og-card.png`,
    width: 1200,
    height: 627,
    alt: 'Mohamed Habib Msahel — freelance Flutter and Node.js developer',
  };
  return {
    openGraph: { title, description, url: BASE + path, siteName: 'Mohamed Habib Msahel', images: [image], locale, type },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
  };
}
