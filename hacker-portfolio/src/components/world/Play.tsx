import { useState } from 'react';
import { PLAY, ROOMS } from '@/data/town';
import type { HomeLang } from '@/data/home';
import { REACTIONS } from '@/world/others';
import type { Kind } from '@/world/games';
import type { Score, usePlay } from './usePlay';

type Games = ReturnType<typeof usePlay>;
export const time = (tenths: number) => `${Math.floor(tenths / 600)}:${((tenths % 600) / 10).toFixed(1).padStart(4, '0')}`;

/** What is on screen during a game: the invitation, the countdown, the clock and the result. */
export function PlayHud({ g, lang, touch, racing, host, kind, plays, invited, onHow, onAlone, onJoin, onRoom, onInvite }: {
  g: Games; lang: HomeLang; touch: boolean; racing: boolean;
  /** The name of whoever starts the games here, and the game they have chosen. */
  host: string | null; kind: Kind; plays: boolean; invited: boolean;
  onHow: (kind: Kind) => void; onAlone: () => void; onJoin: () => void; onRoom: () => void; onInvite: () => void;
}) {
  const t = PLAY[lang];
  const s = ROOMS[lang];
  const { game, hud, over, offer, others, table, role } = g;
  const few = !g.enough(kind);
  const alone = game?.kind === 'hide' && table.length < 2;
  const mine = table.find((s) => s.me);
  const won = table.length > 1 && (game?.kind === 'hide' ? (mine?.hunter ? table[0].me : !mine?.found) : table.every((s) => s.done) && table[0].me);
  const line = (s: Score) => (game?.kind !== 'hide' ? value(s.n) : s.hunter ? t.found(s.n) : s.found ? t.hidden(s.n) : t.never);
  const value = (n: number, k = game?.kind) => (k === 'race' ? (n ? time(n) : t.notDone) : k === 'tag' ? t.free(n) : t.stars(n));
  return (
    <>
      {offer && !hud && (
        <div className="town-offer" role="status">
          <p><b>{t.names[offer.kind]}</b> {t.offer}</p>
          <button className="main" onClick={onJoin}>{t.play}</button>
          <button onClick={g.refuse}>{t.no}</button>
        </div>
      )}
      {others && !hud && !racing && (
        <div className="town-offer" role="status">
          <p><b>{t.names[others.kind]}</b> {others.soon ? s.begins : s.wait(others.left)}</p>
          {g.reigns && <button onClick={g.end}>{s.endAll}</button>}
        </div>
      )}
      {others && !others.soon && !hud && !racing && others.table.length > 0 && over === null && (
        <ol className="town-live">{others.table.slice(0, 4).map((p) => <li key={p.key}><bdi>{p.name}</bdi> <b>{others.kind === 'rush' ? p.n : others.kind === 'hide' ? (p.hunter ? s.hunter : p.found ? s.found : s.hides) : p.done ? value(p.n, others.kind) : t.running}</b></li>)}</ol>
      )}
      {plays && host !== null && !g.busy && !hud && !racing && over === null && (
        <div className="town-offer" role="status">
          <p><b>{t.names[kind]}</b> {!g.reigns ? s.hostStarts(host) : few ? t.needs : s.yours}</p>
          {g.reigns && (few ? <button className="main" onClick={onInvite}>{invited ? s.copied : t.invite}</button> : <button className="main" onClick={() => onHow(kind)}>{s.start}</button>)}
          <button onClick={onRoom}>{g.reigns ? t.change : s.room}</button>
        </div>
      )}
      {game && hud?.phase === 'wait' && (
        <div className="town-count"><p>{t.names[game.kind]}</p><b key={hud.seconds}>{hud.seconds}</b><p>{t.rules[game.kind]}</p></div>
      )}
      {hud?.phase === 'hide' && role === 'hunter' && <div className="town-blind"><p>{t.blind}</p><b key={hud.seconds}>{hud.seconds}</b><p>{t.soon}</p></div>}
      {game && (hud?.phase === 'on' || (hud?.phase === 'hide' && role !== 'hunter')) && !racing && (
        <div className={`town-run${(game.kind === 'tag' && g.it === 'me') || role === 'hunter' || role === 'helper' ? ' is-it' : ''}`}>
          <b>{hud.seconds}</b>
          <span>{role === 'hider' ? <>{hud.phase === 'hide' ? t.goHide : t.still} {!touch && <><kbd>E</kbd> {t.change}</>}</> : role ? <>{t.heat[hud.heat ?? 'cold']} {!touch && <><kbd>E</kbd> {t.zap}</>}</> : game.kind === 'tag' ? (g.it === 'me' ? t.youChase : g.it ? t.chases(g.it) : '') : t.stars(hud.n)}</span>
          <button onClick={g.stop}>{t.stop}</button>
        </div>
      )}
      {game && hud?.phase === 'on' && table.length > 1 && game.kind === 'rush' && (
        <ol className="town-live">{table.slice(0, 4).map((s) => <li key={s.key} className={s.me ? 'is-me' : ''}><bdi>{s.name}</bdi> <b>{s.n}</b></li>)}</ol>
      )}
      {game && over !== null && (
        <section className="town-over" aria-live="polite">
          <h2>{won ? t.youWin : game.kind === 'hide' && mine?.hunter && !alone ? t.gotAway : t.names[game.kind]}</h2>
          {table.length > 1 ? (
            <ol>{table.map((s) => <li key={s.key} className={s.me ? 'is-me' : ''}><bdi>{s.name}</bdi> <b>{s.done || game.kind === 'rush' ? line(s) : t.running}</b></li>)}</ol>
          ) : <p className={alone ? '' : 'town-big'}>{alone ? t.alone : value(over)}</p>}
          <div className="town-links">
            {!game.by ? <button className="main" onClick={onAlone}>{t.again}</button> : g.reigns && <button className="main" disabled={g.busy || !g.enough(game.kind)} onClick={() => onHow(game.kind)}>{t.again}</button>}
            {!!game.by && g.reigns && <button onClick={onRoom}>{s.another}</button>}
            <button onClick={g.stop}>{t.close}</button>
          </div>
          {!!game.by && <p className="town-small">{g.busy ? s.goingOn(t.names[game.kind]) : !g.reigns ? s.hostStarts(host ?? '') : g.enough(game.kind) ? '' : t.needs}</p>}
        </section>
      )}
    </>
  );
}

