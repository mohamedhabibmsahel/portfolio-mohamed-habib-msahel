/**
 * Rooms where players see each other: one Firebase list of who is there, and one of
 * where they are. Everything a player wrote is removed as soon as they disconnect.
 */
import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth, signInAnonymously, type Auth } from 'firebase/auth';
import {
  connectDatabaseEmulator, get, getDatabase, goOffline, goOnline, onChildAdded, onChildChanged, onDisconnect, onValue, ref, remove,
  serverTimestamp, set, update, type Database,
} from 'firebase/database';
import { EMULATED, LIVE } from '@/data/live';
import { HEROES, type HeroId, type MapId } from './cast';
import { LASTS, type Game, type Kind } from './games';
import { cleanName, readCode, tagOf } from './names';
import { KINDS, running, SEATS } from './rooms';

export interface Player { key: string; tag: string; name: string; hero: HeroId; me: boolean; plays: boolean }

/** Whoever chooses and starts the games of a room. */
export interface Host { key: string; kind: Kind }

/** A game in a room: who started it, and in tag who chases. */
export interface RoomGame extends Game { by: string; it: string | null }
export interface Result { seed: number; n: number; done: boolean }

export interface Room {
  id: string;
  /** What the list in the menu calls it, which never gives a code away. */
  line: string;
  /** This player's own ID. */
  tag: string;
  /** Tell the others where this player is now. */
  send(at: string): void;
  /** `play` is false for somebody who only looks around, and who is host only while nobody plays. */
  change(what: { name?: string; hero?: HeroId; play?: boolean }): void;
  /** The host chooses the next game. */
  choose(kind: Kind): void;
  /** The host ends the game for everybody. */
  end(): void;
  /** The host begins a game, after `wait` milliseconds. */
  start(kind: Kind, seed: number, wait: number): Promise<void>;
  /** Tag: somebody else chases from now on. */
  pass(key: string): void;
  /** Prop hunt: this one has been found. */
  caught(key: string, seed: number): void;
  report(seed: number, n: number, done: boolean): void;
  leave(): void;
}

export interface RoomHooks {
  onPlayers(list: Player[]): void;
  onMove(key: string, at: string): void;
  onGame(game: RoomGame | null): void;
  onHost(host: Host | null): void;
  onResults(all: Record<string, Result>): void;
  /** Who has been found in a prop hunt, and in which game. */
  onCaught(all: Record<string, number>): void;
  onLink(up: boolean): void;
  /** The private room was closed by whoever made it. */
  onClosed(): void;
}

const ROOMS = 9; // for each map

let auth: Auth | undefined;
let db: Database;
let uid: Promise<string> | undefined;
let seat: Promise<number> | undefined;
let users = 0; // rooms in use; the connection is closed when there are none

async function signIn() {
  if (!auth) {
    const app = initializeApp(LIVE!);
    auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
    db = getDatabase(app);
    if (EMULATED) {
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectDatabaseEmulator(db, '127.0.0.1', 9000);
    }
  }
  return (await signInAnonymously(auth)).user.uid;
}

function connect() {
  // One tab after the other: two new ones at once would each make an ID,
  // and the browser would then keep only the second for both.
  if (uid) return uid;
  const one = (async (): Promise<string> => (navigator.locks ? await navigator.locks.request('habib-town-sign-in', signIn) : signIn()))();
  uid = one;
  one.catch(() => { uid = undefined; });
  return one;
}

/** The same browser keeps its ID, and every further tab in it gets one of its own. */
function tab() {
  return (seat ??= (async () => {
    for (let n = 0; n < 9 && navigator.locks; n++) {
      const free = await new Promise<boolean>((done) => {
        navigator.locks.request(`habib-town-${n}`, { ifAvailable: true }, (lock) => {
          done(!!lock);
          return lock ? new Promise(() => {}) : undefined; // held until the tab is closed
        }).catch(() => done(false));
      });
      if (free) return n;
    }
    return 9;
  })());
}

/** Who made the private room with this code, or null when there is none. */
export async function owner(code: string) {
  users++;
  try {
    await connect();
    goOnline(db);
    return (await get(ref(db, `private/${code}/owner`))).val() as string | null;
  } finally { release(); }
}

/**
 * Enters `wanted` if it has a free place, or the first public room of the map that does.
 * When `wanted` is the code of a private room it is that one or none, and when it begins
 * with a plus it is an empty public room. `first` is the game chosen in a new room.
 */
