import { useCallback, useEffect, useRef, useState } from 'react';
import { CHOICES, PLAY, ROOM, ROOMS } from '@/data/town';
import type { HomeLang } from '@/data/home';
import type { MapId } from '@/world/cast';
import type { Kind } from '@/world/games';
import { readCode } from '@/world/names';
import { KINDS, NEEDS, rooms, SEATS, type Lobby } from '@/world/rooms';

const EVERY = 5000; // milliseconds between two looks at the list

/** The rooms of the moment, asked for while `on` and the page is in front. Null until the first answer, false when there is none. */
export function useLobby(on: boolean) {
  const [list, setList] = useState<Lobby[] | null | false>(null);
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!on) return;
    let gone = false;
    const look = () => {
      if (document.hidden) return;
      rooms().then((l) => { if (!gone) { setList(l); setAt(Date.now()); } }).catch(() => { if (!gone) setList((l) => l || false); });
    };
    look();
    const t = setInterval(look, EVERY);
    document.addEventListener('visibilitychange', look);
    return () => { gone = true; clearInterval(t); document.removeEventListener('visibilitychange', look); };
  }, [on]);
  return { list, at };
}

const Lock = () => <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>;

/** The game of a room, as cards to choose from. */
export function Kinds({ lang, name, value, onChange }: { lang: HomeLang; name: string; value: Kind; onChange: (kind: Kind) => void }) {
  return (
    <fieldset className="town-kinds">
      <legend>{ROOMS[lang].game}</legend>
      {KINDS.map((k) => (
        <label key={k}>
          <input type="radio" name={name} checked={value === k} onChange={() => onChange(k)} />
          <b>{PLAY[lang].names[k]}</b> <small>{ROOMS[lang].from(NEEDS[k])}</small>
        </label>
      ))}
    </fieldset>
  );
}

