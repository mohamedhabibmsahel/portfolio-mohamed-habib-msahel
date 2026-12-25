/**
 * What everybody may know about the rooms: the list in the menu, and whether a game is
 * going on. The list is asked for with plain requests, so a visitor who only looks at the
 * menu doesn't take up one of the connections players need.
 */
import { LIVE } from '@/data/live';
import { MAPS, type MapId } from './cast';
import { LASTS, type Game, type Kind } from './games';
import { cleanName } from './names';

export const SEATS = 8; // in a room, which keeps a busy day inside the free traffic
/** How many players each game takes, in the order they are offered. */
export const NEEDS = { hide: 2, race: 2, tag: 2, rush: 1 } as const satisfies Record<Kind, number>;
export const KINDS = Object.keys(NEEDS) as Kind[];

/** A room in the menu. `id` is that of an open room, or stands for a private one without giving its code away. */
export interface Lobby { id: string; open: boolean; host: string; map: MapId; kind: Kind; n: number; end: number }

const OPEN = /^(town|moon|desk|reef)-[1-9]$/;
export const isOpen = (id: string) => OPEN.test(id);

/** The rooms that have somebody in them, those one can enter first. */
export async function rooms(): Promise<Lobby[]> {
  const url = new URL(LIVE!.databaseURL!);
  url.pathname = '/lobby.json';
  const r = await fetch(url);
  if (!r.ok) throw new Error(`lobby: ${r.status}`);
  const all = ((await r.json()) ?? {}) as Record<string, { name?: unknown; map?: string; kind?: string; n?: number; end?: number }>;
  return Object.entries(all)
    .filter(([, l]) => l.map! in MAPS && l.kind! in LASTS)
    .map(([id, l]) => ({ id, open: isOpen(id), host: cleanName(String(l.name ?? '')), map: l.map as MapId, kind: l.kind as Kind, n: Math.min(SEATS, Number(l.n) || 1), end: Number(l.end) || 0 }))
    .sort((a, b) => Number(a.n >= SEATS) - Number(b.n >= SEATS) || Number(a.end > Date.now()) - Number(b.end > Date.now()) || Number(b.open) - Number(a.open) || b.n - a.n);
}

/** Whether a game is still going on: until its time is up, or everybody who plays has finished. */
export function running(game: Game | null, results: Record<string, { seed: number; done: boolean }>, here: string[], at = Date.now()) {
  if (!game || at >= game.end) return false;
  return at < game.go || here.some((k) => results[k]?.seed === game.seed && !results[k].done);
}
