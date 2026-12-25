import { useState } from 'react';
import { PLAY } from '@/data/town';
import type { HomeLang } from '@/data/home';
import { REACTIONS } from '@/world/others';
import type { Kind } from '@/world/games';
import type { Score, usePlay } from './usePlay';

type Games = ReturnType<typeof usePlay>;
export const time = (tenths: number) => `${Math.floor(tenths / 600)}:${((tenths % 600) / 10).toFixed(1).padStart(4, '0')}`;

/** What is on screen during a game: the invitation, the countdown, the clock and the result. */
export function PlayHud({ g, lang, touch, racing, onHow }: { g: Games; lang: HomeLang; touch: boolean; racing: boolean; onHow: (kind: Kind) => void }) {
  const t = PLAY[lang];
  const { game, hud, over, offer, table, role } = g;
  const alone = game?.kind === 'hide' && table.length < 2;
  const mine = table.find((s) => s.me);
  const won = table.length > 1 && (game?.kind === 'hide' ? (mine?.hunter ? table[0].me : !mine?.found) : table.every((s) => s.done) && table[0].me);
  const line = (s: Score) => (game?.kind !== 'hide' ? value(s.n) : s.hunter ? t.found(s.n) : s.found ? t.hidden(s.n) : t.never);
  const value = (n: number) => (game?.kind === 'race' ? (n ? time(n) : t.notDone) : game?.kind === 'tag' ? t.free(n) : t.stars(n));
  return (
    <>
      {offer && !hud && (
        <div className="town-offer" role="status">
          <p><b>{t.names[offer.kind]}</b> {t.offer}</p>
          <button className="main" onClick={() => g.join(offer)}>{t.play}</button>
          <button onClick={g.refuse}>{t.no}</button>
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
            <button className="main" onClick={() => onHow(game.kind)}>{t.again}</button>
            <button onClick={g.stop}>{t.close}</button>
          </div>
        </section>
      )}
    </>
  );
}

/** The games to choose from, in the list of challenges. */
export function PlayList({ lang, best, together, daily, onStart, onPlayers }: {
  lang: HomeLang; best: number; together: boolean; daily: { where: string; found: boolean; here: boolean; streak: number }; onStart: (kind: Kind) => void; onPlayers: (() => void) | null;
}) {
  const t = PLAY[lang];
  return (
    <>
      <h3 className="town-part">{t.title}</h3>
      <ul className="town-tasks">
        <li>
          <h3>{t.names.rush}</h3><b>{best ? `${t.best} ${best}` : ''}</b>
          <p>{t.about.rush}</p>
          <div className="town-links"><button className="main" onClick={() => onStart('rush')}>{t.play}</button></div>
        </li>
        {onPlayers && (['hide', 'race', 'tag'] as const).map((k) => (
          <li key={k}>
            <h3>{t.names[k]}</h3><b />
            <p>{t.about[k]}{!together && ` ${t.needs}`}</p>
            <div className="town-links">{together ? <button className="main" onClick={() => onStart(k)}>{t.play}</button> : <button onClick={onPlayers}>{t.invite}</button>}</div>
          </li>
        ))}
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
