import Link from 'next/link';
import { CASE_STUDIES } from '@/data/case-studies';
import { PROJECTS } from '@/data/portfolio';
import { ASSETS, EMAIL, GITHUB, HOME, LINKEDIN, mailto, type HomeLang } from '@/data/home';
import '@/app/projects/projects.css';
import './home.css';

/** Server component: a client, or a crawler, gets the full page without JavaScript. */
export default function HomePage({ lang }: { lang: HomeLang }) {
  const c = HOME[lang];

  return (
    <div className="cs home" lang={lang}>
      <div className="cs-shell">
        <header className="cs-top">
          <span className="home-name">Mohamed Habib Msahel</span>
          <nav className="home-nav">
            <a href="#work">{c.navWork}</a>
            <a href="#services">{c.navServices}</a>
            <a href="#contact">{c.navContact}</a>
            <Link href={c.otherLang.href} lang={c.otherLang.lang} hrefLang={c.otherLang.lang}>
              {c.otherLang.label}
            </Link>
          </nav>
        </header>

        <main>
          <section className="home-hero">
            <div>
              <p className="home-status">{c.status}</p>
              <h1>{c.headline}</h1>
              <p className="cs-tagline">{c.intro}</p>
              <div className="cs-actions">
                <a className="cs-btn cs-btn-primary" href={mailto(c)}>{c.ctaProject}</a>
                <a className="cs-btn" href={`${ASSETS}/${c.cvFile}`} download>{c.ctaCv}</a>
                <a className="cs-btn" href={LINKEDIN} target="_blank" rel="noreferrer">LinkedIn</a>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="home-photo" src={`${ASSETS}/profile.jpg`} alt={c.photoAlt} width={220} height={220} />
          </section>

          <ul className="home-facts">
            {c.facts.map((f) => (
              <li key={f.label}><b>{f.value}</b> {f.label}</li>
            ))}
          </ul>

          <section id="work">
            <h2>{c.workTitle}</h2>
            <p>{c.workIntro}</p>
            <ul className="home-work">
              {CASE_STUDIES.map((s) => {
                const p = PROJECTS.find((x) => x.id === s.projectId);
                return (
                  <li key={s.slug}>
                    {p?.media?.type === 'image' ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.media.url} alt="" width={64} height={64} loading="lazy" />
                    ) : (
                      <span className="home-noicon" aria-hidden="true">API</span>
                    )}
                    <div>
                      <h3>{s.title}</h3>
                      <p>{p?.desc[lang] ?? s.tagline}</p>
                      <div className="home-links">
                        <Link href={`/projects/${s.slug}`}>{c.caseStudy}</Link>
                        {s.appStore && (
                          <a href={s.appStore} target="_blank" rel="noreferrer">{c.store} ↗</a>
                        )}
                        {s.playStore && (
                          <a href={s.playStore} target="_blank" rel="noreferrer">Google Play ↗</a>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section id="services">
            <h2>{c.servicesTitle}</h2>
            <dl className="home-services">
              {c.services.map((s) => (
                <div key={s.title}>
                  <dt>{s.title}</dt>
                  <dd>{s.body}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <h2>{c.backgroundTitle}</h2>
            <ul className="home-background">
              {c.background.map((b) => (
                <li key={b.title}>
                  <span>{b.period}</span>
                  <div>
                    <h3>{b.title}</h3>
                    <p>{b.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section id="contact" className="home-contact">
            <h2>{c.contactTitle}</h2>
            <p>{c.contactBody}</p>
            <div className="cs-actions">
              <a className="cs-btn cs-btn-primary" href={mailto(c)}>{c.ctaProject}</a>
            </div>
            {/* Written out too: a mailto link does nothing on a machine with no mail app. */}
            <p className="home-email"><a href={`mailto:${EMAIL}`}>{EMAIL}</a></p>
          </section>
        </main>

        <footer className="cs-foot home-foot">
          <a href={LINKEDIN} target="_blank" rel="noreferrer">LinkedIn</a>
          <a href={GITHUB} target="_blank" rel="noreferrer">GitHub</a>
          <Link href="/terminal">{c.footerTerminal}</Link>
        </footer>
      </div>
    </div>
  );
}
