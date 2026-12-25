import { useEffect, useRef, useState } from 'react';
import { ROOM } from '@/data/town';
import type { HomeLang } from '@/data/home';
import type { Player } from '@/world/net';
import { cleanName, NAME_MAX, readCode } from '@/world/names';
import type { Link } from './useRoom';

/** Who is in the room, what this player is called, and the link that brings a friend here. */
export default function Party({ open, onClose, lang, files, link, players, hidden, onHide, onRetry, name, onName, code, onRoom, onInvite, invited, onWave }: {
  open: boolean; onClose: () => void; lang: HomeLang; files: string; link: Link; players: Player[]; hidden: string[]; onHide: (key: string) => void; onRetry: () => void;
  name: string; onName: (name: string) => boolean; code: string | null; onRoom: (code: string | null) => void; onInvite: () => void; invited: boolean; onWave: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const [typed, setTyped] = useState('');
  const [note, setNote] = useState<'badCode' | 'roomFailed' | 'blocked' | null>(null);
  const [busy, setBusy] = useState(false);
  const [own, setOwn] = useState<string | null>(null); // the code of the room this visitor made
  const net = useRef<typeof import('@/world/board') | null>(null); // loaded ahead, so that the click can open Google's window itself
  const t = ROOM[lang];
  useEffect(() => { if (open && !net.current) import('@/world/board').then(async (b) => { net.current = b; setOwn(await b.myRoom()); }).catch(() => {}); }, [open]);
  const make = async (fresh: boolean) => {
    if (!net.current) return;
    setBusy(true); setNote(null);
    try { const c = await net.current.room(fresh); setOwn(c); onRoom(c); } catch (e) {
      const why = (e as { code?: string }).code ?? '';
      if (why !== 'auth/popup-closed-by-user' && why !== 'auth/cancelled-popup-request') { console.warn('private room:', e); setNote(why === 'auth/popup-blocked' ? 'blocked' : 'roomFailed'); }
    }
    setBusy(false);
  };
  useEffect(() => {
    const d = box.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const alone = link === 'on' && players.length < 2;
  return (
    <dialog ref={box} className="town-menu town-party" onClose={() => { setDraft(null); setBad(false); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div>
        <h2>{t.title}</h2>
        <p role="status">{link === 'on' ? (alone ? t.alone : t.count(players.length)) : link === 'full' ? (code ? t.fullPrivate : t.full) : link === 'missing' ? t.missing : link === 'joining' ? t.joining : link === 'lost' ? t.lost : t.off}</p>
        {players.length > 0 && (
          <ul className="town-players">
            {players.map((p) => (
              <li key={p.key} className={hidden.includes(p.key) ? 'is-hidden' : ''}>
                <img src={`${files}/world/pick-${p.hero}.webp`} alt="" width={44} height={44} />
                <span><bdi>{p.name || t.guest}</bdi> <small>#{p.tag}</small></span>
                {p.me ? <em>{t.you}</em> : <button onClick={() => onHide(p.key)} aria-label={`${hidden.includes(p.key) ? t.show : t.hide} ${p.name}`}>{hidden.includes(p.key) ? t.show : t.hide}</button>}
              </li>
            ))}
          </ul>
        )}
        <section className="town-private">
          <h3>{t.private}</h3>
          {code && link !== 'missing' ? (
            <>
              <p>{t.here}</p>
              <output>{code}</output>
              <div className="town-links">
                {link === 'on' && <button className="main" onClick={onInvite}>{invited ? t.copied : t.invite}</button>}
                {own === code && <button onClick={() => make(true)} disabled={busy} title={t.renewAbout}>{busy ? t.busy : t.renew}</button>}
                <button className="plain" onClick={() => onRoom(null)}>{t.leaveRoom}</button>
              </div>
            </>
          ) : (
            <>
              <p>{t.privateAbout}</p>
              <form onSubmit={(e) => { e.preventDefault(); const c = readCode(typed); setNote(c ? null : 'badCode'); if (c) { onRoom(c); setTyped(''); } }}>
                <label htmlFor="town-code">{t.code}</label>
                <div className="town-links">
                  <input id="town-code" value={typed} maxLength={8} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => { setTyped(e.target.value); setNote(null); }} />
                  <button disabled={!typed.trim()}>{t.join}</button>
                </div>
              </form>
              <button className="town-make" onClick={() => make(false)} disabled={busy}>{busy ? t.busy : t.make}</button>
              <p className="town-small">{t.makeAbout} {t.signNote}</p>
            </>
          )}
          {note && <p role="alert">{t[note]}</p>}
        </section>
        <form onSubmit={(e) => { e.preventDefault(); const ok = onName(draft ?? name); setBad(!ok); if (ok) setDraft(null); }}>
          <label htmlFor="town-rename">{t.name}</label>
          <div className="town-links">
            <input id="town-rename" value={draft ?? name} maxLength={NAME_MAX} autoComplete="nickname" onChange={(e) => { setDraft(e.target.value); setBad(false); }} />
            <button disabled={draft === null || cleanName(draft) === name}>{t.save}</button>
          </div>
          {bad && <p role="alert">{t.badName}</p>}
        </form>
        <div className="town-links">
          {link === 'on' && !code && <button className="main" onClick={onInvite}>{invited ? t.copied : t.invite}</button>}
          {link === 'missing' && <button onClick={() => onRoom(null)}>{t.leaveRoom}</button>}
          {(link === 'off' || link === 'full') && <button className="main" onClick={onRetry}>{t.retry}</button>}
          {link === 'on' && !alone && <button onClick={() => { onClose(); onWave(); }}>{t.wave}</button>}
          <button className="plain" onClick={onClose}>{t.close}</button>
        </div>
      </div>
    </dialog>
  );
}
