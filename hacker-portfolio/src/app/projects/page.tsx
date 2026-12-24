import type { Metadata } from 'next';
import Link from 'next/link';
import { CASE_STUDIES } from '@/data/case-studies';
import { PROJECTS } from '@/data/portfolio';
import { EMAIL } from '@/data/home';
import '@fontsource-variable/instrument-sans/wdth.css';
import './projects.css';

/**
 * Server component on purpose. The terminal at /terminal is client-rendered, so a
 * crawler sees almost nothing there; these pages are the part of the site a
 * search engine can actually read.
 */

export const metadata: Metadata = {
  title: 'Projects — Mohamed Habib Msahel',
  description:
    'Case studies from six Flutter applications and five Node.js backends built at Microzed, five of them published on the App Store.',
  alternates: { canonical: '/portfolio-mohamed-habib-msahel/projects/' },
  openGraph: {
    title: 'Projects — Mohamed Habib Msahel',
    description:
      'Case studies from six Flutter applications and five Node.js backends, five published on the App Store.',
    url: 'https://mohamedhabibmsahel.github.io/portfolio-mohamed-habib-msahel/projects/',
    type: 'website',
  },
};

export default function ProjectsIndex() {
  return (
    <div className="cs">
      <header className="cs-head">
        <nav className="cs-top">
          <Link href="/">Mohamed Habib Msahel</Link>
          <Link href="/">Home</Link>
        </nav>
        <h1>Projects</h1>
        <p className="cs-tagline">
          Six Flutter applications and five Node.js backends built at Microzed for the
          Le&nbsp;Bosphore group, five of them published on the App Store. Every figure
          is measured from the repository it describes.
        </p>
      </header>
      <main>
        <ol className="cs-list">
          {CASE_STUDIES.map((c) => {
            const media = PROJECTS.find((p) => p.id === c.projectId)?.media;
            return (
              <li key={c.slug} className="cs-item">
                <Link href={`/projects/${c.slug}`}>
                  {media?.type === 'image' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={media.url} alt="" width={84} height={84} />
                  ) : (
                    <span className="cs-noicon" aria-hidden="true">API</span>
                  )}
                  <span className="cs-item-title">{c.title}</span>
                  <span className="cs-item-year">{c.playStore ? 'App Store, Google Play' : c.appStore ? 'App Store' : c.period}</span>
                  <span className="cs-item-desc">{c.tagline}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </main>
      <footer className="cs-foot">
        <p>Available for freelance projects: <a href={`mailto:${EMAIL}`}>{EMAIL}</a></p>
        <Link href="/">Home</Link>
      </footer>
    </div>
  );
}
