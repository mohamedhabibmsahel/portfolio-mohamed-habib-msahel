import { useEffect, useRef, useState } from 'react';
import { ROOM } from '@/data/town';
import type { HomeLang } from '@/data/home';
import type { Player } from '@/world/net';
import { cleanName, NAME_MAX } from '@/world/names';
import type { Link } from './useRoom';

/** Who is in the room, what this player is called, and the link that brings a friend here. */
export default function Party({ open, onClose, lang, files, link, players, hidden, onHide, onRetry, name, onName, onInvite, invited, onWave }: {
  open: boolean; onClose: () => void; lang: HomeLang; files: string; link: Link; players: Player[]; hidden: string[]; onHide: (key: string) => void; onRetry: () => void;
  name: string; onName: (name: string) => boolean; onInvite: () => void; invited: boolean; onWave: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const t = ROOM[lang];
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
        <p role="status">{link === 'on' ? (alone ? t.alone : t.count(players.length)) : link === 'full' ? t.full : link === 'joining' ? t.joining : link === 'lost' ? t.lost : t.off}</p>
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
        <form onSubmit={(e) => { e.preventDefault(); const ok = onName(draft ?? name); setBad(!ok); if (ok) setDraft(null); }}>
          <label htmlFor="town-rename">{t.name}</label>
          <div className="town-links">
            <input id="town-rename" value={draft ?? name} maxLength={NAME_MAX} autoComplete="nickname" onChange={(e) => { setDraft(e.target.value); setBad(false); }} />
            <button disabled={draft === null || cleanName(draft) === name}>{t.save}</button>
          </div>
          {bad && <p role="alert">{t.badName}</p>}
        </form>
        <div className="town-links">
          {link === 'on' && <button className="main" onClick={onInvite}>{invited ? t.copied : t.invite}</button>}
          {(link === 'off' || link === 'full') && <button className="main" onClick={onRetry}>{t.retry}</button>}
          {link === 'on' && !alone && <button onClick={() => { onClose(); onWave(); }}>{t.wave}</button>}
          <button className="plain" onClick={onClose}>{t.close}</button>
        </div>
      </div>
    </dialog>
  );
}
