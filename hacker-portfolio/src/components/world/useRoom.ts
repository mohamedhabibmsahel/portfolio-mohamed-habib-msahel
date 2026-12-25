import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { LIVE } from '@/data/live';
import type { HeroId, MapId } from '@/world/cast';
import type { World as Town } from '@/world/engine';
import type { Kind } from '@/world/games';
import type { Host, Player, Result, Room, RoomGame } from '@/world/net';
import { isOpen } from '@/world/rooms';

export type Link = 'off' | 'joining' | 'on' | 'full' | 'missing' | 'lost';

const EVERY = 200; // milliseconds between two positions
const AWAY = 3 * 60_000; // a page left in the background gives its place to someone else
const IDLE = 40_000; // and before that, the choice of the next game

/**
 * Keeps this player in a room of the map they are on, for as long as they play.
 * The game never waits for it: without a connection it is simply played alone.
 */
export function useRoom({ active, map, hero, name, plays, wanted, first, town, onMeet, onEnter }: {
  active: boolean; map: MapId; hero: HeroId; name: string; plays: boolean; wanted: string | null;
  /** The game chosen when the room was made. */
  first: Kind | null; town: RefObject<Town | null>; onMeet: (p: Player) => void; onEnter: (tag: string) => void;
}) {
  const [link, setLink] = useState<Link>('off');
  const [room, setRoom] = useState<{ id: string; line: string; tag: string } | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [asked, setAsked] = useState<RoomGame | null>(null);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [caught, setCaught] = useState<Record<string, number>>({});
  const [host, setHost] = useState<Host | null>(null);
  const [hidden, setHidden] = useState<string[]>([]); // players this visitor does not want to see
  const [away, setAway] = useState(false);
  const [idle, setIdle] = useState(false);
  const [tries, setTries] = useState(0);
  const now = useRef<Room | null>(null);
  const me = useRef({ name, hero, play: plays });
  const kind = useRef(first);
  const been = useRef<{ map: MapId; wanted: string | null; id: string } | null>(null); // to come back to the same room
  const meet = useRef(onMeet);
  const enter = useRef(onEnter);
  useEffect(() => { meet.current = onMeet; enter.current = onEnter; kind.current = first; }, [onMeet, onEnter, first]);

  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined, i: ReturnType<typeof setTimeout> | undefined;
    const on = () => {
      clearTimeout(t); clearTimeout(i);
      if (document.hidden) { t = setTimeout(() => setAway(true), AWAY); i = setTimeout(() => setIdle(true), IDLE); } else { setAway(false); setIdle(false); }
    };
    document.addEventListener('visibilitychange', on);
    return () => { clearTimeout(t); clearTimeout(i); document.removeEventListener('visibilitychange', on); };
  }, []);

  useEffect(() => {
    me.current = { name, hero, play: plays && !idle };
    now.current?.change(me.current);
  }, [name, hero, plays, idle]);

  const here = active && !away && !!LIVE;
  useEffect(() => {
    if (!here) return;
    let gone = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let known: Set<string> | null = null;
    const world = town.current;
    setLink('joining');
    const b = been.current, again = b && b.map === map && b.wanted === wanted && isOpen(b.id) ? b.id : wanted;
    import('@/world/net')
      .then((net) => net.join(map, again, kind.current, me.current, {
        onPlayers: (list) => {
          if (gone) return;
          setPlayers(list);
          // those who were here first are not announced
          if (known) for (const p of list) if (!p.me && !known.has(p.key)) meet.current(p);
          if (list.some((p) => p.me)) known = new Set(list.map((p) => p.key));
        },
        onHost: (h) => { if (!gone) setHost(h); },
        onGame: (g) => { if (!gone) setAsked(g); },
        onResults: (all) => { if (!gone) setResults(all); },
        onCaught: (all) => { if (!gone) setCaught(all); },
        onMove: (key, at) => { if (!gone) world?.moved(key, at); },
        onClosed: () => {
          if (gone) return;
          clearInterval(timer);
          now.current?.leave();
          now.current = null;
          setPlayers([]);
          setLink('missing');
        },
        onLink: (up) => { if (!gone) setLink(up ? 'on' : 'lost'); },
      }))
      .then((r) => {
        if (typeof r === 'string') { if (!gone) setLink(r); return; }
        if (gone) { r.leave(); return; }
        now.current = r;
        been.current = { map, wanted, id: r.id };
        r.change(me.current); // it may have changed while the door was opening
        setRoom({ id: r.id, line: r.line, tag: r.tag });
        enter.current(r.tag);
        timer = setInterval(() => { if (world) r.send(world.here()); }, EVERY);
      })
      .catch((e) => { console.warn('town room:', e); if (!gone) setLink('off'); });
    return () => {
      gone = true;
      clearInterval(timer);
      now.current?.leave();
      now.current = null;
      world?.players([], '');
      setPlayers([]);
      setAsked(null);
      setHost(null);
      setResults({});
      setCaught({});
      setRoom(null);
      setLink('off');
    };
  }, [here, map, wanted, town, tries]);

  useEffect(() => {
    town.current?.players(players.filter((p) => !p.me && p.name && !hidden.includes(p.key)), players.find((p) => p.me)?.key ?? '');
  }, [players, hidden, town]);

  const hide = useCallback((key: string) => setHidden((h) => (h.includes(key) ? h.filter((x) => x !== key) : [...h, key])), []);
  const retry = useCallback(() => setTries((n) => n + 1), []);
  return { now, host, asked, results, caught, link, room, players, hidden, hide, retry };
}
