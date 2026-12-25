import { useEffect, useRef, useState } from 'react';
import { BOARD } from '@/data/town';
import type { HomeLang } from '@/data/home';
import type { HeroId } from '@/world/cast';
import type { Line } from '@/world/board';

type State = 'idle' | 'busy' | 'saved' | 'removed' | 'failed' | 'blocked';
const kept = () => { try { return JSON.parse(localStorage.getItem('habibBoard') ?? 'null') as { contact: boolean; points: number } | null; } catch { return null; } };
const keep = (v: { contact: boolean; points: number } | null) => { try { if (v) localStorage.setItem('habibBoard', JSON.stringify(v)); else localStorage.removeItem('habibBoard'); } catch { /* storage blocked */ } };

/** The ten best players, and the optional sign-in that puts a visitor among them. */
export default function Board({ lang, files, name, hero, points, onCount }: { lang: HomeLang; files: string; name: string; hero: HeroId; points: number; onCount: (what: string) => void }) {
  const t = BOARD[lang];
  const [list, setList] = useState<Line[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [mine, setMine] = useState<string | null>(null);
  const [had, setHad] = useState(0); // the points saved last
  const [contact, setContact] = useState(false);
  const [state, setState] = useState<State>('idle');
  const net = useRef<typeof import('@/world/board') | null>(null); // loaded ahead, so that the click can open Google's window itself

  useEffect(() => {
    let gone = false;
    import('@/world/board').then(async (b) => {
      net.current = b;
      const [who, lines] = await Promise.all([b.back().catch(() => null), b.top()]);
      if (gone) return;
      setMine(who);
      setList(lines);
      const k = kept();
      if (who && k) { setContact(k.contact); setHad(k.points); }
    }).catch((e) => { console.warn('top ten:', e); if (!gone) setOffline(true); });
    return () => { gone = true; };
  }, []);

  const save = async () => {
    if (!net.current) return;
    setState('busy');
    try {
      const key = await net.current.save({ name, hero, points, contact, lang });
      setMine(key);
      setHad(points);
      keep({ contact, points });
      setState('saved');
      onCount('score-saved');
      if (contact) onCount('contact-asked');
      setList(await net.current.top());
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') { setState('idle'); return; }
      console.warn('top ten:', e);
      setState(code === 'auth/popup-blocked' ? 'blocked' : 'failed');
    }
  };
  const forget = async () => {
    if (!net.current) return;
    setState('busy');
    try {
      await net.current.forget();
      setMine(null); setHad(0); setContact(false); keep(null);
      setState('removed');
      setList(await net.current.top());
    } catch (e) { console.warn('top ten:', e); setState('failed'); }
  };

  if (offline) return null;
  return (
    <section className="town-board" aria-labelledby="town-board-title">
      <h3 id="town-board-title">{t.title}</h3>
      {!list ? <p>{t.loading}</p> : !list.length ? <p>{t.empty}</p> : (
        <ol>
          {list.map((l, i) => (
            <li key={l.key} className={l.key === mine ? 'is-me' : ''}>
              <span>{i + 1}</span>
              <img src={`${files}/world/pick-${l.hero}.webp`} alt="" width={32} height={32} />
              <bdi>{l.name || t.player} <small>#{l.tag}</small></bdi>
              <b>{l.points}</b>
            </li>
          ))}
        </ol>
      )}
      {points === 0 && !mine ? <p>{t.first}</p> : (
        <>
          <p>{t.total(points)}</p>
          <label className="town-tick"><input type="checkbox" checked={contact} onChange={(e) => { setContact(e.target.checked); setState('idle'); }} /> {t.contact}</label>
          <div className="town-links">
            <button className="main" onClick={save} disabled={state === 'busy' || !list || points === 0}>{state === 'busy' ? t.busy : mine ? t.update : t.save}</button>
            {mine && <button className="plain" onClick={forget} disabled={state === 'busy'}>{t.remove}</button>}
          </div>
          <p className="town-small">{t.privacy}</p>
        </>
      )}
      <p role="status" className="town-said">{state === 'saved' ? (contact ? t.savedContact : t.saved(name)) : state === 'removed' ? t.removed : state === 'failed' ? t.failed : state === 'blocked' ? t.blocked : mine && points > had ? t.better : ''}</p>
    </section>
  );
}