export async function join(map: MapId, wanted: string | null, first: Kind | null, me: { name: string; hero: HeroId; play: boolean }, hooks: RoomHooks): Promise<Room | 'full' | 'missing'> {
  users++;
  try {
    const [id, n] = await Promise.all([connect(), tab()]);
    goOnline(db);
    const key = `${id}-${n}`;
    const code = wanted && readCode(wanted);
    const maker = code ? ((await get(ref(db, `private/${code}/owner`))).val() as string | null) : null;
    if (code && !maker) { release(); return 'missing'; }
    const all = code ? [`${code}_${map}`] : Array.from({ length: ROOMS }, (_, i) => `${map}-${i + 1}`);
    let room: string | null = null;
    for (const r of wanted && all.includes(wanted) ? [wanted, ...all.filter((x) => x !== wanted)] : all) {
      const there = (await get(ref(db, `rooms/${r}`))).val() ?? {};
      delete there[key];
      if (Object.keys(there).length < (wanted?.startsWith('+') ? 1 : SEATS)) { room = r; break; }
    }
    if (!room) { release(); return 'full'; }

    const who = ref(db, `rooms/${room}/${key}`), where = ref(db, `moves/${room}/${key}`);
    const game = ref(db, `games/${room}`), result = ref(db, `results/${room}/${key}`), found = ref(db, `caught/${room}/${key}`);
    const hosts = ref(db, `hosts/${room}`), listed = code ? `${maker}_${map}` : room, line = ref(db, `lobby/${listed}`);
    let ahead = 0; // of this device's clock, in milliseconds
    const now = { ...me };
    let last = '', gone = false;
    const quiet = (p: Promise<unknown>) => { p.catch((e) => console.warn('town room:', e)); };

    // The host: whoever has been here longest among those who play, or else among all.
    let people: Player[] = [], host: Host | null | undefined, played: RoomGame | null = null, scores: Record<string, Result> = {};
    let mine = false, told = '', up = false, turn: ReturnType<typeof setTimeout> | undefined;
    const vacant = () => {
      const now = people.find((p) => p.key === host?.key);
      return !now || (!now.plays && people.some((p) => p.me && p.plays));
    };
    const claim = () => {
      clearTimeout(turn);
      if (gone || !up || host === undefined || !vacant()) return;
      const place = [...people.filter((p) => p.plays), ...people.filter((p) => !p.plays)].findIndex((p) => p.me);
      if (place < 0) return;
      // the others wait a little, in case the first in line has just gone too
      turn = setTimeout(() => {
        if (!gone && up && vacant()) set(hosts, { key, kind: host?.kind ?? kept ?? first ?? KINDS[0] }).catch(() => {}); // somebody was faster
      }, place * 1500);
    };
    let kept: Kind | null = null; // the game chosen by a host who has left
    /** The host keeps the room's line in the menu up to date. */
    const tell = () => {
      if (gone || !up || !mine || !host || !people.length) return;
      const end = running(played && { ...played, go: played.go - ahead, end: played.end - ahead }, scores, people.map((p) => p.key)) ? played!.end : 0;
      const l = { name: now.name, map, kind: end ? played!.kind : host.kind, n: Math.min(SEATS + 1, people.length), end };
      if (JSON.stringify(l) === told) return;
      told = JSON.stringify(l);
      quiet(set(line, l));
    };
    const reign = (on: boolean) => {
      if (on === mine) return;
      mine = on; told = '';
      if (on) { quiet(onDisconnect(line).remove()); quiet(onDisconnect(hosts).remove()); tell(); }
      else { quiet(onDisconnect(line).cancel()); quiet(onDisconnect(hosts).cancel()); }
    };
    const clock = setInterval(tell, 1000);
    let seen = false;
    const offs = [
      onValue(ref(db, '.info/connected'), (s) => {
        up = s.val() === true;
        hooks.onLink(up);
        if (!up) { mine = false; clearTimeout(turn); }
        if (!up || gone) return;
        // again after every lost connection, because the server has cleared us away
        quiet(onDisconnect(who).remove());
        quiet(onDisconnect(where).remove());
        quiet(onDisconnect(result).remove());
        quiet(onDisconnect(found).remove());
        quiet(set(who, { ...now, at: serverTimestamp() }));
        if (last) quiet(set(where, last));
        if (host?.key === key) reign(true);
      }),
      onValue(ref(db, `rooms/${room}`), (s) => {
        const list = Object.entries((s.val() ?? {}) as Record<string, { name?: unknown; hero?: unknown; at?: number; play?: unknown }>);
        people = list
          .sort((a, b) => (a[1].at ?? 0) - (b[1].at ?? 0))
          .map(([k, p]) => ({
            // cleaned here too: another player may not be running this page
            key: k, tag: tagOf(k), name: cleanName(String(p.name ?? '')),
            hero: String(p.hero) in HEROES ? (p.hero as HeroId) : 'astronaut', me: k === key, plays: p.play === true,
          }));
        // a connection that came back quickly can be cleared away by the end of the old one
        if (seen && up && !gone && !people.some((p) => p.me)) { seen = false; quiet(set(who, { ...now, at: serverTimestamp() })); return; }
        seen ||= people.some((p) => p.me);
        hooks.onPlayers(people);
        claim();
        tell();
      }),
    ];
    offs.push(
      onValue(ref(db, '.info/serverTimeOffset'), (s) => { ahead = Number(s.val()) || 0; }),
      onValue(game, (s) => {
        const g = s.val() as (RoomGame & { it: string }) | null;
        played = g && g.kind in LASTS ? g : null;
        tell();
        const ok = g && g.kind in LASTS && g.end - ahead > Date.now();
        if (!gone) hooks.onGame(ok ? { ...g, go: g.go - ahead, end: g.end - ahead } : null);
      }),
      onValue(ref(db, `results/${room}`), (s) => { scores = s.val() ?? {}; if (!gone) hooks.onResults(scores); }),
      onValue(hosts, (s) => {
        const h = s.val() as Host | null;
        kept = host?.kind ?? kept;
        host = h && KINDS.includes(h.kind) ? h : null;
        if (gone) return;
        if (up) reign(host?.key === key);
        hooks.onHost(host);
        claim();
        tell();
      }),
      onValue(ref(db, `caught/${room}`), (s) => { if (!gone) hooks.onCaught(Object.fromEntries(Object.entries((s.val() ?? {}) as Record<string, { seed: number }>).map(([k, v]) => [k, v.seed]))); }),
    );
    if (code) offs.push(onValue(ref(db, `private/${code}`), (s) => { if (!s.exists() && !gone) hooks.onClosed(); }));
    const heard = (s: { key: string | null; val(): unknown }) => { if (s.key && s.key !== key) hooks.onMove(s.key, String(s.val())); };
    offs.push(onChildAdded(ref(db, `moves/${room}`), heard), onChildChanged(ref(db, `moves/${room}`), heard));

    return {
      id: room,
      line: listed,
      tag: tagOf(key),
      send(at) {
        if (gone || at === last) return;
        last = at;
        quiet(set(where, at));
      },
      change(what) {
        Object.assign(now, what);
        if (!gone) quiet(update(who, what));
      },
      choose(kind) { if (!gone && mine) quiet(set(hosts, { key, kind })); },
      end() { if (!gone && mine) quiet(remove(game)); },
      start(kind, seed, wait) {
        const go = Date.now() + ahead + wait;
        return set(game, { kind, seed, by: key, go, end: go + LASTS[kind] * 1000, it: key });
      },
      pass(to) { if (!gone) quiet(set(ref(db, `games/${room}/it`), to)); },
      caught(who, seed) { if (!gone) quiet(set(ref(db, `caught/${room}/${who}`), { seed, by: key })); },
      report(seed, n, done) { if (!gone) quiet(set(result, { seed, n, done })); },
      leave() {
        if (gone) return;
        gone = true;
        clearInterval(clock); clearTimeout(turn);
        offs.forEach((f) => f());
        // the last one out also takes the finished game away
        const mess = mine ? [...(people.length < 2 ? [remove(game)] : []), remove(line), remove(hosts), onDisconnect(line).cancel(), onDisconnect(hosts).cancel()] : [];
        Promise.all([...mess, remove(where), remove(result), remove(found), remove(who)]).catch(() => {}).finally(release);
      },
    };
  } catch (e) {
    release();
    throw e;
  }
}

function release() {
  if (--users <= 0 && db) { users = 0; goOffline(db); }
}
