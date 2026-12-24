import Link from 'next/link';
import { CASE_STUDIES } from '@/data/case-studies';
import { PROJECTS } from '@/data/portfolio';
import { ASSETS, EMAIL, FACTS_FR, GITHUB, HOME, LINKEDIN, WORLD, mailto, type HomeLang } from '@/data/home';
import Stage from './Stage';
import '@fontsource-variable/instrument-sans/wdth.css';
import './home.css';

/** Side colour of each icon as a solid object, and how much of a drawn-in margin to crop. */
const TILES: Record<string, { short: string; edge: string; crop?: number }> = {
  librairie_bosphore: { short: 'Librairie', edge: '#f7f4f0' },
  bosphore_statistics: { short: 'Statistics', edge: '#ffffff', crop: 0.12 },
  bosphore_dispatching: { short: 'Dispatching', edge: '#e20c0c' },
  bosphore_rh: { short: 'Bosphore RH', edge: '#0c1f42', crop: 0.115 },
  visites_equipe: { short: 'Visites', edge: '#141316' },
  inventory_scanner: { short: 'Scanner', edge: '#ffffff' },
  pos_finance: { short: 'POS', edge: '#ffb238' },
};

/** Server component: a client, or a crawler, gets every word without JavaScript. */
export default function HomePage({ lang }: { lang: HomeLang }) {
  const c = HOME[lang];
  const word = (s: string) => (lang === 'fr' ? FACTS_FR[s] ?? s : s);
  const apps = CASE_STUDIES.map((s) => {
    const p = PROJECTS.find((x) => x.id === s.projectId);
    return { ...s, desc: p?.desc[lang] ?? s.tagline, icon: p?.media?.type === 'image' ? p.media.url : null };
  });

  return (
    <div className="home" lang={lang} data-now="hero">
      <Stage />
      <header className="home-top">
        <a href="#top">Mohamed Habib Msahel</a>
        <nav>
          <a href="#work">{c.navWork}</a>
          <a href="#services">{c.navServices}</a>
          <a href="#contact">{c.navContact}</a>
          <Link href={c.otherLang.href} lang={c.otherLang.lang} hrefLang={c.otherLang.lang}>{c.otherLang.label}</Link>
        </nav>
      </header>

      <main>
        <section id="top" className="home-hero" data-scene="hero">
          <div className="home-words">
            <p className="home-status">{c.status}</p>
            <h1>{c.headline}</h1>
            <div className="home-base">
              <p>{c.intro}</p>
              <div className="home-actions">
                <a className="home-btn" href={mailto(c)}>{c.ctaProject}</a>
                <a className="home-btn quiet" href={`${ASSETS}/${c.cvFile}`} download>{c.ctaCv}</a>
              </div>
            </div>
          </div>
        </section>

        <div id="work">
          <h2 className="home-hidden">{c.workTitle}</h2>
          {apps.map((s, i) => (
            <section key={s.slug} id={`app-${i}`} className={`home-app is-${s.projectId}`} data-scene={`app-${i}`} data-screen={s.projectId}>
              <div className="home-pin">
                <div className="home-words">
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                  <dl>
                    {s.facts.slice(0, 3).map((f) => (
                      <div key={f.label}><dt>{word(f.label)}</dt><dd>{word(f.value)}</dd></div>
                    ))}
                  </dl>
                  <div className="home-try">
                    <button type="button" data-act="">{c.demo[s.projectId]}</button>
                    <span>{c.demoNote}</span>
                  </div>
                  <div className="home-links">
                    <Link href={`/projects/${s.slug}`} aria-label={`${c.caseStudy}, ${s.title}`}>{c.caseStudy}</Link>
                    {s.appStore && <a href={s.appStore} target="_blank" rel="noreferrer">{c.store} ↗</a>}
                    {s.playStore && <a href={s.playStore} target="_blank" rel="noreferrer">Google Play ↗</a>}
                  </div>
                </div>
                <div className="home-tile" data-tile={TILES[s.projectId].short} data-edge={TILES[s.projectId].edge} data-crop={TILES[s.projectId].crop ?? 0}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {s.icon ? <img src={s.icon} alt="" width={512} height={512} /> : <span aria-hidden="true">API</span>}
                </div>
              </div>
            </section>
          ))}
        </div>

        <nav className="home-dock" aria-label={c.workTitle}>
          {apps.map((s, i) => (
            <a key={s.slug} href={`#app-${i}`} data-jump={`app-${i}`} aria-label={s.title}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {s.icon ? <img src={s.icon} alt="" width={48} height={48} /> : <span aria-hidden="true">API</span>}
            </a>
          ))}
        </nav>

        <div id="services">
          {c.services.map((s, i) => (
            <section key={s.title} className="home-make" data-scene={`make-${i}`}>
              <div className="home-pin">
                <div className="home-words">
                  {i === 0 && <h2>{c.servicesTitle}</h2>}
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                  {i === 2 && <div className="home-try"><button type="button" data-act="">{c.demo.request}</button></div>}
                </div>
              </div>
            </section>
          ))}
        </div>

        <section className="home-about" data-scene="about">
          <div className="home-facts">
            {c.facts.map((f) => <p key={f.label}><b>{f.value}</b><span>{f.label}</span></p>)}
          </div>
          <div className="home-career">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${ASSETS}/profile.jpg`} alt={c.photoAlt} width={480} height={480} loading="lazy" />
            <div>
              <h2>{c.backgroundTitle}</h2>
              <ul>
                {c.background.map((b) => (
                  <li key={b.title}><span>{b.period}</span><div><h3>{b.title}</h3><p>{b.body}</p></div></li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="contact" className="home-contact" data-scene="contact">
          <div className="home-words">
            <h2>{c.contactTitle}</h2>
            <p>{c.contactBody}</p>
            {/* Written out too: a mailto link does nothing on a machine with no mail app. */}
            <a className="home-email" href={mailto(c)}>{EMAIL}</a>
          </div>
          <footer>
            <Link className="home-town" href="/town">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${WORLD}/opening.webp`} alt="" width={1600} height={1000} loading="lazy" />
              <span>{c.footerTown}</span>
            </Link>
            <a href={LINKEDIN} target="_blank" rel="noreferrer">LinkedIn</a>
            <a href={GITHUB} target="_blank" rel="noreferrer">GitHub</a>
          </footer>
        </section>
      </main>
    </div>
  );
}
