import { useEffect, useRef, useState } from 'react';
import { CHOICES, PLAY, ROOM, ROOMS } from '@/data/town';
import type { HomeLang } from '@/data/home';
import type { MapId } from '@/world/cast';
import type { Kind } from '@/world/games';
import type { Player } from '@/world/net';
import { cleanName, NAME_MAX } from '@/world/names';
import { SEATS } from '@/world/rooms';
import { Kinds } from './Rooms';
import type { usePlay } from './usePlay';
import type { Link } from './useRoom';

/** The room this visitor is in: its game, who is there, and how a friend gets in. */
export default function Party({ open, onClose, lang, files, map, link, play, host, kind, players, hidden, onHide, onRetry, name, onName, code, onCode, onLeave, onOthers, onInvite, invited, onWave, onStart }: {
  open: boolean; onClose: () => void; lang: HomeLang; files: string; map: MapId; link: Link; play: ReturnType<typeof usePlay>; host: Player | null; kind: Kind;
  players: Player[]; hidden: string[]; onHide: (key: string) => void; onRetry: () => void;
  name: string; onName: (name: string) => boolean; code: string | null; onCode: (code: string) => void; onLeave: () => void; onOthers: () => void;
  onInvite: () => void; invited: boolean; onWave: () => void; onStart: (kind: Kind) => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const [note, setNote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [own, setOwn] = useState<string | null>(null); // the code of the room this visitor made
  const net = useRef<typeof import('@/world/board') | null>(null);
  const t = ROOM[lang], s = ROOMS[lang], p = PLAY[lang];
  useEffect(() => { if (open && code && !net.current) import('@/world/board').then(async (b) => { net.current = b; setOwn(await b.myRoom()); }).catch(() => {}); }, [open, code]);
  const renew = async () => {
    if (!net.current) return;
    setBusy(true); setNote(false);
    try { const c = await net.current.room(true); setOwn(c); onCode(c); } catch (e) { console.warn('private room:', e); setNote(true); }
    setBusy(false);
  };
  useEffect(() => {
    const d = box.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); d.scrollTop = 0; }
    if (!open && d.open) d.close();
  }, [open]);
  const on = link === 'on';
  return (
    <dialog ref={box} className="town-menu town-party" onClose={() => { setDraft(null); setBad(false); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div>
        <h2>{on && host ? s.of(host.name || t.guest) : t.title}</h2>
        <p role="status">{on ? `${code ? s.private : s.open}, ${CHOICES[lang].maps[map].name}, ${players.length}/${SEATS}` : link === 'full' ? (code ? t.fullPrivate : t.full) : link === 'missing' ? t.missing : link === 'joining' ? t.joining : link === 'lost' ? t.lost : t.off}</p>

        {on && host && (
          <section className="town-next">
            {play.busy ? <p>{s.goingOn(p.names[play.others?.kind ?? play.game?.kind ?? kind])}</p> : play.reigns ? (
              <>
                <Kinds lang={lang} name="kind-room" value={kind} onChange={play.choose} />
                <p className="town-about">{p.about[kind]}</p>
              </>
            ) : <><h3>{p.names[kind]}</h3><p className="town-about">{p.about[kind]}</p><p>{s.hostStarts(host.name || t.guest)}</p></>}
            {play.reigns && (
              <div className="town-links">
                {play.busy ? <button onClick={() => { onClose(); play.end(); }}>{s.endAll}</button>
                  : <button className="main" disabled={!play.enough(kind)} onClick={() => onStart(kind)}>{s.start}</button>}
                {!play.busy && !play.enough(kind) && <span role="status">{p.needs}</span>}
              </div>
            )}
          </section>
        )}

        {players.length > 0 && (
          <ul className="town-players">
            {players.map((q) => (
              <li key={q.key} className={hidden.includes(q.key) ? 'is-hidden' : ''}>
                <img src={`${files}/world/pick-${q.hero}.webp`} alt="" width={44} height={44} />
                <span><bdi>{q.name || t.guest}</bdi> <small>#{q.tag}{q.key === host?.key ? `, ${s.host}` : q.plays ? '' : `, ${s.visits}`}</small></span>
                {q.me ? <em>{t.you}</em> : <button onClick={() => onHide(q.key)} aria-label={`${hidden.includes(q.key) ? t.show : t.hide} ${q.name}`}>{hidden.includes(q.key) ? t.show : t.hide}</button>}
              </li>
            ))}
          </ul>
        )}
        {code && on && (
          <section className="town-private">
            <h3>{t.private}</h3>
            <p>{t.here}</p>
            <output>{code}</output>
            {own === code && <div className="town-links"><button onClick={renew} disabled={busy} title={t.renewAbout}>{busy ? t.busy : t.renew}</button></div>}
            {note && <p role="alert">{t.roomFailed}</p>}
          </section>
        )}
        <div className="town-links town-ways">
          {on && <button onClick={onInvite}>{invited ? t.copied : t.invite}</button>}
          <button onClick={onOthers}>{s.others}</button>
          {on && players.length > 1 && <button onClick={() => { onClose(); onWave(); }}>{t.wave}</button>}
          {(code || link === 'missing') && <button onClick={onLeave}>{t.leaveRoom}</button>}
          {(link === 'off' || link === 'full') && <button className="main" onClick={onRetry}>{t.retry}</button>}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); const ok = onName(draft ?? name); setBad(!ok); if (ok) setDraft(null); }}>
          <label htmlFor="town-rename">{t.name}</label>
          <div className="town-links">
            <input id="town-rename" value={draft ?? name} maxLength={NAME_MAX} autoComplete="nickname" onChange={(e) => { setDraft(e.target.value); setBad(false); }} />
            <button disabled={draft === null || cleanName(draft) === name}>{t.save}</button>
          </div>
          {bad && <p role="alert">{t.badName}</p>}
        </form>
        <div className="town-links"><button className="plain" onClick={onClose}>{t.close}</button></div>
      </div>
    </dialog>
  );
}
