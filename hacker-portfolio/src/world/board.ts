/**
 * The ten best scores, and the players who asked to be contacted. Signing in is only
 * needed to save a score. This has its own sign-in, apart from the rooms, and asks the
 * database over plain requests, so it never takes up one of the connections players need.
 */
import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, deleteUser, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth,
  reauthenticateWithPopup, signInWithCredential, signInWithPopup, type Auth, type User,
} from 'firebase/auth';
import { EMULATED, LIVE } from '@/data/live';
import { HEROES, type HeroId } from './cast';
import { cleanName, newCode, tagOf } from './names';

export interface Line { key: string; tag: string; name: string; hero: HeroId; points: number }

let app: FirebaseApp | undefined;
let auth: Auth;

function open() {
  if (!app) {
    app = initializeApp(LIVE!, 'board');
    auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
    if (EMULATED) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  }
  return auth;
}

async function ask(path: string, { user, body, method = 'GET', query = {} }: { user?: User; body?: unknown; method?: string; query?: Record<string, string> } = {}) {
  const url = new URL(LIVE!.databaseURL!);
  url.pathname = `/${path}.json`; // the root is just /.json
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  if (user) url.searchParams.set('auth', await user.getIdToken());
  const r = await fetch(url, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status}`);
  return r.json();
}

/** The ten best, highest first. */
export async function top(): Promise<Line[]> {
  const all = (await ask('scores', { query: { orderBy: '"points"', limitToLast: '10' } })) as Record<string, { name?: unknown; hero?: unknown; points?: number; at?: number }> | null;
  return Object.entries(all ?? {})
    .sort((a, b) => (b[1].points ?? 0) - (a[1].points ?? 0) || (a[1].at ?? 0) - (b[1].at ?? 0))
    .map(([key, s]) => ({ key, tag: tagOf(key), name: cleanName(String(s.name ?? '')), hero: String(s.hero) in HEROES ? (s.hero as HeroId) : 'astronaut', points: Number(s.points) || 0 }));
}

/** The key of whoever signed in on an earlier visit. */
export async function back() {
  await open().authStateReady();
  return auth.currentUser?.uid ?? null;
}

/** The code of the private room that whoever is signed in has made. */
export async function myRoom() {
  await open().authStateReady();
  const user = auth.currentUser;
  return user ? ((await ask(`owners/${user.uid}`, { user })) as string | null) : null;
}

/** Has to be called straight from a click, or the browser blocks Google's window. */
async function person() {
  open();
  if (auth.currentUser) return auth.currentUser;
  if (EMULATED) return (await signInWithCredential(auth, GoogleAuthProvider.credential('{"sub":"test","email":"player@example.com","email_verified":true,"name":"Test Player"}'))).user;
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: 'select_account' });
  return (await signInWithPopup(auth, google)).user;
}

const NOW = { '.sv': 'timestamp' };

export async function save(what: { name: string; hero: HeroId; points: number; contact: boolean; lang: string }) {
  const user = await person();
  const { name, hero, points, lang } = what;
  await ask(`scores/${user.uid}`, { user, method: 'PUT', body: { name, hero, points, at: NOW } });
  await ask(`contacts/${user.uid}`, what.contact
    ? { user, method: 'PUT', body: { name: (user.displayName ?? name).slice(0, 80), email: user.email, points, lang, at: NOW } }
    : { user, method: 'DELETE' });
  return user.uid;
}

/** The private room of whoever is signed in: the one they have, or a new one in its place. */
export async function room(fresh: boolean) {
  const user = await person();
  const had = (await ask(`owners/${user.uid}`, { user })) as string | null;
  if (had && !fresh) return had;
  const code = newCode();
  await ask('', { user, method: 'PATCH', body: { ...(had ? { [`private/${had}`]: null } : {}), [`private/${code}`]: { owner: user.uid, at: NOW }, [`owners/${user.uid}`]: code } });
  return code;
}

/** Deletes the score, the contact request, the private room and the account itself. */
export async function forget() {
  const user = open().currentUser;
  if (!user) return;
  await ask(`scores/${user.uid}`, { user, method: 'DELETE' });
  await ask(`contacts/${user.uid}`, { user, method: 'DELETE' });
  const had = await ask(`owners/${user.uid}`, { user });
  if (had) await ask('', { user, method: 'PATCH', body: { [`private/${had}`]: null, [`owners/${user.uid}`]: null } });
  try { await deleteUser(user); } catch (e) {
    if ((e as { code?: string }).code !== 'auth/requires-recent-login' || EMULATED) throw e;
    await reauthenticateWithPopup(user, new GoogleAuthProvider()); // Google wants to be sure after a while
    await deleteUser(user);
  }
}
