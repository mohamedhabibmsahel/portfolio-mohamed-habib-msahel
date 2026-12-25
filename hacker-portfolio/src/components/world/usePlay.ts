import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { track } from '@/lib/visits';
import type { World as Town } from '@/world/engine';
import { LASTS, type Heat, type Kind } from '@/world/games';
import type { Host, Player, Result, Room, RoomGame } from '@/world/net';
import { NEEDS, running } from '@/world/rooms';

export interface Score { key: string; name: string; tag: string; n: number; done: boolean; me: boolean; hunter: boolean; found: boolean }
const ALONE = { by: '', it: null };

/** Race times count down from the best; in the other games more is better. */
const better = (kind: Kind) => (a: Score, b: Score) => (kind === 'race' ? (a.n || 1e9) - (b.n || 1e9) : b.n - a.n);

/** Short games, alone or with everybody in the room. */
export function usePlay({ town: townRef, room: roomRef, plays, host, asked, results, caught, players, onAlone }: {
  town: RefObject<Town | null>; room: RefObject<Room | null>;
  /** Whether this visitor came to play: then every game of the room is theirs too. Others are asked first. */
  plays: boolean; host: Host | null;
  /** The game the host has started last, and how everybody is doing. */
  asked: RoomGame | null; results: Record<string, Result>; caught: Record<string, number>; players: Player[];
  onAlone: (kind: Kind, n: number) => void;
}) {
  const [game, setGame] = useState<RoomGame | null>(null); // the one being played, or just finished
  const [hud, setHud] = useState<{ phase: 'wait' | 'hide' | 'on'; seconds: number; n: number; heat?: Heat } | null>(null);
  const [over, setOver] = useState<number | null>(null); // this player's own result
  const [no, setNo] = useState(0); // the seed of a game this visitor doesn't want
  const [clock, setClock] = useState(0); // the time, while a game of the room is going on
  const now = useRef<RoomGame | null>(null);
  const me = players.find((p) => p.me)?.key ?? '';

  const join = useCallback((g: RoomGame) => {
    now.current = g;
    setGame(g); setOver(null); setHud(null);
    if (g.by) roomRef.current?.report(g.seed, 0, false);
    townRef.current?.play(g);
  }, [roomRef, townRef]);

  const reigns = !!me && host?.key === me;
  const here = players.map((p) => p.key);
  /** A game of the room is still going on, with or without this visitor. */
  const busy = running(asked, results, here, clock);
  const enough = (kind: Kind) => players.length >= NEEDS[kind];

  /** Starts the next game for the whole room, which only its host can do. */
  const start = useCallback(async (kind: Kind) => {
    if (!roomRef.current || !reigns || busy || players.length < NEEDS[kind]) return false;
    track(`game-${kind}`);
    if (host?.kind !== kind) roomRef.current.choose(kind);
    try { await roomRef.current.start(kind, 1 + Math.floor(Math.random() * 1e9), players.length > 1 ? 8000 : 3400); return true; } catch (e) { console.warn('town game:', e); return false; }
  }, [busy, host, players.length, reigns, roomRef]);

  /** The stars can also be caught alone, in any room and without one. */
  const alone = useCallback(() => {
    track('game-rush');
    const go = Date.now() + 3400;
    join({ ...ALONE, kind: 'rush', seed: 1 + Math.floor(Math.random() * 1e9), go, end: go + LASTS.rush * 1000 });
  }, [join]);

  const stop = useCallback(() => {
    if (now.current?.by) { setNo(now.current.seed); roomRef.current?.report(now.current.seed, 0, true); }
    now.current = null;
    townRef.current?.play(null);
    setGame(null); setHud(null); setOver(null);
  }, [roomRef, townRef]);

  // The host's game begins for everybody who plays. Whoever comes later waits for the next one.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (asked && me && (plays || asked.by === me) && asked.seed !== no && now.current?.seed !== asked.seed && asked.go > Date.now()) join(asked);
    // the host has ended it, or this player has left the room
    if (!asked && now.current?.by) { now.current = null; townRef.current?.play(null); setGame(null); setHud(null); setOver(null); }
  }, [asked, me, plays, no, join, townRef]);
  useEffect(() => {
    if (!busy) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setClock(Date.now());
    const t = setInterval(() => setClock(Date.now()), 500);
    return () => clearInterval(t);
  }, [busy, asked]);
  const inside = !!asked && asked.seed === game?.seed;
  const left = busy && asked ? Math.max(0, Math.ceil((asked.end - clock) / 1000)) : 0;
  const soon = busy && !!asked && asked.go > clock;
  const offer = asked && soon && !inside && !plays && asked.seed !== no ? asked : null;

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

  const scores = (game: RoomGame | null): Score[] => !game ? [] : game.by
    ? Object.entries(results).filter(([, r]) => r.seed === game.seed).flatMap(([key, r]) => {
      const p = players.find((x) => x.key === key);
      return p ? [{ key, name: p.name, tag: p.tag, n: p.me && over !== null ? over : r.n, done: r.done, me: p.me, hunter: game.kind === 'hide' && key === it, found: caught[key] === game.seed }] : [];
    }).sort(better(game.kind))
    : [];
  const table = scores(game);
  const hunters = table.filter((s) => s.hunter), hiders = table.filter((s) => !s.hunter);
  // the hunter wins only by finding everybody
  if (game?.kind === 'hide') table.splice(0, table.length, ...(hiders.every((s) => s.found) ? [...hunters, ...hiders] : [...hiders, ...hunters]));
  const role = game?.kind !== 'hide' || !hud || hud.phase === 'wait' ? null : it === me ? 'hunter' : found.split(',').includes(me) ? 'helper' : 'hider';
  /** The game that goes on without this player. */
  const others = busy && asked && !inside && !offer ? { kind: asked.kind, left, soon, table: scores(asked) } : null;
  return { reigns, busy, enough, others, alone, end: () => roomRef.current?.end(), choose: (kind: Kind) => roomRef.current?.choose(kind), role, game, hud, over, offer, table, it: it === me && !!me ? 'me' : players.find((p) => p.key === it)?.name ?? null, start, stop, join, refuse: () => setNo(offer?.seed ?? 0), onGame, onGameOver, onTagged: (key: string) => { if (now.current?.kind === 'hide') roomRef.current?.caught(key, now.current.seed); else roomRef.current?.pass(key); } };
}
