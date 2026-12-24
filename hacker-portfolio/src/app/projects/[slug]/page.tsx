import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CASE_STUDIES, CASE_STUDY_BY_SLUG } from '@/data/case-studies';
import { PROJECTS } from '@/data/portfolio';
import { EMAIL } from '@/data/home';
import '@fontsource-variable/instrument-sans/wdth.css';
import '../projects.css';

const SITE = 'https://mohamedhabibmsahel.github.io/portfolio-mohamed-habib-msahel';

export function generateStaticParams() {
  return CASE_STUDIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const c = CASE_STUDY_BY_SLUG[slug];
  if (!c) return {};
  const title = `${c.title} — Mohamed Habib Msahel`;
  return {
    title,
    description: c.tagline,
    alternates: { canonical: `/portfolio-mohamed-habib-msahel/projects/${c.slug}/` },
    openGraph: {
      title,
      description: c.tagline,
      url: `${SITE}/projects/${c.slug}/`,
      type: 'article',
    },
  };
}

export default async function CaseStudyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const c = CASE_STUDY_BY_SLUG[slug];
  if (!c) notFound();
  const media = PROJECTS.find((p) => p.id === c.projectId)?.media;
  const icon = media?.type === 'image' ? media.url : null;

  // Described, not asserted: a crawler reading this gets the same claims a
  // person does, in a form it can resolve.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: c.title,
    abstract: c.tagline,
    author: { '@type': 'Person', name: 'Mohamed Habib Msahel' },
    programmingLanguage: c.stack.flatMap((s) => s.items),
    ...(c.appStore ? { codeRepository: undefined, url: c.appStore } : {}),
  };

  return (
    <div className="cs">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <main>
        <article>
          <header className={`cs-head is-${c.projectId}`}>
            <nav className="cs-top">
              <Link href="/">Mohamed Habib Msahel</Link>
              <Link href="/projects">All projects</Link>
            </nav>
            <div className="cs-title">
              <div>
                <h1>{c.title}</h1>
                <p className="cs-tagline">{c.tagline}</p>
                <p className="cs-meta"><span>{c.role}</span><span>{c.period}</span></p>
                {c.appStore && (
                  <div className="cs-actions">
                    <a className="cs-btn cs-btn-primary" href={c.appStore} target="_blank" rel="noreferrer">
                      View on the App Store ↗
                    </a>
                    {c.playStore && (
                      <a className="cs-btn" href={c.playStore} target="_blank" rel="noreferrer">
                        View on Google Play ↗
                      </a>
                    )}
                  </div>
                )}
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {icon && <img src={icon} alt="" width={168} height={168} />}
            </div>
          </header>

          <dl className="cs-facts">
            {c.facts.map((f) => (
              <div className="cs-fact" key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>

          <div className="cs-body">
            <section><h2>Context</h2><div><p>{c.context}</p></div></section>
            <section><h2>The problem</h2><div><p>{c.problem}</p></div></section>
            <section>
              <h2>Approach</h2>
              <div>
                {c.approach.map((a) => (
                  <div key={a.heading}>
                    <h3>{a.heading}</h3>
                    <p>{a.body}</p>
                  </div>
                ))}
              </div>
            </section>
            <section>
              <h2>Stack</h2>
              <div className="cs-stack">
                {c.stack.map((g) => (
                  <div className="cs-stack-row" key={g.group}>
                    <span className="cs-stack-group">{g.group}</span>
                    <span className="cs-chips">
                      {g.items.map((i) => <span className="cs-chip" key={i}>{i}</span>)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </article>
      </main>
      <footer className="cs-foot">
        <p>Have a similar project? <a href={`mailto:${EMAIL}`}>{EMAIL}</a></p>
        <Link href="/projects">All projects</Link>
        <Link href="/">Home</Link>
      </footer>
    </div>
  );
}
