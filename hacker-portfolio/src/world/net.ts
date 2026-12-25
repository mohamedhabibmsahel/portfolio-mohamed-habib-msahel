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

export interface Player { key: string; tag: string; name: string; hero: HeroId; me: boolean }

/** A game in a room: who started it, and in tag who chases. */
export interface RoomGame extends Game { by: string; it: string | null }
export interface Result { seed: number; n: number; done: boolean }

export interface Room {
  id: string;
  /** This player's own ID. */
  tag: string;
  /** Tell the others where this player is now. */
  send(at: string): void;
  change(what: { name?: string; hero?: HeroId }): void;
  /** Begin a game for everybody who wants to join, after `wait` milliseconds. */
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
  onResults(all: Record<string, Result>): void;
  /** Who has been found in a prop hunt, and in which game. */
  onCaught(all: Record<string, number>): void;
  onLink(up: boolean): void;
  /** The private room was closed by whoever made it. */
  onClosed(): void;
}

const SEATS = 8; // in a room, which keeps a busy day inside the free traffic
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

/**
 * Enters `wanted` if it has a free place, or the first public room of the map that does.
 * When `wanted` is the code of a private room it is that one or none.
 */
export async function join(map: MapId, wanted: string | null, me: { name: string; hero: HeroId }, hooks: RoomHooks): Promise<Room | 'full' | 'missing'> {
  users++;
  try {
    const [id, n] = await Promise.all([connect(), tab()]);
    goOnline(db);
    const key = `${id}-${n}`;
    const code = wanted && readCode(wanted);
    if (code && !(await get(ref(db, `private/${code}`))).exists()) { release(); return 'missing'; }
    const all = code ? [`${code}_${map}`] : Array.from({ length: ROOMS }, (_, i) => `${map}-${i + 1}`);
    let room: string | null = null;
    for (const r of wanted && all.includes(wanted) ? [wanted, ...all.filter((x) => x !== wanted)] : all) {
      const there = (await get(ref(db, `rooms/${r}`))).val() ?? {};
      delete there[key];
      if (Object.keys(there).length < SEATS) { room = r; break; }
    }
    if (!room) { release(); return 'full'; }

    const who = ref(db, `rooms/${room}/${key}`), where = ref(db, `moves/${room}/${key}`);
    const game = ref(db, `games/${room}`), result = ref(db, `results/${room}/${key}`), found = ref(db, `caught/${room}/${key}`);
    let ahead = 0; // of this device's clock, in milliseconds
    const now = { ...me };
    let last = '', gone = false;
    const quiet = (p: Promise<unknown>) => { p.catch((e) => console.warn('town room:', e)); };
    const offs = [
      onValue(ref(db, '.info/connected'), (s) => {
        const up = s.val() === true;
        hooks.onLink(up);
        if (!up || gone) return;
        // again after every lost connection, because the server has cleared us away
        quiet(onDisconnect(who).remove());
        quiet(onDisconnect(where).remove());
        quiet(onDisconnect(result).remove());
        quiet(onDisconnect(found).remove());
        quiet(set(who, { ...now, at: serverTimestamp() }));
        if (last) quiet(set(where, last));
      }),
      onValue(ref(db, `rooms/${room}`), (s) => {
        const list = Object.entries((s.val() ?? {}) as Record<string, { name?: unknown; hero?: unknown; at?: number }>);
        hooks.onPlayers(list
          .sort((a, b) => (a[1].at ?? 0) - (b[1].at ?? 0))
          .map(([k, p]) => ({
            // cleaned here too: another player may not be running this page
            key: k, tag: tagOf(k), name: cleanName(String(p.name ?? '')),
            hero: String(p.hero) in HEROES ? (p.hero as HeroId) : 'astronaut', me: k === key,
          })));
      }),
    ];
    offs.push(
      onValue(ref(db, '.info/serverTimeOffset'), (s) => { ahead = Number(s.val()) || 0; }),
      onValue(game, (s) => {
        const g = s.val() as (RoomGame & { it: string }) | null;
        const ok = g && g.kind in LASTS && g.end - ahead > Date.now();
        if (!gone) hooks.onGame(ok ? { ...g, go: g.go - ahead, end: g.end - ahead } : null);
      }),
      onValue(ref(db, `results/${room}`), (s) => { if (!gone) hooks.onResults(s.val() ?? {}); }),
      onValue(ref(db, `caught/${room}`), (s) => { if (!gone) hooks.onCaught(Object.fromEntries(Object.entries((s.val() ?? {}) as Record<string, { seed: number }>).map(([k, v]) => [k, v.seed]))); }),
    );
    if (code) offs.push(onValue(ref(db, `private/${code}`), (s) => { if (!s.exists() && !gone) hooks.onClosed(); }));
    const heard = (s: { key: string | null; val(): unknown }) => { if (s.key && s.key !== key) hooks.onMove(s.key, String(s.val())); };
    offs.push(onChildAdded(ref(db, `moves/${room}`), heard), onChildChanged(ref(db, `moves/${room}`), heard));

    return {
      id: room,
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
        offs.forEach((f) => f());
        Promise.all([remove(where), remove(result), remove(found), remove(who)]).catch(() => {}).finally(release);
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
