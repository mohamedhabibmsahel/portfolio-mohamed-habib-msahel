import type { Metadata } from 'next';
import Link from 'next/link';
import { CASE_STUDIES } from '@/data/case-studies';
import './projects.css';

/**
 * Server component on purpose. The terminal at /terminal is client-rendered, so a
 * crawler sees almost nothing there; these pages are the part of the site a
 * search engine can actually read.
 */

export const metadata: Metadata = {
  title: 'Projects — Mohamed Habib Msahel',
  description:
    'Case studies from five Flutter applications and four Node.js backends built at Microzed, four of them published on the App Store.',
  alternates: { canonical: '/portfolio-mohamed-habib-msahel/projects/' },
  openGraph: {
    title: 'Projects — Mohamed Habib Msahel',
    description:
      'Case studies from five Flutter applications and four Node.js backends, four published on the App Store.',
    url: 'https://mohamedhabibmsahel.github.io/portfolio-mohamed-habib-msahel/projects/',
    type: 'website',
  },
};

export default function ProjectsIndex() {
  return (
    <div className="cs">
      <div className="cs-shell">
        <nav className="cs-top" aria-label="Breadcrumb">
          <span className="cs-brand">
            <b>habib</b>@portfolio:~/projects
          </span>
          <Link href="/">← Home</Link>
        </nav>

        <main>
          <p className="cs-kicker">Case studies</p>
          <h1>Projects</h1>
          <p className="cs-tagline">
            Five Flutter applications and four Node.js backends built at Microzed for the
            Le&nbsp;Bosphore group — four of them published on the App Store. Every figure
            below is measured from the repository it describes.
          </p>

          <ol className="cs-list">
            {CASE_STUDIES.map((c) => (
              <li key={c.slug} className="cs-item">
                <Link href={`/projects/${c.slug}`}>
                  <span className="cs-item-title">{c.title}</span>
                  <span className="cs-item-year">
                    {c.appStore ? <span className="cs-shipped">App&nbsp;Store</span> : c.period}
                  </span>
                  <span className="cs-item-desc">{c.tagline}</span>
                </Link>
              </li>
            ))}
          </ol>

          <footer className="cs-foot">
            Mohamed Habib Msahel, Flutter &amp; Node.js developer in Tunis. Available for freelance projects:{' '}
            <a href="mailto:msahel.medhabib@gmail.com">msahel.medhabib@gmail.com</a>
          </footer>
        </main>
      </div>
    </div>
  );
}