/** The games to choose from, in the list of challenges. */
export function PlayList({ lang, best, daily, onAlone, onPlayers }: {
  lang: HomeLang; best: number; daily: { where: string; found: boolean; here: boolean; streak: number }; onAlone: () => void; onPlayers: (() => void) | null;
}) {
  const t = PLAY[lang];
  return (
    <>
      <h3 className="town-part">{t.title}</h3>
      <ul className="town-tasks">
        <li>
          <h3>{t.names.rush}</h3><b>{best ? `${t.best} ${best}` : ''}</b>
          <p>{t.about.rush}</p>
          <div className="town-links"><button className="main" onClick={onAlone}>{t.play}</button></div>
        </li>
        {onPlayers && (
          <li>
            <h3>{ROOMS[lang].together}</h3><b />
            <p>{ROOMS[lang].togetherAbout}</p>
            <div className="town-links"><button className="main" onClick={onPlayers}>{ROOMS[lang].title}</button></div>
          </li>
        )}
        <li>
          <h3>{t.star}</h3><b>{daily.streak > 1 ? t.streak(daily.streak) : ''}</b>
          <p>{daily.found ? t.starFound : daily.here ? t.starHere : t.starOn(daily.where)}</p>
        </li>
      </ul>
      <h3 className="town-part">{t.challenges}</h3>
    </>
  );
}

/** A wave, a dance and a few faces, for people who have no chat. */
export function Moves({ lang, onWave, onDance, onReact }: { lang: HomeLang; onWave: () => void; onDance: () => void; onReact: (i: number) => void }) {
  const [open, setOpen] = useState(false);
  const t = PLAY[lang];
  return (
    <div className="town-moves">
      {open && (
        <div role="group" aria-label={t.moves}>
          <button onClick={onDance} aria-label={t.dance} title={t.dance}>💃</button>
          <button onClick={onWave} aria-label={t.wave} title={t.wave}>👋</button>
          {REACTIONS.map((r, i) => <button key={r} onClick={() => onReact(i)}>{r}</button>)}
        </div>
      )}
      <button aria-expanded={open} aria-label={t.moves} title={t.moves} onClick={() => setOpen(!open)}>{open ? '✕' : '😊'}</button>
    </div>
  );
}