/** Every room somebody is in, a way into each, and a way to make a new one. */
export default function Rooms({ lang, files, map, lobby: { list, at }, here, onRoom }: {
  lang: HomeLang; files: string; map: MapId; lobby: ReturnType<typeof useLobby>;
  /** The room this visitor is in, as it is called in the list. */
  here: string | null;
  /** The ID of an open room, the code of a private one, "+" for a new open one, or null for any. False when the visitor's name can't be used. */
  onRoom: (wanted: string | null, map: MapId, first?: Kind) => boolean;
}) {
  const t = ROOMS[lang], r = ROOM[lang];
  const [door, setDoor] = useState<Lobby | null>(null); // the private room whose code is being typed
  const [making, setMaking] = useState(false);
  const [open, setOpen] = useState(true);
  const [kind, setKind] = useState<Kind>('hide');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const board = useRef<typeof import('@/world/board') | null>(null); // loaded ahead, so that the click can open Google's window itself
  useEffect(() => { if (making && !board.current) import('@/world/board').then((b) => { board.current = b; }).catch(() => {}); }, [making]);
  const field = useCallback((el: HTMLInputElement | null) => el?.focus(), []);

  const quick = () => {
    const best = (list || []).filter((l) => l.open && l.n < SEATS && l.id !== here).sort((a, b) => Number(a.end > at) - Number(b.end > at) || b.n - a.n)[0];
    if (best) onRoom(best.id, best.map); else onRoom(null, map);
  };
  const enter = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = readCode(typed);
    if (!code) { setNote(r.badCode); return; }
    setBusy(true); setNote(null);
    try {
      const who = await (await import('@/world/net')).owner(code);
      if (!who) setNote(t.noRoom);
      else if (door && !door.id.startsWith(`${who}_`)) setNote(t.wrongCode);
      else {
        // somebody who only has the code goes where the others are
        const on = door ?? (list || []).filter((l) => l.id.startsWith(`${who}_`)).sort((a, b) => b.n - a.n)[0];
        if (onRoom(code, on?.map ?? map)) { setTyped(''); setDoor(null); }
      }
    } catch (e) { console.warn('town code:', e); setNote(r.off); }
    setBusy(false);
  };
  const make = async () => {
    if (open) { if (onRoom('+', map, kind)) setMaking(false); return; }
    setBusy(true); setNote(null);
    try { if (onRoom(await (board.current ??= await import('@/world/board')).room(false), map, kind)) setMaking(false); } catch (e) {
      const why = (e as { code?: string }).code ?? '';
      if (why !== 'auth/popup-closed-by-user' && why !== 'auth/cancelled-popup-request') { console.warn('private room:', e); setNote(why === 'auth/popup-blocked' ? r.blocked : r.roomFailed); }
    }
    setBusy(false);
  };
  const back = () => { setDoor(null); setMaking(false); setNote(null); setTyped(''); };

  if (making) return (
    <div className="town-rooms">
      <h2>{t.make}</h2>
      <p>{t.onMap(CHOICES[lang].maps[map].name)}</p>
      <Kinds lang={lang} name="kind-new" value={kind} onChange={setKind} />
      <p className="town-about">{PLAY[lang].about[kind]}</p>
      <fieldset className="town-kinds">
        <legend>{t.who}</legend>
        <label><input type="radio" name="who-new" checked={open} onChange={() => setOpen(true)} /><b>{t.open}</b> <small>{t.openAbout}</small></label>
        <label><input type="radio" name="who-new" checked={!open} onChange={() => setOpen(false)} /><b>{t.private}</b> <small>{t.privateAbout}</small></label>
      </fieldset>
      {!open && <p className="town-small">{r.makeAbout} {r.signNote}</p>}
      {note && <p role="alert">{note}</p>}
      <div className="town-links">
        <button className="main" onClick={make} disabled={busy}>{busy ? r.busy : t.create}</button>
        <button className="plain" onClick={back}>{t.back}</button>
      </div>
    </div>
  );
  if (door) return (
    <div className="town-rooms">
      <h2>{t.of(door.host || r.guest)}</h2>
      <p>{t.locked}</p>
      <form onSubmit={enter}>
        <label htmlFor="town-door">{r.code}</label>
        <div className="town-links">
          <input id="town-door" ref={field} value={typed} maxLength={8} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => { setTyped(e.target.value); setNote(null); }} />
          <button className="main" disabled={busy || !typed.trim()}>{busy ? r.busy : t.enter}</button>
        </div>
      </form>
      {note && <p role="alert">{note}</p>}
      <div className="town-links"><button className="plain" onClick={back}>{t.back}</button></div>
    </div>
  );
  return (
    <div className="town-rooms">
      <h2>{t.title}</h2>
      {list && list.length > 0 ? (
        <ul>
          {list.map((l) => (
            <li key={l.id} className={l.id === here ? 'is-here' : ''}>
              <img src={`${files}/world/pick-${l.map}.webp`} alt="" width={52} height={52} />
              <div>
                <b><bdi>{t.of(l.host || r.guest)}</bdi>{!l.open && <span title={t.private}><Lock /><i>{t.private}</i></span>}</b>
                <span>{PLAY[lang].names[l.kind]}, {CHOICES[lang].maps[l.map].name}</span>
                <span className={l.end > at ? 'is-on' : ''}>{l.end > at ? t.playing : t.waiting}, {l.n}/{SEATS}</span>
              </div>
              {l.id === here ? <em>{t.here}</em> : l.n >= SEATS ? <em>{t.full}</em>
                : <button onClick={() => { if (l.open) onRoom(l.id, l.map); else setDoor(l); }} aria-label={`${l.open ? t.enter : t.withCode}, ${t.of(l.host || r.guest)}`}>{l.open ? t.enter : t.withCode}</button>}
            </li>
          ))}
        </ul>
      ) : <p role="status">{list === null ? t.loading : list === false ? r.off : t.none}</p>}
      <div className="town-links">
        <button className="main" onClick={quick}>{t.quick}</button>
        <button onClick={() => setMaking(true)}>{t.make}</button>
      </div>
      <form onSubmit={enter}>
        <label htmlFor="town-code">{t.haveCode}</label>
        <div className="town-links">
          <input id="town-code" value={typed} maxLength={8} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => { setTyped(e.target.value); setNote(null); }} />
          <button disabled={busy || !typed.trim()}>{busy ? r.busy : t.enter}</button>
        </div>
      </form>
      {note && <p role="alert">{note}</p>}
    </div>
  );
}
