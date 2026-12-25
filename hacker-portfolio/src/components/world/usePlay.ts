import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { track } from '@/lib/visits';
import type { World as Town } from '@/world/engine';
import { LASTS, type Heat, type Kind } from '@/world/games';
import type { Player, Result, Room, RoomGame } from '@/world/net';

export interface Score { key: string; name: string; tag: string; n: number; done: boolean; me: boolean; hunter: boolean; found: boolean }
const ALONE = { by: '', it: null };

/** Race times count down from the best; in the other games more is better. */
const better = (kind: Kind) => (a: Score, b: Score) => (kind === 'race' ? (a.n || 1e9) - (b.n || 1e9) : b.n - a.n);

/** Short games, alone or with everybody in the room. */
export function usePlay({ town: townRef, room: roomRef, asked, results, caught, players, onAlone }: {
  town: RefObject<Town | null>; room: RefObject<Room | null>;
  /** The game somebody in the room has started last, and how everybody is doing. */
  asked: RoomGame | null; results: Record<string, Result>; caught: Record<string, number>; players: Player[];
  onAlone: (kind: Kind, n: number) => void;
}) {
  const [game, setGame] = useState<RoomGame | null>(null); // the one being played, or just finished
  const [hud, setHud] = useState<{ phase: 'wait' | 'hide' | 'on'; seconds: number; n: number; heat?: Heat } | null>(null);
  const [over, setOver] = useState<number | null>(null); // this player's own result
  const [no, setNo] = useState(0); // the seed of a game this visitor doesn't want
  const [late, setLate] = useState(0); // the seed of a game that has begun without them
  const now = useRef<RoomGame | null>(null);
  const me = players.find((p) => p.me)?.key ?? '';

  const join = useCallback((g: RoomGame) => {
    now.current = g;
    setGame(g); setOver(null); setHud(null);
    if (g.by) roomRef.current?.report(g.seed, 0, false);
    townRef.current?.play(g);
  }, [roomRef, townRef]);

  /** False when somebody else's game is still going on in this room. */
  const start = useCallback(async (kind: Kind) => {
    track(`game-${kind}`);
    const seed = 1 + Math.floor(Math.random() * 1e9);
    if (roomRef.current) {
      try { await roomRef.current.start(kind, seed, players.length > 1 ? 8000 : 3400); return true; } catch (e) { console.warn('town game:', e); }
    }
    const go = Date.now() + 3400;
    if (kind !== 'rush') return false; // the stars can also be caught alone
    join({ ...ALONE, kind, seed, go, end: go + LASTS[kind] * 1000 });
    return true;
  }, [join, players.length, roomRef]);

  const stop = useCallback(() => {
    if (now.current?.by) roomRef.current?.report(now.current.seed, 0, true);
    now.current = null;
    townRef.current?.play(null);
    setGame(null); setHud(null); setOver(null);
  }, [roomRef, townRef]);

  // one's own game begins by itself, somebody else's is offered
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (asked && asked.by === me && now.current?.seed !== asked.seed && asked.go > Date.now()) join(asked);
  }, [asked, me, join]);
  const offer = asked && me && asked.by !== me && asked.seed !== game?.seed && asked.seed !== no && asked.seed !== late ? asked : null;
  useEffect(() => {
    if (!offer) return;
    // tag can be joined at any time, the others only before the start
    const t = setTimeout(() => setLate(offer.seed), Math.max(0, (offer.kind === 'tag' ? offer.end - 10_000 : offer.go) - Date.now()));
    return () => clearTimeout(t);
  }, [offer]);

  // tag: who chases, among those who play
  const playing = Object.entries(results).filter(([, r]) => r.seed === game?.seed && !r.done).map(([key]) => key).filter((key) => players.some((p) => p.key === key)).sort().join();
  const it = asked && asked.seed === game?.seed ? asked.it : null;
  const found = Object.keys(caught).filter((k) => caught[k] === game?.seed).sort().join();
  const all = useRef('');
  useEffect(() => { all.current = playing; }, [playing]);
  // whoever starts a prop hunt draws the hunter, once everybody has had time to join
  useEffect(() => {
    if (game?.kind !== 'hide' || game.by !== me) return;
    const t = setTimeout(() => {
      const keys = all.current.split(',').filter(Boolean);
      const one = keys[Math.floor(Math.random() * keys.length)];
      if (one && one !== me) roomRef.current?.pass(one);
    }, Math.max(0, game.go - 1200 - Date.now()));
    return () => clearTimeout(t);
  }, [game, me, roomRef]);
  useEffect(() => {
    if ((game?.kind !== 'tag' && game?.kind !== 'hide') || over !== null) return;
    const keys = playing.split(',').filter(Boolean);
    townRef.current?.chase(it, me, keys, found.split(',').filter(Boolean));
    // the chaser has left: the first in the list takes over
    if (it && playing && Date.now() > game.go && !keys.includes(it) && keys[0] === me) {
      const t = setTimeout(() => roomRef.current?.pass(me), 700);
      return () => clearTimeout(t);
    }
  }, [game, it, me, over, playing, found, roomRef, townRef]);

  const onGame = useCallback((phase: 'wait' | 'hide' | 'on', seconds: number, n: number, heat?: Heat) => {
    setHud((h) => {
      if (phase === 'on' && now.current?.kind === 'rush' && now.current.by && h && h.n !== n) roomRef.current?.report(now.current.seed, n, false);
      return { phase, seconds, n, heat };
    });
  }, [roomRef]);
  const onGameOver = useCallback((kind: Kind, n: number) => {
    setHud(null);
    setOver(n);
    if (now.current?.by) roomRef.current?.report(now.current.seed, n, true);
    onAlone(kind, n);
  }, [onAlone, roomRef]);

  const table: Score[] = !game ? [] : game.by
    ? Object.entries(results).filter(([, r]) => r.seed === game.seed).flatMap(([key, r]) => {
      const p = players.find((x) => x.key === key);
      return p ? [{ key, name: p.name, tag: p.tag, n: p.me && over !== null ? over : r.n, done: r.done, me: p.me, hunter: game.kind === 'hide' && key === it, found: caught[key] === game.seed }] : [];
    }).sort(better(game.kind))
    : [];
  const hunters = table.filter((s) => s.hunter), hiders = table.filter((s) => !s.hunter);
  // the hunter wins only by finding everybody
  if (game?.kind === 'hide') table.splice(0, table.length, ...(hiders.every((s) => s.found) ? [...hunters, ...hiders] : [...hiders, ...hunters]));
  const role = game?.kind !== 'hide' || !hud || hud.phase === 'wait' ? null : it === me ? 'hunter' : found.split(',').includes(me) ? 'helper' : 'hider';
  return { role, game, hud, over, offer, table, it: it === me && !!me ? 'me' : players.find((p) => p.key === it)?.name ?? null, start, stop, join, refuse: () => setNo(offer?.seed ?? 0), onGame, onGameOver, onTagged: (key: string) => { if (now.current?.kind === 'hide') roomRef.current?.caught(key, now.current.seed); else roomRef.current?.pass(key); } };
}
