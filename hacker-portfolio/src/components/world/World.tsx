'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EMAIL, HOME, type HomeLang } from '@/data/home';
import { CRAFT, icons, SKILLS, stops, UI } from '@/data/town';
import type { World as Town } from '@/world/engine';
import { sfx } from '@/world/sfx';
import { track } from '@/lib/visits';
import '@fontsource-variable/fredoka/index.css';
import './world.css';

/**
 * The 3D home page: the canvas, and everything written on top of it.
 * `files` is where models and pictures are, when that differs from the site.
 */
export default function World({ base, files = base }: { base: string; files?: string }) {
  const [lang, setLang] = useState<HomeLang>('en');
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [place, setPlace] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const [open, setOpen] = useState(true);
  const [menu, setMenu] = useState(false);
  const [sound, setSound] = useState(true);
  const [night, setNight] = useState(false);
  const [skills, setSkills] = useState<number[]>([]);
  const [toast, setToast] = useState<{ skill: string; all: boolean } | null>(null);
  const [messy, setMessy] = useState(false);
  const [touch, setTouch] = useState(false);
  const [step, setStep] = useState<number | null>(null); // of the "How it's made" tour

  const [take, setTake] = useState(0); // counts canvases; a new one after the graphics card drops the last

  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLButtonElement>(null);
  const town = useRef<Town | null>(null);
  const menuBox = useRef<HTMLDialogElement>(null);

  const t = UI[lang];
  const list = useMemo(() => stops(lang, base), [lang, base]);
  const name = (id: string | null) => list.find((s) => s.id === id)?.name;
  const card = list.find((s) => s.id === place);

  // Browser-only facts, read after mount because the page is prerendered.
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('habibLang'); } catch { /* storage blocked */ }
     
    setTouch(matchMedia('(pointer: coarse)').matches);
    if (saved === 'fr' || (!saved && navigator.language.startsWith('fr'))) setLang('fr');
     
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  useEffect(() => {
    let gone = false;
    let current: string | null = null;
    let timer: ReturnType<typeof setTimeout>;
    import('@/world/engine')
      .then(({ createWorld }) => {
        if (gone || !canvas.current) return;
        town.current = createWorld(canvas.current, `${files}/world`, icons(files), SKILLS, {
          onProgress: setProgress,
          onReady: () => setReady(true),
          onLost: () => {
            if (gone) return;
            setReady(false); setProgress(0); setPlaying(false); setStep(null); setPlace(null); setSkills([]); setNight(false);
            setTake((n) => n + 1);
          },
          onPlace: (id) => {
            setPlace(id);
            if (id && id !== 'home') setSeen((s) => (s.includes(id) ? s : [...s, id]));
          },
          onSkill: (i, n) => {
            setSkills((s) => [...s, i]);
            setToast({ skill: SKILLS[i], all: n === SKILLS.length });
            clearTimeout(timer);
            timer = setTimeout(() => setToast(null), 2600);
          },
          onMess: setMessy,
          onTarget: (at) => {
            // Runs every frame, so the label is moved directly.
            if ((at?.id ?? null) !== current) { current = at?.id ?? null; setTarget(current); }
            if (at && tag.current) {
              const half = tag.current.offsetWidth / 2 + 12;
              const x = Math.min(innerWidth - half, Math.max(half, at.x));
              const y = Math.min(innerHeight - 150, Math.max(122, at.y));
              tag.current.style.transform = `translate(-50%,-100%) translate(${x}px,${y}px)`;
            }
          },
        }, take > 0);
      })
      .catch((e) => { console.error(e); if (!gone) setProgress(-1); }); // no WebGL
    return () => { gone = true; clearTimeout(timer); town.current?.dispose(); town.current = null; };
  }, [files, take]);

  useEffect(() => {
    const d = menuBox.current;
    if (!d) return;
    if (menu && !d.open) d.showModal();
    if (!menu && d.open) d.close();
    if (!menu && playing) canvas.current?.focus(); // so that Space jumps again
  }, [menu, playing]);

  // Anonymous counts of who plays: once at the start, once after a minute on screen.
  const played = useRef(-1); // seconds, -1 before the first start
  useEffect(() => {
    if (!playing) return;
    if (played.current < 0) { played.current = 0; track('play-start'); }
    const t = setInterval(() => {
      if (document.hidden || played.current >= 60) return;
      if (++played.current === 60) track('play-1-minute');
    }, 1000);
    return () => clearInterval(t);
  }, [playing]);

  const start = useCallback(() => {
    sfx.unlock();
    setPlaying(true);
    town.current?.start();
    canvas.current?.focus();
  }, []);
  const go = (id: string) => { setMenu(false); setOpen(true); start(); town.current?.travel(id); };
  const swap = () => {
    const l = lang === 'en' ? 'fr' : 'en';
    setLang(l);
    try { localStorage.setItem('habibLang', l); } catch { /* storage blocked */ }
  };

  const craft = (n: number | null) => {
    setMenu(false);
    setPlaying(true);
    setStep(n);
    if (n !== null && night) { setNight(false); town.current?.night(false); } // the steps are told at sunset
    town.current?.craft(n);
    if (n === null) canvas.current?.focus();
  };
  const last = CRAFT[lang].length - 1;
  const failed = progress < 0;
  const hints = touch ? t.touch : t.keys;

  return (
    <div className={`town${playing ? ' is-playing' : ''}`}
      // After a mouse click the keys go back to the game; keyboard users keep their place.
      onClick={(e) => { if (e.detail && playing && step === null && !menuBox.current?.open) canvas.current?.focus(); }}>
      {/* The first frame of the opening shot, as a picture, until the real one is running. */}
      <picture className="town-poster">
        <source media="(max-aspect-ratio: 4/5)" srcSet={`${files}/world/opening-tall.webp`} />
        <img src={`${files}/world/opening.webp`} alt="" fetchPriority="high" />
      </picture>
      <canvas key={take} ref={canvas} className={ready ? 'is-ready' : ''} tabIndex={-1} aria-label="3D town" />

      <header className="town-bar">
        <span className="town-name">Mohamed Habib Msahel</span>
        <nav>
          {playing && step === null && <button onClick={() => setMenu(true)}>{t.places} <b>{seen.length}/{list.length}</b></button>}
          {playing && (
            <button className="town-icon" aria-label={sound ? t.mute : t.sound} title={sound ? t.mute : t.sound} onClick={() => { setSound(!sound); sfx.enable(!sound); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
                {sound ? <path d="M15 9a4.2 4.2 0 0 1 0 6M17.5 6.5a7.8 7.8 0 0 1 0 11" /> : <path d="m15.5 9.5 5 5m0-5-5 5" />}</svg>
            </button>
          )}
          <button className="town-icon" aria-label={night ? t.dusk : t.night} title={night ? t.dusk : t.night} onClick={() => { setNight(!night); town.current?.night(!night); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {night ? <><circle cx="12" cy="12" r="4" fill="currentColor" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" /></>
                : <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" fill="currentColor" />}
            </svg>
          </button>
          <button lang={lang === 'en' ? 'fr' : 'en'} onClick={swap}>{lang === 'en' ? 'FR' : 'EN'}</button>
          {playing && step === null && <button className="town-wide" onClick={() => craft(0)}>{t.craft}</button>}
          {playing && <a className="town-wide" href={`${base}${t.simpleHref}`}>{t.simple}</a>}
        </nav>
      </header>

      {!playing && (
        <main className="town-intro">
          <div className="town-pitch">
            <p className="town-status">{HOME[lang].status}</p>
            <h1>{HOME[lang].headline}</h1>
            {failed && <p>{t.failed}</p>}
            <div className="town-go">
              {!failed && (
                <button className="town-start" disabled={!ready} onClick={start}
                  style={{ '--p': `${Math.round(progress * 100)}%` } as React.CSSProperties}>
                  {ready ? t.explore : `${t.loading} ${Math.round(progress * 100)}%`}
                </button>
              )}
              <a href={`${base}${t.simpleHref}`}>{t.simple}</a>
            </div>
          </div>
          {!failed && <ul className="town-keys">{hints.map(([k, v]) => <li key={k}><kbd>{k}</kbd> {v}</li>)}</ul>}
        </main>
      )}

      {step !== null && (
        <section className="town-craft" aria-live="polite">
          <p>{t.step} {step}/{last}</p>
          <div className="town-dashes" aria-hidden="true">{CRAFT[lang].slice(1).map(([title], i) => <i key={title} className={i < step ? 'on' : ''} />)}</div>
          <h2>{CRAFT[lang][step][0]}</h2>
          <p>{CRAFT[lang][step][1]}</p>
          <div className="town-links">
            <button disabled={!step} onClick={() => craft(step - 1)}>{t.back}</button>
            {step < last ? <button className="main" onClick={() => craft(step + 1)}>{t.next}</button>
              : <button className="main" onClick={() => { craft(null); go('contact'); }}>{t.hire}</button>}
            <button className="plain" onClick={() => craft(null)}>{t.leave}</button>
          </div>
        </section>
      )}

      {playing && step === null && (
        <>
          <button ref={tag} className="town-tag" hidden={!target} onClick={() => town.current?.hook()} tabIndex={-1}>
            {target === 'contact' ? 'Contact' : target === 'about' ? t.about : name(target) ?? t.home} {!touch && <kbd>E</kbd>}
          </button>

          <canvas ref={(c) => town.current?.map(c)} className="town-map" aria-hidden="true" />
          <p className="town-toast" role="status" key={toast?.skill}>
            {toast && <><b>{toast.skill}</b> {toast.all ? t.allSkills : `${t.gotSkill}, ${skills.length}/${SKILLS.length}`}</>}
          </p>

          <section className="town-card" aria-live="polite" hidden={!place}>
            {place === 'home' && (
              <>
                <p>{seen.length >= list.length ? t.done : t.welcome}</p>
                <ul className="town-keys">{hints.map(([k, v]) => <li key={k}><kbd>{k}</kbd> {v}</li>)}</ul>
              </>
            )}
            {card && (
              <>
                <h2>{card.name}</h2>
                {touch && <button className="town-fold" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t.hide : t.show}</button>}
                {(!touch || open) && (
                  <>
                    <p>{card.body}</p>
                    {card.rows && <ul className="town-rows">{card.rows.map((r) => <li key={r.title}><span>{r.period}</span>{r.title}</li>)}</ul>}
                    {card.tags && <p className="town-tags">{card.tags.join(', ')}</p>}
                    {card.id === 'contact' && <p className="town-mail">{EMAIL}</p>}
                    <div className="town-links">
                      {card.links.map((l) => (
                        <a key={l.label} className={l.main ? 'main' : ''} href={l.href} download={l.download}
                          {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{l.label}</a>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </section>

          {touch && (
            <div className="town-pads">
              <Stick label={t.move} onMove={(x, y) => town.current?.steer(x, y)} />
              <div>
                <button className="town-hook" disabled={!target} onPointerDown={() => town.current?.hook()}>{t.hook}</button>
                <button onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); town.current?.jump(true); }}
                  onPointerUp={() => town.current?.jump(false)} onPointerCancel={() => town.current?.jump(false)}>{t.jump}</button>
              </div>
            </div>
          )}
        </>
      )}

      <dialog ref={menuBox} className="town-menu" onClose={() => setMenu(false)} onClick={(e) => { if (e.target === e.currentTarget) setMenu(false); }}>
        <div>
          <h2>{t.places}</h2>
          <p>{seen.length}/{list.length} {t.visited}</p>
          <ul className="town-list">
            {list.map((s) => (
              <li key={s.id}>
                <button onClick={() => go(s.id)}>{s.id === 'about' ? t.about : s.id === 'contact' ? 'Contact' : s.name}
                  {seen.includes(s.id) && <span aria-label={t.visited}>✓</span>}</button>
              </li>
            ))}
          </ul>
          <h3>{t.skills} {skills.length}/{SKILLS.length}</h3>
          <ul className="town-skills">{SKILLS.map((s, i) => <li key={s} className={skills.includes(i) ? 'got' : ''}>{s}</li>)}</ul>
          <div className="town-links">
            <a href={`${base}${t.simpleHref}`}>{t.simple}</a>
            <button onClick={() => craft(0)}>{t.craft}</button>
            {messy && <button onClick={() => { town.current?.tidy(); setMenu(false); }}>{t.tidy}</button>}
            <button onClick={() => setMenu(false)}>{t.close}</button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

function Stick({ label, onMove }: { label: string; onMove: (x: number, y: number) => void }) {
  const knob = useRef<HTMLSpanElement>(null);
  const move = (e: React.PointerEvent<HTMLDivElement>, on: boolean) => {
    const r = e.currentTarget.getBoundingClientRect();
    const R = r.width / 2;
    let x = on ? (e.clientX - r.left - R) / R : 0;
    let y = on ? (e.clientY - r.top - R) / R : 0;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    if (knob.current) knob.current.style.transform = `translate(${x * R * 0.6}px,${y * R * 0.6}px)`;
    onMove(x, -y);
  };
  return (
    <div className="town-stick" role="application" aria-label={label}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e, true); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e, true); }}
      onPointerUp={(e) => move(e, false)} onPointerCancel={(e) => move(e, false)}>
      <span ref={knob} />
    </div>
  );
}
